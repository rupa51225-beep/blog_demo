import prisma from "../lib/prisma.js";
import { publishScheduledPosts } from "../lib/scheduler.js";
import { enrichPost } from "../lib/postHelper.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const saveImageIfBase64 = (imageData, prefix = "avatar") => {
  if (!imageData || typeof imageData !== "string") return null;
  const trimmed = imageData.trim();
  if (!trimmed.startsWith("data:image/")) {
    if (trimmed.startsWith("/uploads/") || /^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  try {
    const matches = trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;

    let ext = matches[1].toLowerCase();
    if (ext === "jpeg") ext = "jpg";
    // Disallow SVG or executable formats to prevent Stored XSS
    if (!["jpg", "png", "webp", "gif"].includes(ext)) {
      return null;
    }
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, "base64");

    const uploadsDir = path.join(__dirname, "../public/uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const fileName = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}.${ext}`;
    const filePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(filePath, buffer);

    return `/uploads/${fileName}`;
  } catch (err) {
    console.error(`Error saving ${prefix}:`, err);
    return null;
  }
};
const saveAvatarIfBase64 = (data) => saveImageIfBase64(data, "avatar");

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
        avatarUrl: true,
        email: true,
        phone: true,
        role: true,
        isBanned: true,
        bannedUntil: true,
        banReason: true,
        bio: true,
        acceptCoffee: true,
        buyMeACoffeeUrl: true,
        kbzQrUrl: true,
        kbzAccountName: true,
        kbzPhone: true,
        waveAccountName: true,
        wavePhone: true,
        ayaAccountName: true,
        ayaPhone: true,
        otherPayments: true,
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

    await publishScheduledPosts();
    const currentUserId = req.session.userId;
    const isOwnProfile = currentUserId === user.id;

    // Aggregate total coffees and MMK for author (approved only)
    const allTips = await prisma.coffeeTip.findMany({
      where: { receiverId: user.id, status: 'APPROVED' },
      select: { amount: true, amountMmk: true },
    });
    const totalReceivedCoffees = allTips.length;
    // The money amount only the author owner can see
    const totalReceivedMmk = isOwnProfile ? allTips.reduce((sum, t) => sum + (t.amountMmk || 0), 0) : null;

    // Only the author can see WHO sent him and WHAT sent him (all payment records: Approved, Pending, Rejected)
    let receivedTips = [];
    let sentTips = [];
    if (isOwnProfile) {
      [receivedTips, sentTips] = await Promise.all([
        prisma.coffeeTip.findMany({
          where: { receiverId: user.id },
          include: {
            sender: { select: { id: true, username: true, avatarUrl: true } },
            post: { select: { id: true, title: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
        prisma.coffeeTip.findMany({
          where: { senderId: user.id },
          include: {
            receiver: { select: { id: true, username: true, avatarUrl: true } },
            post: { select: { id: true, title: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);
    }

    // Bookmarks of current viewer
    const userBookmarks = currentUserId
      ? await prisma.bookmark.findMany({
          where: { userId: currentUserId },
          select: { postId: true },
        })
      : [];
    const bookmarkedPostIds = new Set(userBookmarks.map((b) => b.postId));

    const postIncludeQuery = {
      author: true,
      category: true,
      tags: true,
      reactions: {
        select: { id: true, type: true, count: true, authorId: true },
      },
      coffeeTips: {
        select: { id: true, amount: true, senderId: true },
      },
      _count: {
        select: { comments: true },
      },
    };

    const posts = await prisma.post.findMany({
      where: {
        authorId: user.id,
        ...(!isOwnProfile ? { status: "PUBLISHED" } : {}),
      },
      include: postIncludeQuery,
      orderBy: { createdAt: "desc" },
    });

    const postsWithCounts = posts.map((p) => enrichPost(p, currentUserId, bookmarkedPostIds));

    const followersRows = await prisma.follow.findMany({
      where: { followingId: user.id },
      include: {
        follower: {
          select: { id: true, username: true, avatarUrl: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const followingRows = await prisma.follow.findMany({
      where: { followerId: user.id },
      include: {
        following: {
          select: { id: true, username: true, avatarUrl: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const followers = followersRows.map((r) => r.follower).filter(Boolean);
    const following = followingRows.map((r) => r.following).filter(Boolean);

    // Fetch posts reposted by this user (Reaction type REPOST)
    const repostReactions = await prisma.reaction.findMany({
      where: {
        authorId: user.id,
        type: "REPOST",
        post: { status: "PUBLISHED" },
      },
      include: {
        post: {
          include: postIncludeQuery,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const repostedPosts = repostReactions
      .map((r) => {
        if (!r.post) return null;
        const enriched = enrichPost(r.post, currentUserId, bookmarkedPostIds);
        return {
          ...enriched,
          repostNote: r.note || null,
          repostId: r.id,
        };
      })
      .filter(Boolean);

    let bookmarkedPosts = [];
    if (isOwnProfile) {
      const bookmarks = await prisma.bookmark.findMany({
        where: { userId: user.id },
        include: {
          post: {
            include: postIncludeQuery,
          },
        },
        orderBy: { createdAt: "desc" },
      });
      bookmarkedPosts = bookmarks
        .map((b) => {
          if (!b.post) return null;
          return enrichPost(b.post, currentUserId, bookmarkedPostIds);
        })
        .filter(Boolean);
    }

    let viewerDonations = [];
    if (currentUserId && currentUserId !== user.id) {
      viewerDonations = await prisma.coffeeTip.findMany({
        where: { senderId: currentUserId, receiverId: user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      });
    }

    res.render("posts/profile", {
      title: `${user.username}'s Profile`,
      user,
      posts: postsWithCounts,
      repostedPosts,
      followers,
      following,
      bookmarkedPosts,
      isOwnProfile,
      totalReceivedCoffees,
      totalReceivedMmk,
      receivedTips,
      sentTips,
      viewerDonations,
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
        avatarUrl: true,
        email: true,
        bio: true,
        acceptCoffee: true,
        buyMeACoffeeUrl: true,
        kbzQrUrl: true,
        kbzAccountName: true,
        kbzPhone: true,
        waveAccountName: true,
        wavePhone: true,
        ayaAccountName: true,
        ayaPhone: true,
        otherPayments: true,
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

    const {
      username,
      email,
      phone,
      avatarUrl,
      bio,
      acceptCoffee,
      buyMeACoffeeUrl,
      kbzQrUrl,
      kbzAccountName,
      kbzPhone,
      waveAccountName,
      wavePhone,
      ayaAccountName,
      ayaPhone
    } = req.body;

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
        user: { id: userId, username: username || "", avatarUrl: currentUser.avatarUrl, email: email || "", phone: phone || "", bio, acceptCoffee: currentUser.acceptCoffee, buyMeACoffeeUrl, kbzQrUrl: currentUser.kbzQrUrl, kbzAccountName, kbzPhone, waveAccountName, wavePhone, ayaAccountName, ayaPhone },
        message: "Username cannot be empty.",
        successMessage: null,
      });
    }

    if (!email || !email.trim()) {
      return res.render("profile/edit", {
        title: "Edit Profile Settings",
        user: { id: userId, username: username.trim(), avatarUrl: currentUser.avatarUrl, email: email || "", phone: phone || "", bio, acceptCoffee: currentUser.acceptCoffee, buyMeACoffeeUrl, kbzQrUrl: currentUser.kbzQrUrl, kbzAccountName, kbzPhone, waveAccountName, wavePhone, ayaAccountName, ayaPhone },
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
          user: { id: userId, username: trimmedUsername, avatarUrl: currentUser.avatarUrl, email: trimmedEmail, phone: trimmedPhone, bio, acceptCoffee: currentUser.acceptCoffee, buyMeACoffeeUrl, kbzQrUrl: currentUser.kbzQrUrl, kbzAccountName, kbzPhone, waveAccountName, wavePhone, ayaAccountName, ayaPhone },
          message: "Email is already taken by another account.",
          successMessage: null,
        });
      }
    }

    let savedAvatar = currentUser.avatarUrl;
    if (avatarUrl && avatarUrl.trim()) {
      savedAvatar = saveAvatarIfBase64(avatarUrl);
    } else if (avatarUrl === "") {
      savedAvatar = null;
    }

    let savedKbzQr = currentUser.kbzQrUrl;
    if (kbzQrUrl && kbzQrUrl.trim()) {
      savedKbzQr = saveImageIfBase64(kbzQrUrl, "kbzqr");
    } else if (kbzQrUrl === "") {
      savedKbzQr = null;
    }

    const isCoffeeAccepted = acceptCoffee === 'true' || acceptCoffee === 'on' || acceptCoffee === 'yes' || acceptCoffee === true;

    const trimmedCoffeeUrl = buyMeACoffeeUrl ? buyMeACoffeeUrl.trim() : null;
    const safeCoffeeUrl = trimmedCoffeeUrl && /^https?:\/\//i.test(trimmedCoffeeUrl) ? trimmedCoffeeUrl : null;

    // Update user in database
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        username: trimmedUsername,
        avatarUrl: savedAvatar,
        email: trimmedEmail,
        phone: trimmedPhone,
        bio: bio ? bio.trim() : null,
        acceptCoffee: isCoffeeAccepted,
        buyMeACoffeeUrl: safeCoffeeUrl,
        kbzQrUrl: savedKbzQr,
        kbzAccountName: kbzAccountName ? kbzAccountName.trim() : null,
        kbzPhone: kbzPhone ? kbzPhone.trim() : null,
        waveAccountName: waveAccountName ? waveAccountName.trim() : null,
        wavePhone: wavePhone ? wavePhone.trim() : null,
        ayaAccountName: ayaAccountName ? ayaAccountName.trim() : null,
        ayaPhone: ayaPhone ? ayaPhone.trim() : null,
      },
    });

    // Update session data so header and application reflect the change
    req.session.username = updatedUser.username;
    req.session.avatarUrl = updatedUser.avatarUrl;

    res.redirect("/profile/" + userId);
  } catch (error) {
    console.error("Error in updateProfile:", error);
    res.render("profile/edit", {
      title: "Edit Profile Settings",
      user: { id: req.session.userId, username: req.body.username, avatarUrl: req.body.avatarUrl, email: req.body.email, phone: req.body.phone },
      message: "An error occurred while updating your profile.",
      successMessage: null,
    });
  }
};

const sanitizeOtherPayments = (raw) => {
  if (!raw) return null;
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  if (!Array.isArray(arr)) return null;
  const cleaned = arr
    .map((item) => ({
      provider: typeof item?.provider === "string" ? item.provider.trim().slice(0, 40) : "",
      accountName: typeof item?.accountName === "string" ? item.accountName.trim().slice(0, 80) : "",
      phone: typeof item?.phone === "string" ? item.phone.trim().slice(0, 40) : "",
    }))
    .filter((item) => item.provider && (item.accountName || item.phone))
    .slice(0, 12);
  return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
};

// POST /profile/coffee-preference - Quick update for author coffee choice and payment methods
const updateCoffeePreference = async (req, res) => {
  try {
    const userId = req.session.userId;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const {
      acceptCoffee,
      kbzAccountName,
      kbzPhone,
      waveAccountName,
      wavePhone,
      ayaAccountName,
      ayaPhone,
      otherPayments,
    } = req.body;

    const isCoffeeAccepted = acceptCoffee === 'true' || acceptCoffee === true || acceptCoffee === 'on' || acceptCoffee === 'yes';

    const dataToUpdate = {
      acceptCoffee: isCoffeeAccepted,
    };

    if (isCoffeeAccepted) {
      if (kbzAccountName !== undefined) dataToUpdate.kbzAccountName = kbzAccountName ? kbzAccountName.trim() : null;
      if (kbzPhone !== undefined) dataToUpdate.kbzPhone = kbzPhone ? kbzPhone.trim() : null;
      if (waveAccountName !== undefined) dataToUpdate.waveAccountName = waveAccountName ? waveAccountName.trim() : null;
      if (wavePhone !== undefined) dataToUpdate.wavePhone = wavePhone ? wavePhone.trim() : null;
      if (ayaAccountName !== undefined) dataToUpdate.ayaAccountName = ayaAccountName ? ayaAccountName.trim() : null;
      if (ayaPhone !== undefined) dataToUpdate.ayaPhone = ayaPhone ? ayaPhone.trim() : null;
      if (otherPayments !== undefined) dataToUpdate.otherPayments = sanitizeOtherPayments(otherPayments);
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: dataToUpdate,
    });

    if (req.xhr || req.headers.accept?.includes("application/json")) {
      return res.json({ success: true, user: updatedUser });
    }
    return res.redirect(`/profile/${userId}`);
  } catch (err) {
    console.error("updateCoffeePreference error:", err);
    return res.status(500).json({ success: false, message: "Failed to update coffee preference" });
  }
};

export default {
  showProfile,
  showEditProfile,
  updateProfile,
  updateCoffeePreference,
};
