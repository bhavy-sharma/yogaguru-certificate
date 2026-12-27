'use server';
import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { login, logout, requireAdmin } from '@/lib/auth';
import { getDb, OVERRIDES } from '@/lib/db';
import { issue, runAutomatic } from '@/lib/issue';
import { COURSES } from '@/lib/config';

export async function loginAction(_prev, form) {
  const error = await login(String(form.get('password') || ''));
  if (error) return { error };
  redirect('/');
}
export async function logoutAction() {
  await logout();
  redirect('/login');
}
export async function sendAction(_prev, form) {
  await requireAdmin();
  const id = String(form.get('id')), type = String(form.get('type'));
  if (!ObjectId.isValid(id) || !['idCard', 'certificate'].includes(type)) return { ok: false, message: 'Invalid request' };
  const result = await issue(id, type, { manual: true });
  revalidatePath('/', 'layout');
  return result;
}
export async function saveDetailsAction(_prev, form) {
  await requireAdmin();
  const id = String(form.get('id'));
  if (!ObjectId.isValid(id)) return { ok: false, message: 'Invalid request' };
  const set = { updatedAt: new Date() }, unset = {};
  for (const key of ['salutation', 'name', 'fatherName', 'designation', 'hours']) {
    const value = String(form.get(key) || '').trim().slice(0, 100);
    if (value && (key !== 'hours' || COURSES[value])) set[key] = value; else unset[key] = '';
  }
  const db = await getDb();
  await db.collection(OVERRIDES).updateOne({ _id: new ObjectId(id) }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }, { upsert: true });
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Details saved' };
}
export async function runNowAction() {
  await requireAdmin();
  const r = await runAutomatic();
  revalidatePath('/', 'layout');
  if (!r.enabled) return { ok: false, message: `Automatic sending is off: ${r.message}` };
  return { ok: !r.failed, message: `${r.sent} sent, ${r.failed} failed, ${r.remaining} left for the next run` };
}
