const moment = require("moment");
const { appointments } = require("../db");
const { generateSlots } = require("./slotService");

function isWorkingDay(doctor, date) {
  const day = moment(date).format("dddd");
  return doctor.availableDays.includes(day);
}

function getBookedSlots(doctorId, date) {
  return appointments.filter(
    a => a.doctorId === doctorId && a.date === date
  );
}

function findNextAvailableDay(doctor, startDate, maxDays = 7) {
  let date = moment(startDate);

  for (let i = 0; i < maxDays; i++) {
    const formattedDate = date.format("YYYY-MM-DD");

    if (isWorkingDay(doctor, formattedDate)) {
      const allSlots = generateSlots(
        doctor.startTime,
        doctor.endTime,
        doctor.slotDuration
      );

      const booked = getBookedSlots(doctor.id, formattedDate);

      if (booked.length < allSlots.length) {
        return {
          date: formattedDate,
          slots: allSlots.map(time => ({
            time,
            isBooked: booked.some(b => b.time === time)
          }))
        };
      }
    }

    date.add(1, "day");
  }

  return null;
}

module.exports = { findNextAvailableDay };