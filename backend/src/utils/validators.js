const { body, param, query } = require('express-validator');

const validators = {
  // Auth validators
  register: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .withMessage('Password must contain uppercase, lowercase, and number'),
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('role').isIn(['patient', 'doctor', 'admin']).withMessage('Invalid role'),
    body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  ],

  login: [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],

  // Slot validators
  createSlot: [
    body('date').isISO8601().withMessage('Valid date is required (YYYY-MM-DD)'),
    body('startTime')
      .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
      .withMessage('Valid start time is required (HH:MM)'),
    body('endTime')
      .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
      .withMessage('Valid end time is required (HH:MM)'),
    body('slotDuration')
      .optional()
      .isInt({ min: 10, max: 120 })
      .withMessage('Slot duration must be between 10 and 120 minutes'),
  ],

  // Booking validators
  createBooking: [
    body('slotId').isUUID().withMessage('Valid slot ID is required'),
    body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason must be under 500 characters'),
  ],

  // Doctor availability
  updateAvailability: [
    body('date').isISO8601().withMessage('Valid date is required'),
    body('available').isBoolean().withMessage('Available must be a boolean'),
    body('reason').optional().trim().isLength({ max: 500 }),
  ],

  // ID param
  uuidParam: [
    param('id').isUUID().withMessage('Valid UUID is required'),
  ],

  // Date query
  dateQuery: [
    query('date').optional().isISO8601().withMessage('Valid date format (YYYY-MM-DD)'),
    query('doctorId').optional().isUUID().withMessage('Valid doctor ID'),
  ],

  // Waitlist
  joinWaitlist: [
    body('slotId').isUUID().withMessage('Valid slot ID is required'),
    body('preferredDoctorId').optional().isUUID().withMessage('Valid doctor ID'),
  ],
};

module.exports = validators;
