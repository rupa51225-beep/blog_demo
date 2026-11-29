import express from "express";
import profileController from "../controller/profileController.js";
import auth from "../middleware/authMiddleware.js";

const router = express.Router();

// GET /profile - Root profile route: redirect to own profile or edit profile
router.get("/", auth, (req, res) => {
  if (req.session.userId) {
    return res.redirect(`/profile/${req.session.userId}`);
  }
  res.redirect("/auth/login");
});

// GET /profile/edit - Show Edit Profile page
router.get("/edit", auth, profileController.showEditProfile);

// POST /profile/edit - Submit Edit Profile form
router.post("/edit", auth, profileController.updateProfile);

// POST /profile/coffee-preference - Quick update for coffee preference & payment details
router.post("/coffee-preference", auth, profileController.updateCoffeePreference);

// POST /profile/upgrade-author - Request Admin approval to become an Author
router.post("/upgrade-author", auth, async (req, res) => {
  try {
    const prisma = (await import("../lib/prisma.js")).default;
    const { logSecurityEvent } = await import("../services/securityService.js");
    const { getClientIp } = await import("../middleware/securityMiddleware.js");
    const { createNotification } = await import("../services/notificationService.js");

    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { id: true, username: true, role: true, isBanned: true, authorRequestStatus: true }
    });

    if (!user || user.isBanned) {
      return res.status(403).send("Account suspended or invalid.");
    }

    // Already an Author or Admin
    if (user.role === 'AUTHOR' || user.role === 'ADMIN') {
      return res.redirect('/posts/new');
    }

    // Avoid duplicate notifications if already pending
    const wasPending = user.authorRequestStatus === 'PENDING';

    if (!wasPending) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          authorRequestStatus: 'PENDING',
          authorRequestedAt: new Date(),
        }
      });

      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN', isBanned: false },
        select: { id: true }
      });

      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin.id,
            actorId: user.id,
            type: 'SYSTEM',
            title: 'New Writer Access Request',
            message: `${user.username} requested permission to become an Author and write posts.`,
            link: '/admin/users?filter=pending',
          })
        )
      );

      await logSecurityEvent({
        eventType: "Author Request",
        actionTaken: "Pending Admin Approval",
        sourceIp: getClientIp(req),
        targetUser: user.username,
        path: "/profile/upgrade-author",
        severity: "Low",
        details: "User requested Author publishing privileges (pending admin approval)",
      });
    }

    res.redirect('/posts/new?requested=1');
  } catch (err) {
    console.error(err);
    res.redirect('/');
  }
});

// GET /profile/:id - View public profile
router.get("/:id", profileController.showProfile);

export default router;
