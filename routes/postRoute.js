import express from "express";
import postController from "../controller/postController.js";
import auth from "../middleware/authMiddleware.js";
import isAuthorOrAdmin from "../middleware/authorMiddleware.js";

const router = express.Router();
router.get("/", postController.listArticles);
router.get("/new", isAuthorOrAdmin, postController.showCreateForm);
router.get("/create", isAuthorOrAdmin, postController.showCreateForm); // alias so /posts/create never hits /:id
router.post("/", isAuthorOrAdmin, postController.createPost);
router.get("/edit/:id", auth, postController.showEditForm);
router.post('/edit/:id', auth, postController.updatePost);
router.post('/delete/:id', auth, postController.deletePost);
router.get("/:id", postController.showPost); // must stay after all static GET routes
router.post("/follow/:authorId", auth, postController.toggleFollow);
router.get("/:id/tip-info", postController.getPostTipInfo);
router.post("/:id/view", postController.recordView);
router.post("/:id/coffee", auth, postController.giveCoffeeTip);
router.post("/:id/reactions", auth, postController.toggleReaction);
router.post("/:id/repost-note", auth, postController.updateRepostNote);
router.post("/:id/bookmark", auth, postController.toggleBookmark);
router.post("/:id/comments", auth, postController.createComment);
router.post("/comments/:commentId/edit", auth, postController.updateComment);
router.post("/comments/:commentId/delete", auth, postController.deleteComment);
router.post("/comments/:commentId/like", auth, postController.toggleCommentLike);

export default router;