import 'server-only';
import { randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getDb, COUNTERS, DOCUMENTS } from './db.js';
import { COURSES, settings } from './config.js';
import { dayKey, today, yearOf } from './dates.js';
import { blockers, getStudent, listStudents } from './students.js';
import { renderDocument } from './pdf/render.js';
import { sendDocument } from './mail.js';

const MAX_AUTO_ATTEMPTS = 5;
const STUCK_AFTER_MS = 10 * 60 * 1000;

/** Next number as n/yyyy. The increment is atomic, so two certificates can never share one. */
async function nextNumber(db, type, year) {
  const row = await db.collection(COUNTERS).findOneAndUpdate(
    { _id: type }, { $inc: { count: 1 } }, { upsert: true, returnDocument: 'after' });
  return `${settings.numberStart + row.count}/${year}`;
}

/** The exact values printed on the document. Saved with it, so a later download is identical. */
export function printData(s, type) {
  const base = { name: s.name, photo: s.photo, startDate: s.startDate, endDate: s.endDate, hours: s.hours, courseTitle: COURSES[s.hours]?.title || s.courseName };
  return type === 'idCard'
    ? { ...base, designation: s.designation, email: s.email, phone: s.phone }
    : { ...base, salutation: s.salutation, fatherName: s.fatherName };
}

/**
 * Makes and emails one document.
 * manual=true is the admin pressing a button: it may send again, using the latest details
 * and keeping the same number. Automatic runs never send the same document twice.
 */
export async function issue(id, type, { manual = false } = {}) {
  const student = await getStudent(id);
  if (!student) return { ok: false, message: 'Enrollment not found' };
  const problems = await blockers(student, type);
  if (problems.length) return { ok: false, message: problems.join('. ') };

  const db = await getDb();
  const col = db.collection(DOCUMENTS);
  const key = { enrollmentId: new ObjectId(id), type };
  try {
    await col.updateOne(key, { $setOnInsert: { ...key, status: 'new', attempts: 0, token: randomBytes(16).toString('hex'), createdAt: new Date() } }, { upsert: true });
  } catch (e) {
    if (e.code !== 11000) throw e; // another run created it a moment earlier
  }

  const now = new Date();
  const claimable = manual
    ? { $or: [{ status: { $in: ['new', 'failed', 'sent'] } }, { status: 'sending', startedAt: { $lt: new Date(now - STUCK_AFTER_MS) } }] }
    : { status: { $in: ['new', 'failed'] }, attempts: { $lt: MAX_AUTO_ATTEMPTS } };
  let doc = await col.findOneAndUpdate({ ...key, ...claimable }, { $set: { status: 'sending', startedAt: now }, $inc: { attempts: 1 } }, { returnDocument: 'after' });
  if (!doc) return { ok: false, message: 'Already sent, or being sent right now' };

  try {
    if (!doc.number) {
      const year = yearOf(type === 'certificate' ? student.endDate : now);
      doc.number = await nextNumber(db, type, year);
      await col.updateOne({ _id: doc._id }, { $set: { number: doc.number } });
    }
    doc.data = printData(student, type);
    const pdf = await renderDocument(type, doc);
    await sendDocument(type, doc, student.email, pdf);
    await col.updateOne({ _id: doc._id }, { $set: { status: 'sent', data: doc.data, sentAt: new Date(), sentTo: student.email }, $unset: { lastError: '' } });
    return { ok: true, message: `${doc.number} sent to ${student.email}` };
  } catch (e) {
    console.error(`[issue] ${type} ${id}`, e);
    // A document that was delivered before stays "sent" if only the re-send failed.
    await col.updateOne({ _id: doc._id }, { $set: { status: doc.sentAt ? 'sent' : 'failed', lastError: String(e.message).slice(0, 300) } });
    return { ok: false, message: `Sending failed: ${e.message}` };
  }
}

/** Is this student covered by automatic sending? See AUTO_SEND_FROM in .env.example. */
export function autoAllowed(s, type) {
  const from = settings.autoSendFrom;
  if (!settings.autoSend || !from) return false;
  if (type === 'idCard') return Boolean(s.createdAt) && dayKey(s.createdAt) >= from && dayKey(s.endDate) >= today();
  return dayKey(s.endDate) >= from;
}

/** One automatic run: ID cards for new students, certificates for completed courses. */
export async function runAutomatic({ limit = 25 } = {}) {
  if (!settings.autoSend) return { enabled: false, message: 'AUTO_SEND is false' };
  if (!settings.autoSendFrom) return { enabled: false, message: 'AUTO_SEND_FROM must be a date like 2027-01-01' };
  const students = await listStudents({ filter: { isFormSubmitted: true }, limit: 0 });
  const queue = [];
  for (const s of students) for (const type of ['idCard', 'certificate']) {
    const st = s.state[type];
    if (st.canIssue && ['ready', 'failed'].includes(st.status) && (s[type]?.attempts || 0) < MAX_AUTO_ATTEMPTS && autoAllowed(s, type)) queue.push([s.id, type]);
  }
  const results = [];
  for (const [id, type] of queue.slice(0, limit)) {
    results.push({ id, type, ...(await issue(id, type).catch((e) => ({ ok: false, message: e.message }))) });
  }
  return { enabled: true, sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, remaining: Math.max(0, queue.length - limit), results };
}
