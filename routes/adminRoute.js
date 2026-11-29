import express from 'express';
import adminController from '../controller/adminController.js';
import isAdmin from '../middleware/adminMiddleware.js';

const router = express.Router();

// All admin routes are protected by isAdmin
router.use(isAdmin);

// Dashboard & Visitor Activity
router.get('/', adminController.getDashboard);
router.get('/api/visitor-logs', adminController.getVisitorLogsApi);
router.get('/visitor-activity', adminController.getVisitorActivity);
router.get('/visitor-activity/:id', adminController.getVisitorActivity);

// Users
router.get('/users', adminController.getUsers);
router.post('/users/:id/approve-author', adminController.approveAuthorRequest);
router.post('/users/:id/reject-author', adminController.rejectAuthorRequest);
router.post('/users/:id/promote', adminController.promoteToAuthor);
router.post('/users/:id/ban', adminController.banUser);

// Authors
router.get('/authors', adminController.getAuthors);
router.post('/authors/:id/demote', adminController.demoteToUser);
router.post('/authors/:id/ban', adminController.banUser);

// Posts
router.get('/posts', adminController.getPosts);

// Donations & Coffee Tips
router.get('/donations', adminController.getDonations);
router.get('/donations/receipt/:filename', adminController.getDonationReceipt);
router.post('/donations/:id/approve', adminController.approveDonation);
router.post('/donations/:id/reject', adminController.rejectDonation);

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

// Security & Firewall
router.get('/security', adminController.getSecurityLogs);
router.get('/security-logs', adminController.getSecurityLogs);
router.post('/security/block-ip', adminController.blockIpAction);
router.post('/security/unblock-ip', adminController.unblockIpAction);
router.post('/security/clear-logs', adminController.clearSecurityLogs);
router.get('/security/export', adminController.exportSecurityLogs);

// Database Backups (Auto 2x/day & Custom)
router.get('/backups', adminController.getBackups);
router.post('/backups/custom', adminController.createCustomBackupAction);
router.post('/backups/schedule', adminController.updateBackupScheduleAction);
router.get('/backups/download/:filename', adminController.downloadBackup);
router.post('/backups/:id/delete', adminController.deleteBackupAction);

export default router;
