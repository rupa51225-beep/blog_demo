import "dotenv/config";
import express from "express";
import session from "express-session";
import passport from "./lib/passport.js";
import prisma from "./lib/prisma.js";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

// middleware
app.set("view engine", "ejs");
app.disable("view cache");
app.set("views", path.join(__dirname, "views"));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use(express.static(path.join(__dirname, "public")));

import helmet from "helmet";

// Security HTTP headers
app.use(
  helmet({
    contentSecurityPolicy: false, // Allows CDN icons, fonts, and EJS inline styles
    crossOriginEmbedderPolicy: false,
  })
);

// Security & Firewall Middleware (WAF, IP blocklist, attack detection)
import { firewallMiddleware } from "./middleware/securityMiddleware.js";
import { seedInitialSecurityLogsIfEmpty } from "./services/securityService.js";
app.use(firewallMiddleware);

app.use(
  session({
    secret: process.env.SESSION_SECRET || "default_session_secret",
    resave: false, //not save every request (save when data is modified)
    saveUninitialized: false, //not save session if not modified
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax", // Protects against Cross-Site Request Forgery (CSRF)
      maxAge: 1000 * 60 * 60 * 24, // 1 day
    },
  }),
);

// ── Passport (OAuth) ────────────────────────────────────────────────────────
app.use(passport.initialize());
app.use(passport.session());

// middleware to set userId, username, and globalCategories in res.locals for use in views
app.use(async (req, res, next) => {
  res.locals.userId = req.session.userId;
  res.locals.username = req.session.username;
  res.locals.role = req.session.role || 'USER';
  res.locals.query = req.query; // expose query string to all views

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
    } catch (e) {}
  }

  try {
    res.locals.globalCategories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  } catch (err) {
    res.locals.globalCategories = [];
  }
  next();
});

import authRoutes from "./routes/authRoute.js";
import postRoutes from "./routes/postRoute.js";
import profileRoutes from "./routes/profileRoute.js";
import adminRoutes from "./routes/adminRoute.js";
import postController from "./controller/postController.js";
import visitorLogger from "./middleware/visitorLogger.js";

// Visitor logging (before all routes)
app.use(visitorLogger);

// Routes
app.get("/", postController.getHomePage);
app.get("/articles", postController.listArticles);

app.use("/auth", authRoutes);
app.use("/posts", postRoutes);
app.use("/profile", profileRoutes);
app.use("/admin", adminRoutes);

// Contact Us GET route
app.get("/contact", (req, res) => {
  res.render("contact", {
    title: "Contact Us",
    submitted: req.query.submitted === "true",
  });
});

// Contact Us POST route
app.post("/contact", (req, res) => {
  const { fullName, email, subject, message } = req.body;
  console.log("Contact form submission:", { fullName, email, subject, message });
  res.redirect("/contact?submitted=true");
});



const PORT = process.env.PORT || 3500;
const HOST = process.env.HOST || "localhost";

import { publishScheduledPosts } from "./lib/scheduler.js";

// ── Auto-publish scheduler ──────────────────────────────────────────────────
// Run immediately on startup, then every 30 seconds
publishScheduledPosts();
setInterval(publishScheduledPosts, 30 * 1000);
// ────────────────────────────────────────────────────────────────────────────

// ── Seed sample security logs if empty ──────────────────────────────────────
seedInitialSecurityLogsIfEmpty();

app.listen(PORT, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
});
