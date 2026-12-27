const TZ = 'Asia/Kolkata';
const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

export function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
/** Calendar day in India, as YYYY-MM-DD. */
export const dayKey = (d) => parts.format(d);
export const today = () => dayKey(new Date());
export const yearOf = (d) => dayKey(d).slice(0, 4);
/** DD-MM-YYYY by default, as printed on the certificate. */
export function printDate(value, sep = '-') {
  const d = toDate(value);
  return d ? dayKey(d).split('-').reverse().join(sep) : '';
}
