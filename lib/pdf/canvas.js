import 'server-only';
import { PDFDocument, degrees, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import { settings } from '../config.js';
import { readFont, readImage } from './assets.js';

export const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));

export async function newPdf(fontNames) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const fonts = {};
  for (const n of fontNames) fonts[n] = await pdf.embedFont(await readFont(n)); // no subsetting: it drops letters in some fonts
  return { pdf, fonts };
}

/**
 * Draws using the pixel coordinates of the original artwork: origin top-left, y is the text baseline.
 * w and h are the artwork size; widthPt is the printed width.
 */
export function canvas({ pdf, fonts }, w, h, widthPt) {
  const k = widthPt / w;
  const page = pdf.addPage([widthPt, h * k]);
  const Y = (y) => (h - y) * k;
  const c = {
    page,
    rect: (x, y, rw, rh, o) => page.drawRectangle({ x: x * k, y: Y(y + rh), width: rw * k, height: rh * k, ...o, borderWidth: (o.borderWidth || 0) * k }),
    line: (x1, y1, x2, y2, color, t = 1) => page.drawLine({ start: { x: x1 * k, y: Y(y1) }, end: { x: x2 * k, y: Y(y2) }, thickness: t * k, color }),
    circle: (x, y, r, color) => page.drawCircle({ x: x * k, y: Y(y), size: r * k, color }),
    path: (d, o) => page.drawSvgPath(d, { x: 0, y: Y(0), scale: k, ...o }),
    width: (s, font, size) => fonts[font].widthOfTextAtSize(s, size),
    text(s, x, y, { font, size, color, align = 'left', max }) {
      // Long names shrink to stay inside their space.
      if (max) while (size > 8 && c.width(s, font, size) > max) size -= 0.5;
      const tw = c.width(s, font, size);
      const left = align === 'center' ? x - tw / 2 : x;
      page.drawText(s, { x: left * k, y: Y(y), size: size * k, font: fonts[font], color });
    },
    wrap(s, font, size, max) {
      const lines = [''];
      for (const word of s.split(' ')) {
        const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (lines.at(-1) && c.width(next, font, size) > max) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      return lines;
    },
    /** Fits an image inside the box without stretching. Shows a labelled box if the file is missing. */
    async image(file, x, y, bw, bh, { tone = '#8a8580', white = false } = {}) {
      const raw = await readImage(file);
      if (!raw) {
        c.rect(x, y, bw, bh, { borderColor: hex(tone), borderWidth: 1.5, borderDashArray: [3, 3] });
        c.text(file, x + bw / 2, y + bh / 2 + 4, { font: Object.keys(fonts)[0], size: 14, color: hex(tone), align: 'center', max: bw - 8 });
        return;
      }
      let picture = await sharp(raw).ensureAlpha().trim().png().toBuffer();
      if (white) {
        const { data, info } = await sharp(picture).raw().toBuffer({ resolveWithObject: true });
        for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255;
        picture = await sharp(data, { raw: info }).png().toBuffer();
      }
      const img = await pdf.embedPng(await sharp(picture).resize(600, 600, { fit: 'inside', withoutEnlargement: true }).png().toBuffer());
      const s = Math.min(bw / img.width, bh / img.height);
      const iw = img.width * s, ih = img.height * s;
      page.drawImage(img, { x: (x + (bw - iw) / 2) * k, y: Y(y + (bh + ih) / 2), width: iw * k, height: ih * k });
    },
    async bytes(buf, x, y, bw, bh, kind = 'png') {
      const img = kind === 'png' ? await pdf.embedPng(buf) : await pdf.embedJpg(buf);
      page.drawImage(img, { x: x * k, y: Y(y + bh), width: bw * k, height: bh * k });
    },
    previewMark() {
      const size = w * 0.17;
      const font = Object.keys(fonts).at(-1);
      page.drawText('PREVIEW', { x: w * 0.2 * k, y: Y(h * 0.72), size: size * k, font: fonts[font], color: hex('#c0392b'), opacity: 0.22, rotate: degrees(45) });
    },
  };
  return c;
}

const MAX_PHOTO = 15 * 1024 * 1024;
/** Downloads the student's photo and crops it. Accepts JPG, PNG and WebP. */
export async function loadPhoto(url, width, height, { round = false } = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !settings.photoHosts.includes(u.hostname)) throw new Error(`Photo host ${u.hostname} is not allowed`);
  const res = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Photo could not be downloaded (${res.status})`);
  if (Number(res.headers.get('content-length')) > MAX_PHOTO) throw new Error('Photo is larger than 15 MB');
  const raw = Buffer.from(await res.arrayBuffer());
  // Portraits are cropped from the top so heads are not cut off.
  const img = sharp(raw).rotate().resize(width, height, { fit: 'cover', position: 'top' }).flatten({ background: '#ffffff' });
  if (!round) return img.jpeg({ quality: 90 }).toBuffer();
  const mask = Buffer.from(`<svg width="${width}" height="${height}"><circle cx="${width / 2}" cy="${height / 2}" r="${width / 2}"/></svg>`);
  return sharp(await img.png().toBuffer()).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
}
