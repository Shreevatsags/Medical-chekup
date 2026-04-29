const doctor = {
  id: 1,
  workingDays: [1,2,3,4,5,6],
  startTime: "10:00",
  endTime: "17:00",
  slotDuration: 30
};

const doctorLeaves = ["2026-04-30"];
const clinicHolidays = ["2026-05-01"];

let appointments = [];

module.exports = {
  doctor,
  doctorLeaves,
  clinicHolidays,
  appointments
};