const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { errorHandler } = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();

// ─── MIDDLEWARE ────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// ─── HEALTH CHECK ─────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Patient-Doctor Booking System',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
  });
});

// ─── API INFO ─────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    service: '🏥 Patient-Doctor Smart Slot Booking System',
    version: '1.0.0',
    storage: 'In-Memory (Migration-ready for PostgreSQL + Redis)',
    endpoints: {
      auth: {
        'POST /api/register': 'Register new user (patient/doctor/admin)',
        'POST /api/login': 'Login and get JWT token',
        'GET /api/me': 'Get current user profile',
      },
      doctor: {
        'POST /api/doctor/create-slot': 'Create availability slots (Doctor)',
        'GET /api/doctor/slots': 'Get doctor\'s slots (Doctor)',
        'GET /api/slots/available': 'Browse available slots (Any user)',
      },
      patient: {
        'POST /api/book-slot': 'Book an available slot (Patient)',
        'POST /api/cancel-slot': 'Cancel a booking (Patient)',
        'GET /api/my-bookings': 'Get patient\'s bookings (Patient)',
      },
      waitlist: {
        'POST /api/join-waitlist': 'Join slot waitlist (Patient)',
        'GET /api/my-waitlist': 'View waitlist entries (Patient)',
      },
      admin: {
        'POST /api/doctor/unavailable': 'Mark doctor unavailable (Admin)',
        'GET /api/admin/dashboard': 'System statistics (Admin)',
        'GET /api/admin/notifications': 'All notifications (Admin)',
        'GET /api/admin/data': 'Debug: view all data (Admin, dev only)',
      },
    },
    testCredentials: {
      admin: { email: 'admin@hospital.com', password: 'Admin@123' },
      doctor1: { email: 'dr.smith@hospital.com', password: 'Doctor@123' },
      doctor2: { email: 'dr.jones@hospital.com', password: 'Doctor@123' },
      patient1: { email: 'alice@gmail.com', password: 'Patient@123' },
      patient2: { email: 'bob@gmail.com', password: 'Patient@123' },
      patient3: { email: 'charlie@gmail.com', password: 'Patient@123' },
    },
  });
});

// ─── API ROUTES ───────────────────────────────────
app.use('/api', routes);

// ─── 404 HANDLER ──────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// ─── ERROR HANDLER ────────────────────────────────
app.use(errorHandler);

module.exports = app;
