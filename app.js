import "dotenv/config";
import crypto from "crypto";
import express from "express";
import session from "express-session";
import passport from "./lib/passport.js";
import PrismaSessionStore from "./lib/prismaSessionStore.js";
import { getPhoneInfo } from "./lib/phoneHelper.js";
import prisma from "./lib/prisma.js";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.set("trust proxy", 1);

// middleware
app.set("view engine", "ejs");
app.disable("view cache");
app.set("views", path.join(__dirname, "views"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.use(express.static(path.join(__dirname, "public")));

import helmet from "helmet";

// Security HTTP headers with configured Content Security Policy (CSP)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdn.quilljs.com"],
        scriptSrcAttr: ["'unsafe-inline'"],
        workerSrc: ["'self'", "blob:", "https://cdn.jsdelivr.net"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdn.quilljs.com", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'", "blob:", "https://cdn.jsdelivr.net", "https://tessdata.projectnaptha.com"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Security & Firewall Middleware (WAF, IP blocklist, attack detection)
import { firewallMiddleware } from "./middleware/securityMiddleware.js";
import { seedInitialSecurityLogsIfEmpty } from "./services/securityService.js";
app.use(firewallMiddleware);

const sessionSecret = process.env.SESSION_SECRET || (() => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("FATAL: SESSION_SECRET environment variable must be set in production.");
  }
  // Stable dev secret so "Remember me" cookies remain valid across local server restarts
  return crypto.createHash("sha256").update(process.env.DATABASE_URL || __dirname).digest("hex");
})();

app.use(
  session({
    store: new PrismaSessionStore(),
    secret: sessionSecret,
    resave: false, //not save every request (save when data is modified)
    saveUninitialized: false, //not save session if not modified
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax", // Protects against Cross-Site Request Forgery (CSRF)
      maxAge: 1000 * 60 * 60 * 24, // 1 day default (30 days when Remember me is checked)
    },
  }),
);

// ── Passport (OAuth) ────────────────────────────────────────────────────────
app.use(passport.initialize());
app.use(passport.session());

// ── CSRF Defense-in-Depth (Same-Origin check on state-changing requests) ────
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  const referer = req.get("referer");

  const allowedHosts = new Set();
  for (const raw of [req.get("host"), req.get("x-forwarded-host")]) {
    if (!raw) continue;
    for (const part of raw.split(",")) {
      const trimmed = part.trim().toLowerCase();
      if (trimmed) allowedHosts.add(trimmed);
    }
  }
  if (allowedHosts.size === 0) return next();

  const normalizeLocalHost = (h) => {
    if (process.env.NODE_ENV === "production") return h;
    return h
      .replace(/^127\.0\.0\.1(?=:|$)/, "localhost")
      .replace(/^\[::1\](?=:|$)/, "localhost");
  };

  const normalizedAllowed = new Set([...allowedHosts].map(normalizeLocalHost));

  const matchesHost = (urlStr) => {
    try {
      const parsedHost = normalizeLocalHost(new URL(urlStr).host.toLowerCase());
      return normalizedAllowed.has(parsedHost);
    } catch {
      return false;
    }
  };

  if (origin && origin !== "null" && !matchesHost(origin)) {
    return res.status(403).send("Forbidden: Cross-origin request blocked.");
  }
  if ((!origin || origin === "null") && referer && !matchesHost(referer)) {
    return res.status(403).send("Forbidden: Cross-origin referer blocked.");
  }
  return next();
});

// middleware to set userId, username, and globalCategories in res.locals for use in views
app.use(async (req, res, next) => {
  res.locals.userId = req.session.userId;
  res.locals.username = req.session.username;
  res.locals.role = req.session.role || 'USER';
  res.locals.query = req.query; // expose query string to all views
  res.locals.formatName = (name, fallback = '') => {
    const str = String(name || '').trim();
    if (!str) return fallback;
    return str.replace(/\b\w/g, (c) => c.toUpperCase());
  };
  res.locals.getPhoneInfo = getPhoneInfo;

  // Helper for admin sortable table header with up/down arrows (3-state cycle: Sort -> Reverse -> Normal)
  res.locals.sortTh = (label, ascKey, descKey, currentSort, currentSearch, defaultDir = 'asc') => {
    const activeSort = (currentSort !== undefined && currentSort !== null) 
      ? currentSort 
      : (req.query.sort || '');
    const activeSearch = (currentSearch !== undefined && currentSearch !== null) 
      ? currentSearch 
      : (req.query.search || '');
    const isAsc = activeSort === ascKey;
    const isDesc = activeSort === descKey;

    // 3-state cycle:
    // If defaultDir is 'desc': neutral -> descKey -> ascKey -> normal ('')
    // If defaultDir is 'asc':  neutral -> ascKey -> descKey -> normal ('')
    let nextSort = '';
    if (defaultDir === 'desc') {
      if (!isAsc && !isDesc) {
        nextSort = descKey;
      } else if (isDesc) {
        nextSort = ascKey;
      } else {
        nextSort = ''; // reset back to normal
      }
    } else {
      if (!isAsc && !isDesc) {
        nextSort = ascKey;
      } else if (isAsc) {
        nextSort = descKey;
      } else {
        nextSort = ''; // reset back to normal
      }
    }

    const params = new URLSearchParams();
    if (nextSort) {
      params.set('sort', nextSort);
    }
    if (activeSearch && String(activeSearch).trim()) {
      params.set('search', String(activeSearch).trim());
    }

    const qs = params.toString();
    const url = qs ? `?${qs}` : req.baseUrl + (req.path || '');

    const activeClass = isAsc ? 'active active-asc' : (isDesc ? 'active active-desc' : '');
    const title = isAsc 
      ? `Sorted ascending. Click to sort descending.` 
      : (isDesc ? `Sorted descending. Click to reset to normal.` : `Click to sort by ${label}.`);

    let arrowHtml = '';
    if (isAsc) {
      arrowHtml = '<i class="bi bi-arrow-up adm-sort-arrow active-asc"></i>';
    } else if (isDesc) {
      arrowHtml = '<i class="bi bi-arrow-down adm-sort-arrow active-desc"></i>';
    } else {
      arrowHtml = '<i class="bi bi-arrow-down-up adm-sort-arrow neutral"></i>';
    }

    return `<th class="adm-th-sortable">
      <a href="${url}" class="adm-th-sort-link ${activeClass}" title="${title}">
        <span>${label}</span>
        ${arrowHtml}
      </a>
    </th>`;
  };

  res.locals.unreadNotificationsCount = 0;

  if (req.session.userId) {
    try {
      const liveUser = await prisma.user.findUnique({
        where: { id: req.session.userId },
        select: { role: true, isBanned: true, bannedUntil: true, banReason: true },
      });
      if (liveUser) {
        // Auto-unban if ban period has expired
        if (liveUser.isBanned && liveUser.bannedUntil && new Date() >= new Date(liveUser.bannedUntil)) {
          await prisma.user.update({
            where: { id: req.session.userId },
            data: { isBanned: false, bannedUntil: null, banReason: null },
          });
          liveUser.isBanned = false;
        }
        req.session.role = liveUser.role;
        res.locals.role = liveUser.role;
        res.locals.isBanned = liveUser.isBanned;
        res.locals.bannedUntil = liveUser.bannedUntil;
        res.locals.banReason = liveUser.banReason;
      }
      res.locals.unreadNotificationsCount = await getUnreadNotificationCount(req.session.userId);
    } catch (e) {}
  }

  try {
    res.locals.globalCategories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  } catch (err) {
    res.locals.globalCategories = [];
  }
  next();
});

import publicRoutes from "./routes/publicRoute.js";
import authRoutes from "./routes/authRoute.js";
import postRoutes from "./routes/postRoute.js";
import profileRoutes from "./routes/profileRoute.js";
import adminRoutes from "./routes/adminRoute.js";
import adminAuthRoutes from "./routes/adminAuthRoute.js";
import notificationRoutes from "./routes/notificationRoute.js";
import isAdmin from "./middleware/adminMiddleware.js";
import { getUnreadNotificationCount } from "./services/notificationService.js";
import visitorLogger from "./middleware/visitorLogger.js";

// ── Public / User / Author Routes ───────────────────────────────────────────
// Visitor logging applies only to non-admin routes
app.use((req, res, next) => {
  if (req.path.startsWith("/admin")) return next();
  return visitorLogger(req, res, next);
});

app.use("/", publicRoutes);
app.use("/auth", authRoutes);
app.use("/posts", postRoutes);
app.use("/profile", profileRoutes);
app.use("/notifications", notificationRoutes);

// ── Isolated Admin Routes (Strictly protected + no-store cache headers) ───────
app.use(
  "/admin",
  (req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  },
  adminAuthRoutes,
  isAdmin,
  adminRoutes
);



const PORT = process.env.PORT || 3500;
const HOST = process.env.HOST || "localhost";

import { publishScheduledPosts, runAutoBackupCheck } from "./lib/scheduler.js";

// ── Auto-publish scheduler ──────────────────────────────────────────────────
// Run immediately on startup, then every 30 seconds
publishScheduledPosts();
setInterval(publishScheduledPosts, 30 * 1000);

// ── Database auto-backup scheduler (2x/day) ─────────────────────────────────
runAutoBackupCheck();
setInterval(runAutoBackupCheck, 60 * 1000);
// ────────────────────────────────────────────────────────────────────────────

// ── Seed sample security logs if empty ──────────────────────────────────────
seedInitialSecurityLogsIfEmpty();

app.listen(PORT, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
});
