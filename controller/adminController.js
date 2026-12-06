import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import prisma from '../lib/prisma.js';
import { blockIp, unblockIp, logSecurityEvent } from '../services/securityService.js';
import {
  getClientIp,
  checkLoginRateLimit,
  recordFailedLogin,
  resetLoginAttempts,
} from '../middleware/securityMiddleware.js';
import { createNotification } from '../services/notificationService.js';
import { invalidateCategoriesCache } from '../lib/categoryCache.js';
import {
  BACKUP_TABLE_GROUPS,
  createDatabaseBackup,
  deleteDatabaseBackup,
  getOrCreateBackupSchedule,
  resolveBackupFilePath,
  updateBackupSchedule,
} from '../services/backupService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sanitizeCsvCell = (value) => {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

// GET /admin — Dashboard overview
const getDashboard = async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      totalAuthors,
      totalPosts,
      totalComments,
      totalCategories,
      totalTags,
      recentUsers,
      recentPosts,
      recentVisitors,
      totalVisitorLogsCount,
      todayVisitorLogsCount,
      totalReactionsCount,
      likeReactionsAgg,
      repostReactionsCount,
      coffeeTipsAgg,
      recentReactions,
      recentCoffeeTips,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'USER' } }),
      prisma.user.count({ where: { role: 'AUTHOR' } }),
      prisma.post.count(),
      prisma.comment.count(),
      prisma.category.count(),
      prisma.tag.count(),
      prisma.user.findMany({
        where: { role: 'USER' },
        orderBy: { id: 'desc' },
        take: 5,
        select: { id: true, username: true, email: true, avatarUrl: true },
      }),
      prisma.post.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          author: { select: { id: true, username: true, isBanned: true, banReason: true } },
          category: true,
        },
      }),
      prisma.visitorLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.visitorLog.count(),
      prisma.visitorLog.count({ where: { createdAt: { gte: todayStart } } }),
      prisma.reaction.count(),
      prisma.reaction.aggregate({
        where: { type: 'LIKE' },
        _sum: { count: true },
      }),
      prisma.reaction.count({
        where: { type: 'REPOST' },
      }),
      prisma.coffeeTip.aggregate({
        _sum: { amount: true, amountMmk: true },
        _count: { id: true },
      }),
      prisma.reaction.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true } },
          post: { select: { id: true, title: true } },
        },
      }),
      prisma.coffeeTip.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          sender: { select: { id: true, username: true } },
          receiver: { select: { id: true, username: true } },
          post: { select: { id: true, title: true } },
        },
      }),
    ]);

    const totalClaps = likeReactionsAgg._sum.count || 0;
    const totalReposts = repostReactionsCount || 0;
    const totalCoffees = coffeeTipsAgg._sum.amount || 0;
    const totalCoffeeTipsCount = coffeeTipsAgg._count.id || 0;
    const totalCoffeeAmountMmk = coffeeTipsAgg._sum.amountMmk || 0;
    const olderVisitorLogsCount = Math.max(0, totalVisitorLogsCount - todayVisitorLogsCount);

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      totalUsers,
      totalAuthors,
      totalPosts,
      totalComments,
      totalCategories,
      totalTags,
      totalVisitorLogsCount,
      todayVisitorLogsCount,
      olderVisitorLogsCount,
      totalReactionsCount,
      totalClaps,
      totalReposts,
      totalCoffees,
      totalCoffeeTipsCount,
      totalCoffeeAmountMmk,
      recentUsers,
      recentPosts,
      recentVisitors,
      recentReactions,
      recentCoffeeTips,
      currentPage: 'dashboard',
    });
  } catch (err) {
    console.error('Admin dashboard error:', err);
    res.status(500).send('Server error');
  }
};

// GET /admin/api/visitor-logs — Infinite scroll & date filter for visitor logs
const getVisitorLogsApi = async (req, res) => {
  try {
    const limit = Math.min(100, Math.max(10, parseInt(req.query.limit) || 50));
    const cursor = req.query.cursor ? parseInt(req.query.cursor) : null;
    const filterDate = req.query.date || 'all'; // 'all', 'today', 'older'

    let where = {};
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (filterDate === 'today') {
      where.createdAt = { gte: todayStart };
    } else if (filterDate === 'older') {
      where.createdAt = { lt: todayStart };
    }

    const queryOptions = {
      where,
      orderBy: { id: 'desc' },
      take: limit + 1,
    };

    if (cursor) {
      queryOptions.cursor = { id: cursor };
      queryOptions.skip = 1;
    }

    const [logs, totalFiltered] = await Promise.all([
      prisma.visitorLog.findMany(queryOptions),
      prisma.visitorLog.count({ where }),
    ]);

    const hasMore = logs.length > limit;
    const returnLogs = hasMore ? logs.slice(0, limit) : logs;
    const nextCursor = hasMore ? returnLogs[returnLogs.length - 1].id : null;

    return res.json({
      success: true,
      logs: returnLogs,
      nextCursor,
      hasMore,
      totalCount: totalFiltered,
    });
  } catch (err) {
    console.error('getVisitorLogsApi error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch visitor logs' });
  }
};

// GET /admin/visitor-activity — Detailed timeline of visitor & user activity
// Helper: Translate raw paths into real-world human readable action descriptions
function interpretVisitorPath(rawPath, postMap = {}, userMap = {}, categoryMap = {}) {
  const p = (rawPath || '/').split('?')[0];

  if (p === '/') {
    return {
      actionTitle: 'Viewed Homepage Feed',
      actionDescription: 'Landed on homepage and browsed featured stories, top authors, and recent blog posts',
      actionCategory: 'PAGE_VIEW',
      badge: '🌐 Homepage View',
      badgeColor: 'blue',
      icon: 'bi-house-door-fill',
    };
  }

  if (p === '/authors') {
    return {
      actionTitle: 'Explored Authors Directory',
      actionDescription: 'Browsed the community of creators, verified writers, and published authors',
      actionCategory: 'PAGE_VIEW',
      badge: '👥 Authors Directory',
      badgeColor: 'purple',
      icon: 'bi-people-fill',
    };
  }

  if (p === '/articles') {
    return {
      actionTitle: 'Browsed All Articles',
      actionDescription: 'Explored the complete article library, search results, and category archives',
      actionCategory: 'PAGE_VIEW',
      badge: '📚 Articles Library',
      badgeColor: 'blue',
      icon: 'bi-journal-richtext',
    };
  }

  if (p === '/tags') {
    return {
      actionTitle: 'Explored Topics & Tags',
      actionDescription: 'Browsed the tag cloud, subject keywords, and trending topics catalog',
      actionCategory: 'PAGE_VIEW',
      badge: '🏷️ Topics & Tags',
      badgeColor: 'purple',
      icon: 'bi-tags-fill',
    };
  }

  if (p.startsWith('/tags/')) {
    const slug = decodeURIComponent(p.replace('/tags/', ''));
    return {
      actionTitle: `Filtered Stories by #${slug}`,
      actionDescription: `Opened curated feed of blog posts tagged under #${slug}`,
      actionCategory: 'PAGE_VIEW',
      badge: '🏷️ Tag Filter',
      badgeColor: 'purple',
      icon: 'bi-tag-fill',
    };
  }

  if (p.startsWith('/categories/')) {
    const slug = decodeURIComponent(p.replace('/categories/', ''));
    const cat = categoryMap[slug];
    const catName = cat ? cat.name : slug;
    return {
      actionTitle: `Browsed Category: ${catName}`,
      actionDescription: `Reading articles categorized under the "${catName}" collection`,
      actionCategory: 'PAGE_VIEW',
      badge: '📁 Category View',
      badgeColor: 'blue',
      icon: 'bi-folder-fill',
    };
  }

  if (p.startsWith('/posts/')) {
    const postId = parseInt(p.replace('/posts/', ''), 10);
    const post = postMap[postId];
    if (post) {
      return {
        actionTitle: `Reading Story: "${post.title}"`,
        actionDescription: `Reading full article by @${post.author ? post.author.username : 'author'}${post.category ? ` in ${post.category.name}` : ''}`,
        actionCategory: 'PAGE_VIEW',
        badge: '📖 Reading Article',
        badgeColor: 'green',
        icon: 'bi-book-half',
      };
    }
    return {
      actionTitle: `Reading Article #${postId}`,
      actionDescription: `Opened blog post details view #${postId}`,
      actionCategory: 'PAGE_VIEW',
      badge: '📖 Reading Article',
      badgeColor: 'green',
      icon: 'bi-book-half',
    };
  }

  if (p.startsWith('/profile/')) {
    const userId = parseInt(p.replace('/profile/', ''), 10);
    const user = userMap[userId];
    const username = user ? `@${user.username}` : `User #${userId}`;
    return {
      actionTitle: `Inspected Profile of ${username}`,
      actionDescription: `Viewed writer bio, published articles list, and coffee tip support info`,
      actionCategory: 'PAGE_VIEW',
      badge: '👤 Profile View',
      badgeColor: 'yellow',
      icon: 'bi-person-badge-fill',
    };
  }

  if (p === '/auth/login') {
    return {
      actionTitle: 'Visited Sign In Portal',
      actionDescription: 'Opened login page to authenticate account credentials',
      actionCategory: 'PAGE_VIEW',
      badge: '🔑 Auth Portal',
      badgeColor: 'yellow',
      icon: 'bi-box-arrow-in-right',
    };
  }

  if (p === '/auth/register') {
    return {
      actionTitle: 'Visited Sign Up Portal',
      actionDescription: 'Opened registration form to create a new user account',
      actionCategory: 'PAGE_VIEW',
      badge: '✨ Registration',
      badgeColor: 'green',
      icon: 'bi-person-plus-fill',
    };
  }

  if (p === '/contact') {
    return {
      actionTitle: 'Visited Contact & Support',
      actionDescription: 'Opened contact information and inquiries form',
      actionCategory: 'PAGE_VIEW',
      badge: '✉️ Contact Support',
      badgeColor: 'blue',
      icon: 'bi-envelope-paper-fill',
    };
  }

  const cleanName = p.replace(/^\//, '').replace(/\//g, ' > ') || 'Root';
  return {
    actionTitle: `Navigated to /${cleanName}`,
    actionDescription: `Requested web route ${p}`,
    actionCategory: 'PAGE_VIEW',
    badge: '🌐 Page View',
    badgeColor: 'blue',
    icon: 'bi-compass',
  };
}

// GET /admin/visitor-activity — Detailed timeline of visitor & user activity
const getVisitorActivity = async (req, res) => {
  try {
    const id = req.params.id || req.query.id;
    let targetIp = req.query.ip;
    let targetLog = null;

    if (id) {
      targetLog = await prisma.visitorLog.findUnique({
        where: { id: parseInt(id, 10) },
      });
      if (targetLog && !targetIp) {
        targetIp = targetLog.ip;
      }
    }

    if (!targetIp && !targetLog) {
      targetLog = await prisma.visitorLog.findFirst({
        where: {
          NOT: [
            { path: { startsWith: '/api' } },
            { path: { startsWith: '/admin' } },
            { path: '/visitor-activity' },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (targetLog) {
        targetIp = targetLog.ip;
      }
    }

    // Recent unique visitor IPs for the quick selector
    const recentDistinctLogs = await prisma.visitorLog.findMany({
      take: 15,
      where: {
        NOT: [
          { path: { startsWith: '/api' } },
          { path: { startsWith: '/admin' } },
          { path: '/visitor-activity' },
        ],
      },
      orderBy: { createdAt: 'desc' },
      distinct: ['ip'],
      select: { id: true, ip: true, device: true, browser: true, os: true, createdAt: true },
    });

    // Fetch up to 500 logs for this IP (excluding background API logs)
    const visitorLogs = targetIp
      ? await prisma.visitorLog.findMany({
          where: {
            ip: targetIp,
            NOT: [
              { path: { startsWith: '/api' } },
              { path: { startsWith: '/admin' } },
              { path: '/visitor-activity' },
            ],
          },
          orderBy: { createdAt: 'desc' },
          take: 500,
        })
      : [];

    const totalVisits = visitorLogs.length;

    // Fetch all posts, categories, and users to enrich log paths into real-world human descriptions
    const [allPosts, allCategories, allUsers, recentPosts, recentComments, recentReactions, recentTips] = await Promise.all([
      prisma.post.findMany({
        select: { id: true, title: true, author: { select: { username: true } }, category: { select: { name: true } } },
      }),
      prisma.category.findMany({
        select: { id: true, name: true, slug: true },
      }),
      prisma.user.findMany({
        select: { id: true, username: true, role: true, avatarUrl: true },
      }),
      prisma.post.findMany({
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: { author: { select: { id: true, username: true, avatarUrl: true } }, category: true },
      }),
      prisma.comment.findMany({
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true, avatarUrl: true } },
          post: { select: { id: true, title: true } },
        },
      }),
      prisma.reaction.findMany({
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true, avatarUrl: true } },
          post: { select: { id: true, title: true } },
        },
      }),
      prisma.coffeeTip.findMany({
        take: 30,
        orderBy: { createdAt: 'desc' },
        include: {
          sender: { select: { id: true, username: true, avatarUrl: true } },
          receiver: { select: { id: true, username: true } },
          post: { select: { id: true, title: true } },
        },
      }),
    ]);

    const postMap = {};
    allPosts.forEach((p) => { postMap[p.id] = p; });

    const categoryMap = {};
    allCategories.forEach((c) => { categoryMap[c.slug] = c; });

    const userMap = {};
    allUsers.forEach((u) => { userMap[u.id] = u; });

    // Calculate aggregated metrics for this visitor
    const pathCounts = {};
    const deviceCounts = {};
    const browserCounts = {};
    const osCounts = {};

    visitorLogs.forEach((v) => {
      pathCounts[v.path] = (pathCounts[v.path] || 0) + 1;
      deviceCounts[v.device] = (deviceCounts[v.device] || 0) + 1;
      browserCounts[v.browser] = (browserCounts[v.browser] || 0) + 1;
      osCounts[v.os] = (osCounts[v.os] || 0) + 1;
    });

    const topPages = Object.entries(pathCounts)
      .map(([path, count]) => {
        const info = interpretVisitorPath(path, postMap, userMap, categoryMap);
        return { path, title: info.actionTitle, count };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const getPrimary = (obj) => {
      const sorted = Object.entries(obj).sort((a, b) => b[1] - a[1]);
      return sorted.length > 0 ? sorted[0][0] : 'Unknown';
    };

    const primaryDevice = targetLog?.device || getPrimary(deviceCounts);
    const primaryBrowser = targetLog?.browser || getPrimary(browserCounts);
    const primaryOs = targetLog?.os || getPrimary(osCounts);
    const firstSeen = visitorLogs.length > 0 ? visitorLogs[visitorLogs.length - 1].createdAt : null;
    const lastSeen = visitorLogs.length > 0 ? visitorLogs[0].createdAt : null;

    // Build unified, real-world activity list
    const activities = [];

    // 1. Visitor Page Navigations & Reads
    visitorLogs.forEach((v) => {
      const info = interpretVisitorPath(v.path, postMap, userMap, categoryMap);
      activities.push({
        id: v.id,
        category: 'PAGE_VIEW',
        badge: info.badge,
        badgeColor: info.badgeColor,
        icon: info.icon,
        title: info.actionTitle,
        description: info.actionDescription,
        path: v.path,
        device: v.device,
        browser: v.browser,
        os: v.os,
        ip: v.ip,
        userAgent: v.userAgent,
        timestamp: v.createdAt,
        user: null,
      });
    });

    // 2. User Posts
    recentPosts.forEach((p) => {
      activities.push({
        id: `post-${p.id}`,
        category: 'CONTENT',
        badge: '📝 Published Article',
        badgeColor: 'green',
        icon: 'bi-file-earmark-plus-fill',
        title: `Published Article: "${p.title}"`,
        description: `@${p.author.username} composed and published this new article${p.category ? ` in ${p.category.name}` : ''}`,
        path: `/posts/${p.id}`,
        timestamp: p.createdAt,
        user: p.author,
      });
    });

    // 3. Comments
    recentComments.forEach((c) => {
      activities.push({
        id: `comment-${c.id}`,
        category: 'CONTENT',
        badge: '💬 Wrote Comment',
        badgeColor: 'yellow',
        icon: 'bi-chat-left-text-fill',
        title: `Left Comment on "${c.post ? c.post.title : 'Article'}"`,
        description: `@${c.author.username} wrote: "${c.content}"`,
        path: `/posts/${c.postId}`,
        timestamp: c.createdAt,
        user: c.author,
      });
    });

    // 4. Reactions
    recentReactions.forEach((r) => {
      activities.push({
        id: `reaction-${r.id}`,
        category: 'INTERACTION',
        badge: r.type === 'LIKE' ? '👏 Clapped Article' : '🔄 Reposted Story',
        badgeColor: 'purple',
        icon: r.type === 'LIKE' ? 'bi-hand-thumbs-up-fill' : 'bi-arrow-repeat',
        title: `${r.type === 'LIKE' ? `Applauded Article (${r.count || 1} Claps 👏)` : 'Reposted Story 🔄'}`,
        description: `@${r.author.username} sent appreciation to "${r.post ? r.post.title : 'Article'}"`,
        path: `/posts/${r.postId}`,
        timestamp: r.createdAt,
        user: r.author,
      });
    });

    // 5. Coffee Tips
    recentTips.forEach((t) => {
      activities.push({
        id: `tip-${t.id}`,
        category: 'INTERACTION',
        badge: '☕ Bought Coffee Tip',
        badgeColor: 'amber',
        icon: 'bi-cup-hot-fill',
        title: `Tipped ${t.amount} Coffee${t.amount > 1 ? 's' : ''} ☕ (${Number(t.amountMmk || 0).toLocaleString()} Ks)`,
        description: `@${t.sender?.username || t.senderName || 'Reader'} sent coffee tip to author @${t.receiver.username}${t.message ? ` with note: "${t.message}"` : ''}`,
        path: `/posts/${t.postId}`,
        timestamp: t.createdAt,
        user: t.sender || { username: t.senderName || 'Reader' },
      });
    });

    // Sort chronologically (newest first)
    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.render('admin/visitor-activity', {
      title: 'User & Visitor Activity Log',
      currentPage: 'dashboard',
      targetLog,
      targetIp: targetIp || 'Unknown',
      visitorLogs,
      recentDistinctLogs,
      topPages,
      primaryDevice,
      primaryBrowser,
      primaryOs,
      firstSeen,
      lastSeen,
      totalVisits,
      activities,
      pageViewsCount: visitorLogs.length,
      contentActionsCount: recentPosts.length + recentComments.length,
      interactionsCount: recentReactions.length + recentTips.length,
    });
  } catch (err) {
    console.error('getVisitorActivity error:', err);
    res.status(500).send('Failed to load visitor activity');
  }
};

// ─── USERS ───────────────────────────────────────────────────────────────────
const getUsers = async (req, res) => {
  try {
    const { search = '', sort = '', filter = 'all' } = req.query;

    const orderByMap = {
      id_desc:       { id: 'desc' },
      id_asc:        { id: 'asc' },
      username_az:   { username: 'asc' },
      username_za:   { username: 'desc' },
      email_az:      { email: 'asc' },
      email_za:      { email: 'desc' },
      status_active: [{ isBanned: 'asc' }, { id: 'desc' }],
      status_banned: [{ isBanned: 'desc' }, { id: 'desc' }],
      strikes_desc:  [{ strikeCount: 'desc' }, { id: 'desc' }],
      strikes_asc:   [{ strikeCount: 'asc' }, { id: 'desc' }],
    };
    const orderBy = orderByMap[sort] || { id: 'desc' };

    const where = {
      role: 'USER',
      ...(filter === 'pending' ? { authorRequestStatus: 'PENDING' } : {}),
      ...(search.trim() ? {
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { email:    { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [users, pendingAuthorRequestsCount] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy,
      }),
      prisma.user.count({
        where: { role: 'USER', authorRequestStatus: 'PENDING' },
      }),
    ]);

    if (!sort || sort === 'request_pending') {
      users.sort((a, b) => {
        const aPending = a.authorRequestStatus === 'PENDING' ? 1 : 0;
        const bPending = b.authorRequestStatus === 'PENDING' ? 1 : 0;
        if (aPending !== bPending) return bPending - aPending;
        const aReqTime = a.authorRequestedAt ? new Date(a.authorRequestedAt).getTime() : 0;
        const bReqTime = b.authorRequestedAt ? new Date(b.authorRequestedAt).getTime() : 0;
        if (aReqTime !== bReqTime) return bReqTime - aReqTime;
        return b.id - a.id;
      });
    }

    res.render('admin/users', {
      title: 'Manage Users',
      users,
      currentPage: 'users',
      search,
      sort,
      filter,
      pendingAuthorRequestsCount,
      query: req.query,
    });
  } catch (err) {
    console.error('getUsers error:', err);
    res.status(500).send('Server error');
  }
};

// ─── AUTHORS ─────────────────────────────────────────────────────────────────
const getAuthors = async (req, res) => {
  try {
    const { search = '', sort = '' } = req.query;

    const orderByMap = {
      id_desc:       { id: 'desc' },
      id_asc:        { id: 'asc' },
      name_az:       { username: 'asc' },
      name_za:       { username: 'desc' },
      email_az:      { email: 'asc' },
      email_za:      { email: 'desc' },
      status_active: [{ isBanned: 'asc' }, { id: 'desc' }],
      status_banned: [{ isBanned: 'desc' }, { id: 'desc' }],
      posts_desc:    { posts: { _count: 'desc' } },
      posts_asc:     { posts: { _count: 'asc' } },
    };
    const orderBy = orderByMap[sort] || { id: 'asc' };

    const where = {
      role: 'AUTHOR',
      ...(search.trim() ? {
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { email:    { contains: search, mode: 'insensitive' } },
          { bio:      { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    let authors = await prisma.user.findMany({
      where,
      orderBy: (sort === 'coffees_desc' || sort === 'coffees_asc') ? { id: 'desc' } : orderBy,
      include: {
        _count: { select: { posts: true } },
        receivedTips: {
          select: { amount: true },
        },
      },
    });

    authors.forEach((a) => {
      const totalCount = (a.receivedTips || []).reduce((sum, tip) => sum + (tip.amount || 1), 0);
      a.coffeeCount = totalCount;
    });

    if (sort === 'coffees_desc') {
      authors.sort((a, b) => b.coffeeCount - a.coffeeCount);
    } else if (sort === 'coffees_asc') {
      authors.sort((a, b) => a.coffeeCount - b.coffeeCount);
    }

    res.render('admin/authors', {
      title: 'Manage Authors',
      authors,
      currentPage: 'authors',
      search,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error('getAuthors error:', err);
    res.status(500).send('Server error');
  }
};

const buildAdminRedirectUrl = (referrer, fallbackPath, paramKey, paramValue) => {
  try {
    const u = new URL(referrer || fallbackPath, 'http://localhost');
    u.searchParams.delete('success');
    u.searchParams.delete('error');
    u.searchParams.set(paramKey, paramValue);
    return `${u.pathname}${u.search}`;
  } catch (_) {
    return `${fallbackPath}?${paramKey}=${encodeURIComponent(paramValue)}`;
  }
};

const promoteToAuthor = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const back = req.get('Referrer') || '/admin/users';
  if (id === req.session.userId) {
    return res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'self'));
  }
  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, authorRequestStatus: true },
    });
    if (!existing) {
      return res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'fail'));
    }
    // ── Guard: only approve if the user has actually requested writer access ──
    if (existing.authorRequestStatus !== 'PENDING') {
      return res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'no_request'));
    }
    await prisma.user.update({
      where: { id },
      data: { role: existing.role === 'ADMIN' ? 'ADMIN' : 'AUTHOR', authorRequestStatus: 'APPROVED' }
    });
    await createNotification({
      userId: id,
      actorId: req.session.userId,
      type: 'SYSTEM',
      title: 'Writer Access Approved! 🎉',
      message: 'Congratulations! Your request to become an Author was approved. You can now write and publish stories.',
      link: '/posts/new',
    });
    res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'success', 'promoted'));
  } catch (err) {
    console.error('promoteToAuthor error:', err);
    res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'fail'));
  }
};

const approveAuthorRequest = promoteToAuthor;

const rejectAuthorRequest = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const back = req.get('Referrer') || '/admin/users';
  if (id === req.session.userId) {
    return res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'self'));
  }
  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!existing || existing.role === 'ADMIN') {
      return res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'fail'));
    }
    await prisma.user.update({
      where: { id },
      data: { role: 'USER', authorRequestStatus: 'REJECTED' }
    });
    await createNotification({
      userId: id,
      actorId: req.session.userId,
      type: 'SYSTEM',
      title: 'Writer Request Declined',
      message: 'Your request for Author writing access was declined by an Administrator.',
      link: '/posts/new',
    });
    res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'success', 'rejected_author'));
  } catch (err) {
    console.error('rejectAuthorRequest error:', err);
    res.redirect(buildAdminRedirectUrl(back, '/admin/users', 'error', 'fail'));
  }
};

const demoteToUser = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const back = req.get('Referrer') || '/admin/authors';
  if (id === req.session.userId) {
    return res.redirect(buildAdminRedirectUrl(back, '/admin/authors', 'error', 'self'));
  }
  try {
    await prisma.user.update({
      where: { id },
      data: { role: 'USER', authorRequestStatus: 'NONE' }
    });
    await createNotification({
      userId: id,
      actorId: req.session.userId,
      type: 'SYSTEM',
      title: 'Account role updated',
      message: 'Your account role has been changed to Reader (User).',
      link: `/profile/${id}`,
    });
    res.redirect(buildAdminRedirectUrl(back, '/admin/authors', 'success', 'demoted'));
  } catch (err) {
    console.error('demoteToUser error:', err);
    res.redirect(buildAdminRedirectUrl(back, '/admin/authors', 'error', 'fail'));
  }
};

const updateUserRole = async (req, res) => {
  const id = parseInt(req.params.id);
  const { role } = req.body;
  if (!['USER', 'AUTHOR'].includes(role)) {
    return res.redirect('/admin/users?error=invalid_role');
  }
  if (id === req.session.userId) {
    return res.redirect('/admin/users?error=self');
  }
  try {
    await prisma.user.update({
      where: { id },
      data: { role }
    });
    await createNotification({
      userId: id,
      actorId: req.session.userId,
      type: 'SYSTEM',
      title: `Role updated to ${role}`,
      message: `An administrator updated your account role to ${role}.`,
      link: `/profile/${id}`,
    });
    res.redirect('/admin/users?success=role_updated');
  } catch (err) {
    console.error('Error updating role:', err);
    res.redirect('/admin/users?error=fail');
  }
};

const banUser = async (req, res) => {
  const id = parseInt(req.params.id);
  const back = req.get('Referrer') || '/admin/users';
  if (id === req.session.userId) return res.redirect(back + (back.includes('?') ? '&' : '?') + 'error=self');
  const durationMonths = parseInt(req.body?.months || req.query?.months || 0);
  try {
    const user = await prisma.user.findUnique({ where: { id }, select: { username: true, isBanned: true, strikeCount: true } });
    if (!user) return res.redirect(back + (back.includes('?') ? '&' : '?') + 'error=fail');

    if (user.isBanned) {
      await prisma.user.update({
        where: { id },
        data: { isBanned: false, bannedUntil: null, banReason: null }
      });
      await logSecurityEvent({
        eventType: 'Access Restored',
        actionTaken: 'User Account Unlocked',
        sourceIp: getClientIp(req),
        targetUser: user.username || `User #${id}`,
        path: `/admin/users/${id}/ban`,
        severity: 'Medium',
        details: 'Admin unbanned user account'
      });
      return res.redirect(back + (back.includes('?') ? '&' : '?') + 'success=unbanned');
    } else {
      let bannedUntil = null;
      if (durationMonths > 0) {
        bannedUntil = new Date();
        bannedUntil.setDate(bannedUntil.getDate() + (durationMonths * 30));
      }
      let banReason = 'Permanent ban';
      if (durationMonths === 12) {
        banReason = 'Admin suspension for 1 year';
      } else if (durationMonths > 0) {
        banReason = `Admin suspension for ${durationMonths} month(s)`;
      }
      await prisma.user.update({
        where: { id },
        data: {
          isBanned: true,
          bannedUntil,
          banReason,
          strikeCount: (user.strikeCount || 0) + 1
        }
      });
      await logSecurityEvent({
        eventType: 'Account Banned',
        actionTaken: 'User Account Locked',
        sourceIp: getClientIp(req),
        targetUser: user.username || `User #${id}`,
        path: `/admin/users/${id}/ban`,
        severity: 'High',
        details: `${banReason} enforced by administrator`
      });
      return res.redirect(back + (back.includes('?') ? '&' : '?') + 'success=banned');
    }
  } catch (err) {
    console.error(err);
    res.redirect(back + (back.includes('?') ? '&' : '?') + 'error=fail');
  }
};

// ─── POSTS ───────────────────────────────────────────────────────────────────
const getPosts = async (req, res) => {
  try {
    const { search = '', sort = '' } = req.query;

    // Build orderBy from sort param
    const orderByMap = {
      newest:      { createdAt: 'desc' },
      oldest:      { createdAt: 'asc'  },
      id_desc:     { id: 'desc' },
      id_asc:      { id: 'asc'  },
      title_az:    { title: 'asc'  },
      title_za:    { title: 'desc' },
      author_az:   { author: { username: 'asc' } },
      author_za:   { author: { username: 'desc' } },
      category_az: { category: { name: 'asc' } },
      category_za: { category: { name: 'desc' } },
      status_az:   { status: 'asc' },
      status_za:   { status: 'desc' },
      views_desc:  { viewsCount: 'desc' },
      views_asc:   { viewsCount: 'asc' },
      views:       { viewsCount: 'desc' },
    };
    const orderBy = orderByMap[sort] || { createdAt: 'desc' };

    // Build where clause for search
    const where = search.trim()
      ? {
          OR: [
            { title:    { contains: search, mode: 'insensitive' } },
            { author:   { username: { contains: search, mode: 'insensitive' } } },
            { category: { name:     { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};

    const posts = await prisma.post.findMany({
      where,
      orderBy,
      include: {
        author:   { select: { username: true, isBanned: true, banReason: true } },
        category: true,
        _count:   { select: { comments: true } },
        reactions: { select: { type: true, count: true } },
        coffeeTips: { select: { amount: true } },
      },
    });

    const postsWithStats = posts.map(p => {
      const clapCount = (p.reactions || []).filter(r => r.type === 'LIKE').reduce((sum, r) => sum + (r.count || 1), 0);
      const repostCount = (p.reactions || []).filter(r => r.type === 'REPOST').length;
      const coffeeCount = (p.coffeeTips || []).reduce((sum, t) => sum + (t.amount || 1), 0);
      return {
        ...p,
        clapCount,
        repostCount,
        coffeeCount,
      };
    });

    res.render('admin/posts', {
      title: 'Manage Posts',
      posts: postsWithStats,
      currentPage: 'posts',
      search,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
};




// ─── COMMENTS ────────────────────────────────────────────────────────────────
const getComments = async (req, res) => {
  try {
    const { search = '', sort = '' } = req.query;

    const orderByMap = {
      newest:     { createdAt: 'desc' },
      oldest:     { createdAt: 'asc' },
      id_desc:    { id: 'desc' },
      id_asc:     { id: 'asc' },
      content_az: { content: 'asc' },
      content_za: { content: 'desc' },
      author_az:  { author: { username: 'asc' } },
      author_za:  { author: { username: 'desc' } },
    };
    const orderBy = orderByMap[sort] || { createdAt: 'desc' };

    const where = search.trim()
      ? {
          OR: [
            { content: { contains: search, mode: 'insensitive' } },
            { author:  { username: { contains: search, mode: 'insensitive' } } },
            { post:    { title:    { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};

    const comments = await prisma.comment.findMany({
      where,
      orderBy,
      include: {
        author: { select: { username: true } },
        post: { select: { id: true, title: true } },
      },
    });

    res.render('admin/comments', {
      title: 'Manage Comments',
      comments,
      currentPage: 'comments',
      search,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error('getComments error:', err);
    res.status(500).send('Server error');
  }
};

const deleteComment = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await prisma.comment.delete({ where: { id } });
    res.redirect('/admin/comments?success=deleted');
  } catch (err) {
    console.error(err);
    res.redirect('/admin/comments?error=fail');
  }
};

// ─── CATEGORIES ──────────────────────────────────────────────────────────────
const getCategories = async (req, res) => {
  try {
    const { search = '', sort = '' } = req.query;
    const orderByMap = {
      name_az:     { name: 'asc' },
      name_za:     { name: 'desc' },
      id_asc:      { id: 'asc' },
      id_desc:     { id: 'desc' },
      slug_az:     { slug: 'asc' },
      slug_za:     { slug: 'desc' },
      most_posts:  { posts: { _count: 'desc' } },
      least_posts: { posts: { _count: 'asc' } },
    };
    const orderBy = orderByMap[sort] || { id: 'asc' };

    const where = search.trim()
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};

    const categories = await prisma.category.findMany({
      where,
      orderBy,
      include: { _count: { select: { posts: true } } },
    });

    res.render('admin/categories', {
      title: 'Manage Categories',
      categories,
      currentPage: 'categories',
      search,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error('getCategories error:', err);
    res.status(500).send('Server error');
  }
};

const createCategory = async (req, res) => {
  const { name } = req.body;
  if (!name || !String(name).trim()) return res.redirect('/admin/categories?error=fail');
  const cleanName = String(name).trim();
  const slug = cleanName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  try {
    await prisma.category.create({ data: { name: cleanName, slug } });
    invalidateCategoriesCache();
    res.redirect('/admin/categories?success=created');
  } catch (err) {
    res.redirect('/admin/categories?error=exists');
  }
};

const updateCategory = async (req, res) => {
  const id = parseInt(req.params.id);
  const { name } = req.body;
  if (!name || !name.trim()) return res.redirect('/admin/categories?error=fail');
  const slug = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  try {
    await prisma.category.update({ where: { id }, data: { name: name.trim(), slug } });
    invalidateCategoriesCache();
    res.redirect('/admin/categories?success=updated');
  } catch (err) {
    res.redirect('/admin/categories?error=exists');
  }
};

const deleteCategory = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await prisma.category.delete({ where: { id } });
    invalidateCategoriesCache();
    res.redirect('/admin/categories?success=deleted');
  } catch (err) {
    res.redirect('/admin/categories?error=fail');
  }
};

// ─── TAGS ────────────────────────────────────────────────────────────────────
const getTags = async (req, res) => {
  try {
    const { search = '', sort = '' } = req.query;
    const orderByMap = {
      name_az:     { name: 'asc' },
      name_za:     { name: 'desc' },
      id_asc:      { id: 'asc' },
      id_desc:     { id: 'desc' },
      slug_az:     { slug: 'asc' },
      slug_za:     { slug: 'desc' },
      most_posts:  { posts: { _count: 'desc' } },
      least_posts: { posts: { _count: 'asc' } },
    };
    const orderBy = orderByMap[sort] || { id: 'asc' };

    const where = search.trim()
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};

    const tags = await prisma.tag.findMany({
      where,
      orderBy,
      include: { _count: { select: { posts: true } } },
    });

    res.render('admin/tags', {
      title: 'Manage Tags',
      tags,
      currentPage: 'tags',
      search,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error('getTags error:', err);
    res.status(500).send('Server error');
  }
};

const createTag = async (req, res) => {
  const { name } = req.body;
  const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  try {
    await prisma.tag.create({ data: { name: name.trim(), slug } });
    res.redirect('/admin/tags?success=created');
  } catch (err) {
    res.redirect('/admin/tags?error=exists');
  }
};

const updateTag = async (req, res) => {
  const id = parseInt(req.params.id);
  const { name } = req.body;
  if (!name || !name.trim()) return res.redirect('/admin/tags?error=fail');
  const slug = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  try {
    await prisma.tag.update({ where: { id }, data: { name: name.trim(), slug } });
    res.redirect('/admin/tags?success=updated');
  } catch (err) {
    res.redirect('/admin/tags?error=exists');
  }
};

const deleteTag = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await prisma.tag.delete({ where: { id } });
    res.redirect('/admin/tags?success=deleted');
  } catch (err) {
    res.redirect('/admin/tags?error=fail');
  }
};

// ─── SECURITY & FIREWALL ──────────────────────────────────────────────────────
const getSecurityLogs = async (req, res) => {
  try {
    const { search = '', severity = '', eventType = '', sort = '' } = req.query;

    const where = {
      ...(severity ? { severity } : {}),
      ...(eventType ? { eventType } : {}),
      ...(search.trim() ? {
        OR: [
          { sourceIp:    { contains: search, mode: 'insensitive' } },
          { targetUser:  { contains: search, mode: 'insensitive' } },
          { eventType:   { contains: search, mode: 'insensitive' } },
          { actionTaken: { contains: search, mode: 'insensitive' } },
          { path:        { contains: search, mode: 'insensitive' } },
          { details:     { contains: search, mode: 'insensitive' } },
        ]
      } : {})
    };

    const orderByMap = {
      newest:        { createdAt: 'desc' },
      oldest:        { createdAt: 'asc' },
      severity_desc: [{ severity: 'desc' }, { createdAt: 'desc' }],
      event_az:      { eventType: 'asc' },
      event_za:      { eventType: 'desc' },
      ip_az:         { sourceIp: 'asc' },
    };
    const orderBy = orderByMap[sort] || { createdAt: 'desc' };

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [logs, totalEvents, criticalCount, highCount, mediumCount, lowCount, blockedIps, failedLogins24h] = await Promise.all([
      prisma.securityLog.findMany({
        where,
        orderBy,
        take: 150,
      }),
      prisma.securityLog.count(),
      prisma.securityLog.count({ where: { severity: 'Critical' } }),
      prisma.securityLog.count({ where: { severity: 'High' } }),
      prisma.securityLog.count({ where: { severity: 'Medium' } }),
      prisma.securityLog.count({ where: { severity: 'Low' } }),
      prisma.blockedIp.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.securityLog.count({
        where: {
          eventType: { in: ['Failed Login', 'Suspicious Login', 'Unauthorized Access'] },
          createdAt: { gte: oneDayAgo }
        }
      })
    ]);

    const availableEventTypes = [
      'Unauthorized Access',
      'Key Rotation',
      'Suspicious Login',
      'Firewall Update',
      'Traffic Anomaly',
      'Transfer Completed',
      'Data Backup Completed',
      'Network Scanning',
      'Access Revoked',
      'System Maintenance',
      'Failed Login',
      'Malicious Payload',
      'Account Banned',
      'Access Restored',
      'User Login'
    ];

    res.render('admin/security', {
      title: 'Security Log',
      currentPage: 'security',
      logs,
      blockedIps,
      stats: {
        totalEvents,
        criticalThreats: criticalCount + highCount,
        criticalCount,
        highCount,
        mediumCount,
        lowCount,
        blockedCount: blockedIps.length,
        failedLogins24h,
      },
      search,
      severity,
      eventType,
      availableEventTypes,
      sort,
      query: req.query,
    });
  } catch (err) {
    console.error('getSecurityLogs error:', err);
    res.status(500).send('Server error loading security logs');
  }
};

const blockIpAction = async (req, res) => {
  const { ip, reason } = req.body;
  if (!ip || !ip.trim()) {
    return res.redirect('/admin/security?error=invalid_ip');
  }
  try {
    await blockIp(ip.trim(), reason?.trim() || 'Manual Admin Firewall Rule', req.session?.username || 'Admin');
    res.redirect('/admin/security?success=ip_blocked');
  } catch (err) {
    console.error('blockIpAction error:', err);
    res.redirect('/admin/security?error=fail');
  }
};

const unblockIpAction = async (req, res) => {
  const { ip } = req.body;
  if (!ip || !ip.trim()) {
    return res.redirect('/admin/security?error=invalid_ip');
  }
  try {
    await unblockIp(ip.trim());
    res.redirect('/admin/security?success=ip_unblocked');
  } catch (err) {
    console.error('unblockIpAction error:', err);
    res.redirect('/admin/security?error=fail');
  }
};

const clearSecurityLogs = async (req, res) => {
  try {
    await prisma.securityLog.deleteMany();
    await logSecurityEvent({
      eventType: 'System Maintenance',
      actionTaken: 'Audit Logs Purged',
      sourceIp: getClientIp(req),
      targetUser: req.session?.username || 'Admin',
      path: '/admin/security/clear-logs',
      severity: 'Low',
      details: 'Administrator manually purged security log history',
    });
    res.redirect('/admin/security?success=logs_cleared');
  } catch (err) {
    console.error('clearSecurityLogs error:', err);
    res.redirect('/admin/security?error=fail');
  }
};

const exportSecurityLogs = async (req, res) => {
  try {
    const logs = await prisma.securityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    const headers = ['ID', 'Timestamp', 'EventType', 'ActionTaken', 'SourceIP', 'TargetUser', 'Path', 'Severity', 'Details'];
    const rows = logs.map(l => [
      l.id,
      sanitizeCsvCell(l.createdAt.toISOString()),
      sanitizeCsvCell(l.eventType),
      sanitizeCsvCell(l.actionTaken),
      sanitizeCsvCell(l.sourceIp),
      sanitizeCsvCell(l.targetUser),
      sanitizeCsvCell(l.path),
      sanitizeCsvCell(l.severity),
      sanitizeCsvCell(l.details),
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="security-logs-${Date.now()}.csv"`);
    res.send(csvContent);
  } catch (err) {
    console.error('exportSecurityLogs error:', err);
    res.redirect('/admin/security?error=fail');
  }
};

// ── DONATIONS & COFFEE TIPS MANAGEMENT ─────────────────────────────────
const getDonations = async (req, res) => {
  try {
    const statusFilter = req.query.status || 'all';
    const search = req.query.search ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const where = {};
    if (statusFilter !== 'all') {
      where.status = statusFilter.toUpperCase();
    }

    if (search) {
      where.OR = [
        { transactionLast6: { contains: search, mode: 'insensitive' } },
        { senderName: { contains: search, mode: 'insensitive' } },
        { sender: { username: { contains: search, mode: 'insensitive' } } },
        { receiver: { username: { contains: search, mode: 'insensitive' } } },
        { post: { title: { contains: search, mode: 'insensitive' } } }
      ];
    }

    const [
      donations,
      filteredCount,
      totalCount,
      pendingCount,
      approvedCount,
      rejectedCount,
      sumApprovedMmk
    ] = await Promise.all([
      prisma.coffeeTip.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, username: true, email: true, avatarUrl: true } },
          receiver: { select: { id: true, username: true, email: true, avatarUrl: true, kbzPhone: true, wavePhone: true, ayaPhone: true } },
          post: { select: { id: true, title: true } }
        }
      }),
      prisma.coffeeTip.count({ where }),
      prisma.coffeeTip.count(),
      prisma.coffeeTip.count({ where: { status: 'PENDING' } }),
      prisma.coffeeTip.count({ where: { status: 'APPROVED' } }),
      prisma.coffeeTip.count({ where: { status: 'REJECTED' } }),
      prisma.coffeeTip.aggregate({
        where: { status: 'APPROVED' },
        _sum: { amountMmk: true }
      })
    ]);

    const totalPages = Math.ceil(filteredCount / limit) || 1;

    res.render('admin/donations', {
      title: 'Coffee & Donations Management',
      donations,
      filteredCount,
      totalCount,
      pendingCount,
      approvedCount,
      rejectedCount,
      totalApprovedMmk: sumApprovedMmk._sum.amountMmk || 0,
      currentStatus: statusFilter,
      searchQuery: search,
      page,
      totalPages,
      currentPage: 'donations',
      username: req.session.username,
      successMsg: req.query.success
        ? (req.query.success === 'approved'
          ? 'Donation approved! The gift is now credited to the author and both donor and author have been notified.'
          : 'Donation rejected and the donor has been notified.')
        : null
    });
  } catch (err) {
    console.error('getDonations error:', err);
    res.status(500).send('Server Error');
  }
};

const approveDonation = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.redirect('/admin/donations');

    const tip = await prisma.coffeeTip.update({
      where: { id },
      data: { status: 'APPROVED' }
    });

    await createNotification({
      userId: tip.receiverId,
      actorId: tip.senderId || req.session.userId,
      type: 'COFFEE_APPROVED',
      title: 'Coffee gift approved!',
      message: `${tip.senderName}'s ${(tip.amountMmk || 0).toLocaleString()} MMK coffee gift was approved by admin.`,
      link: tip.postId ? `/posts/${tip.postId}` : `/profile/${tip.receiverId}`,
      postId: tip.postId || null,
      allowSelf: true,
    });

    if (tip.senderId && tip.senderId !== tip.receiverId) {
      await createNotification({
        userId: tip.senderId,
        actorId: req.session.userId,
        type: 'COFFEE_APPROVED',
        title: 'Your coffee gift was approved',
        message: `Your ${(tip.amountMmk || 0).toLocaleString()} MMK coffee gift has been verified and approved.`,
        link: tip.postId ? `/posts/${tip.postId}` : `/profile/${tip.receiverId}`,
        postId: tip.postId || null,
      });
    }

    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.json({ success: true, message: 'Donation approved successfully.' });
    }
    res.redirect('/admin/donations?success=approved');
  } catch (err) {
    console.error('approveDonation error:', err);
    res.redirect('/admin/donations?error=fail');
  }
};

const rejectDonation = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.redirect('/admin/donations');

    const tip = await prisma.coffeeTip.update({
      where: { id },
      data: { status: 'REJECTED' }
    });

    if (tip.senderId) {
      await createNotification({
        userId: tip.senderId,
        actorId: req.session.userId,
        type: 'COFFEE_REJECTED',
        title: 'Coffee donation could not be verified',
        message: `Your ${(tip.amountMmk || 0).toLocaleString()} MMK donation receipt was rejected during admin review.`,
        link: tip.postId ? `/posts/${tip.postId}` : `/profile/${tip.receiverId}`,
        postId: tip.postId || null,
      });
    }

    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.json({ success: true, message: 'Donation rejected.' });
    }
    res.redirect('/admin/donations?success=rejected');
  } catch (err) {
    console.error('rejectDonation error:', err);
    res.redirect('/admin/donations?error=fail');
  }
};

// GET /admin/donations/receipt/:filename — Serve private donation receipt to admins only
const getDonationReceipt = (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^receipt-\d+-\d+\.(jpg|png|webp|gif)$/i.test(filename)) {
    return res.status(400).send('Invalid receipt filename.');
  }

  const privatePath = path.join(__dirname, '../storage/receipts', filename);
  if (fs.existsSync(privatePath)) {
    return res.sendFile(privatePath);
  }

  const legacyPath = path.join(__dirname, '../public/uploads/receipts', filename);
  if (fs.existsSync(legacyPath)) {
    return res.sendFile(legacyPath);
  }

  return res.status(404).send('Receipt not found.');
};

// ── DATABASE BACKUPS (AUTO 2x/DAY & CUSTOM) ────────────────────────────
const getBackups = async (req, res) => {
  try {
    const [schedule, backups] = await Promise.all([
      getOrCreateBackupSchedule(),
      prisma.databaseBackup.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const successMap = {
      created: 'Database backup created successfully.',
      schedule_updated: 'Auto-backup schedule updated (2x/day).',
      deleted: 'Backup deleted.',
    };
    const errorMap = {
      failed: 'Backup operation failed. Check server logs.',
      not_found: 'Backup file not found.',
    };

    res.render('admin/backups', {
      title: 'Database Backups',
      currentPage: 'backups',
      schedule,
      backups,
      tableGroups: BACKUP_TABLE_GROUPS,
      successMsg: successMap[req.query.success] || null,
      errorMsg: errorMap[req.query.error] || null,
    });
  } catch (err) {
    console.error('getBackups error:', err);
    res.redirect('/admin?error=backups');
  }
};

const createCustomBackupAction = async (req, res) => {
  try {
    const rawGroups = req.body.tableGroups;
    const tableGroups = Array.isArray(rawGroups)
      ? rawGroups
      : (rawGroups ? [rawGroups] : Object.keys(BACKUP_TABLE_GROUPS));
    const format = req.body.format || (req.body.compress === 'false' ? 'json' : 'json.gz');
    const label = req.body.label || null;

    const record = await createDatabaseBackup({
      type: 'CUSTOM',
      label,
      tableGroups,
      format,
      createdById: req.session.userId || null,
    });

    if (record.status !== 'SUCCESS') {
      return res.redirect('/admin/backups?error=failed');
    }
    return res.redirect('/admin/backups?success=created');
  } catch (err) {
    console.error('createCustomBackupAction error:', err);
    return res.redirect('/admin/backups?error=failed');
  }
};

const updateBackupScheduleAction = async (req, res) => {
  try {
    await updateBackupSchedule({
      enabled: req.body.enabled === 'on' || req.body.enabled === 'true',
      firstRunTime: req.body.firstRunTime,
      secondRunTime: req.body.secondRunTime,
      retentionCount: req.body.retentionCount,
    });
    return res.redirect('/admin/backups?success=schedule_updated');
  } catch (err) {
    console.error('updateBackupScheduleAction error:', err);
    return res.redirect('/admin/backups?error=failed');
  }
};

const downloadBackup = (req, res) => {
  const filePath = resolveBackupFilePath(req.params.filename);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.redirect('/admin/backups?error=not_found');
  }
  return res.download(filePath);
};

const deleteBackupAction = async (req, res) => {
  try {
    const ok = await deleteDatabaseBackup(req.params.id);
    if (!ok) return res.redirect('/admin/backups?error=not_found');
    return res.redirect('/admin/backups?success=deleted');
  } catch (err) {
    console.error('deleteBackupAction error:', err);
    return res.redirect('/admin/backups?error=failed');
  }
};

// ── DEDICATED ADMIN LOGIN ──────────────────────────────────────────────
const showAdminLogin = (req, res) => {
  if (req.session.userId && req.session.role === 'ADMIN') {
    return res.redirect('/admin');
  }
  return res.render('admin/login', {
    message: null,
    email: '',
  });
};

const adminLogin = async (req, res) => {
  const clientIp = getClientIp(req);
  const identifier = typeof req.body.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const rateLimit = checkLoginRateLimit(clientIp);
  if (rateLimit.isLocked) {
    return res.status(429).render('admin/login', {
      message: rateLimit.reason,
      email: identifier,
    });
  }

  if (!identifier || !password) {
    return res.status(400).render('admin/login', {
      message: 'Please enter both email/username and password.',
      email: identifier,
    });
  }

  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { username: identifier }],
      },
    });

    if (!user) {
      await recordFailedLogin(req, identifier);
      return res.status(401).render('admin/login', {
        message: 'Invalid administrator credentials.',
        email: identifier,
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await recordFailedLogin(req, user.username);
      return res.status(401).render('admin/login', {
        message: 'Invalid administrator credentials.',
        email: identifier,
      });
    }

    if (user.isBanned) {
      await logSecurityEvent({
        eventType: 'Unauthorized Access',
        actionTaken: 'Banned Admin Login Blocked',
        sourceIp: clientIp,
        targetUser: user.username,
        path: '/admin/login',
        severity: 'High',
        details: `Suspended account ${user.username} attempted admin login.`,
      });
      return res.status(403).render('admin/login', {
        message: 'Your account is suspended.',
        email: identifier,
      });
    }

    if (user.role !== 'ADMIN') {
      await logSecurityEvent({
        eventType: 'Unauthorized Access',
        actionTaken: 'Non-Admin Login Rejected (403)',
        sourceIp: clientIp,
        targetUser: user.username,
        path: '/admin/login',
        severity: 'High',
        details: `Non-admin user ${user.username} (${user.role}) attempted /admin/login.`,
      });
      return res.status(403).render('admin/login', {
        message: 'Access denied: Administrator privileges required.',
        email: identifier,
      });
    }

    resetLoginAttempts(clientIp);
    const rememberMe = ['1', 'true', 'on', 'yes'].includes(String(req.body.rememberMe || '').toLowerCase());

    req.session.regenerate((err) => {
      if (err) {
        console.error('Admin session regenerate error:', err);
        return res.status(500).render('admin/login', {
          message: 'Session initialization failed. Please try again.',
          email: identifier,
        });
      }

      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.role = user.role;
      req.session.status = true;
      req.session.cookie.maxAge = rememberMe
        ? 1000 * 60 * 60 * 24 * 30 // 30 days
        : 1000 * 60 * 60 * 24;     // 1 day

      req.session.save(() => res.redirect('/admin'));
    });
  } catch (err) {
    console.error('adminLogin error:', err);
    return res.status(500).render('admin/login', {
      message: 'An error occurred while signing in.',
      email: identifier,
    });
  }
};

export default {
  showAdminLogin, adminLogin,
  getDashboard,
  getVisitorLogsApi,
  getVisitorActivity,
  getUsers, getAuthors, promoteToAuthor, approveAuthorRequest, rejectAuthorRequest, demoteToUser, banUser, updateUserRole,
  getPosts,
  getDonations, approveDonation, rejectDonation, getDonationReceipt,
  getComments, deleteComment,
  getCategories, createCategory, updateCategory, deleteCategory,
  getTags, createTag, updateTag, deleteTag,
  getSecurityLogs, blockIpAction, unblockIpAction, clearSecurityLogs, exportSecurityLogs,
  getBackups, createCustomBackupAction, updateBackupScheduleAction, downloadBackup, deleteBackupAction,
};

