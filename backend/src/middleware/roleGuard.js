const { apiResponse } = require('../utils/helpers');

/**
 * Role-based access control middleware
 * Usage: roleGuard('admin', 'doctor')
 * 
 * @param  {...string} roles - Allowed roles
 */
const roleGuard = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return apiResponse(res, 401, false, 'Authentication required.');
    }

    if (!roles.includes(req.user.role)) {
      return apiResponse(res, 403, false, 
        `Access denied. Required role(s): ${roles.join(', ')}. Your role: ${req.user.role}`
      );
    }

    next();
  };
};

module.exports = roleGuard;
