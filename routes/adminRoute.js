import express from 'express';
import adminController from '../controller/adminController.js';
import isAdmin from '../middleware/adminMiddleware.js';

const router = express.Router();

// All admin routes are protected by isAdmin
router.use(isAdmin);

// Dashboard
router.get('/', adminController.getDashboard);
router.get('/api/visitor-logs', adminController.getVisitorLogsApi);

// Users
router.get('/users', adminController.getUsers);
router.post('/users/:id/ban', adminController.banUser);

// Posts
router.get('/posts', adminController.getPosts);

// Comments
router.get('/comments', adminController.getComments);
router.post('/comments/:id/delete', adminController.deleteComment);

// Categories
router.get('/categories', adminController.getCategories);
router.post('/categories', adminController.createCategory);
router.post('/categories/:id/update', adminController.updateCategory);
router.post('/categories/:id/delete', adminController.deleteCategory);

// Tags
router.get('/tags', adminController.getTags);
router.post('/tags', adminController.createTag);
router.post('/tags/:id/update', adminController.updateTag);
router.post('/tags/:id/delete', adminController.deleteTag);

export default router;
