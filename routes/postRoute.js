import express from "express";
import postController from "../controller/postController.js";
import auth from "../middleware/authMiddleware.js"
const router = express.Router();
router.get("/", auth, postController.listPost);
router.get("/new", auth, postController.showCreateForm);
router.post("/", auth, postController.createPost);
router.get("/edit/:id", auth, postController.showEditForm);
router.post('/edit/:id', auth, postController.updatePost);
router.post('/delete/:id', auth, postController.deletePost);
router.get("/:id", postController.showPost);//details post without author

export default router;