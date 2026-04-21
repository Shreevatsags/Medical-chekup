/**
 * End-to-End Test Script
 * Tests all core flows of the booking system
 */
const http = require('http');

const BASE = 'http://localhost:3000';

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  let passed = 0, failed = 0;

  function assert(name, condition, detail = '') {
    if (condition) {
      console.log(`  ✅ ${name}`);
      passed++;
    } else {
      console.log(`  ❌ ${name} ${detail}`);
      failed++;
    }
  }

  console.log('\n' + '═'.repeat(55));
  console.log('🧪 END-TO-END API TESTS');
  console.log('═'.repeat(55));

  // ─── 1. HEALTH CHECK ────────────────────────────
  console.log('\n📋 1. Health Check');
  const health = await request('GET', '/health');
  assert('Health endpoint returns OK', health.body.status === 'OK');

  // ─── 2. AUTH: LOGIN ─────────────────────────────
  console.log('\n📋 2. Authentication');
  const patientLogin = await request('POST', '/api/login', { email: 'alice@gmail.com', password: 'Patient@123' });
  assert('Patient login success', patientLogin.body.success === true);
  const patientToken = patientLogin.body.data.token;

  const doctorLogin = await request('POST', '/api/login', { email: 'dr.smith@hospital.com', password: 'Doctor@123' });
  assert('Doctor login success', doctorLogin.body.success === true);
  const doctorToken = doctorLogin.body.data.token;

  const adminLogin = await request('POST', '/api/login', { email: 'admin@hospital.com', password: 'Admin@123' });
  assert('Admin login success', adminLogin.body.success === true);
  const adminToken = adminLogin.body.data.token;

  const badLogin = await request('POST', '/api/login', { email: 'bad@email.com', password: 'wrong' });
  assert('Invalid login rejected', badLogin.body.success === false);

  // ─── 3. AUTH: REGISTER ──────────────────────────
  console.log('\n📋 3. Registration');
  const newPatient = await request('POST', '/api/register', {
    email: 'newpatient@test.com', password: 'Test@12345',
    firstName: 'New', lastName: 'Patient', role: 'patient',
  });
  assert('New patient registration', newPatient.body.success === true);

  const dupeReg = await request('POST', '/api/register', {
    email: 'alice@gmail.com', password: 'Test@12345',
    firstName: 'Dupe', lastName: 'User', role: 'patient',
  });
  assert('Duplicate email rejected', dupeReg.body.success === false);

  // ─── 4. PROFILE ─────────────────────────────────
  console.log('\n📋 4. Profile');
  const profile = await request('GET', '/api/me', null, patientToken);
  assert('Get profile works', profile.body.success === true && profile.body.data.user.email === 'alice@gmail.com');

  const noAuth = await request('GET', '/api/me');
  assert('No auth rejected (401)', noAuth.status === 401);

  // ─── 5. DOCTOR: CREATE SLOTS ────────────────────
  console.log('\n📋 5. Doctor Slot Creation');
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const createSlots = await request('POST', '/api/doctor/create-slot', {
    date: tomorrow, startTime: '16:00', endTime: '18:00', slotDuration: 30,
  }, doctorToken);
  assert('Create slots success', createSlots.body.success === true);
  assert('Created 4 slots (16:00-18:00 / 30min)', createSlots.body.data.slots.length === 4);

  const patientCreateSlot = await request('POST', '/api/doctor/create-slot', {
    date: tomorrow, startTime: '09:00', endTime: '10:00',
  }, patientToken);
  assert('Patient cannot create slots (403)', patientCreateSlot.status === 403);

  // ─── 6. BROWSE AVAILABLE SLOTS ──────────────────
  console.log('\n📋 6. Available Slots');
  const available = await request('GET', '/api/slots/available', null, patientToken);
  assert('Get available slots', available.body.success === true && available.body.data.slots.length > 0);
  console.log(`     → ${available.body.data.slots.length} slots available`);

  const byDate = await request('GET', `/api/slots/available?date=${tomorrow}`, null, patientToken);
  assert('Filter by date works', byDate.body.success === true);

  // ─── 7. BOOK A SLOT ────────────────────────────
  console.log('\n📋 7. Slot Booking');
  const slotToBook = available.body.data.slots[0];
  const booking = await request('POST', '/api/book-slot', { slotId: slotToBook.id, reason: 'Chest pain' }, patientToken);
  assert('Book slot success', booking.body.success === true);
  const bookingId = booking.body.data.booking.id;

  // Try double booking
  const doubleBook = await request('POST', '/api/book-slot', { slotId: slotToBook.id }, patientToken);
  assert('Double booking prevented', doubleBook.body.success === false);

  // Doctor can't book
  const docBook = await request('POST', '/api/book-slot', { slotId: slotToBook.id }, doctorToken);
  assert('Doctor cannot book (403)', docBook.status === 403);

  // ─── 8. MY BOOKINGS ────────────────────────────
  console.log('\n📋 8. My Bookings');
  const myBookings = await request('GET', '/api/my-bookings', null, patientToken);
  assert('Get my bookings', myBookings.body.success === true && myBookings.body.data.bookings.length > 0);

  // ─── 9. WAITLIST ────────────────────────────────
  console.log('\n📋 9. Waitlist');
  // Login as Bob and join waitlist for the booked slot
  const bobLogin = await request('POST', '/api/login', { email: 'bob@gmail.com', password: 'Patient@123' });
  const bobToken = bobLogin.body.data.token;

  const joinWL = await request('POST', '/api/join-waitlist', { slotId: slotToBook.id }, bobToken);
  assert('Join waitlist success', joinWL.body.success === true);
  assert('Waitlist position is #1', joinWL.body.data.position === 1);

  // Charlie joins too
  const charlieLogin = await request('POST', '/api/login', { email: 'charlie@gmail.com', password: 'Patient@123' });
  const charlieToken = charlieLogin.body.data.token;
  const joinWL2 = await request('POST', '/api/join-waitlist', { slotId: slotToBook.id }, charlieToken);
  assert('Second waitlist position is #2', joinWL2.body.data.position === 2);

  // Duplicate waitlist rejected
  const dupeWL = await request('POST', '/api/join-waitlist', { slotId: slotToBook.id }, bobToken);
  assert('Duplicate waitlist rejected', dupeWL.body.success === false);

  // View waitlist
  const myWL = await request('GET', '/api/my-waitlist', null, bobToken);
  assert('View my waitlist', myWL.body.success === true);

  // ─── 10. CANCEL → AUTO-REASSIGN ────────────────
  console.log('\n📋 10. Cancellation + Auto-Reassign');
  const cancel = await request('POST', '/api/cancel-slot', { bookingId }, patientToken);
  assert('Cancel booking success', cancel.body.success === true);
  assert('Auto-reassigned to waitlist patient', cancel.body.data.reassigned === true);

  // Bob should now have a booking
  const bobBookings = await request('GET', '/api/my-bookings', null, bobToken);
  const bobHasBooking = bobBookings.body.data.bookings.some(b => b.status === 'confirmed');
  assert('Bob auto-received the slot', bobHasBooking);

  // ─── 11. DOCTOR UNAVAILABLE + MIGRATION ────────
  console.log('\n📋 11. Doctor Unavailability & Migration');
  const today = new Date().toISOString().split('T')[0];

  // First, book a slot for Alice with Dr. Smith (today)
  const todaySlots = await request('GET', `/api/slots/available?date=${today}`, null, patientToken);
  let smithSlot = null;
  if (todaySlots.body.data.slots.length > 0) {
    smithSlot = todaySlots.body.data.slots[0];
    await request('POST', '/api/book-slot', { slotId: smithSlot.id, reason: 'Check-up' }, patientToken);
  }

  // Admin marks Dr. Smith unavailable
  const unavail = await request('POST', '/api/doctor/unavailable', {
    doctorEmail: 'dr.smith@hospital.com', date: today, reason: 'Emergency leave',
  }, adminToken);
  assert('Mark doctor unavailable', unavail.body.success === true);
  console.log(`     → Migrated: ${unavail.body.data.migrated.length}, Cancelled: ${unavail.body.data.cancelled.length}`);

  // ─── 12. ADMIN DASHBOARD ────────────────────────
  console.log('\n📋 12. Admin Dashboard');
  const dashboard = await request('GET', '/api/admin/dashboard', null, adminToken);
  assert('Dashboard returns stats', dashboard.body.success === true);
  console.log(`     → Users: ${dashboard.body.data.users.total}, Slots: ${dashboard.body.data.slots.total}, Bookings: ${dashboard.body.data.bookings.total}`);

  // Patient can't access admin
  const patientAdmin = await request('GET', '/api/admin/dashboard', null, patientToken);
  assert('Patient cannot access admin (403)', patientAdmin.status === 403);

  // ─── 13. NOTIFICATIONS ──────────────────────────
  console.log('\n📋 13. Notifications');
  const notifications = await request('GET', '/api/admin/notifications', null, adminToken);
  assert('Notifications logged', notifications.body.success === true && notifications.body.data.notifications.length > 0);
  console.log(`     → ${notifications.body.data.notifications.length} notifications sent`);

  // ─── RESULTS ────────────────────────────────────
  console.log('\n' + '═'.repeat(55));
  console.log(`🏁 TEST RESULTS: ${passed} passed, ${failed} failed (${passed + failed} total)`);
  console.log('═'.repeat(55) + '\n');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
