const store = require('../models/store');
const { generateId, generateTimeSlots, getTomorrowDate } = require('../utils/helpers');
const { NotFoundError, ValidationError } = require('../middleware/errorHandler');

/**
 * Slot Service - Doctor availability management
 * 
 * PostgreSQL Migration:
 * - Replace store ops with Slot.findAll(), Slot.create(), etc.
 * - Add database indexes on (doctor_id, date) for query performance
 * - Use Sequelize scopes for common filters
 */
class SlotService {
  /**
   * Create time slots for a doctor
   * PostgreSQL: await Slot.bulkCreate(slotRecords, { transaction: t });
   */
  async createSlots(doctorUserId, { date, startTime, endTime, slotDuration = 30 }) {
    // Find doctor profile
    // PostgreSQL: const doctor = await Doctor.findOne({ where: { userId: doctorUserId } });
    const doctor = store.findOneByField('doctors', 'userId', doctorUserId);
    if (!doctor) {
      throw new NotFoundError('Doctor profile not found');
    }

    // Validate date is not in the past
    const slotDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (slotDate < today) {
      throw new ValidationError('Cannot create slots for past dates');
    }

    // Generate individual time slots
    const timeSlots = generateTimeSlots(startTime, endTime, slotDuration);
    if (timeSlots.length === 0) {
      throw new ValidationError('Invalid time range. No slots can be generated.');
    }

    // Check for overlapping existing slots
    // PostgreSQL: const existing = await Slot.findAll({ where: { doctorId: doctor.id, date, ... } });
    const existingSlots = store.findByField('slots', 'doctorId', doctor.id)
      .filter(s => s.date === date);

    const createdSlots = [];

    for (const ts of timeSlots) {
      // Check overlap
      const hasOverlap = existingSlots.some(existing =>
        (ts.startTime >= existing.startTime && ts.startTime < existing.endTime) ||
        (ts.endTime > existing.startTime && ts.endTime <= existing.endTime)
      );

      if (hasOverlap) {
        console.log(`⚠️ Skipping overlapping slot: ${ts.startTime}-${ts.endTime}`);
        continue;
      }

      const slot = store.add('slots', {
        id: generateId(),
        doctorId: doctor.id,
        date,
        startTime: ts.startTime,
        endTime: ts.endTime,
        isBooked: false,
        isLocked: false,
      });
      createdSlots.push(slot);
    }

    return createdSlots;
  }

  /**
   * Get all slots for a doctor (optionally filtered by date)
   * PostgreSQL: await Slot.findAll({ where: { doctorId, date }, order: [['startTime', 'ASC']] });
   */
  async getDoctorSlots(doctorUserId, date = null) {
    const doctor = store.findOneByField('doctors', 'userId', doctorUserId);
    if (!doctor) {
      throw new NotFoundError('Doctor profile not found');
    }

    let slots = store.findByField('slots', 'doctorId', doctor.id);

    if (date) {
      slots = slots.filter(s => s.date === date);
    }

    // Sort by date then time
    slots.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    });

    // Enrich with doctor info
    const user = store.findById('users', doctorUserId);
    return slots.map(slot => ({
      ...slot,
      doctorName: user ? `Dr. ${user.firstName} ${user.lastName}` : 'Unknown',
      specialization: doctor.specialization,
    }));
  }

  /**
   * Get all available slots (for patients to browse)
   * PostgreSQL: await Slot.findAll({ where: { isBooked: false, isLocked: false, date: { [Op.gte]: today } } });
   */
  async getAvailableSlots(date = null, specialization = null) {
    let slots = store.slots.filter(s => !s.isBooked && !s.isLocked);

    // Filter by date
    if (date) {
      slots = slots.filter(s => s.date === date);
    } else {
      // Only show today and future slots
      const today = new Date().toISOString().split('T')[0];
      slots = slots.filter(s => s.date >= today);
    }

    // Filter by specialization
    if (specialization) {
      const matchingDoctors = store.doctors
        .filter(d => d.specialization.toLowerCase() === specialization.toLowerCase() && d.isAvailable)
        .map(d => d.id);
      slots = slots.filter(s => matchingDoctors.includes(s.doctorId));
    }

    // Sort
    slots.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.startTime.localeCompare(b.startTime);
    });

    // Enrich with doctor info
    return slots.map(slot => {
      const doctor = store.findById('doctors', slot.doctorId);
      const user = doctor ? store.findById('users', doctor.userId) : null;
      return {
        ...slot,
        doctorName: user ? `Dr. ${user.firstName} ${user.lastName}` : 'Unknown',
        specialization: doctor ? doctor.specialization : 'Unknown',
      };
    });
  }

  /**
   * Get tomorrow's available slots for a specific specialization
   * Used when a booking fails to suggest alternatives
   */
  async getTomorrowSlots(specialization = null) {
    const tomorrow = getTomorrowDate();
    return this.getAvailableSlots(tomorrow, specialization);
  }

  /**
   * Find a slot by ID
   * PostgreSQL: await Slot.findByPk(slotId);
   */
  getSlotById(slotId) {
    return store.findById('slots', slotId);
  }

  /**
   * Find alternative doctor slots for migration
   * PostgreSQL: Complex query with JOINs on doctors + slots tables
   */
  async findAlternativeDoctorSlots(originalDoctorId, date, startTime) {
    // Find doctors with same specialization
    const originalDoctor = store.findById('doctors', originalDoctorId);
    if (!originalDoctor) return [];

    const altDoctors = store.doctors.filter(d =>
      d.id !== originalDoctorId &&
      d.specialization === originalDoctor.specialization &&
      d.isAvailable
    );

    const alternatives = [];
    for (const altDoc of altDoctors) {
      const availableSlots = store.findByField('slots', 'doctorId', altDoc.id)
        .filter(s => s.date === date && !s.isBooked && !s.isLocked);

      // Prefer same time slot
      const sameTime = availableSlots.find(s => s.startTime === startTime);
      if (sameTime) {
        const user = store.findById('users', altDoc.userId);
        alternatives.push({
          slot: sameTime,
          doctorName: user ? `Dr. ${user.firstName} ${user.lastName}` : 'Unknown',
          specialization: altDoc.specialization,
          exactMatch: true,
        });
      } else if (availableSlots.length > 0) {
        const user = store.findById('users', altDoc.userId);
        alternatives.push({
          slot: availableSlots[0],
          doctorName: user ? `Dr. ${user.firstName} ${user.lastName}` : 'Unknown',
          specialization: altDoc.specialization,
          exactMatch: false,
        });
      }
    }

    return alternatives;
  }
}

module.exports = new SlotService();
