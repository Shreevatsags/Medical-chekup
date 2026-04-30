const moment = require("moment");

function generateSlots(startTime, endTime, duration) {
  const slots = [];
  let current = moment(startTime, "HH:mm");
  const end = moment(endTime, "HH:mm");

  while (current < end) {
    slots.push(current.format("HH:mm"));
    current.add(duration, "minutes");
  }

  return slots;
}

module.exports = { generateSlots };