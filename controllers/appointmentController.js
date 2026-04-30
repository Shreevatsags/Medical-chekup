const { appointments, doctors } = require("../db");
const { v4: uuidv4 } = require("uuid");
const { findNextAvailableDay } = require("../services/availabilityService");

// Check Availability
exports.checkAvailability = (req, res) => {
  const { doctorId } = req.params;
  const { date } = req.query;

  const doctor = doctors.find(d => d.id === doctorId);
  if (!doctor) return res.status(404).json({ error: "Doctor not found" });

  const result = findNextAvailableDay(doctor, date);

  if (!result) {
    return res.json({
      message: "No appointments available in next few days"
    });
  }

  if (result.date === date) {
    return res.json({
      message: "Slots available today",
      ...result
    });
  }

  return res.json({
  message: `No appointments available today. Next available appointment is on ${result.date}.`,
  nextAvailableDate: result.date,
  slots: result.slots
});
};

// Book Appointment
exports.bookAppointment = (req, res) => {
  const {
    doctorId,
    date,
    time,
    patientPhone,
    patientName,
    reason
  } = req.body;

  const exists = appointments.find(
    a =>
      a.doctorId === doctorId &&
      a.date === date &&
      a.time === time
  );

  if (exists) {
    return res.status(400).json({ error: "Slot already booked" });
  }

  const appointment = {
    id: uuidv4(),
    doctorId,
    date,
    time,
    patientPhone,
    patientName,
    reason
  };

  appointments.push(appointment);

  res.json({
    message: "Appointment booked successfully",
    appointment
  });
};

// Get Appointments
exports.getAppointments = (req, res) => {
  const { doctorId, date } = req.query;

  const result = appointments.filter(
    a =>
      (!doctorId || a.doctorId === doctorId) &&
      (!date || a.date === date)
  );

  res.json(result);
};