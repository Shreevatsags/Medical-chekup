const moment = require("moment");

function generateSlots(date, doctor) {
  let slots = [];
  let start = moment(`${date} ${doctor.startTime}`);
  let end = moment(`${date} ${doctor.endTime}`);

  while (start < end) {
    slots.push(start.format("HH:mm"));
    start.add(doctor.slotDuration, "minutes");
  }
  return slots;
}

function removePastSlots(date, slots) {
  const today = moment().format("YYYY-MM-DD");

  if (date !== today) return slots;

  const now = moment().format("HH:mm");
  return slots.filter(slot => slot > now);
}

module.exports = { generateSlots, removePastSlots };