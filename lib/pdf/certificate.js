import 'server-only';
import QRCode from 'qrcode';
import { COURSES } from '../config.js';
import { printDate } from '../dates.js';
import { readImage } from './assets.js';
import { canvas, hex, loadPhoto, newPdf } from './canvas.js';

const INK = hex('#3b3531'), BROWN = hex('#7a5743'), TAN = hex('#a87b50'), HEAD = hex('#b08a5e'), GREY = hex('#8f8a85'), QR = hex('#3b3531');
const VERIFY_URL = 'https://certificate.theyogaguru.online/verify';
const withTitle = (title, name) => (!title || /^(mr|mrs|ms|miss|dr|shri|smt|late|sri)\b/i.test(name) ? name : `${title} ${name}`);

export async function certificate({ number, data, token, preview }) {
  const ctx = await newPdf(['serif', 'serif-italic', 'title', 'serif-bold']);
  ctx.pdf.setTitle(`Certificate ${number}`);
  const c = canvas(ctx, 1054, 1492, 595.28);
  const mid = (s, x, y, size, color, font = 'serif', max) => c.text(s, x, y, { font, size, color, align: 'center', max });

  // Positions below were measured from the institute's original certificate (1054 x 1492).
  const hasBackground = await background(c);
  if (!hasBackground) c.rect(0, 0, 1054, 1492, { color: hex('#faf7ec') });

  c.text(`Regd. No.: ${number}`, 90, 165, { font: 'serif', size: 28, color: INK, max: 340 });
  await c.image('2.png', 440, 95, 160, 160);
  if (token) {
    const qr = QRCode.create(`${VERIFY_URL}/${token}`, { errorCorrectionLevel: 'M' }).modules;
    const size = 112, x = 471, y = 1153, cell = size / qr.size;
    c.rect(x - 8, y - 8, size + 16, size + 42, { color: hex('#ffffff') });
    for (let r = 0; r < qr.size; r++) for (let q = 0; q < qr.size; q++)
      if (qr.get(r, q)) c.rect(x + q * cell, y + r * cell, cell + 0.15, cell + 0.15, { color: QR });
    mid('Scan to verify', x + size / 2, y + size + 23, 17, INK);
  }
  mid('THE YOGAGURU INSTITUTE', 527, 314, 47, BROWN, 'title');
  mid('This certificate has been awarded to', 527, 390, 34, INK, 'serif-italic');

  await c.image(COURSES[data.hours].badge, 105, 410, 155, 195);
  await c.bytes(await loadPhoto(data.photo, 732, 920), 785, 418, 183, 230, 'jpg');
  mid(withTitle(data.salutation, data.name), 523, 455, 45, TAN, 'serif', 500);
  mid(`S/o, D/o, W/o. ${withTitle('Mr.', data.fatherName)}`, 523, 499, 28, GREY, 'serif', 500);
  mid('has successfully completed', 523, 557, 28, INK);
  mid(data.courseTitle, 523, 630, 47, INK);
  mid('YOGA TEACHERS TRAINING with dedication, discipline, honesty,', 527, 684, 27.5, INK);
  mid('sincerity and enthusiasm', 527, 720, 27.5, INK);

  mid('COURSE INCLUDED:', 527, 779, 26, HEAD, 'serif-bold');
  let y = 812;
  const body = (s, max) => { for (const l of c.wrap(s, 'serif', 27, max)) { mid(l, 527, y, 27, INK); y += 33; } };
  body(COURSES[data.hours].includes, COURSES[data.hours].lineWidth || 880);
  y += 6;
  body('We make this award in token of such recognition with a prayer of the almighty to bless the recipient hereof with health, long life, peace, prosperity and spiritual enlightenment.', 800);

  mid('DURATION OF THE COURSE', 290, 1068, 23, INK, 'serif-bold');
  mid(`${printDate(data.startDate)} to ${printDate(data.endDate)}`, 290, 1107, 25, INK);
  mid('DATE OF ISSUE', 809, 1068, 23, INK, 'serif-bold');
  mid(printDate(data.endDate), 809, 1107, 25, INK); // completion and issue are the same day

  await c.image('3.png', 216, 1139, 163, 117);
  await c.image('4.png', 706, 1169, 113, 84);
  mid('Founder', 308, 1289, 27, INK);
  mid('The Yogaguru Institute', 308, 1316, 27, INK);
  mid('Director', 772, 1289, 27, INK);
  mid('The Yogaguru Institute', 772, 1316, 27, INK);

  await c.image('5.png', 325, 1351, 95, 95);
  await c.image('6.png', 454, 1371, 153, 77);
  await c.image('7.png', 640, 1354, 95, 95);
  if (preview) c.previewMark();
  return ctx.pdf.save();
}

async function background(c) {
  const raw = await readImage('1.png');
  if (!raw) return false;
  const sharp = (await import('sharp')).default;
  const jpg = await sharp(raw).flatten({ background: '#ffffff' })
    .resize(2108, 2984, { fit: 'fill', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  await c.bytes(jpg, 0, 0, 1054, 1492, 'jpg');
  return true;
}
