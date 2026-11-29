import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { validateAndFormatPhone } from "../lib/phoneHelper.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { z } from "zod";
import { checkLoginRateLimit, recordFailedLogin, resetLoginAttempts, getClientIp } from "../middleware/securityMiddleware.js";
import { logSecurityEvent } from "../services/securityService.js";
import { formatBanDuration } from "../lib/contentFilter.js";

// Secure memory store for password reset tokens: Map<token, { email: string, expiresAt: number }>
const passwordResetTokens = new Map();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const saveAvatarIfBase64 = (avatarData) => {
  if (!avatarData || typeof avatarData !== "string") return null;
  const trimmed = avatarData.trim();
  if (!trimmed.startsWith("data:image/")) {
    if (trimmed.startsWith("/uploads/") || /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }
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
    const returnTo = req.query.returnTo || "";
    if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")) {
        req.session.returnTo = returnTo;
    }
    res.render("auth/login", {
        message: null,
        returnTo
    });
}


// Zod validation schema for user registration
export const registerSchema = z.object({
    email: z
        .string({ message: "Please enter a valid email address." })
        .trim()
        .min(1, "Please enter a valid email address.")
        .email("Please enter a valid email address.")
        .toLowerCase(),
    password: z
        .string({ message: "Security requirement: Password must be at least 8 characters long." })
        .min(8, "Security requirement: Password must be at least 8 characters long."),
    phone: z
        .string({ message: "Please enter a valid phone number." })
        .trim()
        .min(7, "Please enter a valid phone number (e.g. 09791234567, +959989060065, or +66812345678).")
        .refine((val) => validateAndFormatPhone(val).isValid, {
            message: "Invalid phone number. Use a valid Myanmar number (MPT, ATOM, Ooredoo, Mytel) or international format (+country code).",
        }),
    avatarUrl: z.string().optional(),
    terms: z
        .string({ message: "You must accept the Terms & Content Policy to create an account." })
        .min(1, "You must accept the Terms & Content Policy to create an account.")
        .refine((val) => val === "accepted" || val === "on" || val === "true", {
            message: "You must accept the Terms & Content Policy to create an account.",
        }),
});

const register = async (req, res) => {
    const formData = {
        email: typeof req.body.email === "string" ? req.body.email.trim() : "",
        phone: typeof req.body.phone === "string" ? req.body.phone.trim() : "",
        avatarUrl: typeof req.body.avatarUrl === "string" ? req.body.avatarUrl : "",
        terms: req.body.terms || "",
    };
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
        const errorMessage = validation.error.issues[0]?.message || "Validation failed";
        return res.render("auth/register", { message: errorMessage, formData });
    }

    const { email, password, phone, avatarUrl } = validation.data;
    const phoneCheck = validateAndFormatPhone(phone);
    const normalizedPhone = phoneCheck.isValid ? phoneCheck.formatted : phone;

    try {
        const existEmail = await prisma.user.findUnique({ where: { email } });

        if (existEmail) {
            return res.render("auth/register", { message: "Email already exists", formData });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const savedAvatar = saveAvatarIfBase64(avatarUrl);

        await prisma.user.create({
            data: {
                username: email.split("@")[0],
                avatarUrl: savedAvatar || null,
                email,
                password: hashedPassword,
                phone: normalizedPhone || null
            }
        });
        res.redirect("/auth/login?registered=1");
    } catch (error) {
        console.error("Error during registration: ", error.message);
        return res.render("auth/register", {
            message: "An unexpected error occurred during registration. Please try again.",
            formData
        });
    }
}

// Zod validation schema for user login
export const loginSchema = z.object({
    email: z
        .string({ message: "Please enter your email or username." })
        .trim()
        .min(1, "Please enter your email or username."),
    password: z
        .string({ message: "Password is required." })
        .min(1, "Password is required."),
    terms: z
        .string({ message: "You must agree to the Terms & Content Policy to sign in." })
        .min(1, "You must agree to the Terms & Content Policy to sign in.")
        .refine((val) => val === "accepted" || val === "on" || val === "true", {
            message: "You must agree to the Terms & Content Policy to sign in.",
        }),
});

const login = async (req, res) => {
    const clientIp = getClientIp(req);
    const wantsJson = Boolean(req.xhr || (req.headers.accept && req.headers.accept.includes('application/json')));
    const returnTo = req.body.returnTo || req.query.returnTo || '';
    const formData = {
        email: typeof req.body.email === 'string' ? req.body.email.trim() : '',
        terms: req.body.terms || '',
    };

    // Rate-limit brute force protection
    const rateLimit = checkLoginRateLimit(clientIp);
    if (rateLimit.isLocked) {
        if (wantsJson) {
            return res.status(429).json({ success: false, message: rateLimit.reason });
        }
        return res.render('auth/login', { message: rateLimit.reason, returnTo, formData });
    }

    const validation = loginSchema.safeParse(req.body);
    if (!validation.success) {
        const errorMessage = validation.error.issues[0]?.message || "Validation failed";
        if (wantsJson) {
            return res.status(400).json({ success: false, message: errorMessage });
        }
        return res.render('auth/login', { message: errorMessage, returnTo, formData });
    }

    const { email, password } = validation.data;

    try {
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
            if (wantsJson) {
                return res.status(401).json({ success: false, message: "Account not found with provided credentials" });
            }
            return res.render('auth/login', { message: "Account not found with provided credentials", returnTo, formData });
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
                const banMsg = `Your account is suspended until ${untilStr}.${reasonStr}`;
                if (wantsJson) {
                    return res.status(403).json({ success: false, message: banMsg });
                }
                return res.render('auth/login', {
                    message: banMsg,
                    returnTo,
                    formData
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
                    if (wantsJson) {
                        return res.json({
                            success: true,
                            user: {
                                id: user.id,
                                username: user.username,
                                role: user.role
                            }
                        });
                    }

                    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
                        return res.redirect(returnTo);
                    }
                    // Redirect admins straight to the dashboard
                    if (user.role === 'ADMIN') {
                        return res.redirect('/admin');
                    }
                    res.redirect('/');
                });
            });

        } else {
            await recordFailedLogin(req, user.username);
            if (wantsJson) {
                return res.status(401).json({ success: false, message: 'Invalid password' });
            }
            return res.render('auth/login', { message: 'Invalid password', returnTo, formData });
        }
    } catch (error) {
        console.error("Error during login: ", error.message);
        if (wantsJson) {
            return res.status(500).json({ success: false, message: "An unexpected error occurred during sign-in." });
        }
        return res.render('auth/login', {
            message: "An unexpected error occurred during sign-in. Please try again.",
            returnTo,
            formData
        });
    }
}
const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error("Session destroy error:", err);
        }
        res.clearCookie("connect.sid");
        res.redirect("/");
    });
};


const showForgetPassword = (req, res) => {
    res.render("auth/forget-password", { message: null })// to ui

}

// POST /auth/forget-password
const forgetPassword = async (req, res) => {
    const { email } = req.body;
    const cleanEmail = email ? email.trim().toLowerCase() : "";
    if (!cleanEmail) {
        return res.render("auth/forget-password", { message: "Please provide a valid email address." });
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (user) {
        // Generate secure 32-byte cryptographic token
        const resetToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = Date.now() + 15 * 60 * 1000; // 15-minute expiry
        passwordResetTokens.set(resetToken, { email: user.email, expiresAt });

        await logSecurityEvent({
            eventType: "Password Reset Requested",
            actionTaken: "Token Issued",
            sourceIp: getClientIp(req),
            targetUser: user.username,
            path: "/auth/forget-password",
            severity: "Medium",
            details: "Password reset token generated (valid for 15 minutes)",
        });

        // Safely pass token to view
        return res.render("auth/change-password", {
            email: user.email,
            token: resetToken,
            isSelfService: false,
            message: null
        });
    }

    // Generic response to mitigate user enumeration attacks
    res.render("auth/forget-password", {
        message: "If an account exists with that email, a password reset link has been issued."
    });
};

const showChangePassword = async (req, res) => {
    const token = req.query.token || "";

    if (req.session.userId) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { email: true }
        });
        if (user) {
            return res.render("auth/change-password", {
                email: user.email,
                token: "",
                isSelfService: true,
                message: null
            });
        }
    }

    // Unauthenticated reset: verify token
    if (!token) {
        return res.redirect("/auth/forget-password");
    }
    const record = passwordResetTokens.get(token);
    if (!record || Date.now() > record.expiresAt) {
        return res.render("auth/forget-password", {
            message: "Password reset link is invalid or has expired. Please request a new one."
        });
    }

    res.render("auth/change-password", {
        email: record.email,
        token,
        isSelfService: false,
        message: null
    });
};

const changePassword = async (req, res) => {
    let { email, token, currentPassword, password, confirmPassword } = req.body;
    const clientIp = getClientIp(req);
    const isSelfService = !!req.session.userId;

    if (isSelfService) {
        const user = await prisma.user.findUnique({
            where: { id: req.session.userId }
        });

        if (!user) {
            return res.redirect("/auth/login");
        }

        email = user.email;

        if (!currentPassword) {
            return res.render("auth/change-password", {
                email,
                token: "",
                isSelfService: true,
                message: "Current password is required to change your password."
            });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            await recordFailedLogin(req, user.username);
            return res.render("auth/change-password", {
                email,
                token: "",
                isSelfService: true,
                message: "Current password does not match our records."
            });
        }
    } else {
        // Token-based password reset
        if (!token) {
            return res.render("auth/forget-password", {
                message: "Missing reset token. Please request a new password reset."
            });
        }

        const record = passwordResetTokens.get(token);
        if (!record || Date.now() > record.expiresAt || (email && record.email !== email.trim().toLowerCase())) {
            return res.render("auth/forget-password", {
                message: "Password reset link is invalid or has expired."
            });
        }

        email = record.email;
    }

    if (!password || password.length < 8) {
        return res.render("auth/change-password", {
            email,
            token: token || "",
            isSelfService,
            message: "New password must be at least 8 characters long."
        });
    }

    if (password !== confirmPassword) {
        return res.render("auth/change-password", {
            email,
            token: token || "",
            isSelfService,
            message: "Passwords do not match."
        });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
        where: { email },
        data: { password: hashedPassword }
    });

    if (token) {
        passwordResetTokens.delete(token); // Single-use consumption
    }

    await logSecurityEvent({
        eventType: "Password Changed",
        actionTaken: isSelfService ? "Self-Service Password Updated" : "Token Reset Completed",
        sourceIp: clientIp,
        targetUser: email,
        path: "/auth/change-password",
        severity: "Low",
        details: "User password updated securely.",
    });

    res.redirect("/auth/login");
};

// ── OAuth callback: called after Google / Facebook success ────────────────────
const oauthCallback = (req, res) => {
  const user = req.user;
  if (!user) {
    return res.redirect("/auth/login?error=google_failed");
  }
  const returnTo = req.session.returnTo || "";
  // Regenerate session to prevent Session Fixation on OAuth login
  req.session.regenerate((err) => {
    if (err) console.error("OAuth session regeneration error:", err);
    req.session.userId   = user.id;
    req.session.username = user.username;
    req.session.role     = user.role;
    req.session.status   = true;
    req.session.save(() => {
      if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")) {
        return res.redirect(returnTo);
      }
      if (user.role === "ADMIN") return res.redirect("/admin");
      res.redirect("/");
    });
  });
};

export default { showRegister, showLogin, register, login, logout, showForgetPassword, forgetPassword, showChangePassword, changePassword, oauthCallback };