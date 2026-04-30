const moment = require("moment");
const { generateSlots, removePastSlots } = require("../utils/slotUtils");
const { doctor, doctorLeaves, clinicHolidays, appointments } = require("../data/mockData");

/* ---------------- HELPERS ---------------- */

function isDoctorWorking(date) {
  return doctor.workingDays.includes(moment(date).day());
}

function isDoctorOnLeave(date) {
  return doctorLeaves.includes(date);
}

function isClinicClosed(date) {
  return clinicHolidays.includes(date);
}

function removeBookedSlots(date, slots) {
  const booked = appointments
    .filter(a => a.date === date)
    .map(a => a.time);

  return slots.filter(slot => !booked.includes(slot));
}

/* ---------------- TOKEN + REPORTING ---------------- */

// ✅ Token per day (you can extend to doctorId later)
function generateToken(date, doctorId) {
  const todaysAppointments = appointments.filter(
    a => a.date === date && a.doctorId === doctorId
  );
  return todaysAppointments.length + 1;
}

// ✅ Reporting time (10 mins before slot)
function getReportingTime(time) {
  return moment(time, "HH:mm")
    .subtract(10, "minutes")
    .format("HH:mm");
}

/* ---------------- NEXT AVAILABLE ---------------- */

function findNextAvailable(fromDate) {
  for (let i = 1; i <= 30; i++) {
    let date = moment(fromDate).add(i, "days").format("YYYY-MM-DD");

    // Skip invalid days
    if (isClinicClosed(date)) continue;
    if (!isDoctorWorking(date)) continue;
    if (isDoctorOnLeave(date)) continue;

    let slots = generateSlots(date, doctor);
    slots = removeBookedSlots(date, slots);

    if (slots.length > 0) {
      return { date, slots };
    }
  }

  return { message: "No availability in next 30 days" };
}

/* ---------------- MAIN SLOT FUNCTION ---------------- */

function getAvailableSlots(date) {

  // ❌ Clinic closed
  if (isClinicClosed(date)) {
    return {
      message: "Clinic is closed on selected date",
      nextAvailable: findNextAvailable(date)
    };
  }

  // ❌ Doctor not working
  if (!isDoctorWorking(date)) {
    return {
      message: "Doctor not working on this day",
      nextAvailable: findNextAvailable(date)
    };
  }

  // ❌ Doctor on leave
  if (isDoctorOnLeave(date)) {
    return {
      message: "Doctor is unavailable on selected date",
      nextAvailable: findNextAvailable(date)
    };
  }

  // Generate slots
  let slots = generateSlots(date, doctor);

  // Remove past slots (today)
  slots = removePastSlots(date, slots);

  // Remove booked slots
  slots = removeBookedSlots(date, slots);

  // ❌ Slots full
  if (slots.length === 0) {
    return {
      message: "No slots available",
      nextAvailable: findNextAvailable(date)
    };
  }

  // ✅ Success
  return {
    date,
    slots
  };
}

/* ---------------- EXPORT ---------------- */

module.exports = {
  getAvailableSlots,
  findNextAvailable,
  appointments,
  generateToken,
  getReportingTime
};