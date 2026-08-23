import express from "express";
import postController from "../controller/postController.js";
import auth from "../middleware/authMiddleware.js"
const router = express.Router();
router.get("/", postController.listArticles);
router.get("/new", auth, postController.showCreateForm);
router.post("/", auth, postController.createPost);
router.get("/edit/:id", auth, postController.showEditForm);
router.post('/edit/:id', auth, postController.updatePost);
router.post('/delete/:id', auth, postController.deletePost);
router.get("/:id", postController.showPost);//details post without author
router.post("/follow/:authorId", auth, postController.toggleFollow);
router.post("/:id/view", postController.recordView);
router.post("/:id/reactions", auth, postController.toggleReaction);
router.post("/:id/bookmark", auth, postController.toggleBookmark);
router.post("/:id/comments", auth, postController.createComment);
router.post("/comments/:commentId/edit", auth, postController.updateComment);
router.post("/comments/:commentId/delete", auth, postController.deleteComment);
router.post("/comments/:commentId/like", auth, postController.toggleCommentLike);

export default router;