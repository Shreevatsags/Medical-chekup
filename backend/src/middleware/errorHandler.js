const { apiResponse } = require('../utils/helpers');

/**
 * Global error handling middleware
 * Catches all unhandled errors and returns standardized responses
 */
const errorHandler = (err, req, res, _next) => {
  console.error('❌ Error:', err.message);
  
  if (process.env.NODE_ENV === 'development') {
    console.error(err.stack);
  }

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return apiResponse(res, 400, false, err.message);
  }

  if (err.name === 'ConflictError') {
    return apiResponse(res, 409, false, err.message);
  }

  if (err.name === 'NotFoundError') {
    return apiResponse(res, 404, false, err.message);
  }

  // Default server error
  return apiResponse(res, 500, false, 
    process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message
  );
};

/**
 * Custom error classes for clean error handling
 */
class AppError extends Error {
  constructor(message, name = 'AppError') {
    super(message);
    this.name = name;
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 'NotFoundError');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 'ConflictError');
  }
}

class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, 'ValidationError');
  }
}

module.exports = { errorHandler, AppError, NotFoundError, ConflictError, ValidationError };
