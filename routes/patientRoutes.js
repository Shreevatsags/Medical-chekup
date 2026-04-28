const express = require("express");
const router = express.Router();
const patientController = require("../controllers/patientController");

router.post("/patient", patientController.addPatient);
router.get("/patients", patientController.getPatients);

module.exports = router;