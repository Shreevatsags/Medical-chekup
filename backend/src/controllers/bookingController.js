const bookingService = require('../services/bookingService');
const { apiResponse, asyncHandler } = require('../utils/helpers');

/**
 * Booking Controller - Book, cancel, and view appointments
 */
const bookingController = {
  /**
   * POST /api/book-slot
   * Book an available slot
   */
  bookSlot: asyncHandler(async (req, res) => {
    const { slotId, reason } = req.body;

    if (!slotId) {
      return apiResponse(res, 400, false, 'slotId is required');
    }

    const result = await bookingService.bookSlot(req.user.id, slotId, reason || '');

    return apiResponse(res, 201, true, 'Slot booked successfully', result);
  }),

  /**
   * POST /api/cancel-slot
   * Cancel an existing booking
   */
  cancelSlot: asyncHandler(async (req, res) => {
    const { bookingId } = req.body;

    if (!bookingId) {
      return apiResponse(res, 400, false, 'bookingId is required');
    }

    const result = await bookingService.cancelBooking(req.user.id, bookingId);

    const message = result.reassigned
      ? 'Booking cancelled. Slot has been reassigned to the next waitlisted patient.'
      : 'Booking cancelled successfully. Slot is now available.';

    return apiResponse(res, 200, true, message, result);
  }),

  /**
   * GET /api/my-bookings
   * Get all bookings for the authenticated patient
   */
  getMyBookings: asyncHandler(async (req, res) => {
    const bookings = await bookingService.getPatientBookings(req.user.id);

    return apiResponse(res, 200, true, `Found ${bookings.length} booking(s)`, { bookings });
  }),
};

module.exports = bookingController;
