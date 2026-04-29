const moment = require("moment");
const { appointments } = require("../services/bookingService");
const { findNextAvailable } = require("../services/bookingService");

// BOOK APPOINTMENT
exports.bookAppointment = (req, res) => {
  const { doctorId, phone, date, time } = req.body;

  if (!doctorId || !phone || !date || !time) {
    return res.json({ error: "doctorId, phone, date, time required" });
  }

  const exists = appointments.find(
    a => a.phone === phone && a.date === date && a.doctorId === doctorId
  );

  if (exists) {
    return res.json({ message: "Already booked for this doctor today" });
  }

  const slotTaken = appointments.find(
    a => a.date === date && a.time === time && a.doctorId === doctorId
  );

  if (slotTaken) {
    return res.json({
  message: "Slot already booked for this doctor",
  nextAvailable: findNextAvailable(date)
});
  }

  const doctorAppointments = appointments.filter(
    a => a.date === date && a.doctorId === doctorId
  );

  const token = doctorAppointments.length + 1;

  const reportingTime = moment(time, "HH:mm")
    .subtract(10, "minutes")
    .format("HH:mm");

  const newAppointment = {
    doctorId,
    phone,
    date,
    time,
    token,
    reportingTime
  };

  appointments.push(newAppointment);

  res.json({
    message: "Appointment booked successfully",
    data: newAppointment
  });
};

// GET ALL APPOINTMENTS ✅ (THIS FIXES YOUR ERROR)
exports.getAllAppointments = (req, res) => {
  res.json(appointments);
};