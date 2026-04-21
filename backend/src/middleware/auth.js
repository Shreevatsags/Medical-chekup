const jwt = require('jsonwebtoken');
const store = require('../models/store');
const { apiResponse } = require('../utils/helpers');

/**
 * JWT Authentication Middleware
 * Verifies token and attaches user to req.user
 * 
 * PostgreSQL Migration: Replace store.findById with User.findByPk(decoded.id)
 */
const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return apiResponse(res, 401, false, 'Access denied. No token provided.');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // PostgreSQL: const user = await User.findByPk(decoded.id, { attributes: { exclude: ['password'] } });
    const user = store.findById('users', decoded.id);

    if (!user) {
      return apiResponse(res, 401, false, 'Invalid token. User not found.');
    }

    // Attach user (without password) to request
    const { password, ...userWithoutPassword } = user;
    req.user = userWithoutPassword;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return apiResponse(res, 401, false, 'Token expired. Please login again.');
    }
    if (error.name === 'JsonWebTokenError') {
      return apiResponse(res, 401, false, 'Invalid token.');
    }
    return apiResponse(res, 500, false, 'Authentication failed.');
  }
};

module.exports = authenticate;
