import prisma from '../lib/prisma.js';

// GET /admin — Dashboard overview
const getDashboard = async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalUsers,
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
      prisma.user.count(),
      prisma.post.count(),
      prisma.comment.count(),
      prisma.category.count(),
      prisma.tag.count(),
      prisma.user.findMany({
        orderBy: { id: 'desc' },
        take: 5,
        select: { id: true, username: true, email: true, role: true, avatarUrl: true },
      }),
      prisma.post.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { author: { select: { username: true } }, category: true },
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

// ─── USERS ───────────────────────────────────────────────────────────────────
const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'USER' },
      orderBy: { id: 'asc' },
      include: {
        _count: { select: { posts: true, comments: true } },
      },
    });
    res.render('admin/users', { title: 'Manage Users', users, currentPage: 'users' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
};

const banUser = async (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.session.userId) return res.redirect('/admin/users?error=self');
  try {
    const user = await prisma.user.findUnique({ where: { id }, select: { isBanned: true } });
    if (!user) return res.redirect('/admin/users?error=fail');
    await prisma.user.update({ where: { id }, data: { isBanned: !user.isBanned } });
    res.redirect(`/admin/users?success=${user.isBanned ? 'unbanned' : 'banned'}`);
  } catch (err) {
    console.error(err);
    res.redirect('/admin/users?error=fail');
  }
};

// ─── POSTS ───────────────────────────────────────────────────────────────────
const getPosts = async (req, res) => {
  try {
    const { search = '', sort = 'newest' } = req.query;

    // Build orderBy from sort param
    const orderByMap = {
      newest:   { createdAt: 'desc' },
      oldest:   { createdAt: 'asc'  },
      id_desc:  { id: 'desc' },
      id_asc:   { id: 'asc'  },
      title_az: { title: 'asc'  },
      title_za: { title: 'desc' },
      views:    { viewsCount: 'desc' },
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
        author:   { select: { username: true } },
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
    const comments = await prisma.comment.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { username: true } },
        post: { select: { id: true, title: true } },
      },
    });
    res.render('admin/comments', { title: 'Manage Comments', comments, currentPage: 'comments' });
  } catch (err) {
    console.error(err);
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
    const { search = '', sort = 'name_az' } = req.query;
    const orderByMap = {
      name_az:   { name: 'asc' },
      name_za:   { name: 'desc' },
      id_asc:    { id: 'asc' },
      id_desc:   { id: 'desc' },
      most_posts: undefined, // handled manually after fetch
    };
    const orderBy = orderByMap[sort] || { name: 'asc' };

    const where = search.trim()
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};

    let categories = await prisma.category.findMany({
      where,
      orderBy: sort === 'most_posts' ? { name: 'asc' } : orderBy,
      include: { _count: { select: { posts: true } } },
    });

    if (sort === 'most_posts') {
      categories = categories.sort((a, b) => b._count.posts - a._count.posts);
    }

    res.render('admin/categories', {
      title: 'Manage Categories', categories, currentPage: 'categories',
      search, sort, query: req.query,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
};

const createCategory = async (req, res) => {
  const { name } = req.body;
  const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  try {
    await prisma.category.create({ data: { name: name.trim(), slug } });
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
    res.redirect('/admin/categories?success=updated');
  } catch (err) {
    res.redirect('/admin/categories?error=exists');
  }
};

const deleteCategory = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await prisma.category.delete({ where: { id } });
    res.redirect('/admin/categories?success=deleted');
  } catch (err) {
    res.redirect('/admin/categories?error=fail');
  }
};

// ─── TAGS ────────────────────────────────────────────────────────────────────
const getTags = async (req, res) => {
  try {
    const { search = '', sort = 'name_az' } = req.query;
    const orderByMap = {
      name_az:   { name: 'asc' },
      name_za:   { name: 'desc' },
      id_asc:    { id: 'asc' },
      id_desc:   { id: 'desc' },
      most_posts: undefined,
    };
    const orderBy = orderByMap[sort] || { name: 'asc' };

    const where = search.trim()
      ? { name: { contains: search, mode: 'insensitive' } }
      : {};

    let tags = await prisma.tag.findMany({
      where,
      orderBy: sort === 'most_posts' ? { name: 'asc' } : orderBy,
      include: { _count: { select: { posts: true } } },
    });

    if (sort === 'most_posts') {
      tags = tags.sort((a, b) => b._count.posts - a._count.posts);
    }

    res.render('admin/tags', {
      title: 'Manage Tags', tags, currentPage: 'tags',
      search, sort, query: req.query,
    });
  } catch (err) {
    console.error(err);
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

export default {
  getDashboard,
  getVisitorLogsApi,
  getUsers, banUser,
  getPosts,
  getComments, deleteComment,
  getCategories, createCategory, updateCategory, deleteCategory,
  getTags, createTag, updateTag, deleteTag,
};

