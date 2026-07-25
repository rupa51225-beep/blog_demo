import express from "express";
import authController from "../controller/authcontroller.js";

const router = express.Router();
// prefix -> auth/
router.get("/register", authController.showRegister);
router.get("/login", authController.showLogin);
router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/logout", authController.logout);
router.get("/forget-password", authController.showForgetPassword);
router.post("/forget-password", authController.forgetPassword);
router.get("/change-password", authController.showChangePassword);
router.post("/change-password", authController.changePassword);

export default router;