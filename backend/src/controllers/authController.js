const authService = require('../services/authService');
const { apiResponse, asyncHandler } = require('../utils/helpers');

/**
 * Auth Controller - Registration & Login
 */
const authController = {
  /**
   * POST /api/register
   */
  register: asyncHandler(async (req, res) => {
    const { email, password, firstName, lastName, role, phone, specialization, experience, dateOfBirth, bloodGroup } = req.body;

    // Basic validation
    if (!email || !password || !firstName || !lastName || !role) {
      return apiResponse(res, 400, false, 'Missing required fields: email, password, firstName, lastName, role');
    }

    if (!['patient', 'doctor', 'admin'].includes(role)) {
      return apiResponse(res, 400, false, 'Role must be: patient, doctor, or admin');
    }

    if (password.length < 6) {
      return apiResponse(res, 400, false, 'Password must be at least 6 characters');
    }

    const result = await authService.register({
      email, password, firstName, lastName, role, phone,
      specialization, experience, dateOfBirth, bloodGroup,
    });

    return apiResponse(res, 201, true, `${role.charAt(0).toUpperCase() + role.slice(1)} registered successfully`, result);
  }),

  /**
   * POST /api/login
   */
  login: asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      return apiResponse(res, 400, false, 'Email and password are required');
    }

    const result = await authService.login(email, password);

    return apiResponse(res, 200, true, 'Login successful', result);
  }),

  /**
   * GET /api/me - Get current user profile
   */
  getProfile: asyncHandler(async (req, res) => {
    return apiResponse(res, 200, true, 'Profile retrieved', { user: req.user });
  }),
};

module.exports = authController;
