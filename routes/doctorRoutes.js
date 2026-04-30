const express = require("express");
const router = express.Router();

const {
  getSlots,
  getNextAvailable
} = require("../controllers/doctorController");

router.get("/:id/slots", getSlots);
router.get("/:id/next-available", getNextAvailable);

module.exports = router;