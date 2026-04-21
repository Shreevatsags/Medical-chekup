const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authenticate = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');

/**
 * Admin Routes
 * POST /api/doctor/unavailable   - Mark doctor unavailable (admin only)
 * GET  /api/admin/dashboard      - System stats (admin only)
 * GET  /api/admin/notifications  - All notifications (admin only)
 * GET  /api/admin/data           - Debug: view all data (admin, dev only)
 */
router.post('/doctor/unavailable', authenticate, roleGuard('admin'), adminController.markDoctorUnavailable);
router.get('/admin/dashboard', authenticate, roleGuard('admin'), adminController.getDashboard);
router.get('/admin/notifications', authenticate, roleGuard('admin'), adminController.getAllNotifications);
router.get('/admin/data', authenticate, roleGuard('admin'), adminController.getAllData);

module.exports = router;
