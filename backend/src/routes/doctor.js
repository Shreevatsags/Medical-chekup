const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const authenticate = require('../middleware/auth');
const roleGuard = require('../middleware/roleGuard');

/**
 * Doctor Routes
 * POST /api/doctor/create-slot - Create availability slots (doctor only)
 * GET  /api/doctor/slots       - Get doctor's own slots (doctor only)
 * GET  /api/slots/available    - Get all available slots (any authenticated user)
 */
router.post('/doctor/create-slot', authenticate, roleGuard('doctor'), doctorController.createSlot);
router.get('/doctor/slots', authenticate, roleGuard('doctor'), doctorController.getSlots);
router.get('/slots/available', authenticate, doctorController.getAvailableSlots);

module.exports = router;
