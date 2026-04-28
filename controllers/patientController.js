const { patients } = require("../db");

exports.addPatient = (req, res) => {
  const { id, name } = req.body;

  patients.push({ id, name });

  res.json({ message: "Patient added" });
};

exports.getPatients = (req, res) => {
  res.json(patients);
};