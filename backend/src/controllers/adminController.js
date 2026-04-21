const adminService = require('../services/adminService');
const notificationService = require('../services/notificationService');
const queueService = require('../services/queueService');
const store = require('../models/store');
const { apiResponse, asyncHandler } = require('../utils/helpers');

/**
 * Admin Controller - System management
 */
const adminController = {
  /**
   * POST /api/doctor/unavailable
   * Mark a doctor as unavailable and trigger slot migration
   */
  markDoctorUnavailable: asyncHandler(async (req, res) => {
    const { doctorEmail, date, reason } = req.body;

    if (!doctorEmail || !date) {
      return apiResponse(res, 400, false, 'doctorEmail and date are required');
    }

    // Find the doctor by email
    const doctorUser = store.findOneByField('users', 'email', doctorEmail);
    if (!doctorUser || doctorUser.role !== 'doctor') {
      return apiResponse(res, 404, false, 'Doctor not found with that email');
    }

    const result = await adminService.markDoctorUnavailable(doctorUser.id, date, reason || '');

    return apiResponse(res, 200, true, 'Doctor marked as unavailable. Bookings processed.', result);
  }),

  /**
   * GET /api/admin/dashboard
   * Get system statistics
   */
  getDashboard: asyncHandler(async (req, res) => {
    const stats = adminService.getDashboardStats();
    const queueStats = queueService.getStats();

    return apiResponse(res, 200, true, 'Dashboard stats retrieved', {
      ...stats,
      queues: queueStats,
    });
  }),

  /**
   * GET /api/admin/notifications
   * Get all system notifications
   */
  getAllNotifications: asyncHandler(async (req, res) => {
    const notifications = store.notifications
      .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))
      .slice(0, 50);

    return apiResponse(res, 200, true, `Found ${notifications.length} notifications`, { notifications });
  }),

  /**
   * GET /api/admin/data
   * Debug endpoint - view all data (dev only)
   */
  getAllData: asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      return apiResponse(res, 403, false, 'Not available in production');
    }

    return apiResponse(res, 200, true, 'All data', {
      users: store.users.map(u => { const { password, ...rest } = u; return rest; }),
      doctors: store.doctors,
      patients: store.patients,
      slots: store.slots,
      bookings: store.bookings,
      waitlist: store.waitlist,
      notifications: store.notifications.slice(-20),
    });
  }),
};

module.exports = adminController;
