const express = require("express");
const moment = require("moment");
const { v4: uuid } = require("uuid");

const app = express();
app.use(express.json());

/* ---------------- MOCK DATABASE ---------------- */

const doctors = [];
const patients = [];
const appointments = [];
const doctorLeaves = [];
const clinicHolidays = [];
const doctorTimeBlocks = [];

/* ---------------- CONFIG ---------------- */

const CONSULTATION_TIME = 10;

/* ---------------- SLOT GENERATOR ---------------- */

function generateSlots() {
  let slots = [];
  let start = moment("09:00", "HH:mm");
  let end = moment("15:00", "HH:mm");

  while (start < end) {
    let next = start.clone().add(30, "minutes");
    slots.push(`${start.format("HH:mm")} - ${next.format("HH:mm")}`);
    start = next;
  }
  return slots;
}

/* ---------------- HELPERS ---------------- */

function isSunday(date) {
  return moment(date).day() === 0;
}

function isDoctorOnLeave(doctorId, date) {
  return doctorLeaves.some(
    l => l.doctorId === doctorId && l.date === date
  );
}

function isClinicHoliday(date) {
  return clinicHolidays.includes(date);
}

function getBookedSlots(doctorId, date) {
  return appointments
    .filter(a => a.doctorId === doctorId && a.date === date)
    .map(a => a.slot);
}

function applyTimeBlocks(doctorId, date, slots) {
  const blocks = doctorTimeBlocks.filter(
    b => b.doctorId === doctorId && b.date === date
  );

  return slots.filter(slot => {
    let [start] = slot.split(" - ");

    let blocked = blocks.some(b =>
      b.type === "blocked" &&
      start >= b.start &&
      start < b.end
    );

    let forced = blocks.some(b =>
      b.type === "available" &&
      start >= b.start &&
      start < b.end
    );

    return !blocked || forced;
  });
}

/* 🔥 FIXED FUNCTION */
function findNextAvailable(doctorId, startDate) {
  let date = moment(startDate);

  while (true) {
    date.add(1, "day");
    let d = date.format("YYYY-MM-DD");

    if (
      isSunday(d) ||
      isDoctorOnLeave(doctorId, d) ||
      isClinicHoliday(d)
    ) continue;

    let slots = applyTimeBlocks(doctorId, d, generateSlots());
    let booked = getBookedSlots(doctorId, d);

    let available = slots.filter(s => !booked.includes(s));

    if (available.length > 0) {
      return {
        date: d,
        slots: available   // ✅ ALL slots
      };
    }
  }
}

function calculateWaitTime(token) {
  return (token - 1) * CONSULTATION_TIME;
}

/* ---------------- APIs ---------------- */

/* ✅ Create Doctor */
app.post("/api/doctor", (req, res) => {
  const { name, department, phone } = req.body;

  if (!name || !department || !phone) {
    return res.status(400).json({ message: "All fields required" });
  }

  const doctor = {
    id: uuid(),
    name,
    department,
    phone,
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  };

  doctors.push(doctor);
  res.json(doctor);
});

/* ✅ Create Patient */
app.post("/api/patient", (req, res) => {
  const { name, phone, age } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ message: "Name & phone required" });
  }

  const patient = {
    id: uuid(),
    name,
    phone,
    age
  };

  patients.push(patient);
  res.json(patient);
});

/* ✅ Doctor Leave */
app.post("/api/doctor/leave", (req, res) => {
  doctorLeaves.push(req.body);
  res.json({ message: "Leave added" });
});

/* ✅ Clinic Holiday */
app.post("/api/clinic/holiday", (req, res) => {
  clinicHolidays.push(req.body.date);
  res.json({ message: "Holiday added" });
});

/* ✅ Partial Availability */
app.post("/api/doctor/block-time", (req, res) => {
  doctorTimeBlocks.push(req.body);
  res.json({ message: "Time block added" });
});

/* ✅ Get Available Slots */
app.get("/api/slots", (req, res) => {
  const { doctorId, date } = req.query;

  if (
    isSunday(date) ||
    isDoctorOnLeave(doctorId, date) ||
    isClinicHoliday(date)
  ) {
    return res.json({ message: "Doctor not available" });
  }

  let slots = generateSlots();
  slots = applyTimeBlocks(doctorId, date, slots);

  let booked = getBookedSlots(doctorId, date);
  let available = slots.filter(s => !booked.includes(s));

  res.json(available);
});

/* ✅ Book Appointment */
app.post("/api/book", (req, res) => {
  const { doctorId, patientId, date, slot, reason } = req.body;

  if (!reason) {
    return res.status(400).json({ message: "Reason required" });
  }

  // 🚫 Doctor unavailable
  if (
    isSunday(date) ||
    isDoctorOnLeave(doctorId, date) ||
    isClinicHoliday(date)
  ) {
    let next = findNextAvailable(doctorId, date);

    return res.json({
      message: "Doctor unavailable",
      nextAvailable: {
        date: next.date,
        slots: next.slots
      }
    });
  }

  // 🚫 One booking per day
  let already = appointments.find(
  a => a.patientId === patientId && a.date === date
);

if (already) {

  let validSlots = applyTimeBlocks(doctorId, date, generateSlots());
  let bookedSlots = getBookedSlots(doctorId, date);

  // ✅ CASE 1: Slot still valid (same day)
  if (validSlots.includes(already.slot)) {
    return res.json({
      message: `You have already booked for ${already.slot} on ${date}`
    });
  }

  // ❌ CASE 2: Slot invalid (doctor blocked time)
  let availableSameDay = validSlots.filter(
    s => !bookedSlots.includes(s)
  );

  // ✅ SAME DAY alternative exists
  if (availableSameDay.length > 0) {

  let next = findNextAvailable(doctorId, date);

  return res.json({
    message: `Your booked slot (${already.slot}) is no longer available.`,
    
    sameDayAvailability: {
      date: date,
      slots: availableSameDay
    },

    nextDayAvailability: {
      date: next.date,
      slots: next.slots
    }
  });
}

  // 🔁 NO SAME DAY → NEXT DAY
  let next = findNextAvailable(doctorId, date);

  return res.json({
    message: `Your booked slot (${already.slot}) is no longer available. Next available slots are on another day.`,
    nextAvailable: {
      date: next.date,
      slots: next.slots
    }
  });
}

  let allSlots = applyTimeBlocks(doctorId, date, generateSlots());
  let bookedSlots = getBookedSlots(doctorId, date);

  // 🔥 FULL DAY BOOKED
  if (bookedSlots.length >= allSlots.length) {
    let next = findNextAvailable(doctorId, date);

    return res.json({
      message: "All slots are booked",
      nextAvailable: {
        date: next.date,
        slots: next.slots
      }
    });
  }

  // 🚫 Slot invalid
  if (!allSlots.includes(slot)) {
    let next = findNextAvailable(doctorId, date);

    return res.json({
      message: "Slot not available",
      nextAvailable: {
        date: next.date,
        slots: next.slots
      }
    });
  }

  // 🚫 Slot full
  if (bookedSlots.includes(slot)) {
    let next = findNextAvailable(doctorId, date);

    return res.json({
      message: "Slot full",
      nextAvailable: {
        date: next.date,
        slots: next.slots
      }
    });
  }

  let today = appointments.filter(
    a => a.doctorId === doctorId && a.date === date
  );

  let token = today.length + 1;

  const appointment = {
    doctorId,
    patientId,
    date,
    slot,
    token,
    reason
  };

  appointments.push(appointment);

  res.json({
    message: "Booked",
    appointment,
    waitTime: `${calculateWaitTime(token)} mins`
  });
});

/* ✅ Queue */
app.get("/api/queue", (req, res) => {
  const { doctorId, date } = req.query;

  let data = appointments
    .filter(a => a.doctorId === doctorId && a.date === date)
    .map(a => ({
      token: a.token,
      waitTime: calculateWaitTime(a.token)
    }));

  res.json(data);
});

/* ✅ View Appointments */
app.get("/api/appointments", (req, res) => {
  const result = appointments.map(a => {
    const doctor = doctors.find(d => d.id === a.doctorId);
    const patient = patients.find(p => p.id === a.patientId);

    return {
      ...a,
      doctorName: doctor?.name,
      department: doctor?.department,
      patientName: patient?.name,
      phone: patient?.phone
    };
  });

  res.json(result);
});

/* ✅ Reschedule */
app.post("/api/reschedule", (req, res) => {
  const { doctorId, date } = req.body;

  let affected = appointments.filter(
    a => a.doctorId === doctorId && a.date === date
  );

  for (let a of affected) {
    let next = findNextAvailable(doctorId, date);
    a.date = next.date;
    a.slot = next.slots[0]; // ✅ FIXED
  }

  res.json({ message: "Rescheduled", affected });
});

/* ---------------- START ---------------- */

app.listen(3000, () => {
  console.log("Server running on 3000");
});