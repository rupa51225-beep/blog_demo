import prisma from "../lib/prisma.js";
import {
  getNotificationsForUser,
  getUnreadNotificationCount,
} from "../services/notificationService.js";

const wantsJson = (req) =>
  Boolean(req.xhr || (req.headers.accept && req.headers.accept.includes("application/json")));

/**
 * GET /notifications - Render the full Notifications page.
 */
const listNotificationsPage = async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.redirect("/auth/login");

  const filter = req.query.filter === "unread" ? "unread" : "all";
  const [notifications, unreadCount] = await Promise.all([
    getNotificationsForUser(userId, { limit: 60, unreadOnly: filter === "unread" }),
    getUnreadNotificationCount(userId),
  ]);

  res.render("notifications/index", {
    title: "Notifications",
    notifications,
    unreadCount,
    filter,
  });
};

/**
 * GET /notifications/api - Return recent notifications and unread count as JSON.
 */
const getNotificationsApi = async (req, res) => {
  const userId = req.session.userId;
  if (!userId) return res.status(401).json({ success: false, message: "Unauthorized" });

  const unreadCount = await getUnreadNotificationCount(userId);
  if (req.query.countOnly === "1") {
    return res.json({ success: true, unreadCount });
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit) || 15, 1), 50);
  const notifications = await getNotificationsForUser(userId, { limit });
  return res.json({ success: true, notifications, unreadCount });
};

/**
 * POST /notifications/:id/read - Mark a single notification as read.
 */
const markAsRead = async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return wantsJson(req)
      ? res.status(401).json({ success: false, message: "Unauthorized" })
      : res.redirect("/auth/login");
  }

  const id = parseInt(req.params.id);
  if (!isNaN(id)) {
    await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  if (wantsJson(req)) {
    const unreadCount = await getUnreadNotificationCount(userId);
    return res.json({ success: true, unreadCount });
  }
  return res.redirect("/notifications");
};

/**
 * POST /notifications/read-all - Mark all notifications for the current user as read.
 */
const markAllAsRead = async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return wantsJson(req)
      ? res.status(401).json({ success: false, message: "Unauthorized" })
      : res.redirect("/auth/login");
  }

  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  if (wantsJson(req)) {
    return res.json({ success: true, unreadCount: 0 });
  }
  return res.redirect("/notifications");
};

/**
 * POST /notifications/:id/delete - Delete a single notification owned by the current user.
 */
const deleteNotification = async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return wantsJson(req)
      ? res.status(401).json({ success: false, message: "Unauthorized" })
      : res.redirect("/auth/login");
  }

  const id = parseInt(req.params.id);
  if (!isNaN(id)) {
    await prisma.notification.deleteMany({
      where: { id, userId },
    });
  }

  if (wantsJson(req)) {
    const unreadCount = await getUnreadNotificationCount(userId);
    return res.json({ success: true, unreadCount });
  }
  return res.redirect("/notifications");
};

export default {
  listNotificationsPage,
  getNotificationsApi,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};

