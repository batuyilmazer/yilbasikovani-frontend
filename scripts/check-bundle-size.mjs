// Fails the build when the JavaScript loaded on first visit grows past its budget.
// Run after `vite build`: reads the entry chunk(s) that dist/index.html loads and gzips them.
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

/** Gzip budget of the entry JavaScript (ROADMAP §6 aims at 80 KB; today it is ~93 KB). */
const BUDGET_KB = 100;

const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script[^>]+src="(\/assets\/[^"]+\.js)"/g)].map((match) => match[1]);
if (scripts.length === 0) {
  console.error('check-bundle-size: no entry script found in dist/index.html');
  process.exit(1);
}

let totalBytes = 0;
for (const src of scripts) {
  const file = await readFile(new URL(`../dist${src}`, import.meta.url));
  const gzipped = gzipSync(file, { level: 9 }).length;
  totalBytes += gzipped;
  console.log(`${src}: ${(gzipped / 1024).toFixed(1)} KB gzip`);
}

const totalKb = totalBytes / 1024;
console.log(`entry JavaScript: ${totalKb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);
if (totalKb > BUDGET_KB) {
  console.error(`check-bundle-size: over budget by ${(totalKb - BUDGET_KB).toFixed(1)} KB`);
  process.exit(1);
}
