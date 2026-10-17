import express from "express";
import passport from "../lib/passport.js";
import authController from "../controller/authcontroller.js";

const router = express.Router();

// ── Standard auth ──────────────────────────────────────────────────────────────
router.get("/register", authController.showRegister);
router.get("/login",    authController.showLogin);
router.post("/register", authController.register);
router.post("/login",    authController.login);
router.get("/logout",    authController.logout);
router.get("/forget-password",  authController.showForgetPassword);
router.post("/forget-password", authController.forgetPassword);
router.get("/change-password",  authController.showChangePassword);
router.post("/change-password", authController.changePassword);

// ── Real Google OAuth (Calls real Google API and shows account chooser) ────────
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account", // Displays Google's real "Choose an account" picker screen
  })
);

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: "/auth/login?error=google_failed",
    session: false,
  }),
  authController.oauthCallback
);

// ── Real Facebook OAuth (Calls real Meta / Facebook dialog API) ────────────────
router.get(
  "/facebook",
  passport.authenticate("facebook", {
    scope: ["email", "public_profile"],
  })
);

router.get(
  "/facebook/callback",
  passport.authenticate("facebook", {
    failureRedirect: "/auth/login?error=facebook_failed",
    session: false,
  }),
  authController.oauthCallback
);

export default router;