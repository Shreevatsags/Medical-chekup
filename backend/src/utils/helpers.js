const { v4: uuidv4 } = require('uuid');

/**
 * Standardized API response
 */
const apiResponse = (res, statusCode, success, message, data = null) => {
  const response = { success, message, timestamp: new Date().toISOString() };
  if (data !== null) response.data = data;
  return res.status(statusCode).json(response);
};

/**
 * Generate UUID
 * PostgreSQL: Use gen_random_uuid() or uuid-ossp extension
 */
const generateId = () => uuidv4();

/**
 * Generate time slots between start and end time
 * @param {string} startTime - "09:00"
 * @param {string} endTime - "17:00"
 * @param {number} durationMinutes - slot duration (default 30)
 * @returns {Array<{startTime: string, endTime: string}>}
 */
const generateTimeSlots = (startTime, endTime, durationMinutes = 30) => {
  const slots = [];
  const [startHour, startMin] = startTime.split(':').map(Number);
  const [endHour, endMin] = endTime.split(':').map(Number);

  let currentMinutes = startHour * 60 + startMin;
  const totalEndMinutes = endHour * 60 + endMin;

  while (currentMinutes + durationMinutes <= totalEndMinutes) {
    const slotStart = `${String(Math.floor(currentMinutes / 60)).padStart(2, '0')}:${String(currentMinutes % 60).padStart(2, '0')}`;
    const slotEndMin = currentMinutes + durationMinutes;
    const slotEnd = `${String(Math.floor(slotEndMin / 60)).padStart(2, '0')}:${String(slotEndMin % 60).padStart(2, '0')}`;

    slots.push({ startTime: slotStart, endTime: slotEnd });
    currentMinutes = slotEndMin;
  }

  return slots;
};

/**
 * Get tomorrow's date as YYYY-MM-DD
 */
const getTomorrowDate = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
};

/**
 * Get today's date as YYYY-MM-DD
 */
const getTodayDate = () => {
  return new Date().toISOString().split('T')[0];
};

/**
 * Async error wrapper for controllers
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  apiResponse,
  generateId,
  generateTimeSlots,
  getTomorrowDate,
  getTodayDate,
  asyncHandler,
};
