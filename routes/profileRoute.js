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

// POST /profile/upgrade-author - Upgrade user to Author role
router.post("/upgrade-author", auth, async (req, res) => {
  try {
    const prisma = (await import("../lib/prisma.js")).default;
    await prisma.user.update({
      where: { id: req.session.userId },
      data: { role: 'AUTHOR' }
    });
    req.session.role = 'AUTHOR';
    res.redirect('/posts/new');
  } catch (err) {
    console.error(err);
    res.redirect('/');
  }
});

// GET /profile/:id - View public profile
router.get("/:id", profileController.showProfile);

export default router;
