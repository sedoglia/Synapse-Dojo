// Tells Bing and the other search engines of IndexNow (https://www.indexnow.org) which pages a deploy has added, changed
// or removed. Google does not take part: it reads the sitemap. Run by scripts/deploy-web.mjs, in two steps:
//
//   node scripts/indexnow.mjs prepare   # before the upload: writes dist/indexnow.json, a fingerprint for every page of
//                                       # the sitemap, and compares it with the one online
//   node scripts/indexnow.mjs send      # after the upload: sends the addresses found; those not accepted stay for the
//                                       # next time in .wrangler/indexnow.json
//
// `node scripts/indexnow.mjs prepare --all` puts every page in the list. The key is public by design: it only proves,
// through the file with its name in public/, that whoever sends the addresses manages the site.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HOST = 'synapsedojo.com';
const SITE = `https://${HOST}`;
const KEY = '848d35cacb591c4ec0e68b6b17cd94f2';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const LIST = 'indexnow.json';
const PENDING = '.wrangler/indexnow.json';

/** The file of dist/ behind an address: "/it/" is it/index.html, "/games/stroop" is games/stroop.html. */
export const fileOf = (path) => (path.endsWith('/') ? `${path}index.html` : `${path}.html`).slice(1);

/** A page's fingerprint, without what every build changes for everybody: scripts, styles and their hashed names. */
export function fingerprint(html) {
  const text = html
    .replace(/\r\n/g, '\n')
    .split(/<script(?![^>]*ld\+json)[^>]*>[\s\S]*?<\/script[^>]*>/i)
    .join(' ')
    .replace(/<link[^>]+rel="(?:modulepreload|stylesheet)"[^>]*>/gi, '')
    .replace(/(\/assets\/[^"')\s]+?)-[\w-]{8}(\.\w+)/g, '$1$2')
    .replace(/\s+/g, ' ');
  return createHash('sha256').update(text).digest('hex').slice(0, 12);
}

/** The pages added, changed or removed between two lists of fingerprints. */
export const changes = (before, now) =>
  [...new Set([...Object.keys(now), ...Object.keys(before)])].filter((path) => before[path] !== now[path]);

const pending = () => {
  try {
    return JSON.parse(readFileSync(PENDING, 'utf8'));
  } catch {
    return [];
  }
};
const get = (path) => fetch(`${SITE}${path}?t=${Date.now()}`, { signal: AbortSignal.timeout(15_000) });

async function prepare(all) {
  const paths = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const now = Object.fromEntries(paths.map((p) => [p, fingerprint(readFileSync(`dist/${fileOf(p)}`, 'utf8'))]));
  writeFileSync(`dist/${LIST}`, JSON.stringify(now));
  let before = {};
  if (!all) {
    const r = await get(`/${LIST}`);
    // 404: the first time, every page is new.
    if (r.ok) before = await r.json();
    else if (r.status !== 404) throw new Error(`the list online answered ${r.status}`);
  }
  const urls = [...new Set([...pending(), ...changes(before, now)])];
  mkdirSync('.wrangler', { recursive: true });
  writeFileSync(PENDING, JSON.stringify(urls));
  console.log(`indexnow: ${urls.length} of ${paths.length} pages to report.`);
}

async function send() {
  const urls = pending();
  if (!urls.length) return console.log('indexnow: nothing to report.');
  // The key must be online first, or the addresses are refused.
  for (let i = 0; ; i++) {
    const r = await get(`/${KEY}.txt`);
    if (r.ok && (await r.text()).trim() === KEY) break;
    if (i === 5) throw new Error('the key is not online');
    await new Promise((done) => setTimeout(done, 5000));
  }
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(0, 10_000).map((p) => SITE + p) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`IndexNow answered ${r.status} ${(await r.text()).slice(0, 300)}`);
  if (urls.length > 10_000) writeFileSync(PENDING, JSON.stringify(urls.slice(10_000)));
  else rmSync(PENDING);
  console.log(`indexnow: ${Math.min(urls.length, 10_000)} pages reported (${r.status}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [step, option] = process.argv.slice(2);
  try {
    if (step === 'prepare') await prepare(option === '--all');
    else if (step === 'send') await send();
    else throw new Error('use "prepare" or "send"');
  } catch (e) {
    console.error(`indexnow: ${e.message}`);
    process.exitCode = 1;
  }
}
