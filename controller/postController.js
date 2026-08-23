import prisma from "../lib/prisma.js";

const listPost = async (req, res) => {
    if (req.session.userId) {
        return res.redirect('/profile/' + req.session.userId);
    }
    res.redirect('/');
};

const getHomePage = async (req, res) => {
    try {
        const currentUserId = req.session.userId;
        const [posts, categories, userBookmarks] = await Promise.all([
            prisma.post.findMany({
                include: {
                    author: true,
                    category: true,
                    tags: true,
                    _count: {
                        select: { comments: true, reactions: true },
                    },
                },
                orderBy: { createdAt: "desc" },
                take: 6,
            }),
            prisma.category.findMany({ orderBy: { name: "asc" } }),
            currentUserId
                ? prisma.bookmark.findMany({
                    where: { userId: currentUserId },
                    select: { postId: true },
                })
                : Promise.resolve([]),
        ]);

        const bookmarkedPostIds = new Set(userBookmarks.map((b) => b.postId));

        const postsWithDetails = posts.map((post) => ({
            ...post,
            readingTime: Math.max(1, Math.ceil(post.content.trim().split(/\s+/).length / 200)),
            isBookmarked: bookmarkedPostIds.has(post.id),
        }));

        res.render("index", {
            title: "Home",
            posts: postsWithDetails,
            categories,
        });
    } catch (error) {
        console.error("Error loading home page:", error);
        res.status(500).send("An error occurred while loading the home page");
    }
};

const listArticles = async (req, res) => {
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

        const postsWithDetails = posts.map((post) => ({
            ...post,
            readingTime: Math.max(1, Math.ceil(post.content.trim().split(/\s+/).length / 200)),
            isBookmarked: bookmarkedPostIds.has(post.id),
        }));

        const totalPages = Math.ceil(totalPosts / POSTS_PER_PAGE);

        res.render("articles", {
            title: "Articles",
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
        console.error("Error fetching articles:", error);
        res.status(500).send("An error occurred while fetching articles");
    }
};



const showCreateForm = async (req, res) => {
    const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
    const tags = await prisma.tag.findMany({ orderBy: { name: 'asc' } });
    res.render("posts/create", { categories, tags });
}

const parseTags = (tagsInput) => {
    if (!tagsInput) return [];
    const tagArray = Array.isArray(tagsInput)
        ? tagsInput.flatMap(t => String(t).split(','))
        : String(tagsInput).split(',');

    const cleanNames = tagArray
        .map(t => t.trim().replace(/^#/, ''))
        .filter(t => t.length > 0);

    const uniqueNames = [...new Set(cleanNames)];

    return uniqueNames.map(name => {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || name.toLowerCase();
        return {
            where: { name },
            create: { name, slug }
        };
    });
};

const createPost = async (req, res) => {
    const { title, content, categoryId, featureImage, tags } = req.body;
    const authorId = req.session.userId;
    if (!authorId) {
        return res.redirect("/auth/login");
    }
    let imageVal = featureImage;
    if (Array.isArray(imageVal)) {
        imageVal = imageVal.find(img => img && typeof img === 'string' && img.trim() !== '') || null;
    }

    const tagConnect = parseTags(tags);

    const post = await prisma.post.create({
        data: {
            title,
            content,
            authorId,
            categoryId: categoryId ? parseInt(categoryId) : null,
            featureImage: imageVal || null,
            ...(tagConnect.length > 0 ? { tags: { connectOrCreate: tagConnect } } : {})
        }
    });
    res.redirect("/profile/" + authorId);
}

// post deatils
const showPost = async (req, res) => {
    const post = await prisma.post.findUnique({
        where: { id: parseInt(req.params.id) },
        include: {
            author: true,
            category: true,
            tags: true,
            comments: {
                where: { parentId: null },
                include: {
                    author: true,
                    likes: true,
                    replies: {
                        include: { author: true, likes: true },
                        orderBy: { createdAt: "asc" }
                    }
                },
                orderBy: { createdAt: "asc" }
            },
        }
    });

    if (!post) {
        return res.status(404).send("Post not found");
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

    let userReactions = {};
    let userClapCount = 0;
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
            },
            include: {
                author: true,
                category: true,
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
            },
            include: {
                author: true,
                category: true,
            },
            take: 5 - allRelated.length,
            orderBy: { createdAt: "desc" },
        });
        allRelated = [...allRelated, ...extra];
    }

    const featuredRelated = allRelated.length > 0 ? allRelated[0] : null;
    const latestRelatedPosts = allRelated.slice(1);

    const totalCommentsCount = await prisma.comment.count({
        where: { postId: post.id }
    });

    res.render("posts/show", {
        post,
        title: post.title,
        isFollowing,
        followersCount,
        reactionCounts,
        userReactions,
        userClapCount,
        isBookmarked,
        featuredRelated,
        latestRelatedPosts,
        totalCommentsCount
    });
}
const showEditForm = async (req, res) => {
    const post = await prisma.post.findUnique({
        where: { id: parseInt(req.params.id) },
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
}


const updatePost = async (req, res) => {
    const { title, content, categoryId, featureImage, tags } = req.body;
    const postId = parseInt(req.params.id);

    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) return res.status(404).send("Post not found");
    if (post.authorId !== req.session.userId) {
        return res.status(403).send("You are not authorized to edit this post");
    }

    let imageVal = featureImage;
    if (Array.isArray(imageVal)) {
        imageVal = imageVal.find(img => img && typeof img === 'string' && img.trim() !== '') || null;
    }

    const tagConnect = parseTags(tags);

    await prisma.post.update({
        where: { id: postId },
        data: {
            title,
            content,
            categoryId: categoryId ? parseInt(categoryId) : null,
            featureImage: imageVal || null,
            tags: {
                set: [],
                ...(tagConnect.length > 0 ? { connectOrCreate: tagConnect } : {})
            }
        }
    });

    res.redirect('/profile/' + req.session.userId);
}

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
    const { type } = req.body;
    if (!currentUserId) return res.status(401).json({ error: "Unauthorized" });
    if (!type) return res.status(400).json({ error: "Reaction type is required" });

    const existing = await prisma.reaction.findUnique({
        where: {
            postId_authorId_type: { postId, authorId: currentUserId, type },
        },
    });

    let userClapCount = 0;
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
        }
    } else {
        if (existing) {
            await prisma.reaction.delete({ where: { id: existing.id } });
        } else {
            await prisma.reaction.create({ data: { postId, authorId: currentUserId, type, count: 1 } });
        }
    }

    const grouped = await prisma.reaction.groupBy({
        by: ["type"],
        where: { postId },
        _sum: { count: true },
        _count: { type: true },
    });
    const reactionCounts = {};
    grouped.forEach((g) => {
        reactionCounts[g.type] = (g._sum && g._sum.count !== null) ? g._sum.count : g._count.type;
    });

    const userReactionRows = await prisma.reaction.findMany({
        where: { postId, authorId: currentUserId },
    });
    const userReactions = {};
    userReactionRows.forEach((r) => {
        userReactions[r.type] = true;
        if (r.type === "LIKE") {
            userClapCount = r.count || 1;
        }
    });

    return res.json({
        success: true,
        reactionCounts,
        userReactions,
        userClapCount,
        maxClapsReached: userClapCount >= 50
    });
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
    const postId = parseInt(req.params.id);
    const currentUserId = req.session.userId;
    const content = (req.body.content || "").trim();
    const parentId = req.body.parentId ? parseInt(req.body.parentId) : null;

    if (!currentUserId) {
        return res.redirect("/auth/login");
    }

    if (!content) {
        return res.redirect("/posts/" + postId + "#comments");
    }

    await prisma.comment.create({
        data: { content, postId, authorId: currentUserId, parentId },
    });

    res.redirect("/posts/" + postId + "#comments");
};

const updateComment = async (req, res) => {
    const commentId = parseInt(req.params.commentId);
    const currentUserId = req.session.userId;
    const content = (req.body.content || "").trim();

    if (!currentUserId) {
        return res.redirect("/auth/login");
    }

    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
    });
    if (!comment) return res.redirect("back");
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
};

const deleteComment = async (req, res) => {
    const commentId = parseInt(req.params.commentId);
    const currentUserId = req.session.userId;

    if (!currentUserId) {
        return res.redirect("/auth/login");
    }

    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
    });
    if (!comment) return res.redirect("back");
    if (comment.authorId !== currentUserId) {
        return res.status(403).send("You are not authorized to delete this comment");
    }
    await prisma.comment.delete({ where: { id: comment.id } });
    res.redirect("/posts/" + comment.postId + "#comments");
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
    }

    const likesCount = await prisma.commentLike.count({
        where: { commentId }
    });

    return res.json({ success: true, isLiked, likesCount });
};

const deletePost = async (req, res) => {
    try {
        const postId = parseInt(req.params.id);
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
    toggleFollow,
    toggleReaction,
    toggleBookmark,
    createComment,
    updateComment,
    deleteComment,
    toggleCommentLike,
};