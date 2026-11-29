import express from 'express';
import adminController from '../controller/adminController.js';

const router = express.Router();

// Public Admin Login routes (mounted before isAdmin middleware)
router.get('/login', adminController.showAdminLogin);
router.post('/login', adminController.adminLogin);

export default router;
