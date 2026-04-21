const store = require('../models/store');
const { generateId } = require('../utils/helpers');
const { NotFoundError, ConflictError } = require('../middleware/errorHandler');
const notificationService = require('./notificationService');
const queueService = require('./queueService');

/**
 * Waitlist Service - FIFO queue management with auto-promotion
 * 
 * PostgreSQL Migration:
 * - Replace array operations with Waitlist model
 * - Use ORDER BY position ASC, created_at ASC for FIFO
 * - Use transactions for atomic promote operations
 * 
 * Redis Migration:
 * - Use Redis sorted sets for the waitlist queue
 * - ZADD waitlist:{slotId} {timestamp} {patientId}
 * - ZPOPMIN for getting next in line
 */
class WaitlistService {
  /**
   * Add patient to waitlist for a specific slot
   * 
   * PostgreSQL: INSERT INTO waitlist (slot_id, patient_id, position, ...) VALUES (...);
   * Redis: ZADD waitlist:{slotId} {Date.now()} {patientId}
   */
  async joinWaitlist(patientUserId, slotId) {
    const patient = store.findOneByField('patients', 'userId', patientUserId);
    if (!patient) {
      throw new NotFoundError('Patient profile not found');
    }

    const slot = store.findById('slots', slotId);
    if (!slot) {
      throw new NotFoundError('Slot not found');
    }

    // Check if already on waitlist for this slot
    const alreadyWaiting = store.waitlist.find(w =>
      w.slotId === slotId &&
      w.patientId === patient.id &&
      w.status === 'waiting'
    );
    if (alreadyWaiting) {
      throw new ConflictError('You are already on the waitlist for this slot');
    }

    // Check if patient already has a confirmed booking for this slot
    const hasBooking = store.bookings.find(b =>
      b.slotId === slotId &&
      b.patientId === patient.id &&
      b.status === 'confirmed'
    );
    if (hasBooking) {
      throw new ConflictError('You already have a confirmed booking for this slot');
    }

    // Calculate position (FIFO)
    const currentQueue = store.waitlist
      .filter(w => w.slotId === slotId && w.status === 'waiting')
      .length;

    const entry = store.add('waitlist', {
      id: generateId(),
      slotId,
      patientId: patient.id,
      position: currentQueue + 1,
      status: 'waiting', // waiting | promoted | expired | cancelled
      joinedAt: new Date().toISOString(),
      promotedAt: null,
      expiresAt: null,
    });

    // Get slot & doctor info for notification
    const doctor = store.findById('doctors', slot.doctorId);
    const doctorUser = doctor ? store.findById('users', doctor.userId) : null;

    notificationService.notify(patientUserId, 'WAITLIST_JOINED', {
      position: entry.position,
      slotDate: slot.date,
      slotTime: `${slot.startTime} - ${slot.endTime}`,
      doctor: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
    });

    return {
      ...entry,
      slot: { date: slot.date, startTime: slot.startTime, endTime: slot.endTime },
      doctorName: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
    };
  }

  /**
   * Promote next patient in waitlist when a slot becomes available
   * This is called automatically on booking cancellation
   * 
   * PostgreSQL:
   *   SELECT * FROM waitlist WHERE slot_id = $1 AND status = 'waiting'
   *   ORDER BY position ASC LIMIT 1 FOR UPDATE;
   *   UPDATE waitlist SET status = 'promoted' WHERE id = $1;
   * 
   * Redis: ZPOPMIN waitlist:{slotId}
   */
  async promoteNextInLine(slotId) {
    // Get waitlist for this slot, sorted by position (FIFO)
    const queue = store.waitlist
      .filter(w => w.slotId === slotId && w.status === 'waiting')
      .sort((a, b) => a.position - b.position);

    if (queue.length === 0) {
      return null;
    }

    const nextInLine = queue[0];
    const patient = store.findById('patients', nextInLine.patientId);
    if (!patient) return null;

    const patientUser = store.findById('users', patient.userId);
    const slot = store.findById('slots', slotId);

    // Mark as promoted with 2-hour confirmation window
    const responseWindowHours = parseInt(process.env.WAITLIST_RESPONSE_WINDOW_HOURS, 10) || 2;
    const expiresAt = new Date(Date.now() + responseWindowHours * 60 * 60 * 1000).toISOString();

    store.updateById('waitlist', nextInLine.id, {
      status: 'promoted',
      promotedAt: new Date().toISOString(),
      expiresAt,
    });

    // Notify patient about promotion
    notificationService.notify(patient.userId, 'WAITLIST_PROMOTED', {
      slotDate: slot?.date,
      slotTime: slot ? `${slot.startTime} - ${slot.endTime}` : 'Unknown',
      expiresAt,
      message: `You have ${responseWindowHours} hours to confirm your booking!`,
    });

    // Queue the auto-expiration timer
    // Future Redis/Bull: waitlistPromotionQueue.add({ waitlistId: nextInLine.id }, { delay: responseWindowHours * 3600000 });
    queueService.addJob('waitlist-expiration', {
      waitlistId: nextInLine.id,
      slotId,
    }, responseWindowHours * 60 * 60 * 1000);

    // Auto-book the slot for the promoted patient
    store.updateById('slots', slotId, { isBooked: true });
    const booking = store.add('bookings', {
      id: generateId(),
      slotId,
      patientId: nextInLine.patientId,
      reason: 'Auto-assigned from waitlist',
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
    });

    console.log(`✅ Waitlist promotion: ${patientUser?.firstName || 'Patient'} auto-booked for slot ${slot?.date} ${slot?.startTime}`);

    return {
      waitlistEntry: nextInLine,
      booking,
      patientName: patientUser ? `${patientUser.firstName} ${patientUser.lastName}` : 'Unknown',
    };
  }

  /**
   * Get waitlist status for a patient
   * PostgreSQL: SELECT * FROM waitlist WHERE patient_id = $1 ORDER BY created_at DESC;
   */
  async getPatientWaitlist(patientUserId) {
    const patient = store.findOneByField('patients', 'userId', patientUserId);
    if (!patient) {
      throw new NotFoundError('Patient profile not found');
    }

    const entries = store.findByField('waitlist', 'patientId', patient.id);

    return entries.map(entry => {
      const slot = store.findById('slots', entry.slotId);
      const doctor = slot ? store.findById('doctors', slot.doctorId) : null;
      const doctorUser = doctor ? store.findById('users', doctor.userId) : null;

      return {
        ...entry,
        slot: slot ? { date: slot.date, startTime: slot.startTime, endTime: slot.endTime } : null,
        doctorName: doctorUser ? `Dr. ${doctorUser.firstName} ${doctorUser.lastName}` : 'Unknown',
      };
    });
  }

  /**
   * Handle expired promotion (patient didn't confirm in time)
   */
  async handleExpiredPromotion(waitlistId, slotId) {
    const entry = store.findById('waitlist', waitlistId);
    if (!entry || entry.status !== 'promoted') return;

    // Mark as expired
    store.updateById('waitlist', waitlistId, { status: 'expired' });

    // Cancel the auto-booking
    const booking = store.bookings.find(b =>
      b.slotId === slotId &&
      b.patientId === entry.patientId &&
      b.status === 'confirmed'
    );
    if (booking) {
      store.updateById('bookings', booking.id, { status: 'expired' });
    }

    // Free the slot
    store.updateById('slots', slotId, { isBooked: false });

    const patient = store.findById('patients', entry.patientId);
    if (patient) {
      notificationService.notify(patient.userId, 'WAITLIST_EXPIRED', {
        message: 'Your waitlist promotion has expired. The slot has been released.',
      });
    }

    // Try to promote the next person
    await this.promoteNextInLine(slotId);
  }
}

module.exports = new WaitlistService();
