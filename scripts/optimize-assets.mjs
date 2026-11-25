#!/usr/bin/env node
// Builds the optimized static assets in public/ from the originals in design/.
//
//   design/images/**/*.png  -> public/images/**/*.webp  (same pixel size, so layout is unchanged)
//   design/images/hero.svg  -> public/images/hero.svg   (embedded PNGs re-encoded as smaller WebP)
//   design/fonts/*.ttf      -> public/fonts/*.woff2
//   favicon 512 icon        -> public/pwa-maskable-512x512.png (PWA maskable icon)
//
// Usage: npm run assets
// Outputs are committed; the Docker build does not run this script.
// Public files are not content-hashed: give a changed asset a new file name so
// browsers holding a cached copy pick it up.

import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { compress as toWoff2 } from 'wawoff2';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_IMAGES = path.join(root, 'design/images');
const OUT_IMAGES = path.join(root, 'public/images');
const SRC_FONTS = path.join(root, 'design/fonts');
const OUT_FONTS = path.join(root, 'public/fonts');
const SRC_ICON = path.join(root, 'public/favicon/android-chrome-512x512.png');
const OUT_MASKABLE = path.join(root, 'public/pwa-maskable-512x512.png');
const BRAND_BACKGROUND = '#1e351f';

const WEBP_OPTIONS = { quality: 82, alphaQuality: 90, effort: 6 };
// The hero SVG is rendered at 402x457 CSS px; embedded images are 1024px squares
// mapped onto shapes inside it, so 640px still covers 2x density.
const HERO_EMBED_WIDTH = 640;

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;
let totalIn = 0;
let totalOut = 0;

function report(src, out, inSize, outSize) {
  totalIn += inSize;
  totalOut += outSize;
  const rel = (p) => path.relative(root, p);
  console.log(`${kb(inSize).padStart(8)} -> ${kb(outSize).padStart(7)}  ${rel(src)} -> ${rel(out)}`);
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)])),
  );
  return files.flat();
}

async function convertPng(src) {
  const out = path.join(OUT_IMAGES, path.relative(SRC_IMAGES, src)).replace(/\.png$/i, '.webp');
  await mkdir(path.dirname(out), { recursive: true });
  const info = await sharp(src).webp(WEBP_OPTIONS).toFile(out);
  report(src, out, (await stat(src)).size, info.size);
}

async function optimizeSvg(src) {
  const svg = await readFile(src, 'utf8');
  const embedded = [...svg.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];
  let result = svg;
  for (const [match, base64] of embedded) {
    const webp = await sharp(Buffer.from(base64, 'base64'))
      .resize({ width: HERO_EMBED_WIDTH, withoutEnlargement: true })
      .webp(WEBP_OPTIONS)
      .toBuffer();
    result = result.replace(match, `data:image/webp;base64,${webp.toString('base64')}`);
  }
  const out = path.join(OUT_IMAGES, path.relative(SRC_IMAGES, src));
  await writeFile(out, result);
  report(src, out, Buffer.byteLength(svg), Buffer.byteLength(result));
}

async function convertFont(src) {
  const out = path.join(OUT_FONTS, path.basename(src).replace(/\.ttf$/i, '.woff2'));
  await mkdir(OUT_FONTS, { recursive: true });
  const woff2 = await toWoff2(await readFile(src));
  await writeFile(out, woff2);
  report(src, out, (await stat(src)).size, woff2.length);
}

// Maskable icons may be cropped to a circle (safe zone = 80% diameter), so the
// transparent icon is shrunk to 60% and placed on the brand background.
async function buildMaskableIcon() {
  const size = 512;
  const inner = Math.round(size * 0.6);
  const icon = await sharp(SRC_ICON).resize(inner, inner).toBuffer();
  const info = await sharp({
    create: { width: size, height: size, channels: 4, background: BRAND_BACKGROUND },
  })
    .composite([{ input: icon, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(OUT_MASKABLE);
  report(SRC_ICON, OUT_MASKABLE, (await stat(SRC_ICON)).size, info.size);
}

const images = await walk(SRC_IMAGES);
for (const file of images) {
  if (/\.png$/i.test(file)) await convertPng(file);
  else if (/\.svg$/i.test(file)) await optimizeSvg(file);
}
for (const file of await walk(SRC_FONTS)) {
  if (/\.ttf$/i.test(file)) await convertFont(file);
}

await buildMaskableIcon();

console.log(`\nTotal: ${kb(totalIn)} -> ${kb(totalOut)}`);
