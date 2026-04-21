/**
 * =====================================================
 * IN-MEMORY DATA STORE
 * =====================================================
 * This file simulates a database using in-memory objects.
 * 
 * MIGRATION GUIDE TO POSTGRESQL:
 * - Replace each array with a Sequelize Model
 * - Replace find/filter operations with Model.findAll({ where: ... })
 * - Replace push() with Model.create()
 * - Replace splice/index mutations with Model.update() / Model.destroy()
 * - Add proper indexes on frequently queried fields
 * =====================================================
 */

const store = {
  // ─── USERS TABLE ───────────────────────────────────
  // PostgreSQL: CREATE TABLE users (id UUID PRIMARY KEY, email VARCHAR UNIQUE, ...)
  users: [],

  // ─── DOCTORS TABLE ─────────────────────────────────
  // PostgreSQL: CREATE TABLE doctors (id UUID PRIMARY KEY, user_id UUID REFERENCES users, ...)
  doctors: [],

  // ─── PATIENTS TABLE ────────────────────────────────
  // PostgreSQL: CREATE TABLE patients (id UUID PRIMARY KEY, user_id UUID REFERENCES users, ...)
  patients: [],

  // ─── SLOTS TABLE ───────────────────────────────────
  // PostgreSQL: CREATE TABLE slots (id UUID PRIMARY KEY, doctor_id UUID REFERENCES doctors, 
  //   date DATE, start_time TIME, end_time TIME, is_booked BOOLEAN DEFAULT false, 
  //   is_locked BOOLEAN DEFAULT false, ...)
  slots: [],

  // ─── BOOKINGS TABLE ────────────────────────────────
  // PostgreSQL: CREATE TABLE bookings (id UUID PRIMARY KEY, slot_id UUID REFERENCES slots,
  //   patient_id UUID REFERENCES patients, status VARCHAR DEFAULT 'confirmed', ...)
  bookings: [],

  // ─── WAITLIST TABLE ────────────────────────────────
  // PostgreSQL: CREATE TABLE waitlist (id UUID PRIMARY KEY, slot_id UUID REFERENCES slots,
  //   patient_id UUID REFERENCES patients, position INT, status VARCHAR DEFAULT 'waiting', ...)
  waitlist: [],

  // ─── NOTIFICATIONS TABLE ──────────────────────────
  // PostgreSQL: CREATE TABLE notifications (id UUID PRIMARY KEY, user_id UUID, 
  //   type VARCHAR, message TEXT, read BOOLEAN DEFAULT false, ...)
  notifications: [],
};

/**
 * Helper: Find by ID in any collection
 * PostgreSQL equivalent: SELECT * FROM table WHERE id = $1
 */
store.findById = (collection, id) => {
  return store[collection].find(item => item.id === id) || null;
};

/**
 * Helper: Find by field
 * PostgreSQL equivalent: SELECT * FROM table WHERE field = $1
 */
store.findByField = (collection, field, value) => {
  return store[collection].filter(item => item[field] === value);
};

/**
 * Helper: Find one by field
 * PostgreSQL equivalent: SELECT * FROM table WHERE field = $1 LIMIT 1
 */
store.findOneByField = (collection, field, value) => {
  return store[collection].find(item => item[field] === value) || null;
};

/**
 * Helper: Update item
 * PostgreSQL equivalent: UPDATE table SET ... WHERE id = $1
 */
store.updateById = (collection, id, updates) => {
  const index = store[collection].findIndex(item => item.id === id);
  if (index === -1) return null;
  store[collection][index] = { ...store[collection][index], ...updates, updatedAt: new Date().toISOString() };
  return store[collection][index];
};

/**
 * Helper: Delete item
 * PostgreSQL equivalent: DELETE FROM table WHERE id = $1
 */
store.deleteById = (collection, id) => {
  const index = store[collection].findIndex(item => item.id === id);
  if (index === -1) return false;
  store[collection].splice(index, 1);
  return true;
};

/**
 * Helper: Add item
 * PostgreSQL equivalent: INSERT INTO table (...) VALUES (...)
 */
store.add = (collection, item) => {
  const now = new Date().toISOString();
  const record = { ...item, createdAt: now, updatedAt: now };
  store[collection].push(record);
  return record;
};

module.exports = store;
