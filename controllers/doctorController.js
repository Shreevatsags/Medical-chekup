const { getAvailableSlots, findNextAvailable } = require("../services/bookingService");

exports.getSlots = (req, res) => {
  const { date } = req.query;
  const result = getAvailableSlots(date);
  res.json(result);
};

exports.getNextAvailable = (req, res) => {
  const from = req.query.from;
  const result = findNextAvailable(from);
  res.json(result);
};