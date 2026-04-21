const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const store = require('../models/store');

/**
 * Seed initial test data into the in-memory store.
 * Call this on server startup for development.
 */
const seedData = async () => {
  console.log('🌱 Seeding test data...');

  // ─── ADMIN USER ──────────────────────────────────
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  store.add('users', {
    id: uuidv4(),
    email: 'admin@hospital.com',
    password: adminPassword,
    firstName: 'System',
    lastName: 'Admin',
    role: 'admin',
    phone: '9999999999',
  });

  // ─── DOCTORS ─────────────────────────────────────
  const doctorPassword = await bcrypt.hash('Doctor@123', 10);

  const doc1Id = uuidv4();
  store.add('users', {
    id: doc1Id,
    email: 'dr.smith@hospital.com',
    password: doctorPassword,
    firstName: 'John',
    lastName: 'Smith',
    role: 'doctor',
    phone: '9000000001',
  });
  store.add('doctors', {
    id: uuidv4(),
    userId: doc1Id,
    specialization: 'Cardiology',
    experience: 15,
    isAvailable: true,
  });

  const doc2Id = uuidv4();
  store.add('users', {
    id: doc2Id,
    email: 'dr.jones@hospital.com',
    password: doctorPassword,
    firstName: 'Sarah',
    lastName: 'Jones',
    role: 'doctor',
    phone: '9000000002',
  });
  store.add('doctors', {
    id: uuidv4(),
    userId: doc2Id,
    specialization: 'Cardiology',
    experience: 10,
    isAvailable: true,
  });

  const doc3Id = uuidv4();
  store.add('users', {
    id: doc3Id,
    email: 'dr.patel@hospital.com',
    password: doctorPassword,
    firstName: 'Raj',
    lastName: 'Patel',
    role: 'doctor',
    phone: '9000000003',
  });
  store.add('doctors', {
    id: uuidv4(),
    userId: doc3Id,
    specialization: 'Dermatology',
    experience: 8,
    isAvailable: true,
  });

  // ─── PATIENTS ────────────────────────────────────
  const patientPassword = await bcrypt.hash('Patient@123', 10);

  const pat1Id = uuidv4();
  store.add('users', {
    id: pat1Id,
    email: 'alice@gmail.com',
    password: patientPassword,
    firstName: 'Alice',
    lastName: 'Brown',
    role: 'patient',
    phone: '8000000001',
  });
  store.add('patients', {
    id: uuidv4(),
    userId: pat1Id,
    dateOfBirth: '1990-05-15',
    bloodGroup: 'O+',
  });

  const pat2Id = uuidv4();
  store.add('users', {
    id: pat2Id,
    email: 'bob@gmail.com',
    password: patientPassword,
    firstName: 'Bob',
    lastName: 'Wilson',
    role: 'patient',
    phone: '8000000002',
  });
  store.add('patients', {
    id: uuidv4(),
    userId: pat2Id,
    dateOfBirth: '1985-11-22',
    bloodGroup: 'A+',
  });

  const pat3Id = uuidv4();
  store.add('users', {
    id: pat3Id,
    email: 'charlie@gmail.com',
    password: patientPassword,
    firstName: 'Charlie',
    lastName: 'Davis',
    role: 'patient',
    phone: '8000000003',
  });
  store.add('patients', {
    id: uuidv4(),
    userId: pat3Id,
    dateOfBirth: '1995-03-10',
    bloodGroup: 'B+',
  });

  // ─── SAMPLE SLOTS (Today + Tomorrow) ────────────
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const doc1Profile = store.findByField('doctors', 'userId', doc1Id)[0];
  const doc2Profile = store.findByField('doctors', 'userId', doc2Id)[0];

  // Dr. Smith - today slots
  const timeSlots = [
    { start: '09:00', end: '09:30' },
    { start: '09:30', end: '10:00' },
    { start: '10:00', end: '10:30' },
    { start: '10:30', end: '11:00' },
    { start: '14:00', end: '14:30' },
    { start: '14:30', end: '15:00' },
  ];

  timeSlots.forEach(slot => {
    store.add('slots', {
      id: uuidv4(),
      doctorId: doc1Profile.id,
      date: today,
      startTime: slot.start,
      endTime: slot.end,
      isBooked: false,
      isLocked: false,
    });
  });

  // Dr. Smith - tomorrow slots
  timeSlots.forEach(slot => {
    store.add('slots', {
      id: uuidv4(),
      doctorId: doc1Profile.id,
      date: tomorrow,
      startTime: slot.start,
      endTime: slot.end,
      isBooked: false,
      isLocked: false,
    });
  });

  // Dr. Jones - today slots
  timeSlots.slice(0, 4).forEach(slot => {
    store.add('slots', {
      id: uuidv4(),
      doctorId: doc2Profile.id,
      date: today,
      startTime: slot.start,
      endTime: slot.end,
      isBooked: false,
      isLocked: false,
    });
  });

  console.log(`✅ Seeded: ${store.users.length} users, ${store.doctors.length} doctors, ${store.patients.length} patients, ${store.slots.length} slots`);
};

module.exports = seedData;
