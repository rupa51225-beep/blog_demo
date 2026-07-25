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
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false, //not save every request (save when data is modified)
    saveUninitialized: false, //not save session if not modified
    cookie: {
      secure: false, //set to true if using HTTPS
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24, //1day
    },
  }),
);

// middleware to set userId in res.locals for use in views

app.use((req, res, next) => {
  res.locals.userId = req.session.userId; //important session key
  res.locals.username = req.session.username; //important session key
  //   res.locals.status = res.session.status; //important session key
  next();
});

import authRoutes from "./routes/authRoute.js"
import postRoutes from "./routes/postRoute.js"
app.use("/auth", authRoutes)
app.use("/posts", postRoutes)



app.get("/", async (_req, res) => {
  try {
    const posts = await prisma.post.findMany({
      include: {
        author: true,
      },
    });
    console.log("posts", posts);
    // return res.send("running");

    res.render("index", { title: "Home", posts });
  } catch (error) {
    console.log(error);
    res.status(500).send("An error occured while fetching posts");
  }
});

app.get('/profile/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        username: true,
        _count: {
          select: {
            posts: true
          }
        }
      }
    })
    if (!user) {
      return res.status(404).send("User not found");
    }
    const posts = await prisma.post.findMany({
      where: {
        authorId: user.id,

      },
      include: {
        author: true,
      }
    });
    console.log('user', user);
    res.render("posts/profile", { title: `${user.username}'s Profile`, user, posts })
  } catch (error) {
    console.error(error)
    res.status(500).send("An error occured while fetching the profile")
  }
})
const PORT = process.env.PORT || 3500;
const HOST = process.env.HOST || "localhost";
app.listen(PORT, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
});
