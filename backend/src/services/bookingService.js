const store = require('../models/store');
const { generateId } = require('../utils/helpers');
const { NotFoundError, ConflictError } = require('../middleware/errorHandler');
const notificationService = require('./notificationService');
const waitlistService = require('./waitlistService');
const queueService = require('./queueService');
const slotService = require('./slotService');

/**
 * Booking Service - Core booking logic with race-condition safety
 * 
 * PostgreSQL Migration:
 * - Use SELECT ... FOR UPDATE for row-level locking
 * - Wrap book/cancel in transactions
 * - Replace isLocked flag with actual DB lock
 */
class BookingService {
  /**
   * Book a slot (race-condition safe using lock flag)
   * 
   * PostgreSQL equivalent:
   *   BEGIN;
   *   SELECT * FROM slots WHERE id = $1 FOR UPDATE;
   *   UPDATE slots SET is_booked = true WHERE id = $1 AND is_booked = false;
   *   INSERT INTO bookings (...) VALUES (...);
   *   COMMIT;
   */
  async bookSlot(patientUserId, slotId, reason = '') {
    // Get patient profile
    // PostgreSQL: const patient = await Patient.findOne({ where: { userId: patientUserId } });
    const patient = store.findOneByField('patients', 'userId', patientUserId);
    if (!patient) {
      throw new NotFoundError('Patient profile not found. Please register as a patient.');
    }

    // Find the slot
    // PostgreSQL: SELECT * FROM slots WHERE id = $1 FOR UPDATE;
    const slot = store.findById('slots', slotId);
    if (!slot) {
      throw new NotFoundError('Slot not found');
    }

    // ─── RACE CONDITION GUARD ──────────────────────
    // Simulate row-level lock using isLocked flag
    // PostgreSQL: FOR UPDATE lock handles this automatically
    if (slot.isLocked) {
      throw new ConflictError('Slot is currently being processed. Please try again.');
    }

    // Acquire lock
    store.updateById('slots', slotId, { isLocked: true });

    try {
      // Check if already booked
      if (slot.isBooked) {
        store.updateById('slots', slotId, { isLocked: false });

        // Suggest alternatives
        const tomorrow = await slotService.getTomorrowSlots();
        const suggestion = tomorrow.length > 0
          ? `Tomorrow's available slots: ${tomorrow.slice(0, 3).map(s => `${s.startTime}-${s.endTime} with ${s.doctorName}`).join(', ')}`
          : 'No slots available tomorrow. Please try joining the waitlist.';

        throw new ConflictError(
          `Slot already booked. ${suggestion}`
        );
      }

      // Check if patient already has a booking at this time
      const existingBooking = store.bookings.find(b =>
        b.patientId === patient.id &&
        b.status === 'confirmed' &&
        store.findById('slots', b.slotId)?.date === slot.date &&
        store.findById('slots', b.slotId)?.startTime === slot.startTime
      );

      if (existingBooking) {
        store.updateById('slots', slotId, { isLocked: false });
        throw new ConflictError('You already have a booking at this time');
      }

      // ─── CREATE BOOKING ──────────────────────────
      // PostgreSQL: INSERT INTO bookings (...) VALUES (...);
      const booking = store.add('bookings', {
        id: generateId(),
        slotId,
        patientId: patient.id,
        reason,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
      });

      // Mark slot as booked
      // PostgreSQL: UPDATE slots SET is_booked = true WHERE id = $1;
      store.updateById('slots', slotId, { isBooked: true, isLocked: false });

      // Get doctor info for notification
      const doctor = store.findById('doctors', slot.doctorId);
      const doctorUser = doctor ? store.findById('users', doctor.userId) : null;
      const patientUser = store.findById('users', patientUserId);

      // Send notification
      notificationService.notify(patientUserId, 'BOOKING_CONFIRMED', {
        bookingId: booking.id,
        date: slot.date,
        time: `${slot.startTime} - ${slot.endTime}`,
        doctor: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
      });

      return {
        booking,
        slot,
        doctorName: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
        patientName: patientUser ? `${patientUser.firstName} ${patientUser.lastName}` : 'Unknown',
      };
    } catch (error) {
      // Release lock on error
      store.updateById('slots', slotId, { isLocked: false });
      throw error;
    }
  }

  /**
   * Cancel a booking
   * 
   * PostgreSQL:
   *   BEGIN;
   *   UPDATE bookings SET status = 'cancelled' WHERE id = $1;
   *   UPDATE slots SET is_booked = false WHERE id = $1;
   *   -- Check waitlist and auto-assign
   *   COMMIT;
   */
  async cancelBooking(patientUserId, bookingId) {
    const patient = store.findOneByField('patients', 'userId', patientUserId);
    if (!patient) {
      throw new NotFoundError('Patient profile not found');
    }

    // Find booking
    // PostgreSQL: const booking = await Booking.findOne({ where: { id: bookingId, patientId: patient.id } });
    const booking = store.findById('bookings', bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (booking.patientId !== patient.id) {
      throw new ConflictError('You can only cancel your own bookings');
    }

    if (booking.status === 'cancelled') {
      throw new ConflictError('Booking is already cancelled');
    }

    // Cancel the booking
    store.updateById('bookings', bookingId, { status: 'cancelled', cancelledAt: new Date().toISOString() });

    // Free the slot
    const slot = store.findById('slots', booking.slotId);
    if (slot) {
      store.updateById('slots', slot.id, { isBooked: false });
    }

    // Notify patient
    notificationService.notify(patientUserId, 'BOOKING_CANCELLED', {
      bookingId,
      date: slot?.date,
      time: slot ? `${slot.startTime} - ${slot.endTime}` : 'Unknown',
    });

    // ─── AUTO-ASSIGN TO WAITLIST ───────────────────
    // Check if anyone is waiting for this slot
    if (slot) {
      const promoted = await waitlistService.promoteNextInLine(slot.id);
      if (promoted) {
        console.log(`🔄 Waitlist auto-promotion: Slot assigned to next patient`);
        return { cancelled: true, reassigned: true, reassignedTo: promoted };
      }
    }

    return { cancelled: true, reassigned: false };
  }

  /**
   * Get patient's bookings
   * PostgreSQL: await Booking.findAll({ where: { patientId }, include: [Slot, Doctor] });
   */
  async getPatientBookings(patientUserId) {
    const patient = store.findOneByField('patients', 'userId', patientUserId);
    if (!patient) {
      throw new NotFoundError('Patient profile not found');
    }

    const bookings = store.findByField('bookings', 'patientId', patient.id);

    // Enrich with slot and doctor info
    return bookings.map(booking => {
      const slot = store.findById('slots', booking.slotId);
      let doctorInfo = null;
      if (slot) {
        const doctor = store.findById('doctors', slot.doctorId);
        const doctorUser = doctor ? store.findById('users', doctor.userId) : null;
        doctorInfo = {
          name: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
          specialization: doctor?.specialization || 'Unknown',
        };
      }

      return {
        ...booking,
        slot: slot ? { date: slot.date, startTime: slot.startTime, endTime: slot.endTime } : null,
        doctor: doctorInfo,
      };
    }).sort((a, b) => {
      // Sort by date descending
      if (!a.slot || !b.slot) return 0;
      return b.slot.date.localeCompare(a.slot.date);
    });
  }
}

module.exports = new BookingService();
