const dayjs = require("dayjs");
const { bookings, patients } = require("../db");

// CONFIG
const config = {
  workingDays: [1, 2, 3, 4, 5, 6],
  startTime: "09:00",
  endTime: "13:00",
  slotDuration: 15
};

// HELPERS
const isValidPatient = (id) => patients.some(p => p.id === id);

const isWorkingDay = (date) =>
  config.workingDays.includes(dayjs(date).day());

const getTotalSlots = () => {
  const start = dayjs(`2000-01-01 ${config.startTime}`);
  const end = dayjs(`2000-01-01 ${config.endTime}`);
  return end.diff(start, "minute") / config.slotDuration;
};

const getNextWorkingDay = (date) => {
  let next = dayjs(date).add(1, "day");
  while (!isWorkingDay(next)) {
    next = next.add(1, "day");
  }
  return next.format("YYYY-MM-DD");
};

const getReportingTime = (token) => {
  const start = dayjs(`2000-01-01 ${config.startTime}`);
  return start.add((token - 1) * config.slotDuration, "minute")
              .format("HH:mm");
};

// CONTROLLERS

exports.bookAppointment = (req, res) => {
  const { patientId } = req.body;

  if (!isValidPatient(patientId)) {
    return res.status(400).json({ message: "Invalid patient" });
  }

  let date = dayjs().format("YYYY-MM-DD");

  if (!isWorkingDay(date)) {
    date = getNextWorkingDay(date);
  }

  let todayBookings = bookings.filter(b => b.date === date);

  if (todayBookings.length >= getTotalSlots()) {
    date = getNextWorkingDay(date);
    todayBookings = bookings.filter(b => b.date === date);
  }

  const alreadyBooked = bookings.some(
    b => b.patientId === patientId && b.date === date
  );

  if (alreadyBooked) {
    return res.status(400).json({
      message: "Already booked for this day"
    });
  }

  const token = todayBookings.length + 1;
  const reportingTime = getReportingTime(token);

  const booking = { patientId, date, token, reportingTime };
  bookings.push(booking);

  res.json({
    message: "Appointment Confirmed",
    data: booking
  });
};

exports.getAllBookings = (req, res) => {
  res.json(bookings);
};

exports.getBookingByPatient = (req, res) => {
  const data = bookings.filter(
    b => b.patientId === req.params.patientId
  );
  res.json(data);
};

exports.resetBookings = (req, res) => {
  bookings.length = 0;
  res.json({ message: "Bookings cleared" });
};