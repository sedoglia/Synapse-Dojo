// Writes the names of this build's hashed files into dist/sw.js, so that the service worker can delete the ones older
// versions left in its cache (public/sw.js, prune). Run by `npm run build`, after Vite.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const SLOT = 'const ASSETS = [];';

const file = fileURLToPath(new URL('sw.js', DIST));
const sw = readFileSync(file, 'utf8');
if (sw.split(SLOT).length !== 2) {
  console.error(`build-sw: dist/sw.js must have "${SLOT}" exactly once.`);
  process.exit(1);
}
const assets = readdirSync(fileURLToPath(new URL('assets/', DIST))).sort();
writeFileSync(file, sw.replace(SLOT, `const ASSETS = ${JSON.stringify(assets)};`));
console.log(`build-sw: ${assets.length} files listed in sw.js.`);
