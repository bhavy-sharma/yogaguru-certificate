import 'server-only';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { IMAGES } from '../config.js';

const dir = (...p) => path.join(process.cwd(), 'assets', ...p);
export const readFont = (name) => readFile(dir('fonts', `${name}.ttf`));
export const readImage = (file) => readFile(dir('images', file)).catch(() => null);
export const hasImage = (file) => access(dir('images', file)).then(() => true, () => false);

/** Required images that are not in assets/images yet. */
export async function missingImages(type, hours) {
  const needed = IMAGES.filter((i) => !i.optional && i.on.includes(type) && (!i.hours || i.hours === Number(hours)));
  const found = await Promise.all(needed.map((i) => hasImage(i.file)));
  return needed.filter((_, n) => !found[n]);
}
