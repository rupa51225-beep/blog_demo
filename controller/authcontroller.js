import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { checkLoginRateLimit, recordFailedLogin, resetLoginAttempts, getClientIp } from "../middleware/securityMiddleware.js";
import { logSecurityEvent } from "../services/securityService.js";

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
    // Disallow SVG or executable formats to prevent Stored XSS
    if (!["jpg", "png", "webp", "gif"].includes(ext)) {
      return null;
    }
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


import { formatBanDuration } from "../lib/contentFilter.js";

const register = async (req, res) => {
    const { email, password, phone, avatarUrl, terms } = req.body;
    if (!terms) {
        return res.render('auth/register', { message: "You must accept the Terms & Content Policy to create an account." });
    }
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    if (!cleanEmail || !cleanEmail.includes('@')) {
        return res.render('auth/register', { message: "Please enter a valid email address." });
    }
    if (!password || password.length < 8) {
        return res.render('auth/register', { message: "Security requirement: Password must be at least 8 characters long." });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    try {
        const existEmail = await prisma.user.findUnique({ where: { email: cleanEmail } });

        if (existEmail) {
            return res.render('auth/register', { message: "Email already exists" });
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
    const { email, password, terms } = req.body;
    const clientIp = getClientIp(req);

    // Rate-limit brute force protection
    const rateLimit = checkLoginRateLimit(clientIp);
    if (rateLimit.isLocked) {
        return res.render('auth/login', { message: rateLimit.reason });
    }

    if (!terms) {
        return res.render('auth/login', { message: "You must agree to the Terms & Content Policy to sign in." });
    }

    // Allow login by email or username
    const user = await prisma.user.findFirst({
        where: {
            OR: [
                { email },
                { username: email }
            ]
        }
    });

    if (!user) {
        await recordFailedLogin(req, email);
        return res.render('auth/login', { message: "Account not found with provided credentials" });
    }

    if (user.isBanned) {
        // Check if ban has expired
        if (user.bannedUntil && new Date() >= new Date(user.bannedUntil)) {
            await prisma.user.update({
                where: { id: user.id },
                data: { isBanned: false, bannedUntil: null, banReason: null }
            });
            user.isBanned = false;
        } else {
            await logSecurityEvent({
                eventType: 'Suspicious Login',
                actionTaken: 'Banned Account Blocked',
                sourceIp: clientIp,
                targetUser: user.username,
                path: '/auth/login',
                severity: 'High',
                details: `Banned user (${user.username}) attempted login while under suspension`,
            });
            const untilStr = formatBanDuration(user.bannedUntil);
            const reasonStr = user.banReason ? ` Reason: ${user.banReason}` : "";
            return res.render('auth/login', {
                message: `Your account is suspended until ${untilStr}.${reasonStr}`
            });
        }
    }

    if (user && (await bcrypt.compare(password, user.password))) {
        resetLoginAttempts(clientIp);

        await logSecurityEvent({
            eventType: 'User Login',
            actionTaken: 'Session Created',
            sourceIp: clientIp,
            targetUser: user.username,
            path: '/auth/login',
            severity: 'Low',
            details: `${user.role} user logged in successfully`,
        });

        // Regenerate session to prevent Session Fixation attacks
        req.session.regenerate((err) => {
            if (err) console.error("Session regeneration error:", err);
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
        });

    } else {
        await recordFailedLogin(req, user.username);
        return res.render('auth/login', { message: 'Invalid password' });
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