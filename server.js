const express = require("express");
const app = express();

app.use(express.json());

const bookingRoutes = require("./routes/bookingRoutes");
const patientRoutes = require("./routes/patientRoutes");

app.use("/api", bookingRoutes);
app.use("/api", patientRoutes);

app.listen(3000, () => {
  console.log("Server running on port 3000");
});