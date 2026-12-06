import prisma from "../lib/prisma.js";
import { publishScheduledPosts } from "../lib/scheduler.js";
import { scanPost, calculateBanDurationMonths, getBanExpiryDate, formatBanDuration, resolveUserBanStatus } from "../lib/contentFilter.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import sanitizeHtml from "sanitize-html";
import Tesseract from "tesseract.js";
import { createNotification, notifyFollowersOfPost, notifyAdmins } from "../services/notificationService.js";
import { saveImageIfBase64 } from "../lib/imageUploadHelper.js";
import { enrichPost } from "../lib/postHelper.js";

const parsePositiveInt = (val) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
};

const cleanPostHtml = (dirtyHtml) => {
    if (!dirtyHtml || typeof dirtyHtml !== "string") return "";
    return sanitizeHtml(dirtyHtml, {
        allowedTags: sanitizeHtml.defaults.allowedTags.concat([
            "img", "h1", "h2", "h3", "h4", "h5", "h6", "span", "code", "pre", "blockquote", "figure", "figcaption", "u", "s", "mark", "hr"
        ]),
        allowedAttributes: {
            ...sanitizeHtml.defaults.allowedAttributes,
            "*": ["class", "id", "style"],
            img: ["src", "alt", "title", "width", "height", "loading"],
            a: ["href", "name", "target", "rel"]
        },
        allowedSchemes: ["http", "https", "mailto"],
        allowedSchemesByTag: {
            img: ["http", "https", "data"]
        },
        transformTags: {
            a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
            img: (tagName, attribs) => {
                // Block SVG / non-raster data URIs inside <img> to prevent Stored XSS
                if (attribs.src && /^data:/i.test(attribs.src) && !/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(attribs.src)) {
                    delete attribs.src;
                }
                return { tagName, attribs };
            }
        }
    });
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to verify image magic bytes match allowed raster formats
const hasValidImageMagicBytes = (buffer, ext) => {
    if (!buffer || buffer.length < 12) return false;
    if (ext === "jpg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    if (ext === "png") return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    if (ext === "gif") return buffer.subarray(0, 4).toString("ascii") === "GIF8";
    if (ext === "webp") {
        return buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
    }
    return false;
};

// Helper to save receipt screenshot and calculate SHA-256 hash for duplicate prevention
const processReceiptScreenshot = async (imageData) => {
    if (!imageData || typeof imageData !== "string") return null;
    const trimmed = imageData.trim();
    if (!trimmed.startsWith("data:image/")) return null;

    try {
        const matches = trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (!matches || matches.length !== 3) return null;

        let ext = matches[1].toLowerCase();
        if (ext === "jpeg") ext = "jpg";
        if (!["jpg", "png", "webp", "gif"].includes(ext)) {
            return null;
        }

        const buffer = Buffer.from(matches[2], "base64");
        const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
        if (buffer.length === 0 || buffer.length > MAX_RECEIPT_BYTES || !hasValidImageMagicBytes(buffer, ext)) {
            return null;
        }
        const hash = crypto.createHash("sha256").update(buffer).digest("hex");

        const uploadsDir = path.join(__dirname, "../storage/receipts");
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const fileName = `receipt-${Date.now()}-${Math.floor(Math.random() * 100000)}.${ext}`;
        const filePath = path.join(uploadsDir, fileName);
        fs.writeFileSync(filePath, buffer);

        return {
            url: `/admin/donations/receipt/${fileName}`,
            buffer,
            hash
        };
    } catch (err) {
        console.error("Error processing receipt screenshot:", err);
        return null;
    }
};

// Helper to verify that the entered 6 digits match the text extracted from the screenshot
const verifyDigitsWithOCR = async (imageBuffer, digits) => {
    if (!imageBuffer || !digits) return { matched: false };
    const cleanDigits = String(digits).trim();
    try {
        const result = await Tesseract.recognize(imageBuffer, "eng");
        const rawText = (result && result.data && result.data.text) ? result.data.text : "";

        // Direct match
        if (rawText.includes(cleanDigits)) {
            return { matched: true, detectedText: rawText };
        }

        // Match within continuous digits
        const digitsOnlyStream = rawText.replace(/\D/g, "");
        if (digitsOnlyStream.includes(cleanDigits)) {
            return { matched: true, detectedText: rawText };
        }

        // Match with OCR normalization
        const normalizedDigits = rawText
            .replace(/[Oo]/g, "0")
            .replace(/[Il|]/g, "1")
            .replace(/[Zz]/g, "2")
            .replace(/[Ss]/g, "5")
            .replace(/[Bb]/g, "8")
            .replace(/\D/g, "");

        if (normalizedDigits.includes(cleanDigits)) {
            return { matched: true, detectedText: rawText };
        }

        return { matched: false, detectedText: rawText };
    } catch (err) {
        console.error("OCR recognition error:", err.message);
        // Fallback gracefully if OCR engine encounters a system error
        return { matched: true, warning: err.message };
    }
};

const listPost = async (req, res) => {
    if (req.session.userId) {
        return res.redirect('/profile/' + req.session.userId);
    }
    res.redirect('/');
};

const getHomePage = async (req, res) => {
    try {
        await publishScheduledPosts();
        const currentUserId = req.session.userId;
        const [posts, categories, tags, popularPosts, topWriters, userBookmarks] = await Promise.all([
            prisma.post.findMany({
                where: { status: 'PUBLISHED' },
                include: {
                    author: true,
                    category: true,
                    tags: true,
                    reactions: {
                        select: { id: true, type: true, count: true, authorId: true }
                    },
                    coffeeTips: {
                        select: { id: true, amount: true, senderId: true }
                    },
                    _count: {
                        select: { comments: true },
                    },
                },
                orderBy: { createdAt: "desc" },
                take: 8,
            }),
            prisma.category.findMany({ orderBy: { name: "asc" } }),
            prisma.tag.findMany({ take: 10, orderBy: { name: "asc" } }),
            prisma.post.findMany({
                where: { status: 'PUBLISHED' },
                include: {
                    author: true,
                    category: true,
                    reactions: {
                        select: { id: true, type: true, count: true, authorId: true }
                    },
                    coffeeTips: {
                        select: { id: true, amount: true, senderId: true }
                    },
                    _count: { select: { comments: true } }
                },
                orderBy: { viewsCount: "desc" },
                take: 4,
            }),
            prisma.user.findMany({
                take: 4,
                select: {
                    id: true,
                    username: true,
                    avatarUrl: true,
                    _count: {
                        select: {
                            posts: { where: { status: 'PUBLISHED' } },
                            followers: true,
                        },
                    },
                },
                orderBy: {
                    posts: { _count: "desc" },
                },

            }),
            currentUserId
                ? prisma.bookmark.findMany({
                    where: { userId: currentUserId },
                    select: { postId: true },
                })
                : Promise.resolve([]),
        ]);

        const bookmarkedPostIds = new Set(userBookmarks.map((b) => b.postId));
        const postsWithDetails = posts.map(post => enrichPost(post, currentUserId, bookmarkedPostIds));
        const popularWithDetails = popularPosts.map(post => enrichPost(post, currentUserId, bookmarkedPostIds));

        res.render("index", {
            title: "Home",
            posts: postsWithDetails,
            categories,
            tags,
            popularPosts: popularWithDetails,
            topWriters,
        });
    } catch (error) {
        console.error("Error loading home page:", error);
        res.status(500).send("An error occurred while loading the home page");
    }
};

const listArticles = async (req, res) => {
    try {
        await publishScheduledPosts();
        const POSTS_PER_PAGE = 6;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const skip = (page - 1) * POSTS_PER_PAGE;
        const searchQuery = req.query.search ? req.query.search.trim() : "";
        const categoryId = req.query.category ? parseInt(req.query.category) : null;
        const tagId = req.query.tag ? parseInt(req.query.tag) : null;
        const sort = req.query.sort || "latest"; // 'latest', 'popular', 'discussed'

        const whereCondition = {
            status: 'PUBLISHED',
        };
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

        const [posts, totalPosts, categories, tags, selectedCategoryObj, selectedTagObj, userBookmarks] = await Promise.all([
            prisma.post.findMany({
                where: whereCondition,
                include: {
                    author: true,
                    category: true,
                    tags: true,
                    reactions: {
                        select: { id: true, type: true, count: true, authorId: true }
                    },
                    coffeeTips: {
                        select: { id: true, amount: true, senderId: true }
                    },
                    _count: {
                        select: { comments: true },
                    },
                },
                orderBy,
                skip,
                take: POSTS_PER_PAGE,
            }),
            prisma.post.count({ where: whereCondition }),
            prisma.category.findMany({
                include: {
                    _count: { select: { posts: { where: { status: 'PUBLISHED' } } } }
                },
                orderBy: { name: "asc" }
            }),
            prisma.tag.findMany({
                include: {
                    _count: { select: { posts: { where: { status: 'PUBLISHED' } } } }
                },
                orderBy: { name: "asc" }
            }),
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
        const postsWithDetails = posts.map(post => enrichPost(post, currentUserId, bookmarkedPostIds));

        const totalPages = Math.ceil(totalPosts / POSTS_PER_PAGE);

        res.render("articles", {
            title: "Articles",
            posts: postsWithDetails,
            categories,
            tags,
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
        console.error("Error fetching articles:", error);
        res.status(500).send("An error occurred while fetching articles");
    }
};



const showCreateForm = async (req, res) => {
    const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
    const tags = await prisma.tag.findMany({ orderBy: { name: 'asc' } });
    res.render("posts/create", { categories, tags });
}

const resolveTags = async (tagsInput) => {
    if (!tagsInput) return [];
    const tagArray = Array.isArray(tagsInput)
        ? tagsInput.flatMap(t => String(t).split(','))
        : String(tagsInput).split(',');

    const cleanNames = tagArray
        .map(t => t.trim().replace(/^#/, ''))
        .filter(t => t.length > 0);

    const tagConnect = [];
    const seenIds = new Set();

    for (const rawName of cleanNames) {
        const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || rawName.toLowerCase();

        // 1. Check if tag already exists by slug or name
        let tag = await prisma.tag.findFirst({
            where: {
                OR: [
                    { slug },
                    { name: { equals: rawName, mode: 'insensitive' } },
                ],
            },
        });

        // 2. If it doesn't exist, create it safely
        if (!tag) {
            try {
                tag = await prisma.tag.create({
                    data: { name: rawName, slug },
                });
            } catch (_err) {
                // If collision on slug/name happened concurrently, re-fetch
                tag = await prisma.tag.findFirst({
                    where: {
                        OR: [
                            { slug },
                            { name: { equals: rawName, mode: 'insensitive' } },
                        ],
                    },
                });
            }
        }

        if (tag && !seenIds.has(tag.id)) {
            seenIds.add(tag.id);
            tagConnect.push({ id: tag.id });
        }
    }

    return tagConnect;
};


const createPost = async (req, res) => {
    try {
        const { title, content, categoryId, featureImage, tags, scheduledAt, scheduledAtIso, publishMode } = req.body;
        const authorId = req.session.userId;
        if (!authorId) {
            return res.redirect("/auth/login");
        }

        const cleanTitle = typeof title === "string" ? title.trim() : "";
        const cleanContent = typeof content === "string" ? content.trim() : "";
        if (!cleanTitle || !cleanContent) {
            return res.status(400).send("Title and content are required.");
        }

        const parsedCategoryId = categoryId ? parsePositiveInt(categoryId) : null;
        if (categoryId && parsedCategoryId === null) {
            return res.status(400).send("Invalid category ID.");
        }

        // Check if user is currently banned
        const author = await prisma.user.findUnique({
            where: { id: authorId },
            select: { id: true, isBanned: true, bannedUntil: true, banReason: true, strikeCount: true }
        });

        if (await resolveUserBanStatus(prisma, author)) {
            const untilStr = formatBanDuration(author.bannedUntil);
            return res.status(403).render("auth/login", {
                message: `Your account is suspended until ${untilStr}. Publishing new posts is restricted during this ban.`
            });
        }

        let imageVal = featureImage;
        if (Array.isArray(imageVal)) {
            imageVal = imageVal.find(img => img && typeof img === 'string' && img.trim() !== '') || null;
        }

        const savedImagePath = saveImageIfBase64(imageVal, "post");
        const tagConnect = await resolveTags(tags);

        // Determine status and scheduled time
        let status = 'PUBLISHED';
        let scheduledAtDate = null;
        let initialCreatedAt = new Date();

        const rawScheduledAt = (scheduledAtIso && scheduledAtIso.trim() !== '') ? scheduledAtIso : scheduledAt;
        if (publishMode === 'schedule' && rawScheduledAt && rawScheduledAt.trim() !== '') {
            const parsed = new Date(rawScheduledAt.trim().includes(' ') ? rawScheduledAt.trim().replace(' ', 'T') : rawScheduledAt);
            if (!isNaN(parsed.getTime())) {
                scheduledAtDate = parsed;
                status = 'SCHEDULED';
                initialCreatedAt = parsed;
            }
        }

        // ── Content Policy Check for Prohibited Words ──────────────────────────────
        const scanResult = scanPost({ title: cleanTitle, content: cleanContent, tags });
        let isFlagged = false;
        let flagReason = null;
        let redirectNotice = "";

        if (scanResult.hasViolation) {
            isFlagged = true;
            flagReason = `Contains prohibited words: ${scanResult.matchedWords.join(", ")}`;
            // If prohibited words are used: Post is NOT shown publicly, only the person can see it!
            status = 'DRAFT';

            // Ban user for 1 month (1st strike) or 3 months (repeat strike)
            const currentStrikes = author?.strikeCount || 0;
            const newStrikes = currentStrikes + 1;
            const banMonths = calculateBanDurationMonths(currentStrikes);
            const bannedUntil = getBanExpiryDate(banMonths);
            const banReason = `Used prohibited words in post (${scanResult.matchedWords.join(", ")}). Banned for ${banMonths} month(s).`;

            await prisma.user.update({
                where: { id: authorId },
                data: {
                    isBanned: true,
                    bannedUntil,
                    banReason,
                    strikeCount: newStrikes
                }
            });

            redirectNotice = `?violation=prohibited_words&months=${banMonths}&words=${encodeURIComponent(scanResult.matchedWords.join(", "))}`;
        }

        const post = await prisma.post.create({
            data: {
                title: cleanTitle,
                content: cleanPostHtml(cleanContent),
                authorId,
                categoryId: parsedCategoryId,
                featureImage: savedImagePath || null,
                status,
                scheduledAt: scheduledAtDate,
                createdAt: initialCreatedAt,
                isFlagged,
                flagReason,
                ...(tagConnect.length > 0 ? { tags: { connect: tagConnect } } : {})
            },
            include: {
                author: { select: { username: true } }
            }
        });

        if (post.status === "PUBLISHED" && !post.isFlagged) {
            await notifyFollowersOfPost({
                authorId,
                authorName: post.author?.username || req.session.username || "An author",
                postId: post.id,
                postTitle: post.title
            });
        }

        res.redirect("/profile/" + authorId + redirectNotice);
    } catch (err) {
        console.error("createPost error:", err);
        return res.status(500).send("Failed to create post.");
    }
};

// post deatils
const showPost = async (req, res) => {
    await publishScheduledPosts();
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(404).send("Post not found");
    const post = await prisma.post.findUnique({
        where: { id },
        include: {
            author: true,
            category: true,
            tags: true,
            comments: {
                include: {
                    author: true,
                    likes: true,
                },
                orderBy: { createdAt: "asc" }
            },
            coffeeTips: {
                include: {
                    sender: {
                        select: { id: true, username: true, avatarUrl: true }
                    }
                },
                orderBy: { createdAt: "desc" }
            },
            reactions: {
                select: { id: true, type: true, count: true, authorId: true, note: true }
            },
            _count: {
                select: { comments: true }
            }
        }
    });

    if (!post) {
        return res.status(404).send("Post not found");
    }

    // Build recursive comment/reply tree so any comment or reply can be replied to
    const commentById = new Map();
    const rootComments = [];
    for (const c of post.comments || []) {
        c.replies = [];
        commentById.set(c.id, c);
    }
    for (const c of post.comments || []) {
        if (c.parentId && commentById.has(c.parentId)) {
            commentById.get(c.parentId).replies.push(c);
        } else {
            rootComments.push(c);
        }
    }
    post.comments = rootComments;

    // If not published, only the author or an admin can preview it
    if (post.status !== 'PUBLISHED') {
        const isAuthor = req.session.userId && req.session.userId === post.authorId;
        const isAdmin = req.session.role === 'ADMIN';
        if (!isAuthor && !isAdmin) {
            return res.status(404).send("Post not found");
        }
    }

    // View count is handled client-side via POST /posts/:id/view
    // (only on genuine navigation, not on refresh)

    const currentUserId = req.session.userId;
    let isFollowing = false;
    let followersCount = 0;
    if (currentUserId) {
        const followRecord = await prisma.follow.findUnique({
            where: {
                followerId_followingId: {
                    followerId: currentUserId,
                    followingId: post.authorId,
                },
            },
        });
        isFollowing = !!followRecord;
    }
    followersCount = await prisma.follow.count({
        where: { followingId: post.authorId },
    });

    const allReactions = await prisma.reaction.findMany({
        where: { postId: post.id },
        select: { type: true, count: true },
    });
    const reactionCounts = {};
    allReactions.forEach((r) => {
        const val = r.count ?? 1;
        reactionCounts[r.type] = (reactionCounts[r.type] || 0) + val;
    });

    // Count distinct REPOST reactions (one per user)
    const repostCount = await prisma.reaction.count({
        where: { postId: post.id, type: 'REPOST' },
    });
    reactionCounts['REPOST'] = repostCount;

    let userReactions = {};
    let userClapCount = 0;
    let userRepostNote = null;
    let isBookmarked = false;
    if (currentUserId) {
        const userReactionRows = await prisma.reaction.findMany({
            where: { postId: post.id, authorId: currentUserId },
        });
        userReactionRows.forEach((r) => {
            userReactions[r.type] = true;
            if (r.type === "LIKE") {
                userClapCount = r.count || 1;
            }
            if (r.type === "REPOST") {
                userRepostNote = r.note || null;
            }
        });

        const bookmarkRow = await prisma.bookmark.findUnique({
            where: { userId_postId: { userId: currentUserId, postId: post.id } },
        });
        isBookmarked = !!bookmarkRow;
    }

    // Fetch related/latest posts for bottom layout (1 featured + 4 latest)
    let allRelated = [];
    if (post.categoryId) {
        allRelated = await prisma.post.findMany({
            where: {
                id: { not: post.id },
                categoryId: post.categoryId,
                status: 'PUBLISHED',
            },
            include: {
                author: true,
                category: true,
                reactions: { select: { id: true, type: true, count: true, authorId: true } },
                coffeeTips: { select: { id: true, amount: true, senderId: true } },
                _count: { select: { comments: true } }
            },
            take: 5,
            orderBy: { createdAt: "desc" },
        });
    }

    if (allRelated.length < 5) {
        const existingIds = [post.id, ...allRelated.map(p => p.id)];
        const extra = await prisma.post.findMany({
            where: {
                id: { notIn: existingIds },
                status: 'PUBLISHED',
            },
            include: {
                author: true,
                category: true,
                reactions: { select: { id: true, type: true, count: true, authorId: true } },
                coffeeTips: { select: { id: true, amount: true, senderId: true } },
                _count: { select: { comments: true } }
            },
            take: 5 - allRelated.length,
            orderBy: { createdAt: "desc" },
        });
        allRelated = [...allRelated, ...extra];
    }

    const enrichedRelated = allRelated.map(p => enrichPost(p, currentUserId));
    const featuredRelated = enrichedRelated.length > 0 ? enrichedRelated[0] : null;
    const latestRelatedPosts = enrichedRelated.slice(1);

    const totalCommentsCount = await prisma.comment.count({
        where: { postId: post.id }
    });

    const totalCoffees = (post.coffeeTips || []).filter(t => !t.status || t.status === 'APPROVED').length;

    const userDonations = currentUserId ? await prisma.coffeeTip.findMany({
        where: { postId: post.id, senderId: currentUserId },
        orderBy: { createdAt: "desc" }
    }) : [];

    const enrichedPost = enrichPost(post, currentUserId, new Set(isBookmarked ? [post.id] : []));
    enrichedPost.isBookmarked = isBookmarked;

    res.render("posts/show", {
        post: enrichedPost,
        title: post.title,
        isFollowing,
        followersCount,
        reactionCounts,
        userReactions,
        userClapCount,
        userRepostNote,
        isBookmarked,
        featuredRelated,
        latestRelatedPosts,
        totalCommentsCount,
        totalCoffees,
        userDonations,
    });
}
const showEditForm = async (req, res) => {
    try {
        const postId = parsePositiveInt(req.params.id);
        if (!postId) {
            return res.status(404).send("Post not found");
        }
        const post = await prisma.post.findUnique({
            where: { id: postId },
            include: { tags: true, category: true }
        });
        if (!post) {
            return res.status(404).send("Post not found");
        }
        if (post.authorId !== req.session.userId) {
            return res.status(403).send("You are not authorized to edit this post");
        }
        const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
        const tags = await prisma.tag.findMany({ orderBy: { name: 'asc' } });
        res.render("posts/edit", { post, categories, tags });
    } catch (err) {
        console.error("showEditForm error:", err);
        return res.status(500).send("Failed to load edit form.");
    }
};


const updatePost = async (req, res) => {
    try {
        const { title, content, categoryId, featureImage, tags } = req.body;
        const postId = parsePositiveInt(req.params.id);
        if (!postId) return res.status(404).send("Post not found");

        const post = await prisma.post.findUnique({ where: { id: postId } });
        if (!post) return res.status(404).send("Post not found");
        if (post.authorId !== req.session.userId) {
            return res.status(403).send("You are not authorized to edit this post");
        }

        const cleanTitle = typeof title === "string" ? title.trim() : "";
        const cleanContent = typeof content === "string" ? content.trim() : "";
        if (!cleanTitle || !cleanContent) {
            return res.status(400).send("Title and content are required.");
        }

        const parsedCategoryId = categoryId ? parsePositiveInt(categoryId) : null;
        if (categoryId && parsedCategoryId === null) {
            return res.status(400).send("Invalid category ID.");
        }

        // Check if user is currently banned
        const author = await prisma.user.findUnique({
            where: { id: req.session.userId },
            select: { id: true, isBanned: true, bannedUntil: true, banReason: true, strikeCount: true }
        });

        if (await resolveUserBanStatus(prisma, author)) {
            const untilStr = formatBanDuration(author.bannedUntil);
            return res.status(403).send(`Your account is currently suspended until ${untilStr}. Editing posts is disabled.`);
        }

        let imageVal = featureImage;
        if (Array.isArray(imageVal)) {
            imageVal = imageVal.find(img => img && typeof img === 'string' && img.trim() !== '') || null;
        }

        const savedImagePath = saveImageIfBase64(imageVal, "post");
        const tagConnect = await resolveTags(tags);

        // ── Content Policy Check for Prohibited Words on Update ───────────────────
        const scanResult = scanPost({ title: cleanTitle, content: cleanContent, tags });
        let isFlagged = post.isFlagged;
        let flagReason = post.flagReason;
        let status = post.status;
        let redirectNotice = "";

        if (scanResult.hasViolation) {
            isFlagged = true;
            flagReason = `Contains prohibited words: ${scanResult.matchedWords.join(", ")}`;
            // Post is NOT shown publicly, only author can see it
            status = 'DRAFT';

            // Ban author for 1 month or 3 months
            const currentStrikes = author?.strikeCount || 0;
            const newStrikes = currentStrikes + 1;
            const banMonths = calculateBanDurationMonths(currentStrikes);
            const bannedUntil = getBanExpiryDate(banMonths);
            const banReason = `Used prohibited words in post update (${scanResult.matchedWords.join(", ")}). Banned for ${banMonths} month(s).`;

            await prisma.user.update({
                where: { id: author.id },
                data: {
                    isBanned: true,
                    bannedUntil,
                    banReason,
                    strikeCount: newStrikes
                }
            });

            redirectNotice = `?violation=prohibited_words&months=${banMonths}&words=${encodeURIComponent(scanResult.matchedWords.join(", "))}`;
        }

        await prisma.post.update({
            where: { id: postId },
            data: {
                title: cleanTitle,
                content: cleanPostHtml(cleanContent),
                categoryId: parsedCategoryId,
                featureImage: savedImagePath || null,
                status,
                isFlagged,
                flagReason,
                tags: {
                    set: tagConnect,
                }
            }
        });

        res.redirect('/profile/' + req.session.userId + redirectNotice);
    } catch (err) {
        console.error("updatePost error:", err);
        return res.status(500).send("Failed to update post.");
    }
};

// ── Toggle follow ─────────────────────────────────────────────────────────
const toggleFollow = async (req, res) => {
    const targetUserId = parseInt(req.params.authorId);
    const currentUserId = req.session.userId;
    if (!currentUserId) return res.status(401).json({ error: "Unauthorized" });
    if (currentUserId === targetUserId) return res.status(400).json({ error: "Cannot follow yourself" });

    const existingFollow = await prisma.follow.findUnique({
        where: {
            followerId_followingId: {
                followerId: currentUserId,
                followingId: targetUserId,
            },
        },
    });

    let isFollowing = false;
    if (existingFollow) {
        await prisma.follow.delete({ where: { id: existingFollow.id } });
        isFollowing = false;
    } else {
        await prisma.follow.create({
            data: { followerId: currentUserId, followingId: targetUserId },
        });
        isFollowing = true;

        const actor = await prisma.user.findUnique({
            where: { id: currentUserId },
            select: { username: true },
        });
        const actorName = actor?.username || req.session.username || "Someone";
        await createNotification({
            userId: targetUserId,
            actorId: currentUserId,
            type: "FOLLOW",
            title: "New follower",
            message: `${actorName} started following you`,
            link: `/profile/${currentUserId}`,
        });
    }

    const followersCount = await prisma.follow.count({
        where: { followingId: targetUserId },
    });

    return res.json({ success: true, isFollowing, followersCount });
};


// ── Toggle reaction (clap/like/repost) ─────────────────────────────────────────
const toggleReaction = async (req, res) => {
    const postId = parseInt(req.params.id);
    const currentUserId = req.session.userId;
    const { type, note } = req.body;
    if (!currentUserId) return res.status(401).json({ error: "Unauthorized" });
    if (!type) return res.status(400).json({ error: "Reaction type is required" });

    const existing = await prisma.reaction.findUnique({
        where: {
            postId_authorId_type: { postId, authorId: currentUserId, type },
        },
    });

    let userClapCount = 0;
    let repostNote = null;
    if (type === "LIKE") {
        if (existing) {
            if (existing.count < 50) {
                const updated = await prisma.reaction.update({
                    where: { id: existing.id },
                    data: { count: existing.count + 1 },
                });
                userClapCount = updated.count;
            } else {
                userClapCount = 50;
            }
        } else {
            const created = await prisma.reaction.create({
                data: { postId, authorId: currentUserId, type: "LIKE", count: 1 },
            });
            userClapCount = created.count;

            const [targetPost, actor] = await Promise.all([
                prisma.post.findUnique({ where: { id: postId }, select: { authorId: true, title: true } }),
                prisma.user.findUnique({ where: { id: currentUserId }, select: { username: true } }),
            ]);
            if (targetPost) {
                const actorName = actor?.username || req.session.username || "Someone";
                await createNotification({
                    userId: targetPost.authorId,
                    actorId: currentUserId,
                    type: "LIKE",
                    title: "New clap on your story",
                    message: `${actorName} clapped for "${targetPost.title}"`,
                    link: `/posts/${postId}`,
                    postId,
                });
            }
        }
    } else if (type === "REPOST") {
        if (existing) {
            // Toggle off (remove repost)
            await prisma.reaction.delete({ where: { id: existing.id } });
            repostNote = null;
        } else {
            // Create new repost, optionally with a note
            const created = await prisma.reaction.create({
                data: { postId, authorId: currentUserId, type: "REPOST", count: 1, note: note || null },
            });
            repostNote = created.note;

            const [targetPost, actor] = await Promise.all([
                prisma.post.findUnique({ where: { id: postId }, select: { authorId: true, title: true } }),
                prisma.user.findUnique({ where: { id: currentUserId }, select: { username: true } }),
            ]);
            if (targetPost) {
                const actorName = actor?.username || req.session.username || "Someone";
                await createNotification({
                    userId: targetPost.authorId,
                    actorId: currentUserId,
                    type: "REPOST",
                    title: "Your story was reposted",
                    message: `${actorName} reposted "${targetPost.title}"`,
                    link: `/posts/${postId}`,
                    postId,
                });
            }
        }
    } else {
        if (existing) {
            await prisma.reaction.delete({ where: { id: existing.id } });
        } else {
            await prisma.reaction.create({ data: { postId, authorId: currentUserId, type, count: 1 } });
        }
    }

    // For REPOST, count distinct reactions (not sum of counts)
    const repostCount = await prisma.reaction.count({
        where: { postId, type: 'REPOST' },
    });

    const grouped = await prisma.reaction.groupBy({
        by: ["type"],
        where: { postId, type: { not: 'REPOST' } },
        _sum: { count: true },
        _count: { type: true },
    });
    const reactionCounts = {};
    grouped.forEach((g) => {
        reactionCounts[g.type] = (g._sum && g._sum.count !== null) ? g._sum.count : g._count.type;
    });
    reactionCounts['REPOST'] = repostCount;

    const userReactionRows = await prisma.reaction.findMany({
        where: { postId, authorId: currentUserId },
    });
    const userReactions = {};
    userReactionRows.forEach((r) => {
        userReactions[r.type] = true;
        if (r.type === "LIKE") {
            userClapCount = r.count || 1;
        }
        if (r.type === "REPOST") {
            repostNote = r.note || null;
        }
    });

    return res.json({
        success: true,
        reactionCounts,
        userReactions,
        userClapCount,
        repostNote,
        maxClapsReached: userClapCount >= 50
    });
};

// ── Update repost note ──────────────────────────────────────────────────────
const updateRepostNote = async (req, res) => {
    const postId = parseInt(req.params.id);
    const currentUserId = req.session.userId;
    const { note } = req.body;
    if (!currentUserId) return res.status(401).json({ error: "Unauthorized" });

    const existing = await prisma.reaction.findUnique({
        where: { postId_authorId_type: { postId, authorId: currentUserId, type: 'REPOST' } },
    });

    if (!existing) {
        return res.status(404).json({ error: "No repost found to update" });
    }

    const updated = await prisma.reaction.update({
        where: { id: existing.id },
        data: { note: note || null },
    });

    return res.json({ success: true, repostNote: updated.note });
};

// ── Toggle bookmark ───────────────────────────────────────────────────────
const toggleBookmark = async (req, res) => {
    const postId = parseInt(req.params.id);
    const currentUserId = req.session.userId;
    if (!currentUserId) return res.status(401).json({ error: "Unauthorized" });

    const existing = await prisma.bookmark.findUnique({
        where: { userId_postId: { userId: currentUserId, postId } },
    });

    let isBookmarked;
    if (existing) {
        await prisma.bookmark.delete({ where: { id: existing.id } });
        isBookmarked = false;
    } else {
        await prisma.bookmark.create({ data: { userId: currentUserId, postId } });
        isBookmarked = true;
    }

    return res.json({ success: true, isBookmarked });
};

// ── Comments ──────────────────────────────────────────────────────────────
const createComment = async (req, res) => {
    try {
        const postId = parsePositiveInt(req.params.id);
        const currentUserId = req.session.userId;
        const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
        const parentId = req.body.parentId ? parsePositiveInt(req.body.parentId) : null;

        if (!currentUserId) {
            return res.redirect("/auth/login");
        }
        if (!postId) {
            return res.status(404).send("Post not found");
        }
        if (req.body.parentId && !parentId) {
            return res.status(400).send("Invalid parent comment ID");
        }

        const commenter = await prisma.user.findUnique({
            where: { id: currentUserId },
            select: { id: true, isBanned: true, bannedUntil: true, banReason: true },
        });
        if (await resolveUserBanStatus(prisma, commenter)) {
            const untilStr = formatBanDuration(commenter.bannedUntil);
            return res.status(403).send(`Your account is suspended until ${untilStr}. Commenting is disabled.`);
        }

        if (!content) {
            return res.redirect("/posts/" + postId + "#comments");
        }

        const postExists = await prisma.post.findUnique({
            where: { id: postId },
            select: { id: true },
        });
        if (!postExists) {
            return res.status(404).send("Post not found");
        }

        let parentComment = null;
        if (parentId) {
            parentComment = await prisma.comment.findUnique({
                where: { id: parentId },
                select: { id: true, authorId: true, postId: true },
            });
            if (!parentComment || parentComment.postId !== postId) {
                return res.status(400).send("Invalid parent comment");
            }
        }

        const createdComment = await prisma.comment.create({
            data: { content, postId, authorId: currentUserId, parentId },
            include: {
                author: { select: { username: true } },
                post: { select: { id: true, title: true, authorId: true } },
            },
        });

        const actorName = createdComment.author?.username || req.session.username || "Someone";
        let parentAuthorId = null;
        if (parentComment) {
            parentAuthorId = parentComment.authorId;
            await createNotification({
                userId: parentComment.authorId,
                actorId: currentUserId,
                type: "REPLY",
                title: "New reply to your comment",
                message: `${actorName} replied to your comment on "${createdComment.post.title}"`,
                link: `/posts/${postId}#comments`,
                postId,
            });
        }

        if (createdComment.post && createdComment.post.authorId !== parentAuthorId) {
            await createNotification({
                userId: createdComment.post.authorId,
                actorId: currentUserId,
                type: "COMMENT",
                title: "New comment on your story",
                message: `${actorName} commented on "${createdComment.post.title}"`,
                link: `/posts/${postId}#comments`,
                postId,
            });
        }

        res.redirect("/posts/" + postId + "#comments");
    } catch (err) {
        console.error("createComment error:", err);
        return res.status(500).send("Failed to post comment.");
    }
};

const updateComment = async (req, res) => {
    try {
        const commentId = parsePositiveInt(req.params.commentId);
        const currentUserId = req.session.userId;
        const content = typeof req.body.content === "string" ? req.body.content.trim() : "";

        if (!currentUserId) {
            return res.redirect("/auth/login");
        }
        if (!commentId) {
            return res.status(404).send("Comment not found");
        }

        const comment = await prisma.comment.findUnique({
            where: { id: commentId },
        });
        if (!comment) return res.redirect(req.get("Referrer") || "/articles");
        if (comment.authorId !== currentUserId) {
            return res.status(403).send("You are not authorized to edit this comment");
        }

        if (content) {
            await prisma.comment.update({
                where: { id: commentId },
                data: { content },
            });
        }

        res.redirect("/posts/" + comment.postId + "#comment-" + commentId);
    } catch (err) {
        console.error("updateComment error:", err);
        return res.status(500).send("Failed to update comment.");
    }
};

const deleteComment = async (req, res) => {
    try {
        const commentId = parsePositiveInt(req.params.commentId);
        const currentUserId = req.session.userId;

        if (!currentUserId) {
            return res.redirect("/auth/login");
        }
        if (!commentId) {
            return res.status(404).send("Comment not found");
        }

        const comment = await prisma.comment.findUnique({
            where: { id: commentId },
        });
        if (!comment) return res.redirect(req.get("Referrer") || "/articles");
        if (comment.authorId !== currentUserId) {
            return res.status(403).send("You are not authorized to delete this comment");
        }
        await prisma.comment.delete({ where: { id: comment.id } });
        res.redirect("/posts/" + comment.postId + "#comments");
    } catch (err) {
        console.error("deleteComment error:", err);
        return res.status(500).send("Failed to delete comment.");
    }
};

const toggleCommentLike = async (req, res) => {
    const commentId = parseInt(req.params.commentId);
    const currentUserId = req.session.userId;

    if (!currentUserId) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const existingLike = await prisma.commentLike.findUnique({
        where: { commentId_userId: { commentId, userId: currentUserId } }
    });

    let isLiked = false;
    if (existingLike) {
        await prisma.commentLike.delete({ where: { id: existingLike.id } });
        isLiked = false;
    } else {
        await prisma.commentLike.create({
            data: { commentId, userId: currentUserId }
        });
        isLiked = true;

        const [likedComment, actor] = await Promise.all([
            prisma.comment.findUnique({
                where: { id: commentId },
                select: { authorId: true, postId: true },
            }),
            prisma.user.findUnique({
                where: { id: currentUserId },
                select: { username: true },
            }),
        ]);
        if (likedComment) {
            const actorName = actor?.username || req.session.username || "Someone";
            await createNotification({
                userId: likedComment.authorId,
                actorId: currentUserId,
                type: "COMMENT_LIKE",
                title: "Comment liked",
                message: `${actorName} liked your comment`,
                link: `/posts/${likedComment.postId}#comments`,
                postId: likedComment.postId,
            });
        }
    }

    const likesCount = await prisma.commentLike.count({
        where: { commentId }
    });

    return res.json({ success: true, isLiked, likesCount });
};

const deletePost = async (req, res) => {
    try {
        const postId = parsePositiveInt(req.params.id);
        if (!postId) {
            return res.status(404).send("Post not found");
        }
        const post = await prisma.post.findUnique({
            where: { id: postId }
        });

        if (!post) {
            return res.redirect("/profile/" + (req.session.userId || ""));
        }

        if (post.authorId !== req.session.userId) {
            return res.status(403).send("You are not authorized to delete this post");
        }

        await prisma.$transaction([
            prisma.comment.deleteMany({ where: { postId } }),
            prisma.reaction.deleteMany({ where: { postId } }),
            prisma.bookmark.deleteMany({ where: { postId } }),
            prisma.post.delete({ where: { id: postId } }),
        ]);

        res.redirect("/profile/" + req.session.userId);
    } catch (err) {
        console.error("Error deleting post:", err);
        res.redirect("/profile/" + (req.session.userId || ""));
    }
}

// Called by client-side JS on genuine page navigation (not refresh)
const recordView = async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        if (isNaN(postId)) return res.json({ success: false });
        const updated = await prisma.post.update({
            where: { id: postId },
            data: { viewsCount: { increment: 1 } },
            select: { viewsCount: true },
        });
        return res.json({ success: true, viewsCount: updated.viewsCount });
    } catch (e) {
        console.error("recordView error:", e);
        return res.json({ success: false });
    }
};

// Record a Coffee Tip / Award for a post with 2-step transfer verification
const giveCoffeeTip = async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        if (isNaN(postId)) {
            return res.status(400).json({ success: false, message: "Invalid post ID" });
        }

        const post = await prisma.post.findUnique({
            where: { id: postId },
            select: { id: true, authorId: true }
        });
        if (!post) {
            return res.status(404).json({ success: false, message: "Post not found" });
        }

        const {
            amount,
            amountMmk,
            awardType,
            message,
            senderName,
            paymentMethod,
            transactionLast6,
            screenshot
        } = req.body;

        const currentUserId = req.session.userId;
        if (!currentUserId) {
            return res.status(401).json({ success: false, message: "Please log in to buy a coffee." });
        }

        let finalSenderName = senderName ? senderName.trim().slice(0, 50) : null;
        if (!finalSenderName) {
            finalSenderName = req.session.username || "Warm Supporter";
        }

        const validTypes = [
            "COFFEE", "TEA", "BOUQUET", "FLOWERS", "BOOK", "PENCIL",
            "CAKE", "CHOCOLATE", "PIZZA", "ICECREAM", "GIFTBOX", "CROWN", "ROCKET", "IDEA",
            "HEART", "TROPHY", "DIAMOND", "STAR", "SUPERSTAR", "PARTY"
        ];
        const validAwardType = (awardType && validTypes.includes(awardType.toUpperCase()))
            ? awardType.toUpperCase()
            : "COFFEE";

        const parsedMmk = amountMmk ? Number(amountMmk) : (amount ? Number(amount) * 2000 : 2000);
        if (!Number.isInteger(parsedMmk) || parsedMmk < 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid donation amount. Please enter a valid positive amount (minimum 100 MMK)."
            });
        }
        const validPaymentMethod = (paymentMethod || "KPAY").toUpperCase();

        // ── 1. Validate 6-digit transaction format ─────────────────────────
        const cleanLast6 = transactionLast6 ? String(transactionLast6).trim() : "";
        if (!/^\d{6}$/.test(cleanLast6)) {
            return res.status(400).json({
                success: false,
                message: "ကျေးဇူးပြု၍ ငွေလွှဲအမှတ်၏ နောက်ဆုံး ၆ လုံး (6 digits) ကို မှန်ကန်စွာ ဖြည့်သွင်းပါ။ (ဥပမာ - 549771)"
            });
        }

        // ── 2. Enforce 6-digit Uniqueness (Cannot be repeated / reused) ─────
        const existingTx = await prisma.coffeeTip.findFirst({
            where: { transactionLast6: cleanLast6 }
        });
        if (existingTx) {
            return res.status(400).json({
                success: false,
                message: `ဤငွေလွှဲအမှတ် (${cleanLast6}) သည် အသုံးပြုပြီးဖြစ်ပါသည်။ တစ်ကြိမ်သာ အသုံးပြုခွင့်ရှိပါသည်။ (This transaction number has already been used and cannot be repeated.)`
            });
        }

        // ── 3. Validate Screenshot Upload ──────────────────────────────────
        if (!screenshot || typeof screenshot !== "string" || !screenshot.startsWith("data:image/")) {
            return res.status(400).json({
                success: false,
                message: "ကျေးဇူးပြု၍ ငွေလွှဲပြေစာ Screenshot ကို ထည့်သွင်းပေးပါ။ (Please upload your payment screenshot.)"
            });
        }

        const receiptResult = await processReceiptScreenshot(screenshot);
        if (!receiptResult) {
            return res.status(400).json({
                success: false,
                message: "Invalid screenshot format. Please upload a PNG, JPG, or WEBP image."
            });
        }

        // ── 4. Enforce Screenshot Uniqueness (Cannot be repeated / reused) ──
        const existingScreenshot = await prisma.coffeeTip.findFirst({
            where: { screenshotHash: receiptResult.hash }
        });
        if (existingScreenshot) {
            return res.status(400).json({
                success: false,
                message: "ဤငွေလွှဲ Screenshot ပြေစာသည် တင်ပြီးဖြစ်ပါသည်။ ထပ်မံအသုံးပြု၍ မရပါ။ (This transfer screenshot has already been used and cannot be repeated.)"
            });
        }

        // ── 5. Optional OCR Check (Non-blocking: Admin reviews & approves regardless of OCR match) ──
        let ocrMatched = false;
        try {
            const ocrVerification = await verifyDigitsWithOCR(receiptResult.buffer, cleanLast6);
            ocrMatched = Boolean(ocrVerification && ocrVerification.matched);
        } catch (ocrErr) {
            console.warn("OCR check skipped:", ocrErr.message);
        }

        // ── 6. Create CoffeeTip Record with PENDING status ────────────────
        const newTip = await prisma.coffeeTip.create({
            data: {
                postId,
                receiverId: post.authorId,
                senderId: currentUserId,
                senderName: finalSenderName,
                amount: 1,
                amountMmk: parsedMmk,
                awardType: validAwardType,
                message: message ? message.trim().slice(0, 500) : null,
                paymentMethod: validPaymentMethod,
                transactionLast6: cleanLast6,
                screenshotUrl: receiptResult.url,
                screenshotHash: receiptResult.hash,
                status: "PENDING"
            },
            include: {
                sender: {
                    select: { id: true, username: true, avatarUrl: true }
                }
            }
        });

        // Compute updated total approved coffees for this post
        const totalCoffees = await prisma.coffeeTip.count({
            where: { postId, status: 'APPROVED' }
        });

        // Compute updated author total approved coffees and author total mmk across ALL posts
        const authorTips = await prisma.coffeeTip.findMany({
            where: { receiverId: post.authorId, status: 'APPROVED' },
            select: { amount: true, amountMmk: true }
        });
        const authorTotalCoffees = authorTips.length;
        const authorTotalMmk = authorTips.reduce((sum, t) => sum + (t.amountMmk || 0), 0);

        const isAuthor = currentUserId === post.authorId;

        await createNotification({
            userId: post.authorId,
            actorId: currentUserId,
            type: "COFFEE_SUBMITTED",
            title: "New coffee gift submitted",
            message: `${finalSenderName} sent a ${validAwardType.toLowerCase()} gift (${parsedMmk.toLocaleString()} MMK) awaiting admin approval`,
            link: `/posts/${postId}`,
            postId,
        });

        await notifyAdmins({
            actorId: currentUserId,
            type: "COFFEE_PENDING_ADMIN",
            title: "Pending coffee donation",
            message: `${finalSenderName} submitted a ${parsedMmk.toLocaleString()} MMK donation for verification`,
            link: "/admin/donations",
            postId,
        });

        return res.json({
            success: true,
            status: "PENDING",
            ocrMatched,
            tip: newTip,
            totalCoffees,
            authorTotalCoffees,
            authorTotalMmk: isAuthor ? authorTotalMmk : null,
            authorId: post.authorId,
            message: "Thank you! Your transfer slip has been sent for Admin approval. Once approved, your gift and message will appear on the author's page."
        });
    } catch (err) {
        console.error("giveCoffeeTip error:", err);
        return res.status(500).json({ success: false, message: "Failed to process coffee appreciation." });
    }
};

// Fetch author tip info & KBZ QR for a post (used by global modal on feeds & post page)
const getPostTipInfo = async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
        if (isNaN(postId)) return res.status(400).json({ success: false, message: "Invalid post ID" });

        const post = await prisma.post.findUnique({
            where: { id: postId },
            select: {
                id: true,
                title: true,
                author: {
                    select: {
                        id: true,
                        username: true,
                        avatarUrl: true,
                        acceptCoffee: true,
                        kbzQrUrl: true,
                        kbzAccountName: true,
                        kbzPhone: true,
                        waveAccountName: true,
                        wavePhone: true,
                        ayaAccountName: true,
                        ayaPhone: true,
                        otherPayments: true,
                        buyMeACoffeeUrl: true
                    }
                },
                coffeeTips: {
                    select: { amount: true }
                }
            }
        });

        if (!post) return res.status(404).json({ success: false, message: "Post not found" });

        const totalCoffees = await prisma.coffeeTip.count({
            where: { postId: post.id }
        });

        return res.json({
            success: true,
            post: {
                id: post.id,
                title: post.title,
                author: post.author,
                totalCoffees
            }
        });
    } catch (err) {
        console.error("getPostTipInfo error:", err);
        return res.status(500).json({ success: false, message: "Failed to load tip info" });
    }
};

export default {
    getHomePage,
    listArticles,
    listPost,
    showCreateForm,
    createPost,
    showEditForm,
    updatePost,
    deletePost,
    showPost,
    recordView,
    giveCoffeeTip,
    getPostTipInfo,
    toggleFollow,
    toggleReaction,
    updateRepostNote,
    toggleBookmark,
    createComment,
    updateComment,
    deleteComment,
    toggleCommentLike,
};