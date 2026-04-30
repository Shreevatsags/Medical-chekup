const express = require("express");
const router = express.Router();
const {
  createDoctor,
  getDoctor
} = require("../controllers/doctorController");

router.post("/", createDoctor);
router.get("/:id", getDoctor);

module.exports = router;