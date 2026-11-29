import express from "express";
import auth from "../middleware/authMiddleware.js";
import notificationController from "../controller/notificationController.js";

const router = express.Router();

router.get("/", auth, notificationController.listNotificationsPage);
router.get("/api", auth, notificationController.getNotificationsApi);
router.post("/read-all", auth, notificationController.markAllAsRead);
router.post("/:id/read", auth, notificationController.markAsRead);
router.post("/:id/delete", auth, notificationController.deleteNotification);

export default router;

