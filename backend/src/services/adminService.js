const store = require('../models/store');
const { NotFoundError } = require('../middleware/errorHandler');
const notificationService = require('./notificationService');
const slotService = require('./slotService');
const { generateId } = require('../utils/helpers');

/**
 * Admin Service - Doctor unavailability & slot migration
 * 
 * PostgreSQL Migration:
 * - Use transactions for batch updates
 * - Add proper locking for concurrent migrations
 */
class AdminService {
  /**
   * Mark a doctor as unavailable and migrate their bookings
   * 
   * Flow:
   * 1. Mark doctor unavailable
   * 2. Find all their confirmed bookings for the given date
   * 3. For each booking:
   *    a. Try to find same-specialty doctor with available slot
   *    b. If found → auto-migrate booking
   *    c. If not found → cancel booking & notify patient
   * 
   * PostgreSQL:
   *   BEGIN;
   *   UPDATE doctors SET is_available = false WHERE id = $1;
   *   SELECT b.*, s.* FROM bookings b JOIN slots s ON ... WHERE s.doctor_id = $1 AND ...;
   *   -- For each: UPDATE + INSERT
   *   COMMIT;
   */
  async markDoctorUnavailable(doctorUserId, date, reason = '') {
    // Find doctor profile
    const doctor = store.findOneByField('doctors', 'userId', doctorUserId);
    if (!doctor) {
      throw new NotFoundError('Doctor not found');
    }

    const doctorUser = store.findById('users', doctorUserId);
    const doctorName = doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown';

    // Mark doctor unavailable
    store.updateById('doctors', doctor.id, { isAvailable: false });
    console.log(`\n🏥 Doctor ${doctorName} marked UNAVAILABLE for ${date}`);
    console.log(`   Reason: ${reason || 'Not specified'}`);

    // Find all confirmed bookings for this doctor on this date
    const doctorSlots = store.findByField('slots', 'doctorId', doctor.id)
      .filter(s => s.date === date);

    const affectedBookings = [];
    for (const slot of doctorSlots) {
      const booking = store.bookings.find(b =>
        b.slotId === slot.id && b.status === 'confirmed'
      );
      if (booking) {
        affectedBookings.push({ booking, slot });
      }
    }

    console.log(`   📋 Affected bookings: ${affectedBookings.length}`);

    const migrationResults = {
      totalAffected: affectedBookings.length,
      migrated: [],
      cancelled: [],
    };

    // Process each affected booking
    for (const { booking, slot } of affectedBookings) {
      const patient = store.findById('patients', booking.patientId);
      const patientUser = patient ? store.findById('users', patient.userId) : null;

      // Try to find alternative doctor
      const alternatives = await slotService.findAlternativeDoctorSlots(
        doctor.id, date, slot.startTime
      );

      if (alternatives.length > 0) {
        // ─── MIGRATE TO ALTERNATIVE DOCTOR ──────────
        const best = alternatives[0];

        // Cancel old booking
        store.updateById('bookings', booking.id, {
          status: 'migrated',
          migratedAt: new Date().toISOString(),
        });
        store.updateById('slots', slot.id, { isBooked: false });

        // Create new booking with alternative doctor
        store.updateById('slots', best.slot.id, { isBooked: true });
        const newBooking = store.add('bookings', {
          id: generateId(),
          slotId: best.slot.id,
          patientId: booking.patientId,
          reason: `Migrated from ${doctorName} - ${reason}`,
          status: 'confirmed',
          bookedAt: new Date().toISOString(),
          migratedFrom: booking.id,
        });

        // Notify patient
        if (patientUser) {
          notificationService.notify(patientUser.id, 'BOOKING_MIGRATED', {
            date: best.slot.date,
            time: `${best.slot.startTime} - ${best.slot.endTime}`,
            newDoctor: best.doctorName,
            originalDoctor: doctorName,
            newBookingId: newBooking.id,
          });
        }

        migrationResults.migrated.push({
          oldBookingId: booking.id,
          newBookingId: newBooking.id,
          newDoctor: best.doctorName,
          patient: patientUser ? `${patientUser.firstName} ${patientUser.lastName}` : 'Unknown',
        });
      } else {
        // ─── NO ALTERNATIVE → CANCEL & NOTIFY ──────
        store.updateById('bookings', booking.id, {
          status: 'cancelled',
          cancelledAt: new Date().toISOString(),
          cancelReason: `Doctor unavailable: ${reason}`,
        });
        store.updateById('slots', slot.id, { isBooked: false });

        if (patientUser) {
          notificationService.notify(patientUser.id, 'DOCTOR_UNAVAILABLE', {
            doctorName,
            date,
            message: `Your appointment with ${doctorName} on ${date} at ${slot.startTime} has been cancelled. No alternative doctors available. Please rebook.`,
          });
        }

        migrationResults.cancelled.push({
          bookingId: booking.id,
          patient: patientUser ? `${patientUser.firstName} ${patientUser.lastName}` : 'Unknown',
          time: `${slot.startTime} - ${slot.endTime}`,
        });
      }
    }

    console.log(`\n📊 Migration Results:`);
    console.log(`   ✅ Migrated: ${migrationResults.migrated.length}`);
    console.log(`   ❌ Cancelled: ${migrationResults.cancelled.length}\n`);

    return migrationResults;
  }

  /**
   * Get system dashboard stats (admin only)
   */
  getDashboardStats() {
    const today = new Date().toISOString().split('T')[0];

    return {
      users: {
        total: store.users.length,
        doctors: store.users.filter(u => u.role === 'doctor').length,
        patients: store.users.filter(u => u.role === 'patient').length,
        admins: store.users.filter(u => u.role === 'admin').length,
      },
      slots: {
        total: store.slots.length,
        available: store.slots.filter(s => !s.isBooked && !s.isLocked).length,
        booked: store.slots.filter(s => s.isBooked).length,
        today: store.slots.filter(s => s.date === today).length,
      },
      bookings: {
        total: store.bookings.length,
        confirmed: store.bookings.filter(b => b.status === 'confirmed').length,
        cancelled: store.bookings.filter(b => b.status === 'cancelled').length,
        migrated: store.bookings.filter(b => b.status === 'migrated').length,
      },
      waitlist: {
        total: store.waitlist.length,
        waiting: store.waitlist.filter(w => w.status === 'waiting').length,
        promoted: store.waitlist.filter(w => w.status === 'promoted').length,
      },
      notifications: store.notifications.length,
    };
  }
}

module.exports = new AdminService();
