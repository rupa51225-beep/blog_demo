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
app.use("/auth", authRoutes);
app.use("/posts", postRoutes);
app.use("/profile", profileRoutes);

app.get("/", async (req, res) => {
  try {
    const POSTS_PER_PAGE = 6;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * POSTS_PER_PAGE;
    const searchQuery = req.query.search ? req.query.search.trim() : "";
    const categoryId = req.query.category ? parseInt(req.query.category) : null;
    const tagId = req.query.tag ? parseInt(req.query.tag) : null;
    const sort = req.query.sort || "latest"; // 'latest', 'popular', 'discussed'

    const whereCondition = {};
    if (searchQuery) {
      whereCondition.OR = [
        { title: { contains: searchQuery, mode: 'insensitive' } },
        { content: { contains: searchQuery, mode: 'insensitive' } },
      ];
    }
    if (categoryId && !isNaN(categoryId)) {
      whereCondition.categoryId = categoryId;
    }
    if (tagId && !isNaN(tagId)) {
      whereCondition.tags = { some: { id: tagId } };
    }

    let orderBy = { createdAt: "desc" };
    if (sort === "popular") {
      orderBy = { viewsCount: "desc" };
    } else if (sort === "discussed") {
      orderBy = { comments: { _count: "desc" } };
    }

    const currentUserId = req.session.userId;

    const [posts, totalPosts, categories, selectedCategoryObj, selectedTagObj, userBookmarks] = await Promise.all([
      prisma.post.findMany({
        where: whereCondition,
        include: {
          author: true,
          category: true,
          tags: true,
          _count: {
            select: { comments: true, reactions: true },
          },
        },
        orderBy,
        skip,
        take: POSTS_PER_PAGE,
      }),
      prisma.post.count({ where: whereCondition }),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
      categoryId && !isNaN(categoryId)
        ? prisma.category.findUnique({ where: { id: categoryId } })
        : Promise.resolve(null),
      tagId && !isNaN(tagId)
        ? prisma.tag.findUnique({ where: { id: tagId } })
        : Promise.resolve(null),
      currentUserId
        ? prisma.bookmark.findMany({
            where: { userId: currentUserId },
            select: { postId: true },
          })
        : Promise.resolve([]),
    ]);

    const bookmarkedPostIds = new Set(userBookmarks.map((b) => b.postId));

    // Calculate reading time for each post
    const postsWithDetails = posts.map((post) => ({
      ...post,
      readingTime: Math.max(1, Math.ceil(post.content.trim().split(/\s+/).length / 200)),
      isBookmarked: bookmarkedPostIds.has(post.id),
    }));

    const totalPages = Math.ceil(totalPosts / POSTS_PER_PAGE);

    res.render("index", {
      title: "Home",
      posts: postsWithDetails,
      categories,
      selectedCategory: categoryId,
      selectedCategoryObj,
      selectedTag: tagId,
      selectedTagObj,
      sortOption: sort,
      currentPage: page,
      totalPages,
      totalPosts,
      searchQuery,
    });
  } catch (error) {
    console.error("Error fetching home posts:", error);
    res.status(500).send("An error occurred while fetching posts");
  }
});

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
