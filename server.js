const express = require("express");

const doctorRoutes = require("./routes/doctorRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");

const app = express();
app.use(express.json());

app.use("/doctor", doctorRoutes);
app.use("/appointments", appointmentRoutes);

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});