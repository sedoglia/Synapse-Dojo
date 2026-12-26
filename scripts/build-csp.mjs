// Allows the one script written inside the pages (scripts/early-theme.js, put there by vite.config.ts) in the
// Content-Security-Policy of dist/_headers, by its hash: any other inline script stays blocked. Run by `npm run build`,
// last, on the finished pages: it stops the build if one of them has another inline script, or none.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const fail = (why) => {
  console.error(`build-csp: ${why}`);
  process.exit(1);
};
// Browsers turn CRLF into LF while reading the page, before hashing.
const inline = (html) => [...html.replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script[^>]*>/gi)].map((m) => m[1]);
const [script] = inline(readFileSync(join(DIST, 'index.html'), 'utf8'));
if (!script) fail('no theme script in dist/index.html.');
let pages = 0;
for (const name of readdirSync(DIST, { recursive: true })) {
  if (!name.endsWith('.html') || name.endsWith('404.html')) continue;
  const html = readFileSync(join(DIST, name), 'utf8');
  if (!/<script[^>]+type="module"/.test(html)) continue; // not a page of the app (site verification files)
  const found = inline(html);
  if (found.length !== 1 || found[0] !== script) fail(`${name} must have the theme script, once, and no other.`);
  pages++;
}
const file = join(DIST, '_headers');
const headers = readFileSync(file, 'utf8');
const SLOT = "script-src 'self' ";
if (headers.split(SLOT).length !== 2) fail(`dist/_headers must have "${SLOT}" exactly once.`);
const hash = createHash('sha256').update(script).digest('base64');
writeFileSync(file, headers.replace(SLOT, `${SLOT}'sha256-${hash}' `));
console.log(`build-csp: theme script allowed on ${pages} pages.`);
