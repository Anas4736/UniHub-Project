const express = require('express');
const oracledb = require('oracledb');
const crypto = require('node:crypto');
const path = require('node:path');
const { promisify } = require('node:util');
const { getConnection, initPool, closePool } = require('./db');
const { performance } = require('node:perf_hooks');
const { AsyncLocalStorage } = require('node:async_hooks');
const requestContext = new AsyncLocalStorage();
let requestSequence = 0;

const app = express();
const scrypt = promisify(crypto.scrypt);
const sessions = new Map();
const attempts = new Map();
const SESSION_MS = 60 * 60 * 1000;
const COOKIE = 'unihub_session';
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' };
const dummyHash = 'scrypt$' + '00'.repeat(16) + '$' + '00'.repeat(64);
// Timing only: never log request bodies, query parameters, SQL binds or credentials.
app.use((req, res, next) => {
  const id = ++requestSequence;
  const start = performance.now();
  const log = (outcome) => {
    const route = typeof req.route?.path === 'string' ? req.route.path : '(unmatched)';
    console.log(`[http #${id}] ${req.method} ${route} ${outcome} ${Math.round(performance.now() - start)}ms`);
  };
  res.once('finish', () => log(res.statusCode));
  res.once('close', () => { if (!res.writableFinished) log('client disconnected'); });
  requestContext.run({ id }, next);
});
app.use(express.json({ limit: '16kb' }));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

async function query(sql, binds = {}) {
  const start = performance.now();
  const id = requestContext.getStore()?.id ?? '-';
  let connection;
  let acquired;
  let executed;
  let status = 'ok';
  try {
    connection = await getConnection();
    acquired = performance.now();
    const result = await connection.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    executed = performance.now();
    return result.rows;
  } catch (error) {
    status = error.code || error.name || 'error';
    throw error;
  } finally {
    try {
      if (connection) await connection.close(); // Returns it to the pool.
    } catch (error) {
      if (status === 'ok') { status = error.code || error.name; throw error; }
      console.error(`[db #${id}] connection release failed:`, error.code || error.name);
    } finally {
      const end = performance.now();
      const ms = n => Math.round(n);
      console.log(`[db #${id}] acquire=${ms((acquired ?? end) - start)}ms sql=${acquired === undefined ? '-' : ms((executed ?? end) - acquired) + 'ms'} total=${ms(end - start)}ms status=${status}`);
    }
  }
}

async function verifyPassword(password, stored) {
  const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/i.exec(stored || '');
  if (!match) return false;
  const actual = await scrypt(password, Buffer.from(match[1], 'hex'), 64);
  return crypto.timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}

function publicUser(row) {
  return { userId: row.USER_ID, loginName: row.LOGIN_NAME, role: row.USER_ROLE,
    studentId: row.STUDENT_ID, facultyId: row.FACULTY_ID };
}
function getToken(req) {
  const match = /(?:^|;\s*)unihub_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return match ? match[1] : null;
}
function purgeExpired() {
  const now = Date.now();
  for (const [token, session] of sessions) if (session.expires <= now) sessions.delete(token);
  for (const [ip, attempt] of attempts) if (attempt.expires <= now) attempts.delete(ip);
}
const cleanup = setInterval(purgeExpired, 60000); cleanup.unref();
function limitLogin(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  let a = attempts.get(ip);
  if (!a || a.expires <= now) a = { count: 0, expires: now + 60000 };
  if (a.count >= 10) return res.status(429).json({ success: false, message: 'Too many login attempts. Try again in a minute.' });
  a.count++; attempts.set(ip, a); next();
}
// All protected routes must use this middleware. Identity comes from Oracle, not the browser.
async function requireAuth(req, res, next) {
  try {
    const token = getToken(req);
    const session = sessions.get(token);
    if (!session || session.expires <= Date.now()) {
      if (token) sessions.delete(token);
      return res.status(401).json({ success: false, message: 'Login required' });
    }
    const rows = await query(`SELECT user_id, login_name, user_role, student_id, faculty_id
      FROM users WHERE user_id = :id AND is_active = 'Y'`, { id: session.userId });
    if (!rows.length) {
      sessions.delete(token);
      return res.status(401).json({ success: false, message: 'Login required' });
    }
    req.user = publicUser(rows[0]); next();
  } catch (error) { next(error); }
}
function requireRole(...roles) {
  return (req, res, next) => roles.includes(req.user?.role) ? next() :
    res.status(403).json({ success: false, message: 'Access denied for this role' });
}
app.get('/', (req, res, next) => {
  if (process.env.NODE_ENV === 'production') return next();
  res.send('UniHub Backend is Running');
});
app.get('/api/health', async (req, res, next) => {
  try {
    const rows = await query(`SELECT (SELECT COUNT(*) FROM students) AS students,
      (SELECT COUNT(*) FROM courses) AS courses,
      (SELECT COUNT(*) FROM attendance) AS attendance_records FROM dual`);
    res.json({ success: true, database: 'Connected', data: rows[0] });
  } catch (error) { next(error); }
});
app.post('/api/auth/login', limitLogin, async (req, res, next) => {
  try {
    const { loginName, password } = req.body || {};
    if (typeof loginName !== 'string' || !loginName.trim() || loginName.length > 100 ||
        typeof password !== 'string' || !password || password.length > 256) {
      return res.status(400).json({ success: false, message: 'Enter a valid login name and password' });
    }
    const rows = await query(`SELECT user_id, login_name, password_hash, user_role, student_id, faculty_id
      FROM users WHERE login_name = :name AND is_active = 'Y'`, { name: loginName.trim().toLowerCase() });
    const row = rows[0];
    const valid = await verifyPassword(password, row?.PASSWORD_HASH || dummyHash);
    if (!row || !valid) return res.status(401).json({ success: false, message: 'Invalid login name or password' });
    purgeExpired();
    const oldToken = getToken(req);
    if (oldToken) sessions.delete(oldToken);
    if (sessions.size >= 1000) return res.status(503).json({ success: false, message: 'Session limit reached' });
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { userId: row.USER_ID, expires: Date.now() + SESSION_MS });
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS });
    res.json({ success: true, user: publicUser(row) });
  } catch (error) { next(error); }
});
app.get('/api/auth/me', requireAuth, (req, res) => res.json({ success: true, user: req.user }));
app.post('/api/auth/logout', (req, res) => {
  const token = getToken(req); if (token) sessions.delete(token);
  res.clearCookie(COOKIE, cookieOptions);
  res.json({ success: true, message: 'Logged out' });
});
// These routes test permissions without returning private academic records.
for (const role of ['STUDENT', 'FACULTY', 'ADMIN']) {
  app.get('/api/access/' + role.toLowerCase(), requireAuth, requireRole(role),
    (req, res) => res.json({ success: true, role: req.user.role, message: 'Access granted' }));
}
// Phase 5C: student-only academic APIs. Identity is always taken from requireAuth.
// These reporting views are not access-control boundaries by themselves.
function studentGet(path, handler) {
  app.get('/api/student/' + path, requireAuth, requireRole('STUDENT'), async (req, res, next) => {
    try { await handler(req, res, req.user.studentId); } catch (error) { next(error); }
  });
}
const studentProfileSQL = `SELECT s.student_id, s.institution_enrollment_no, s.student_name,
  g.subgroup_code, g.intake_year, p.programme_name, p.programme_id
  FROM students s JOIN subgroups g ON g.subgroup_id = s.subgroup_id
  JOIN programmes p ON p.programme_id = g.programme_id
  WHERE s.student_id = :id`;
const courseSummarySQL = `SELECT enrollment_id, offering_id, term_id, course_code, course_name,
  curriculum_semester, credits, enrollment_status, grade_points, held_units, attended_units,
  absent_units, unrecorded_units, planned_units, attendance_percentage,
  total_assessments, published_assessments, course_max_marks, published_max_marks,
  published_marks, published_percentage, mst_marks, est_marks, quiz_marks, practical_marks, final_marks
  FROM v_student_course_summary WHERE student_id = :id ORDER BY term_id DESC, course_code`;
studentGet('profile', async (req, res, id) => {
  const rows = await query(studentProfileSQL, { id });
  if (!rows.length) return res.status(404).json({ success: false, message: 'Student profile not found' });
  res.json({ success: true, data: rows[0] });
});
studentGet('dashboard', async (req, res, id) => {
  const profile = await query(studentProfileSQL, { id });
  if (!profile.length) return res.status(404).json({ success: false, message: 'Student profile not found' });
  const terms = await query(`SELECT v.term_id, t.academic_year, t.term_name, v.course_count,
    v.registered_credits, v.held_units, v.attended_units, v.unrecorded_units,
    v.overall_attendance, v.graded_credits, v.sgpa
    FROM v_student_term_summary v JOIN academic_terms t ON t.term_id = v.term_id
    WHERE v.student_id = :id ORDER BY t.start_date DESC, v.term_id DESC`, { id });
  const courses = await query(courseSummarySQL, { id });
  res.json({ success: true, data: { profile: profile[0], terms, courses, simulatedAcademicRecords: true } });
});
studentGet('courses', async (req, res, id) => {
  const rows = await query(`SELECT v.offering_id, v.term_id, v.course_code, v.course_name,
    v.curriculum_semester, v.credits, v.enrollment_status,
    t.academic_year, t.term_name
    FROM v_student_course_summary v JOIN academic_terms t ON t.term_id = v.term_id
    WHERE v.student_id = :id ORDER BY t.start_date DESC, v.course_code`, { id });
  res.json({ success: true, data: rows });
});
studentGet('attendance', async (req, res, id) => {
  const rows = await query(`SELECT offering_id, term_id, course_code, course_name,
    held_units, attended_units, absent_units, unrecorded_units, planned_units, attendance_percentage
    FROM v_student_course_summary WHERE student_id = :id ORDER BY term_id DESC, course_code`, { id });
  res.json({ success: true, data: rows });
});
studentGet('results', async (req, res, id) => {
  const summary = await query(`SELECT offering_id, term_id, course_code, course_name, credits,
    mst_marks, est_marks, quiz_marks, practical_marks, published_marks, published_max_marks,
    published_percentage, final_marks, grade_points
    FROM v_student_course_summary WHERE student_id = :id ORDER BY term_id DESC, course_code`, { id });
  const assessments = await query(`SELECT offering_id, term_id, course_code, course_name,
    assessment_id, assessment_name, assessment_type, TO_CHAR(assessment_date,'YYYY-MM-DD') AS assessment_date,
    max_marks, marks_obtained, result_status
    FROM v_student_assessment_detail WHERE student_id = :id
    ORDER BY term_id DESC, course_code, assessment_date, assessment_id`, { id });
  res.json({ success: true, data: { summary, assessments } });
});
studentGet('timetable', async (req, res, id) => {
  const rows = await query(`SELECT tt.timetable_id, o.term_id, c.course_code, c.course_name,
    tt.weekday_no, tt.start_minute, tt.end_minute, tt.session_type, tt.room_no,
    tt.attendance_units, f.faculty_name
    FROM enrollments e JOIN course_offerings o ON o.offering_id = e.offering_id
    JOIN courses c ON c.course_code = o.course_code
    JOIN timetable tt ON tt.offering_id = o.offering_id
    JOIN faculty f ON f.faculty_id = tt.faculty_id
    WHERE e.student_id = :id AND e.enrollment_status <> 'WITHDRAWN'
    ORDER BY o.term_id DESC, tt.weekday_no, tt.start_minute`, { id });
  res.json({ success: true, data: rows });
});
studentGet('resources', async (req, res, id) => {
  const rows = await query(`SELECT r.resource_id, r.offering_id, o.term_id, c.course_code,
    c.course_name, r.resource_title, r.resource_type, r.resource_url,
    TO_CHAR(r.uploaded_at,'YYYY-MM-DD') AS uploaded_date
    FROM enrollments e JOIN course_offerings o ON o.offering_id = e.offering_id
    JOIN courses c ON c.course_code = o.course_code JOIN resources r ON r.offering_id = o.offering_id
    WHERE e.student_id = :id AND e.enrollment_status <> 'WITHDRAWN'
    ORDER BY o.term_id DESC, c.course_code, r.resource_id`, { id });
  res.json({ success: true, data: rows });
});
// POST so future UI can send a JSON scenario. No academic records are modified.
app.post('/api/student/attendance-planner', requireAuth, requireRole('STUDENT'), async (req, res, next) => {
  try {
    const { offeringId, futureAttended = 0, futureMissed = 0, target = 75 } = req.body || {};
    if (!Number.isSafeInteger(offeringId) || offeringId <= 0 || offeringId > 9999999999 ||
        ![futureAttended, futureMissed].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 10000) ||
        typeof target !== 'number' || !Number.isFinite(target) || target <= 0 || target > 100) {
      return res.status(400).json({ success: false, message: 'Invalid offering, attendance units or target' });
    }
    const rows = await query(`SELECT offering_id, course_code, course_name, held_units, attended_units,
      unrecorded_units, planned_units, attendance_percentage
      FROM v_student_course_summary WHERE student_id = :id AND offering_id = :offering`,
      { id: req.user.studentId, offering: offeringId });
    const course = rows[0];
    if (!course) return res.status(404).json({ success: false, message: 'Course offering not found for this student' });
    if (course.UNRECORDED_UNITS > 0) return res.status(409).json({ success: false, message: 'Attendance records are incomplete' });
    if (futureAttended + futureMissed > course.PLANNED_UNITS) return res.status(400).json({ success: false, message: 'Scenario exceeds remaining planned attendance units' });
    const result = await query(`SELECT fn_project_attendance(:attended, :held, :future_attended, :future_missed) AS projected_percentage,
      fn_units_to_target(:attended + :future_attended, :held + :future_attended + :future_missed, :target) AS recovery_units,
      fn_max_miss_units(:attended + :future_attended, :held + :future_attended + :future_missed, :target) AS max_miss_units
      FROM dual`, { attended: course.ATTENDED_UNITS, held: course.HELD_UNITS,
      future_attended: futureAttended, future_missed: futureMissed, target });
    const plan = result[0];
    const remaining = course.PLANNED_UNITS - futureAttended - futureMissed;
    res.json({ success: true, data: { course, scenario: { futureAttended, futureMissed, target },
      projectedPercentage: plan.PROJECTED_PERCENTAGE, recoveryUnits: plan.RECOVERY_UNITS,
      recoveryPossibleWithinSchedule: plan.RECOVERY_UNITS !== null && plan.RECOVERY_UNITS <= remaining,
      maxMissUnits: plan.MAX_MISS_UNITS === null ? null : Math.min(remaining, plan.MAX_MISS_UNITS),
      remainingPlannedUnits: remaining, attendanceUnitNote: 'A lab may count as two units.' } });
  } catch (error) { next(error); }
});

// Phase 5D: faculty reports. Every data query is scoped to authenticated faculty.
function facultyGet(path, handler) {
  app.get('/api/faculty/' + path, requireAuth, requireRole('FACULTY'), async (req, res, next) => {
    try { await handler(req, res, req.user.facultyId); } catch (error) { next(error); }
  });
}
const facultyProfileSQL = `SELECT faculty_id, faculty_name, department FROM faculty WHERE faculty_id = :id`;
const facultyCoursesSQL = `SELECT o.offering_id, o.term_id, c.course_code, c.course_name, c.credits,
  g.subgroup_code, ta.teaching_role, t.academic_year, t.term_name,
  COUNT(v.enrollment_id) AS student_count,
  ROUND(AVG(v.attendance_percentage),2) AS average_attendance,
  ROUND(AVG(v.mst_marks),2) AS average_mst_marks,
  SUM(CASE WHEN v.attendance_percentage < 75 THEN 1 ELSE 0 END) AS below_75_count
  FROM teaching_assignments ta JOIN course_offerings o ON o.offering_id = ta.offering_id
  JOIN courses c ON c.course_code = o.course_code
  JOIN subgroups g ON g.subgroup_id = o.subgroup_id
  JOIN academic_terms t ON t.term_id = o.term_id
  LEFT JOIN v_student_course_summary v ON v.offering_id = o.offering_id
  WHERE ta.faculty_id = :id
  GROUP BY o.offering_id, o.term_id, c.course_code, c.course_name, c.credits,
  g.subgroup_code, ta.teaching_role, t.academic_year, t.term_name
  ORDER BY o.term_id DESC, c.course_code, g.subgroup_code`;
facultyGet('profile', async (req, res, id) => {
  const rows = await query(facultyProfileSQL, { id });
  if (!rows.length) return res.status(404).json({ success: false, message: 'Faculty profile not found' });
  res.json({ success: true, data: rows[0] });
});
facultyGet('courses', async (req, res, id) => {
  res.json({ success: true, data: await query(facultyCoursesSQL, { id }) });
});
facultyGet('dashboard', async (req, res, id) => {
  const profile = await query(facultyProfileSQL, { id });
  if (!profile.length) return res.status(404).json({ success: false, message: 'Faculty profile not found' });
  const courses = await query(facultyCoursesSQL, { id });
  const totals = await query(`SELECT COUNT(DISTINCT student_id) AS student_count,
    COUNT(*) AS enrollment_count, COUNT(DISTINCT course_code) AS course_count,
    COUNT(DISTINCT CASE WHEN attendance_percentage < 75 THEN student_id END) AS low_attendance_students,
    ROUND(AVG(mst_marks),2) AS average_mst_marks
    FROM v_faculty_student_summary WHERE faculty_id = :id`, { id });
  res.json({ success: true, data: { profile: profile[0], totals: totals[0], courses, simulatedAcademicRecords: true } });
});
// Optional numeric filters; thresholds are strict (< and >). No caller-supplied identity or SQL.
function numericFilter(raw, min, max, integer = false) {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !/^\d+(?:\.\d+)?$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isSafeInteger(n)) ? n : null;
}
facultyGet('students', async (req, res, id) => {
  const offering = numericFilter(req.query.offeringId, 1, 9999999999, true);
  const attendance = numericFilter(req.query.attendanceBelow, 0, 100);
  const mst = numericFilter(req.query.mstAbove, 0, 30);
  const limit = numericFilter(req.query.limit, 1, 500, true);
  if ([offering, attendance, mst, limit].includes(null))
    return res.status(400).json({ success: false, message: 'Invalid offeringId, attendanceBelow, mstAbove or limit' });
  const where = ['v.faculty_id = :id'];
  const binds = { id, row_limit: limit ?? 500 };
  if (offering !== undefined) { where.push('v.offering_id = :offering'); binds.offering = offering; }
  if (attendance !== undefined) { where.push('v.attendance_percentage < :attendance'); binds.attendance = attendance; }
  if (mst !== undefined) { where.push('v.mst_marks > :mst'); binds.mst = mst; }
  const rows = await query(`SELECT * FROM (SELECT v.student_id, v.student_name,
    s.institution_enrollment_no, v.subgroup_code, v.enrollment_id, v.offering_id, v.term_id,
    v.course_code, v.course_name, v.teaching_role, v.attendance_percentage,
    v.held_units, v.attended_units, v.unrecorded_units, v.mst_marks, v.quiz_marks,
    v.est_marks, v.practical_marks, v.published_percentage, v.final_marks, v.grade_points
    FROM v_faculty_student_summary v JOIN students s ON s.student_id = v.student_id
    WHERE ${where.join(' AND ')}
    ORDER BY v.mst_marks DESC NULLS LAST, v.student_id, v.offering_id)
    WHERE ROWNUM <= :row_limit`, binds);
  res.json({ success: true, data: rows, simulatedAcademicRecords: true });
});
facultyGet('assessments', async (req, res, id) => {
  const rows = await query(`SELECT a.assessment_id, a.offering_id, c.course_code, c.course_name,
    g.subgroup_code, a.assessment_name, a.assessment_type, a.max_marks,
    TO_CHAR(a.assessment_date,'YYYY-MM-DD') AS assessment_date
    FROM assessments a JOIN course_offerings o ON o.offering_id = a.offering_id
    JOIN courses c ON c.course_code = o.course_code JOIN subgroups g ON g.subgroup_id = o.subgroup_id
    WHERE a.faculty_id = :id ORDER BY a.assessment_date, a.assessment_id`, { id });
  res.json({ success: true, data: rows });
});
facultyGet('sessions', async (req, res, id) => {
  const rows = await query(`SELECT cs.session_id, cs.offering_id, c.course_code, c.course_name,
    g.subgroup_code, TO_CHAR(cs.start_at,'YYYY-MM-DD HH24:MI') AS start_at,
    TO_CHAR(cs.end_at,'YYYY-MM-DD HH24:MI') AS end_at, cs.session_type, cs.session_status,
    cs.attendance_units FROM class_sessions cs JOIN course_offerings o ON o.offering_id = cs.offering_id
    JOIN courses c ON c.course_code = o.course_code JOIN subgroups g ON g.subgroup_id = o.subgroup_id
    WHERE cs.faculty_id = :id ORDER BY cs.start_at DESC, cs.session_id`, { id });
  res.json({ success: true, data: rows });
});
facultyGet('timetable', async (req, res, id) => {
  const rows = await query(`SELECT tt.timetable_id, tt.offering_id, o.term_id, c.course_code, c.course_name,
    g.subgroup_code, tt.weekday_no, tt.start_minute, tt.end_minute, tt.session_type,
    tt.room_no, tt.attendance_units FROM timetable tt JOIN course_offerings o ON o.offering_id = tt.offering_id
    JOIN courses c ON c.course_code = o.course_code JOIN subgroups g ON g.subgroup_id = o.subgroup_id
    WHERE tt.faculty_id = :id ORDER BY o.term_id DESC, tt.weekday_no, tt.start_minute`, { id });
  res.json({ success: true, data: rows });
});

// Phase 5E: administrator-only catalogue management.
function adminRoute(method, path, handler) {
  app[method]('/api/admin/' + path, requireAuth, requireRole('ADMIN'), async (req, res, next) => {
    try { await handler(req, res); } catch (error) { next(error); }
  });
}
adminRoute('get', 'dashboard', async (req, res) => {
  const rows = await query(`SELECT
    (SELECT COUNT(*) FROM students) AS student_count,
    (SELECT COUNT(*) FROM faculty) AS faculty_count,
    (SELECT COUNT(*) FROM courses) AS course_count,
    (SELECT COUNT(*) FROM subgroups) AS subgroup_count,
    (SELECT COUNT(*) FROM course_offerings) AS offering_count,
    (SELECT COUNT(*) FROM enrollments) AS enrollment_count,
    (SELECT COUNT(*) FROM attendance) AS attendance_count,
    (SELECT COUNT(*) FROM marks) AS marks_count,
    (SELECT COUNT(*) FROM users WHERE is_active = 'Y') AS active_user_count,
    (SELECT COUNT(*) FROM resources) AS resource_count FROM dual`);
  const groups = await query(`SELECT g.subgroup_code, g.intake_year, COUNT(s.student_id) AS student_count
    FROM subgroups g LEFT JOIN students s ON s.subgroup_id = g.subgroup_id
    GROUP BY g.subgroup_id, g.subgroup_code, g.intake_year ORDER BY g.intake_year, g.subgroup_code`);
  res.json({ success: true, data: { totals: rows[0], groups, simulatedAcademicRecords: true } });
});
adminRoute('get', 'students', async (req, res) => {
  const rows = await query(`SELECT s.student_id, s.student_name, s.institution_enrollment_no,
    g.subgroup_code, g.intake_year, p.programme_name
    FROM students s JOIN subgroups g ON g.subgroup_id = s.subgroup_id
    JOIN programmes p ON p.programme_id = g.programme_id ORDER BY s.student_id`);
  res.json({ success: true, data: rows });
});
adminRoute('get', 'courses', async (req, res) => {
  res.json({ success: true, data: await query(`SELECT course_code, programme_id, course_name,
    curriculum_semester, credits, lecture_hours, tutorial_hours, practical_hours, course_type
    FROM courses ORDER BY curriculum_semester, course_code`) });
});
adminRoute('get', 'faculty', async (req, res) => {
  res.json({ success: true, data: await query(`SELECT f.faculty_id, f.faculty_name, f.department,
    COUNT(ta.offering_id) AS offering_count FROM faculty f LEFT JOIN teaching_assignments ta
    ON ta.faculty_id = f.faculty_id GROUP BY f.faculty_id, f.faculty_name, f.department
    ORDER BY f.faculty_id`) });
});
adminRoute('get', 'offerings', async (req, res) => {
  res.json({ success: true, data: await query(`SELECT o.offering_id, o.course_code, c.course_name,
    g.subgroup_code, t.academic_year, t.term_name, COUNT(e.enrollment_id) AS student_count
    FROM course_offerings o JOIN courses c ON c.course_code = o.course_code
    JOIN subgroups g ON g.subgroup_id = o.subgroup_id JOIN academic_terms t ON t.term_id = o.term_id
    LEFT JOIN enrollments e ON e.offering_id = o.offering_id
    GROUP BY o.offering_id, o.course_code, c.course_name, g.subgroup_code, t.academic_year, t.term_name
    ORDER BY o.course_code, g.subgroup_code`) });
});
// Writes are explicit, bound and committed only on success. No cascading deletes.
async function adminWrite(sql, binds) {
  const connection = await getConnection();
  try {
    const result = await connection.execute(sql, binds, { autoCommit: false });
    await connection.commit();
    return result.rowsAffected;
  } catch (error) {
    try { await connection.rollback(); } catch (_) { /* preserve original error */ }
    throw error;
  } finally { await connection.close(); }
}
function cleanText(value, max) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && Buffer.byteLength(text, 'utf8') <= max && !/[\x00-\x1f\x7f]/.test(text) ? text : null;
}
function facultyKey(value) {
  return typeof value === 'string' && /^[A-Z0-9_-]{1,20}$/.test(value) ? value : null;
}
adminRoute('post', 'faculty', async (req, res) => {
  const { facultyId, facultyName, department } = req.body || {};
  const id = facultyKey(facultyId), name = cleanText(facultyName, 120), dept = cleanText(department, 100);
  if (!id || !name || !dept) return res.status(400).json({ success: false, message: 'Valid facultyId, facultyName and department required' });
  try {
    await adminWrite('INSERT INTO faculty (faculty_id, faculty_name, department) VALUES (:id, :name, :dept)', { id, name, dept });
    res.status(201).json({ success: true, message: 'Faculty record created', facultyId: id });
  } catch (error) {
    if (error.errorNum === 1) return res.status(409).json({ success: false, message: 'Faculty ID already exists' });
    throw error;
  }
});
adminRoute('patch', 'faculty/:facultyId', async (req, res) => {
  const id = facultyKey(req.params.facultyId);
  const { facultyName, department } = req.body || {};
  const name = cleanText(facultyName, 120), dept = cleanText(department, 100);
  if (!id || !name || !dept) return res.status(400).json({ success: false, message: 'Valid faculty ID, facultyName and department required' });
  const n = await adminWrite('UPDATE faculty SET faculty_name = :name, department = :dept WHERE faculty_id = :id', { id, name, dept });
  if (!n) return res.status(404).json({ success: false, message: 'Faculty record not found' });
  res.json({ success: true, message: 'Faculty record updated' });
});
adminRoute('delete', 'faculty/:facultyId', async (req, res) => {
  const id = facultyKey(req.params.facultyId);
  if (!id) return res.status(400).json({ success: false, message: 'Invalid faculty ID' });
  try {
    const n = await adminWrite('DELETE FROM faculty WHERE faculty_id = :id', { id });
    if (!n) return res.status(404).json({ success: false, message: 'Faculty record not found' });
    res.json({ success: true, message: 'Unreferenced faculty record deleted' });
  } catch (error) {
    if (error.errorNum === 2292) return res.status(409).json({ success: false, message: 'Faculty record is referenced by teaching assignments or user accounts; deletion blocked' });
    throw error;
  }
});
require('./copilotRoutes').registerCopilot(app, {
    requireAuth,
    requireRole,
    query
});
if (process.env.NODE_ENV === 'production') {
  const frontendDist = path.resolve(__dirname, '../frontend/dist');
  app.use(express.static(frontendDist));
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
    res.sendFile(path.join(frontendDist, 'index.html'), error => {
      if (error) next(error);
    });
  });
}
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ success: false, message: 'Invalid request body' });
  console.error('Request failed:', error.code || error.name);
  res.status(500).json({ success: false, message: 'Server operation failed' });
});
// Initialize and warm the pool before accepting HTTP requests.
async function start() {
  await initPool();
  const connection = await getConnection();
  await connection.close();
  console.log('Oracle connection pool ready (min=1, max=4)');
  const port = Number(process.env.PORT) || 5000;
  const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
  const server = app.listen(port, host, () => console.log(`UniHub server running on port ${port}`));
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    // Stop accepting requests; allow in-flight requests to finish before draining.
    const deadline = setTimeout(() => process.exit(1), 20000);
    deadline.unref();
    server.close(async () => {
      try { await closePool(); clearTimeout(deadline); process.exit(0); }
      catch (error) { console.error('Pool shutdown failed:', error.code || error.name); process.exit(1); }
    });
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  server.once('error', async error => {
    console.error('HTTP server failed:', error.code || error.name);
    try { await closePool(); } catch (_) { /* startup failed */ }
    process.exit(1);
  });
}
start().catch(async error => {
  console.error('Oracle pool startup failed:', error.code || error.name);
  try { await closePool(); } catch (_) { /* startup failed */ }
  process.exit(1);
});
