import "dotenv/config";
import express from "express";
import session from "express-session";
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
app.use(
  session({
    secret: process.env.SESSION_SECRET || "default_session_secret",
    resave: false, //not save every request (save when data is modified)
    saveUninitialized: false, //not save session if not modified
    cookie: {
      secure: false, //set to true if using HTTPS
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24, //1day
    },
  }),
);

// middleware to set userId, username, and globalCategories in res.locals for use in views
app.use(async (req, res, next) => {
  res.locals.userId = req.session.userId; //important session key
  res.locals.username = req.session.username; //important session key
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
import postController from "./controller/postController.js";

// Routes
app.get("/", postController.getHomePage);
app.get("/articles", postController.listArticles);

app.use("/auth", authRoutes);
app.use("/posts", postRoutes);
app.use("/profile", profileRoutes);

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
app.listen(PORT, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
});
