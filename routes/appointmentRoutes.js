const express = require("express");
const router = express.Router();

const {
  bookAppointment,
  getAllAppointments
} = require("../controllers/appointmentController"); // ✅ correct path

router.post("/", bookAppointment);
router.get("/", getAllAppointments);

module.exports = router;