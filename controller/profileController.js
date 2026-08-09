import prisma from "../lib/prisma.js";

// GET /profile/:id - View profile
const showProfile = async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    if (isNaN(userId)) {
      return res.status(400).send("Invalid user ID");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        _count: {
          select: {
            posts: true,
            comments: true,
            followers: true,
            following: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).send("User not found");
    }

    const posts = await prisma.post.findMany({
      where: { authorId: user.id },
      include: {
        author: true,
        category: true,
        _count: {
          select: { comments: true, reactions: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const followersRows = await prisma.follow.findMany({
      where: { followingId: user.id },
      include: {
        follower: {
          select: { id: true, username: true, email: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const followingRows = await prisma.follow.findMany({
      where: { followerId: user.id },
      include: {
        following: {
          select: { id: true, username: true, email: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const followers = followersRows.map(r => r.follower).filter(Boolean);
    const following = followingRows.map(r => r.following).filter(Boolean);

    const isOwnProfile = req.session.userId === user.id;

    let bookmarkedPosts = [];
    if (isOwnProfile) {
      const bookmarks = await prisma.bookmark.findMany({
        where: { userId: user.id },
        include: {
          post: {
            include: {
              author: true,
              category: true,
              tags: true,
              _count: {
                select: { comments: true, reactions: true },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
      bookmarkedPosts = bookmarks.map((b) => b.post).filter(Boolean);
    }

    res.render("posts/profile", {
      title: `${user.username}'s Profile`,
      user,
      posts,
      followers,
      following,
      bookmarkedPosts,
      isOwnProfile,
    });
  } catch (error) {
    console.error("Error in showProfile:", error);
    res.status(500).send("An error occurred while fetching the profile");
  }
};

// GET /profile/edit - Show edit profile form
const showEditProfile = async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) {
      return res.redirect("/auth/login");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
      },
    });

    if (!user) {
      return res.status(404).send("User not found");
    }

    res.render("profile/edit", {
      title: "Edit Profile Settings",
      user,
      message: null,
      successMessage: null,
    });
  } catch (error) {
    console.error("Error in showEditProfile:", error);
    res.status(500).send("An error occurred while loading profile settings");
  }
};

// POST /profile/edit - Update profile info
const updateProfile = async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) {
      return res.redirect("/auth/login");
    }

    const { username, email, phone } = req.body;

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!currentUser) {
      return res.status(404).send("User not found");
    }

    // Input validation
    if (!username || !username.trim()) {
      return res.render("profile/edit", {
        title: "Edit Profile Settings",
        user: { id: userId, username: username || "", email: email || "", phone: phone || "" },
        message: "Username cannot be empty.",
        successMessage: null,
      });
    }

    if (!email || !email.trim()) {
      return res.render("profile/edit", {
        title: "Edit Profile Settings",
        user: { id: userId, username: username.trim(), email: email || "", phone: phone || "" },
        message: "Email cannot be empty.",
        successMessage: null,
      });
    }

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone ? phone.trim() : null;

    // Check email uniqueness if email changed
    if (trimmedEmail !== currentUser.email) {
      const existingUserWithEmail = await prisma.user.findUnique({
        where: { email: trimmedEmail },
      });
      if (existingUserWithEmail) {
        return res.render("profile/edit", {
          title: "Edit Profile Settings",
          user: { id: userId, username: trimmedUsername, email: trimmedEmail, phone: trimmedPhone },
          message: "Email is already taken by another account.",
          successMessage: null,
        });
      }
    }

    // Update user in database
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        username: trimmedUsername,
        email: trimmedEmail,
        phone: trimmedPhone,
      },
    });

    // Update session data so header and application reflect the change
    req.session.username = updatedUser.username;

    res.redirect("/profile/" + userId);
  } catch (error) {
    console.error("Error in updateProfile:", error);
    res.render("profile/edit", {
      title: "Edit Profile Settings",
      user: { id: req.session.userId, username: req.body.username, email: req.body.email, phone: req.body.phone },
      message: "An error occurred while updating your profile.",
      successMessage: null,
    });
  }
};

export default {
  showProfile,
  showEditProfile,
  updateProfile,
};
