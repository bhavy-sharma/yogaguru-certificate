import 'server-only';
import QRCode from 'qrcode';
import { INSTITUTE, settings } from '../config.js';
import { printDate } from '../dates.js';
import { canvas, hex, loadPhoto, newPdf } from './canvas.js';

const BROWN = hex('#4a2c1d'), ORANGE = hex('#c1700d'), WHITE = hex('#ffffff'), QR = hex('#b5501c');
const W = 591, H = 1004, WIDTH_PT = 153.07; // 54 mm wide

export async function idCard({ number, data, token, preview }) {
  const ctx = await newPdf(['sans', 'sans-bold']);
  ctx.pdf.setTitle(`ID Card ${number}`);
  const front = canvas(ctx, W, H, WIDTH_PT);
  const t = (c, s, x, y, size, font = 'sans', extra = {}) => c.text(s, x, y, { font, size, color: WHITE, ...extra });

  // ---- Front ----
  front.rect(0, 0, W, H, { color: BROWN });
  front.path('M0 0 H591 V322 Q591 341 572 345 L295 390 L19 345 Q0 341 0 322 Z', { color: WHITE });
  front.path('M33 0 H557 V276 Q557 308 526 314 L295 352 L64 314 Q33 308 33 276 Z', { color: ORANGE });
  front.circle(295, 292, 141, ORANGE);
  await front.image('2.png', 90, 28, 100, 100, { tone: '#ffffff' });
  t(front, INSTITUTE.name.toUpperCase(), 197, 54, 20, 'sans-bold');
  t(front, INSTITUTE.address, 197, 82, 20, 'sans-bold');
  t(front, INSTITUTE.website, 197, 110, 20, 'sans-bold');
  front.circle(295, 276, 125, WHITE);
  await front.bytes(await loadPhoto(data.photo, 936, 936, { round: true }), 178, 159, 234, 234);

  const name = data.name.toUpperCase();
  if (front.width(name, 'sans-bold', 30) <= 520) t(front, name, 295, 522, 41, 'sans-bold', { align: 'center', max: 520 });
  else front.wrap(name, 'sans-bold', 28, 520).slice(0, 3).forEach((line, i, all) => t(front, line, 295, 528 - (all.length - 1 - i) * 32, 28, 'sans-bold', { align: 'center', max: 540 }));
  t(front, data.designation.toUpperCase(), 295, 565, 21, 'sans', { align: 'center', max: 500 });
  const rows = [['ID No', number], ['E-mail', data.email], ['Phone', data.phone]];
  rows.forEach(([k, v], i) => {
    t(front, k, 68, 652 + i * 45, 24);
    t(front, `: ${v}`, 178, 652 + i * 45, 24, 'sans', { max: 385 });
  });
 
  // The QR code opens a public page confirming that the card is genuine.
  const qr = QRCode.create(token ? `${settings.appUrl}/verify/${token}` : settings.appUrl, { errorCorrectionLevel: 'M' }).modules;
  front.rect(214, 812, 162, 156, { color: ORANGE });
  front.rect(217, 815, 156, 150, { color: WHITE });
  const cell = 134 / qr.size;
  for (let r = 0; r < qr.size; r++) for (let q = 0; q < qr.size; q++)
    if (qr.get(r, q)) front.rect(228 + q * cell, 823 + r * cell, cell + 0.15, cell + 0.15, { color: QR });
  await front.image('3.png', 405, 832, 140, 82, { tone: '#ffffff', white: true });
  t(front, 'Authorized', 480, 935, 20, 'sans', { align: 'center' });
  t(front, 'Signature', 480, 962, 20, 'sans', { align: 'center' });
  if (preview) front.previewMark();

  // ---- Back ----
  const back = canvas(ctx, W, H, WIDTH_PT);
  const mid = (s, y, size, font) => t(back, s, 295, y, size, font, { align: 'center' });
  back.rect(0, 0, W, H, { color: BROWN });
  back.path('M0 1004 V770 Q0 751 19 747 L295 702 L572 747 Q591 751 591 770 V1004 Z', { color: WHITE });
  back.path('M33 1004 V820 Q33 788 64 782 L295 744 L526 782 Q557 788 557 820 V1004 Z', { color: ORANGE });
  back.path('M139 1004 V812 C139 728 205 661 295 661 C385 661 451 728 451 812 V1004 Z', { color: ORANGE });
  mid('INSTRUCTIONS', 185, 33, 'sans-bold');
  let y = 226;
  for (const rule of ['This ID Card is the property of The Yogaguru Institute.', 'Use of this card is governed by the T&C of the institute.', 'Safety of the card and its proper use is the responsibility of the card holder.']) {
    back.circle(67, y - 6, 3.5, WHITE);
    for (const line of back.wrap(rule, 'sans', 18.5, 480)) { t(back, line, 85, y, 18.5); y += 32; }
  }
  mid('IF FOUND KINDLY RETURN TO', 444, 24, 'sans-bold');
  mid(INSTITUTE.name, 478, 24);
  mid(INSTITUTE.addressFull, 511, 24);
  mid(`Phone: ${INSTITUTE.phone}`, 544, 24);
  mid(`Mob: ${INSTITUTE.mobile}`, 577, 24);
  await back.image('2.png', 225, 717, 140, 140, { tone: '#ffffff' });
  mid('THE YOGAGURU', 911, 34, 'sans-bold');
  mid(INSTITUTE.website, 941, 24);
  return ctx.pdf.save();
}
