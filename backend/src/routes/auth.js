const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authenticate = require('../middleware/auth');

/**
 * Auth Routes
 * POST /api/register - Register new user
 * POST /api/login    - Login
 * GET  /api/me       - Get current user profile (protected)
 */
router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', authenticate, authController.getProfile);

module.exports = router;
