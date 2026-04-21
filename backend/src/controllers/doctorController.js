const slotService = require('../services/slotService');
const { apiResponse, asyncHandler } = require('../utils/helpers');

/**
 * Doctor Controller - Slot management
 */
const doctorController = {
  /**
   * POST /api/doctor/create-slot
   * Create time slots for the authenticated doctor
   */
  createSlot: asyncHandler(async (req, res) => {
    const { date, startTime, endTime, slotDuration } = req.body;

    if (!date || !startTime || !endTime) {
      return apiResponse(res, 400, false, 'Missing required fields: date, startTime, endTime');
    }

    // Validate time format HH:MM
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      return apiResponse(res, 400, false, 'Time must be in HH:MM format (e.g., 09:00, 14:30)');
    }

    if (startTime >= endTime) {
      return apiResponse(res, 400, false, 'Start time must be before end time');
    }

    const slots = await slotService.createSlots(req.user.id, {
      date,
      startTime,
      endTime,
      slotDuration: slotDuration || 30,
    });

    return apiResponse(res, 201, true, `${slots.length} slot(s) created successfully`, { slots });
  }),

  /**
   * GET /api/doctor/slots
   * Get all slots for the authenticated doctor
   * Query: ?date=YYYY-MM-DD
   */
  getSlots: asyncHandler(async (req, res) => {
    const { date } = req.query;
    const slots = await slotService.getDoctorSlots(req.user.id, date || null);

    return apiResponse(res, 200, true, `Found ${slots.length} slot(s)`, { slots });
  }),

  /**
   * GET /api/slots/available
   * Get all available slots (public for patients)
   * Query: ?date=YYYY-MM-DD&specialization=Cardiology
   */
  getAvailableSlots: asyncHandler(async (req, res) => {
    const { date, specialization } = req.query;
    const slots = await slotService.getAvailableSlots(date || null, specialization || null);

    return apiResponse(res, 200, true, `Found ${slots.length} available slot(s)`, { slots });
  }),
};

module.exports = doctorController;
