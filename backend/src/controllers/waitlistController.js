const waitlistService = require('../services/waitlistService');
const { apiResponse, asyncHandler } = require('../utils/helpers');

/**
 * Waitlist Controller - Join and view waitlist
 */
const waitlistController = {
  /**
   * POST /api/join-waitlist
   * Join the waitlist for a booked slot
   */
  joinWaitlist: asyncHandler(async (req, res) => {
    const { slotId } = req.body;

    if (!slotId) {
      return apiResponse(res, 400, false, 'slotId is required');
    }

    const result = await waitlistService.joinWaitlist(req.user.id, slotId);

    return apiResponse(res, 201, true, `Added to waitlist at position #${result.position}`, result);
  }),

  /**
   * GET /api/my-waitlist
   * Get waitlist entries for the authenticated patient
   */
  getMyWaitlist: asyncHandler(async (req, res) => {
    const entries = await waitlistService.getPatientWaitlist(req.user.id);

    return apiResponse(res, 200, true, `Found ${entries.length} waitlist entry(s)`, { waitlist: entries });
  }),
};

module.exports = waitlistController;
