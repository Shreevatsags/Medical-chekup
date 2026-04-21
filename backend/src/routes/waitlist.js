const express = require('express');
const router = express.Router();
const waitlistController = require('../controllers/waitlistController');
const authenticate = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');

/**
 * Waitlist Routes
 * POST /api/join-waitlist - Join waitlist for a slot (patient only)
 * GET  /api/my-waitlist   - View patient's waitlist entries (patient only)
 */
router.post('/join-waitlist', authenticate, roleGuard('patient'), waitlistController.joinWaitlist);
router.get('/my-waitlist', authenticate, roleGuard('patient'), waitlistController.getMyWaitlist);

module.exports = router;
