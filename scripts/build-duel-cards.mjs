// Draws the link-preview images of the duels (functions/d/[code].ts): one 1200×630 card per online game, plus one
// for series, in public/duel-cards/. The cards carry no words but the brand, so one image serves all 25 languages;
// the challenger's nickname and the game's name are in the preview's title, in their language.
//
// Run by hand when the online games change (it needs Chrome, which the build does not):
//   node scripts/build-duel-cards.mjs ["C:/Program Files/Google/Chrome/Application/chrome.exe"]
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.argv[2] ?? process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = join(ROOT, 'public', 'duel-cards');
const PORT = 9333;

// The online games and their icons, from the sources: METRIC in src/duel.ts, `icon` in each exercise file.
const duelTs = readFileSync(join(ROOT, 'src', 'duel.ts'), 'utf8');
const metric = duelTs.slice(duelTs.indexOf('const METRIC'), duelTs.indexOf('};', duelTs.indexOf('const METRIC')));
const ids = [...metric.matchAll(/^\s+(\w+): '(?:trials|solve|lock)'/gm)].map((m) => m[1]);
const icons = {};
for (const file of readdirSync(join(ROOT, 'src', 'exercises'))) {
  const src = readFileSync(join(ROOT, 'src', 'exercises', file), 'utf8');
  // The exercise itself: its id comes right before its icon (other objects in the file have ids too).
  const m = src.match(/\bid: '(\w+)',\s*\n\s*icon: '([^']+)'/);
  if (m) icons[m[1]] = m[2];
}
const missing = ids.filter((id) => !icons[id]);
if (missing.length) throw new Error(`no icon for ${missing.join(', ')}`);

const logo = readFileSync(join(ROOT, 'public', 'icon.svg'), 'utf8');
const font = join(ROOT, 'public', 'fonts', 'nunito-latin-900-normal.woff2').replace(/\\/g, '/');
const card = (icons) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Nunito; font-weight: 900; src: url('file:///${font}') format('woff2'); }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
body { background: linear-gradient(135deg, #5b5bf0, #14b8a6); font-family: Nunito, sans-serif; color: #fff;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 44px; }
.vs { display: flex; align-items: center; gap: 48px; }
.disc { width: 280px; height: 280px; border-radius: 50%; background: #fff; display: flex; align-items: center;
  justify-content: center; box-shadow: 0 18px 50px rgba(20, 20, 60, 0.28); }
.disc.game span { font-size: ${icons.length > 1 ? 60 : 170}px; line-height: 1; white-space: nowrap; }
.disc.you { background: rgba(255, 255, 255, 0.18); border: 8px dashed rgba(255, 255, 255, 0.85); box-shadow: none;
  font-size: 150px; font-weight: 900; }
.swords { font-size: 120px; filter: drop-shadow(0 8px 18px rgba(20, 20, 60, 0.3)); }
.brand { display: flex; align-items: center; gap: 20px; font-size: 58px; font-weight: 900; letter-spacing: 0.5px; }
.brand svg { width: 76px; height: 76px; border-radius: 18px; box-shadow: 0 6px 20px rgba(20, 20, 60, 0.25); }
</style></head><body>
<div class="vs"><div class="disc game"><span>${icons.join('')}</span></div><div class="swords">⚔️</div><div class="disc you">?</div></div>
<div class="brand">${logo}<span>Synapse Dojo</span></div>
</body></html>`;

const profile = mkdtempSync(join(tmpdir(), 'duel-cards-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank']);
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await new Promise((r) => setTimeout(r, 200));
    target = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      .then((r) => r.json())
      .then((list) => list.find((t) => t.type === 'page'))
      .catch(() => undefined);
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let next = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (pending.has(m.id)) pending.get(m.id)(m.result);
  });
  const send = (method, params = {}) =>
    new Promise((r) => {
      const id = ++next;
      pending.set(id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  mkdirSync(OUT, { recursive: true });
  const html = join(profile, 'card.html');
  const jobs = [...ids.map((id) => [id, [icons[id]]]), ['series', ['🎯', '🧊', '🧮']]];
  for (const [name, list] of jobs) {
    writeFileSync(html, card(list));
    await send('Page.navigate', { url: `file:///${html.replace(/\\/g, '/')}` });
    await new Promise((r) => setTimeout(r, 400));
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
    writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(data, 'base64'));
  }
  ws.close();
  console.log(`duel cards: ${jobs.length} images in public/duel-cards/`);
} finally {
  chrome.kill();
  await new Promise((r) => setTimeout(r, 500));
  rmSync(profile, { recursive: true, force: true });
}
