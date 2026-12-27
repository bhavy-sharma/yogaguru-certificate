import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const COOKIE = 'tyg_admin';
const MAX_AGE = 60 * 60 * 12;
const same = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
// The password is part of the key, so changing it signs everyone out.
const sign = (v) => createHmac('sha256', `${process.env.SESSION_SECRET}:${process.env.ADMIN_PASSWORD}`).update(v).digest('hex');
const configured = () => Boolean(process.env.SESSION_SECRET && process.env.ADMIN_PASSWORD);

export async function isAdmin() {
  if (!configured()) return false;
  const [exp, mac] = ((await cookies()).get(COOKIE)?.value || '').split('.');
  return Boolean(exp && mac) && same(mac, sign(exp)) && Number(exp) > Date.now();
}
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/login');
}
export async function login(password) {
  if (!configured()) return 'Set ADMIN_PASSWORD and SESSION_SECRET in .env.local first.';
  if (!same(password, process.env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 1000));
    return 'Wrong password.';
  }
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.APP_URL?.startsWith('https') ?? false, path: '/', maxAge: MAX_AGE });
  return null;
}
export async function logout() {
  (await cookies()).delete(COOKIE);
}
export function hasSecret(request) {
  const s = process.env.CRON_SECRET;
  return Boolean(s) && same(request.headers.get('authorization') || '', `Bearer ${s}`);
}
