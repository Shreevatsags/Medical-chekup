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
    .filter(a => a.doctorId === doctorId && a.date === date && a.status === "booked")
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

/* ---------------- NEXT AVAILABLE ---------------- */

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
      return { date: d, slots: available };
    }
  }
}

function calculateWaitTime(token) {
  return (token - 1) * CONSULTATION_TIME;
}

/* ---------------- APIs ---------------- */

/* ✅ Create Doctor */
app.post("/api/doctor", (req, res) => {
  const { name, department, phone, address } = req.body;

  if (!name || !department || !phone) {
    return res.status(400).json({ message: "All fields required" });
  }

  const doctor = {
    id: uuid(),
    name,
    department,
    phone,
    address: {
      hospital: address?.hospital || "",
      city: address?.city || "",
      pincode: address?.pincode || ""
    }
  };

  doctors.push(doctor);
  res.json(doctor);
});

/* ✅ Update Doctor Address */
app.post("/api/doctor/address", (req, res) => {
  const { doctorId, address } = req.body;

  const doctor = doctors.find(d => d.id === doctorId);

  if (!doctor) {
    return res.status(404).json({ message: "Doctor not found" });
  }

  doctor.address = {
    hospital: address?.hospital || "",
    city: address?.city || "",
    pincode: address?.pincode || ""
  };

  res.json({ message: "Address updated", doctor });
});

/* ✅ Create Patient */
app.post("/api/patient", (req, res) => {
  const { name, phone, age } = req.body;

  if (!name || !phone) {
    return res.status(400).json({ message: "Name & phone required" });
  }

  let existing = patients.find(p => p.phone === phone);

  if (existing) {
    return res.status(400).json({
      message: "Patient already exists",
      patientId: existing.id
    });
  }

  const patient = { id: uuid(), name, phone, age };

  patients.push(patient);
  res.json(patient);
});

/* ✅ Doctor Leave */
app.post("/api/doctor/leave", (req, res) => {
  doctorLeaves.push(req.body);
  res.json({ message: "Doctor leave added" });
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

/* ✅ Get Slots */
app.get("/api/slots", (req, res) => {
  const { doctorId, date } = req.query;

  if (
    isSunday(date) ||
    isDoctorOnLeave(doctorId, date) ||
    isClinicHoliday(date)
  ) {
    return res.json({ message: "Doctor not available" });
  }

  let slots = applyTimeBlocks(doctorId, date, generateSlots());
  let booked = getBookedSlots(doctorId, date);

  let available = slots.filter(s => !booked.includes(s));

  res.json(available);
});

/* ✅ Cancel */
app.post("/api/cancel", (req, res) => {
  const { doctorId, patientId, date } = req.body;

  let appt = appointments.find(
    a =>
      a.doctorId === doctorId &&
      a.patientId === patientId &&
      a.date === date &&
      a.status === "booked"
  );

  if (!appt) {
    return res.status(404).json({ message: "No active booking found" });
  }

  appt.status = "cancelled";

  res.json({ message: "Appointment cancelled" });
});

/* ✅ Book */
app.post("/api/book", (req, res) => {
  const { doctorId, patientId, date, slot, reason } = req.body;

  if (!reason) {
    return res.status(400).json({ message: "Reason required" });
  }

  const doctor = doctors.find(d => d.id === doctorId);
  const patient = patients.find(p => p.id === patientId);

  if (!doctor || !patient) {
    return res.status(404).json({ message: "Doctor or Patient not found" });
  }

  // 🔥 7-day restriction
  let today = moment().startOf("day");
  let selected = moment(date);

  if (selected.diff(today, "days") > 7) {
    return res.status(400).json({
      message: "Slots are only available within the next 7 days"
    });
  }

  // 🚫 doctor unavailable
  if (
    isSunday(date) ||
    isDoctorOnLeave(doctorId, date) ||
    isClinicHoliday(date)
  ) {
    return res.json({
      message: "Doctor unavailable",
      nextAvailable: findNextAvailable(doctorId, date)
    });
  }

  let already = appointments.find(
    a =>
      a.patientId === patientId &&
      a.date === date &&
      a.status === "booked"
  );

  if (already) {
    let validSlots = applyTimeBlocks(doctorId, date, generateSlots());
    let bookedSlots = getBookedSlots(doctorId, date);

    // ✅ slot still valid
    if (validSlots.includes(already.slot)) {
      return res.status(400).json({
        success: false,
        message: "You already have an active booking",
        data: {
          slot: already.slot,
          date: already.date,
          doctorId: already.doctorId
        },
        action: "Please cancel your existing appointment to book another slot"
      });
    }

    // ❌ slot invalid → suggest new
    let availableSameDay = validSlots.filter(
      s => !bookedSlots.includes(s)
    );

    if (availableSameDay.length > 0) {
      return res.json({
        message: `Your booked slot (${already.slot}) is no longer available`,
        action: "Cancel your slot and book another",
        sameDayAvailability: {
          date: date,
          slots: availableSameDay
        }
      });
    }

    let next = findNextAvailable(doctorId, date);

    return res.json({
      message: `Your booked slot (${already.slot}) is no longer available`,
      action: "Cancel and book next available",
      nextAvailable: next
    });
  }

  let allSlots = applyTimeBlocks(doctorId, date, generateSlots());
  let bookedSlots = getBookedSlots(doctorId, date);

  if (bookedSlots.length >= allSlots.length) {
    return res.json({
      message: "All slots booked",
      nextAvailable: findNextAvailable(doctorId, date)
    });
  }

  if (!allSlots.includes(slot)) {
    return res.json({
      message: "Invalid slot",
      nextAvailable: findNextAvailable(doctorId, date)
    });
  }

  if (bookedSlots.includes(slot)) {
    return res.json({
      message: "Slot full",
      nextAvailable: findNextAvailable(doctorId, date)
    });
  }

  let todayAppointments = appointments.filter(
    a => a.doctorId === doctorId && a.date === date && a.status === "booked"
  );

  let token = todayAppointments.length + 1;

  const appointment = {
    doctorId,
    patientId,
    date,
    slot,
    token,
    reason,
    status: "booked"
  };

  appointments.push(appointment);

  res.json({
    message: "Booked",
    appointment: {
      ...appointment,
      doctorName: doctor.name,
      department: doctor.department,
      doctorAddress: doctor.address,
      patientName: patient.name
    },
    waitTime: `${calculateWaitTime(token)} mins`
  });
});

/* ---------------- START ---------------- */

app.listen(3000, () => {
  console.log("Server running on 3000");
});