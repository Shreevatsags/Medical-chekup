const express = require("express");
const router = express.Router();
const {
  checkAvailability,
  bookAppointment,
  getAppointments
} = require("../controllers/appointmentController");

router.get("/availability/:doctorId", checkAvailability);
router.post("/", bookAppointment);
router.get("/", getAppointments);

module.exports = router;