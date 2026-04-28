const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/bookingController");

router.post("/book", bookingController.bookAppointment);
router.get("/bookings", bookingController.getAllBookings);
router.get("/bookings/:patientId", bookingController.getBookingByPatient);
router.delete("/reset", bookingController.resetBookings);

module.exports = router;