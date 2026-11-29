import express from "express";
import prisma from "../lib/prisma.js";
import postController from "../controller/postController.js";

const router = express.Router();

// Home & Articles
router.get("/", postController.getHomePage);
router.get("/articles", postController.listArticles);

// Lightweight status API for client-side polling
router.get("/api/me/status", async (req, res) => {
  if (!req.session.userId) {
    return res.json({ loggedIn: false, role: null });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.session.userId },
      select: { role: true, authorRequestStatus: true },
    });
    if (!user) return res.json({ loggedIn: false, role: null });
    return res.json({
      loggedIn: true,
      role: user.role,
      authorRequestStatus: user.authorRequestStatus,
    });
  } catch (e) {
    return res.json({ loggedIn: false, role: null });
  }
});

// Contact Us
router.get("/contact", (req, res) => {
  res.render("contact", {
    title: "Contact Us",
    submitted: req.query.submitted === "true",
  });
});

router.post("/contact", (req, res) => {
  const { fullName, email, subject, message } = req.body;
  console.log("Contact form submission:", { fullName, email, subject, message });
  res.redirect("/contact?submitted=true");
});

// Terms of Service & Privacy Policy
router.get("/terms", (req, res) => {
  res.render("legal/terms-policy", {
    title: "Terms & Content Policy",
    activeTab: req.query.tab === "policy" ? "policy" : "terms",
  });
});

router.get("/privacy", (req, res) => {
  res.render("legal/terms-policy", {
    title: "Privacy Policy",
    activeTab: "policy",
  });
});

router.get("/terms-and-policy", (req, res) => {
  res.render("legal/terms-policy", {
    title: "Terms of Service & Privacy Policy",
    activeTab: req.query.tab === "policy" ? "policy" : "terms",
  });
});

export default router;
