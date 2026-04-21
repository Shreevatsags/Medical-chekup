const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const doctorRoutes = require('./doctor');
const bookingRoutes = require('./booking');
const waitlistRoutes = require('./waitlist');
const adminRoutes = require('./admin');

/**
 * Mount all route modules under /api
 */
router.use('/', authRoutes);
router.use('/', doctorRoutes);
router.use('/', bookingRoutes);
router.use('/', waitlistRoutes);
router.use('/', adminRoutes);

module.exports = router;
