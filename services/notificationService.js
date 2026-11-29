import prisma from "../lib/prisma.js";

/**
 * Create a single notification for a recipient user.
 * Skips self-notifications (unless allowSelf is true) and avoids duplicating unread LIKE notifications.
 */
export async function createNotification({
  userId,
  actorId = null,
  type,
  title,
  message,
  link = null,
  postId = null,
  allowSelf = false,
}) {
  try {
    if (!userId || !type || !title || !message) return null;
    if (!allowSelf && actorId && Number(actorId) === Number(userId)) {
      return null;
    }

    // Deduplicate unread clap/like notifications from the same actor on the same post
    if (type === "LIKE" && actorId && postId) {
      const existingUnread = await prisma.notification.findFirst({
        where: {
          userId: Number(userId),
          actorId: Number(actorId),
          postId: Number(postId),
          type: "LIKE",
          isRead: false,
        },
      });
      if (existingUnread) {
        return await prisma.notification.update({
          where: { id: existingUnread.id },
          data: { message, createdAt: new Date() },
        });
      }
    }

    return await prisma.notification.create({
      data: {
        userId: Number(userId),
        actorId: actorId ? Number(actorId) : null,
        type,
        title,
        message,
        link,
        postId: postId ? Number(postId) : null,
      },
    });
  } catch (err) {
    console.error("createNotification error:", err.message);
    return null;
  }
}

/**
 * Notify all followers of an author when a new story is published.
 */
export async function notifyFollowersOfPost({ authorId, authorName, postId, postTitle }) {
  try {
    if (!authorId || !postId) return;
    const followers = await prisma.follow.findMany({
      where: { followingId: Number(authorId) },
      select: { followerId: true },
    });
    if (!followers || followers.length === 0) return;

    const cleanTitle = (postTitle || "a new story").slice(0, 80);
    const data = followers
      .filter((f) => f.followerId !== Number(authorId))
      .map((f) => ({
        userId: f.followerId,
        actorId: Number(authorId),
        type: "NEW_POST",
        title: "New story published",
        message: `${authorName || "An author you follow"} published "${cleanTitle}"`,
        link: `/posts/${postId}`,
        postId: Number(postId),
      }));

    if (data.length > 0) {
      await prisma.notification.createMany({ data });
    }
  } catch (err) {
    console.error("notifyFollowersOfPost error:", err.message);
  }
}

/**
 * Notify all admins (e.g. when a new coffee donation slip requires verification).
 */
export async function notifyAdmins({ actorId = null, type, title, message, link = "/admin/donations", postId = null }) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    if (!admins || admins.length === 0) return;

    const data = admins
      .filter((a) => !actorId || a.id !== Number(actorId))
      .map((a) => ({
        userId: a.id,
        actorId: actorId ? Number(actorId) : null,
        type,
        title,
        message,
        link,
        postId: postId ? Number(postId) : null,
      }));

    if (data.length > 0) {
      await prisma.notification.createMany({ data });
    }
  } catch (err) {
    console.error("notifyAdmins error:", err.message);
  }
}

/**
 * Fetch unread notification count for a user.
 */
export async function getUnreadNotificationCount(userId) {
  if (!userId) return 0;
  try {
    return await prisma.notification.count({
      where: { userId: Number(userId), isRead: false },
    });
  } catch (err) {
    console.error("getUnreadNotificationCount error:", err.message);
    return 0;
  }
}

/**
 * Fetch notifications for a user with actor info.
 */
export async function getNotificationsForUser(userId, { limit = 20, unreadOnly = false } = {}) {
  if (!userId) return [];
  try {
    return await prisma.notification.findMany({
      where: {
        userId: Number(userId),
        ...(unreadOnly ? { isRead: false } : {}),
      },
      include: {
        actor: {
          select: { id: true, username: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  } catch (err) {
    console.error("getNotificationsForUser error:", err.message);
    return [];
  }
}

