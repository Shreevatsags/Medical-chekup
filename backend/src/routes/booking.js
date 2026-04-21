const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const authenticate = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');

/**
 * Booking Routes
 * POST /api/book-slot    - Book a slot (patient only)
 * POST /api/cancel-slot  - Cancel a booking (patient only)
 * GET  /api/my-bookings  - Get patient's bookings (patient only)
 */
router.post('/book-slot', authenticate, roleGuard('patient'), bookingController.bookSlot);
router.post('/cancel-slot', authenticate, roleGuard('patient'), bookingController.cancelSlot);
router.get('/my-bookings', authenticate, roleGuard('patient'), bookingController.getMyBookings);

module.exports = router;
