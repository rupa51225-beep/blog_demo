import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const saveAvatarIfBase64 = (avatarData) => {
  if (!avatarData || typeof avatarData !== "string") return null;
  const trimmed = avatarData.trim();
  if (!trimmed.startsWith("data:image/")) return trimmed || null;
  try {
    const matches = trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) return null;
    let ext = matches[1].toLowerCase();
    if (ext === "jpeg") ext = "jpg";
    if (ext === "svg+xml") ext = "svg";
    const buffer = Buffer.from(matches[2], "base64");
    const uploadsDir = path.join(__dirname, "../public/uploads");
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const fileName = `avatar-${Date.now()}-${Math.floor(Math.random() * 100000)}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
    return `/uploads/${fileName}`;
  } catch (err) {
    console.error("Error saving avatar:", err);
    return null;
  }
};

// GET /auth/register - Show registration page
const showRegister = (req, res) => {
    res.render("auth/register", { message: null });
}
// get login
const showLogin = (req, res) => {
    res.render("auth/login", { message: null })
}


const register = async (req, res) => {
    const { email, password, phone, avatarUrl } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    try {
        const existEmail = await prisma.user.findUnique({ where: { email } })

        if (existEmail) {
            return res.render('auth/register', { message: "Email already existe" })
        }

        const savedAvatar = saveAvatarIfBase64(avatarUrl);

        await prisma.user.create({
            data: {
                username: email.split("@")[0],
                avatarUrl: savedAvatar || null,
                email,
                password: hashedPassword,
                phone
            }
        });
        res.redirect("/auth/login")
    } catch (error) {
        console.log("Error during registration: ", error.message)
    }
}

const login = async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        return res.render('auth/login', { message: "email not found" })
    }
    if (user.isBanned) {
        return res.render('auth/login', { message: "Your account has been banned. Please contact support." });
    }
    if (user && (await bcrypt.compare(password, user.password))) {
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.role = user.role;
        req.session.status = true;
        req.session.save(() => {
            // Redirect admins straight to the dashboard
            if (user.role === 'ADMIN') {
                return res.redirect('/admin');
            }
            res.redirect('/');
        });

    } else {
        return res.render('auth/login', { message: 'Invalid password' })
    }
}
const logout = (req, res) => {
    req.session.destroy();
    res.redirect("/")

}


const showForgetPassword = (req, res) => {
    res.render("auth/forget-password", { message: null })// to ui

}

// post 
const forgetPassword = async (req, res) => {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
        // send email
        res.render('auth/change-password', { email, message: null })
    } else {
        res.render("auth/forget-password", { message: "Email is not found " })
    }
}
const showChangePassword = async (req, res) => {
    let email = req.query.email || req.body?.email || "";
    if (!email && req.session.userId) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { email: true }
        });
        if (user) {
            email = user.email;
        }
    }
    res.render("auth/change-password", { email, message: null });
};

const changePassword = async (req, res) => {
    let { email, password, confirmPassword } = req.body;
    if (!email && req.session.userId) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { email: true }
        });
        if (user) {
            email = user.email;
        }
    }

    if (!email) {
        return res.render("auth/change-password", { email: "", message: "User email not found. Please log in or request a password reset." });
    }

    if (password !== confirmPassword) {
        return res.render("auth/change-password", { email, message: "Passwords do not match" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
        where: { email },
        data: { password: hashedPassword }
    });
    res.redirect("/auth/login");
};

// ── OAuth callback: called after Google / Facebook success ────────────────────
const oauthCallback = (req, res) => {
  const user = req.user;
  if (!user) {
    return res.redirect("/auth/login?error=oauth_failed");
  }
  req.session.userId   = user.id;
  req.session.username = user.username;
  req.session.role     = user.role;
  req.session.status   = true;
  req.session.save(() => {
    if (user.role === "ADMIN") return res.redirect("/admin");
    res.redirect("/");
  });
};

export default { showRegister, showLogin, register, login, logout, showForgetPassword, forgetPassword, showChangePassword, changePassword, oauthCallback };