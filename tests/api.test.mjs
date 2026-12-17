// Automated API tests for ShifaCare Clinic. Usage: node tests/api.test.mjs [baseUrl]
const BASE = process.argv[2] || 'http://127.0.0.1:8787';
let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${extra}`); }
}
async function req(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, { method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
// next Monday at least 7 days out (Dr. Sarah id=1 works Mon 09:00-13:00)
function futureMonday() {
  const d = new Date(Date.now() + 7 * 864e5);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const MON = futureMonday();
const uniq = Date.now();

console.log(`Testing ${BASE} (booking date ${MON})`);
let r = await req('GET', '/api/health');
check('health ok', r.status === 200 && r.data.ok === true);
r = await req('GET', '/api/meta');
check('meta stats doctors=8 departments=6', r.data.stats?.doctors === 8 && r.data.stats?.departments === 6, JSON.stringify(r.data.stats));
r = await req('GET', '/api/departments');
check('departments list = 6 with doctor_count', r.data.total === 6 && r.data.data[0].doctor_count !== undefined);
r = await req('GET', '/api/departments?search=cardio');
check('departments search filter', r.data.total === 1 && r.data.data[0].slug === 'cardiology');
r = await req('GET', '/api/departments/cardiology');
check('department detail has 2 doctors + availability', r.data.data.doctors?.length === 2 && r.data.data.doctors[0].availability.length > 0);
r = await req('GET', '/api/doctors?limit=50');
check('doctors list = 8', r.data.total === 8);
r = await req('GET', '/api/doctors?department=cardiology');
check('doctors filter by department', r.data.total === 2 && r.data.data.every(d => d.department_slug === 'cardiology'));
r = await req('GET', '/api/doctors?search=sarah');
check('doctors search', r.data.total === 1 && r.data.data[0].name.includes('Sarah'));
r = await req('GET', '/api/doctors?max_fee=2000&sort=fee_asc');
check('doctors fee filter + sort', r.data.data.every(d => d.fee <= 2000) && r.data.data[0].fee <= r.data.data.at(-1).fee);
r = await req('GET', '/api/doctors?day=0');
check('doctors Sunday filter = 0 (clinic closed)', r.data.total === 0);
r = await req('GET', '/api/doctors/dr-sarah-mahmood');
check('doctor profile + availability + related', r.status === 200 && r.data.data.availability.length === 6);
r = await req('GET', `/api/doctors/1/slots?date=${MON}`);
check('slots generated Mon 09:00..12:30 (8 slots)', r.data.available === true && r.data.slots.length === 8 && r.data.slots[0].time === '09:00');
const sunday = (() => { const d = new Date(MON + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); })();
r = await req('GET', `/api/doctors/1/slots?date=${sunday}`);
check('Sunday slots unavailable', r.data.available === false && r.data.slots.length === 0);

// auth
r = await req('POST', '/api/auth/login', { body: { email: 'patient@shifacare.demo', password: 'wrong-password' } });
check('wrong password -> 401', r.status === 401);
r = await req('POST', '/api/auth/login', { body: { email: 'patient@shifacare.demo', password: 'Patient@123' } });
check('demo patient login', r.status === 200 && r.data.user.role === 'patient' && !!r.data.token);
const patient = r.data.token;
r = await req('POST', '/api/auth/login', { body: { email: 'admin@shifacare.demo', password: 'Admin@123' } });
check('demo admin login', r.status === 200 && r.data.user.role === 'admin');
const admin = r.data.token;
r = await req('GET', '/api/auth/me', { token: patient });
check('auth/me patient', r.data.user.email === 'patient@shifacare.demo');
r = await req('GET', '/api/me/appointments');
check('protected route without token -> 401', r.status === 401);
r = await req('POST', '/api/auth/register', { body: { name: 'Test Patient', email: `test${uniq}@demo.example`, password: 'Test@1234', phone: '0300-0000000' } });
check('register new patient -> 201 + token', r.status === 201 && !!r.data.token);
const newPatient = r.data.token;
r = await req('POST', '/api/auth/register', { body: { name: 'Dup', email: `test${uniq}@demo.example`, password: 'Test@1234' } });
check('duplicate email -> 409', r.status === 409);
r = await req('POST', '/api/auth/register', { body: { name: 'X', email: 'bad', password: 'short' } });
check('register validation -> 400', r.status === 400);

// booking flow
r = await req('POST', '/api/appointments', { token: newPatient,
  body: { doctor_id: 1, department_id: 1, appointment_date: MON, time_slot: '09:00', reason: 'Fever and cough check-up' } });
check('book appointment -> 201 pending', r.status === 201 && r.data.status === 'pending', JSON.stringify(r.data));
const apptId = r.data.id;
r = await req('POST', '/api/appointments', { token: patient,
  body: { doctor_id: 1, appointment_date: MON, time_slot: '09:00', reason: 'Same slot attempt' } });
check('double-booking same slot -> 409', r.status === 409, `got ${r.status}`);
r = await req('GET', `/api/doctors/1/slots?date=${MON}`);
check('booked slot now marked booked', r.data.slots.find(s => s.time === '09:00')?.booked === true);
r = await req('POST', '/api/appointments', { token: newPatient,
  body: { doctor_id: 1, appointment_date: sunday, time_slot: '09:00', reason: 'Sunday attempt' } });
check('booking on doctor off-day -> 400', r.status === 400);
r = await req('POST', '/api/appointments', { token: newPatient,
  body: { doctor_id: 1, appointment_date: MON, time_slot: '20:00', reason: 'Outside hours attempt' } });
check('slot outside clinic hours -> 400', r.status === 400);
r = await req('POST', '/api/appointments', { token: newPatient,
  body: { doctor_id: 1, appointment_date: '2020-01-06', time_slot: '09:00', reason: 'Past date attempt' } });
check('past date -> 400', r.status === 400);
r = await req('POST', '/api/appointments', { token: newPatient,
  body: { doctor_id: 3, department_id: 1, appointment_date: MON, time_slot: '10:00', reason: 'Wrong department' } });
check('doctor/department mismatch -> 400', r.status === 400);

// history + cancel
r = await req('GET', '/api/me/appointments', { token: newPatient });
check('patient history contains new booking', r.data.data.some(a => a.id === apptId && a.doctor_name.includes('Sarah')));
r = await req('GET', '/api/me/stats', { token: patient });
check('seeded patient stats (upcoming>=1, completed=1)', r.data.stats.completed === 1 && r.data.stats.upcoming >= 1, JSON.stringify(r.data.stats));
r = await req('PATCH', `/api/appointments/${apptId}/cancel`, { token: patient });
check('cancel someone else\'s appointment -> 403', r.status === 403);
r = await req('PATCH', `/api/appointments/${apptId}/cancel`, { token: newPatient });
check('patient cancels own appointment', r.status === 200);
r = await req('POST', '/api/appointments', { token: patient,
  body: { doctor_id: 1, appointment_date: MON, time_slot: '09:00', reason: 'Re-book freed slot' } });
check('cancelled slot can be re-booked', r.status === 201, `got ${r.status} ${JSON.stringify(r.data)}`);
const rebookedId = r.data.id;

// RBAC
for (const p of ['/api/admin/stats', '/api/admin/doctors', '/api/admin/patients', '/api/admin/appointments', '/api/admin/inquiries']) {
  r = await req('GET', p, { token: patient });
  check(`non-admin GET ${p} -> 403`, r.status === 403);
}
r = await req('POST', '/api/admin/doctors', { token: patient, body: { name: 'Dr. Nope', department_id: 1, specialization: 'X' } });
check('non-admin create doctor -> 403', r.status === 403);

// admin
r = await req('GET', '/api/admin/stats', { token: admin });
check('admin stats', r.status === 200 && r.data.stats.doctors === 8 && r.data.stats.pending >= 1);
r = await req('PATCH', `/api/admin/appointments/${rebookedId}/status`, { token: admin, body: { status: 'confirmed' } });
check('admin confirms appointment', r.status === 200);
r = await req('GET', '/api/me/appointments?status=confirmed', { token: patient });
check('patient sees confirmed status', r.data.data.some(a => a.id === rebookedId));
r = await req('PATCH', `/api/admin/appointments/${rebookedId}/status`, { token: admin, body: { status: 'bogus' } });
check('invalid status -> 400', r.status === 400);
r = await req('GET', '/api/admin/patients?search=ayesha', { token: admin });
check('admin patient search', r.data.total === 1);
r = await req('GET', '/api/admin/appointments?status=pending', { token: admin });
check('admin appointments filter pending', r.data.data.every(a => a.status === 'pending') && r.data.total >= 1);

// admin doctor CRUD
r = await req('POST', '/api/admin/doctors', { token: admin, body: {
  name: 'Dr. Test Doctor', department_id: 1, specialization: 'General Physician', qualification: 'MBBS',
  experience_years: 3, fee: 1500, bio: 'Test doctor (automated test).', room: 'Room T-01',
  availability: [{ day_of_week: 1, start_time: '09:00', end_time: '11:00', slot_minutes: 30 }] } });
check('admin creates doctor -> 201', r.status === 201, JSON.stringify(r.data));
const testDoc = r.data.id;
r = await req('GET', `/api/doctors/${r.data.slug}`);
check('new doctor publicly visible with availability', r.status === 200 && r.data.data.availability.length === 1);
r = await req('PUT', `/api/admin/doctors/${testDoc}`, { token: admin, body: { fee: 1700, room: 'Room T-02' } });
check('admin updates doctor', r.status === 200);
r = await req('GET', '/api/doctors?search=test%20doctor');
check('doctor update persisted (fee 1700)', r.data.data[0]?.fee === 1700);
r = await req('DELETE', `/api/admin/doctors/${testDoc}`, { token: admin });
check('admin deletes doctor', r.status === 200);
r = await req('GET', '/api/doctors?search=test%20doctor');
check('deleted doctor gone', r.data.total === 0);

// contact + inquiries
r = await req('POST', '/api/contact', { body: { name: 'Test Visitor', email: 'visitor@test.example', subject: 'Appointment help', message: 'Do you open on Saturday? (test)' } });
check('contact form stored -> 201', r.status === 201);
const inqId = r.data.id;
r = await req('GET', '/api/admin/inquiries?search=test%20visitor', { token: admin });
check('admin sees inquiry', r.data.data.some(i => i.id === inqId && i.status === 'new'));
r = await req('PATCH', `/api/admin/inquiries/${inqId}`, { token: admin, body: { status: 'contacted' } });
check('admin updates inquiry status', r.status === 200);
r = await req('DELETE', `/api/admin/inquiries/${inqId}`, { token: admin });
check('admin deletes inquiry', r.status === 200);

// pagination shape
r = await req('GET', '/api/doctors?limit=3&page=2');
check('pagination page2 limit3', r.data.data.length === 3 && r.data.pages === 3 && r.data.total === 8);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
