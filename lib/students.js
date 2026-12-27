import 'server-only';
import { ObjectId } from 'mongodb';
import { getDb, DOCUMENTS, OVERRIDES } from './db.js';
import { COURSES, DEFAULT_DESIGNATION, FIELDS, settings } from './config.js';
import { dayKey, toDate, today } from './dates.js';
import { missingImages } from './pdf/assets.js';

const clean = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
function pick(keys, ...records) {
  for (const r of records) for (const k of keys) if (r && clean(r[k])) return r[k];
  return null;
}
// The certificate fonts cover Latin letters only.
const printable = (s) => /^[\p{Script=Latin}\p{M}\d\s.,'’()/-]+$/u.test(s);

export function detectHours(course) {
  for (const key of FIELDS.courseHours) {
    const m = clean(course?.[key]).replace(/(\d),(\d{3})/g, '$1$2').match(/(?<!\d)(200|500|1000)(?!\d)/);
    if (m) return Number(m[1]);
  }
  return null;
}

function photoProblem(url) {
  if (!url) return 'No photo uploaded';
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !settings.photoHosts.includes(u.hostname)) return `Photo host ${u.hostname} is not in PHOTO_HOSTS`;
    return null;
  } catch {
    return 'Photo link is not valid';
  }
}

function build(enrollment, user, course, override = {}, docs = []) {
  const s = {
    id: String(enrollment._id),
    createdAt: toDate(enrollment.createdAt) || enrollment._id.getTimestamp?.() || null,
    name: clean(override.name || pick(FIELDS.name, enrollment, user)),
    fatherName: clean(override.fatherName || pick(FIELDS.fatherName, enrollment, user)),
    salutation: clean(override.salutation) || ({ male: 'Mr.', female: 'Ms.' }[clean(enrollment.gender || user?.gender).toLowerCase()] ?? ''),
    designation: clean(override.designation || user?.designation) || DEFAULT_DESIGNATION,
    email: clean(pick(FIELDS.email, enrollment, user)),
    phone: clean(pick(FIELDS.phone, enrollment, user)),
    photo: clean(pick(FIELDS.photo, enrollment, user)),
    startDate: toDate(pick(FIELDS.startDate, enrollment)),
    endDate: toDate(pick(FIELDS.endDate, enrollment)),
    courseName: clean(pick(FIELDS.courseName, course)),
    hours: Number(override.hours) || detectHours(course),
    override,
    idCard: docs.find((d) => d.type === 'idCard') || null,
    certificate: docs.find((d) => d.type === 'certificate') || null,
  };

  const both = ['idCard', 'certificate'];
  const check = (label, problem, on = both) => ({ label, ok: !problem, problem: problem || '', on });
  const nameProblem = (v, what) => (!v ? `${what} is missing` : printable(v) ? null : `${what} must be typed in English letters`);
  const form = enrollment.isFormSubmitted;
  const badPhoto = photoProblem(s.photo);
  const completed = s.endDate && dayKey(s.endDate) <= today();

  s.checks = [
    check('Form submitted', form === true ? null : form === undefined ? 'isFormSubmitted is not in the enrollment record' : 'Form not submitted yet'),
    ...(settings.requirePaid ? [check('Payment', clean(enrollment.paymentStatus).toLowerCase() === 'paid' ? null : `Payment is ${clean(enrollment.paymentStatus) || 'not recorded'}`)] : []),
    check('Name', nameProblem(s.name, 'Name')),
    check('Email', /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(s.email) ? null : 'Email is missing or not valid'),
    check('Photo', badPhoto),
    check('Phone', s.phone ? null : 'Phone number is missing', ['idCard']),
    check('Completion date', s.endDate ? null : 'Completion date is missing'),
    check('Starting date', !s.startDate ? 'Starting date is missing' : s.endDate && s.startDate > s.endDate ? 'Starting date is after completion date' : null, ['certificate']),
    check('Father name', nameProblem(s.fatherName, 'Father name'), ['certificate']),
    check('Course hours', COURSES[s.hours] ? null : course ? 'Could not find 200, 500 or 1000 in the course' : 'Course record not found', ['certificate']),
  ];

  s.state = {};
  for (const type of both) {
    const doc = s[type];
    const problems = s.checks.filter((c) => !c.ok && c.on.includes(type)).map((c) => c.problem);
    const status =
      doc?.status === 'sent' ? 'sent'
      : doc?.status === 'sending' ? 'sending'
      : problems.length ? 'missing'
      : type === 'certificate' && !completed ? 'waiting'
      : doc?.status === 'failed' ? 'failed'
      : 'ready';
    s.state[type] = { status, problems, canIssue: !problems.length && (type === 'idCard' || Boolean(completed)) };
  }
  return s;
}

async function hydrate(db, enrollments) {
  const ids = (key) => [...new Set(enrollments.map((e) => String(e[key] ?? '')))].filter((v) => ObjectId.isValid(v)).map((v) => new ObjectId(v));
  const enrollmentIds = enrollments.map((e) => e._id);
  const [users, courses, overrides, docs] = await Promise.all([
    db.collection(settings.users).find({ _id: { $in: ids('userId') } }, { projection: { password: 0, purchasedBooks: 0 } }).toArray(),
    db.collection(settings.courses).find({ _id: { $in: ids('courseId') } }).toArray(),
    db.collection(OVERRIDES).find({ _id: { $in: enrollmentIds } }).toArray(),
    db.collection(DOCUMENTS).find({ enrollmentId: { $in: enrollmentIds } }).toArray(),
  ]);
  const index = (list) => new Map(list.map((x) => [String(x._id), x]));
  const u = index(users), c = index(courses), o = index(overrides);
  const d = new Map();
  for (const doc of docs) d.set(String(doc.enrollmentId), [...(d.get(String(doc.enrollmentId)) || []), doc]);
  return enrollments.map((e) =>
    build(e, u.get(String(e.userId)), c.get(String(e.courseId)), o.get(String(e._id)), d.get(String(e._id))));
}

export async function getStudent(id) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const e = await db.collection(settings.enrollments).findOne({ _id: new ObjectId(id) });
  return e ? (await hydrate(db, [e]))[0] : null;
}

export async function listStudents({ filter = {}, limit = 2000 } = {}) {
  const db = await getDb();
  const list = await db.collection(settings.enrollments).find(filter).sort({ _id: -1 }).limit(limit).toArray();
  return hydrate(db, list);
}

/** Why a document cannot be sent right now. Empty list means it can. */
export async function blockers(student, type) {
  const st = student.state[type];
  const list = [...st.problems];
  if (!list.length && !st.canIssue) list.push('Course is not completed yet');
  for (const img of await missingImages(type, student.hours)) list.push(`Image ${img.file} is not in assets/images`);
  return list;
}
