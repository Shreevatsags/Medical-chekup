const { doctors } = require("../db");
const { v4: uuidv4 } = require("uuid");

// Create Doctor
exports.createDoctor = (req, res) => {
  const doctor = {
    id: uuidv4(),
    ...req.body
  };

  doctors.push(doctor);
  res.json(doctor);
};

// Get Doctor
exports.getDoctor = (req, res) => {
  const doctor = doctors.find(d => d.id === req.params.id);
  if (!doctor) return res.status(404).json({ error: "Doctor not found" });
  res.json(doctor);
};