// One check for each bug fixed in the app after the audit of December 2026, so that none comes back (the server's are
// in scripts/test-regressions.mjs):
//
//   npm run test:app                 all of them
//   npm run test:app -- challenge    only those whose name contains "challenge"
//   npm run test:app -- 2/4          the second of four parts, to run them side by side
//
// The real screens run on a minimal page (scripts/test-dom.mjs), their modules served by Vite as in development, and
// are played with clicks and keys. No network and no production service is ever reached: `fetch` is always replaced.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { installPage, pressKey } from './test-dom.mjs';

const cases = [];
const test = (name, run) => cases.push([name, run]);

let vite = null;
/** The app's modules as Vite serves them, on an empty page with an empty save; `api(method, path)` answers the server. */
async function app(api = () => null) {
  // Vite first: it takes Node for a browser once there is a page.
  const { createServer } = await import('vite');
  await vite?.close();
  vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  installPage();
  globalThis.fetch = async (url, init = {}) => {
    const answer = api(init.method ?? 'GET', String(url).replace(/^.*?api\//, ''), init);
    if (!answer) throw new TypeError('offline');
    return new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const load = (path) => vite.ssrLoadModule(path);
  const { store } = await load('/src/storage.ts');
  store.data.settings.sound = false;
  store.data.name = 'Test';
  return { load, store };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const text = () => document.body.textContent;
const buttons = () => document.querySelectorAll('button');
const button = (label) => buttons().find((b) => b.textContent.includes(label)) ?? assert.fail(`no button "${label}" in: ${text().slice(0, 300)}`);
/** Waits for `ready` to hold (a screen shown after a pause or an answer), at most three seconds. */
async function until(ready, what) {
  for (let i = 0; i < 150; i++) {
    if (ready()) return;
    await wait(20);
  }
  assert.fail(`${what} never came; on screen: ${text().slice(0, 300)}`);
}

const PUZZLE = '060700200201000708900005060690000000040600907000009146409006010312800000000000370';
const SOLVED = '564718239231964758987235461698471523145623987723589146479356812312847695856192374';
/** A grid with only its last cell (a 4) left to fill. */
const almostDone = (more = {}) => ({ kind: 'challenge', belt: 2, puzzle: PUZZLE, solution: SOLVED, ref: 'x', values: `${SOLVED.slice(0, 80)}0`, notes: new Array(81).fill(0), elim: [], manual: false, errors: 0, hints: 0, filled: false, secs: 100, ms: 100_000, seq: [], ...more });
const fillLastCell = () => {
  document.querySelectorAll('.sdk-cell')[80].click();
  pressKey('4');
};
/** The Dojo's challenges screen, with an identity for the duels. */
async function challenges(duel, api) {
  const { load, store } = await app(api);
  const { newSudoku } = await load('/src/sudoku/save.ts');
  store.data.duelGuest = { id: '00000000-0000-4000-8000-000000000001', secret: 's'.repeat(43), nameCode: 7 };
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2, duel: { until: Date.now() + 3_600_000, ...duel } };
  const { showChallenges } = await load('/src/screens/sudokuChallenge.ts');
  showChallenges(() => document.getElementById('app').replaceChildren('the Dojo'));
  return store;
}

test('challenge: sending the result again pays the XP and counts the grid once', async () => {
  const store = await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() });
  button('Finish your challenge').click();
  fillLastCell();
  await until(() => text().includes('Try again'), 'the failed sending');
  const once = [store.data.xp, store.data.runs.length, store.data.counters.sudokuDuels];
  assert.deepStrictEqual(once.slice(1), [1, 1]);
  for (let i = 0; i < 2; i++) {
    button('Try again').click();
    await until(() => text().includes('Try again'), 'the failed sending');
  }
  assert.deepStrictEqual([store.data.xp, store.data.runs.length, store.data.counters.sudokuDuels], once);
});

test('challenge: starting another one asks before losing the grid in progress', async () => {
  const made = { code: 'ZZZZZZZZ', seed: 'abcdef0123456789abcdef0123456789' };
  const store = await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() }, (method, path) => (method === 'POST' && path === 'duels' ? made : { duels: [], open: [] }));
  let asked = 0;
  let answer = false;
  globalThis.confirm = () => (asked++, answer);
  button('A friend').click();
  button('Lightning').click();
  await wait(300);
  assert.deepStrictEqual([asked, store.data.sudoku.duel.code], [1, 'ABCDEFGH'], 'refused: the grid stays');
  answer = true;
  button('Lightning').click();
  await until(() => store.data.sudoku.duel.code === 'ZZZZZZZZ', 'the new challenge');
  assert.strictEqual(asked, 2);
});

test('challenge: accepting someone’s asks before losing the grid in progress', async () => {
  const taken = [];
  const store = await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() }, (method, path) => (taken.push(`${method} ${path}`), { seed: 'abcdef0123456789abcdef0123456789' }));
  globalThis.confirm = () => false;
  const { showSudokuDuelLink } = await vite.ssrLoadModule('/src/screens/sudokuChallenge.ts');
  await showSudokuDuelLink({ code: 'YYYYYYYY', kind: 'open', status: 'open', role: null, a: 3, b: null, games: [{ ex: 'sudoku', level: 8 }], expires: Date.now() + 3_600_000 }, () => {});
  taken.length = 0;
  button('⚔️').click();
  await wait(300);
  assert.deepStrictEqual([taken, store.data.sudoku.duel.code], [[], 'ABCDEFGH']);
});

test('challenge: a grid already complete is sent as soon as the challenge is opened again', async () => {
  let online = false;
  const store = await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() }, (method, path) => {
    if (!online) return null;
    return path === 'duels/ABCDEFGH/finish' ? { code: 'ABCDEFGH', kind: 'duel', status: 'waiting', role: 'a', a: 7, b: null, games: [{ ex: 'sudoku', level: 2 }], expires: Date.now() + 3_600_000 } : { duels: [], open: [] };
  });
  button('Finish your challenge').click();
  fillLastCell();
  await until(() => text().includes('Try again'), 'the failed sending');
  const paid = store.data.xp;
  buttons()[0].click(); // back
  online = true;
  const { showChallenges } = await vite.ssrLoadModule('/src/screens/sudokuChallenge.ts');
  showChallenges(() => {});
  button('Finish your challenge').click();
  await until(() => store.data.sudoku.duel === null, 'the result sent');
  assert.strictEqual(store.data.xp, paid, 'and paid once');
});

test('link challenge never opened: the list says so, and it can go on the board', async () => {
  const asked = [];
  const duel = (code, ex, more = {}) => ({ code, kind: 'duel', status: 'waiting', role: 'a', a: 7, b: null, opened: false, results: {}, games: [{ ex, level: 2 }], expires: Date.now() + 3_600_000, ...more });
  const all = [duel('AAAAAAAA', 'flanker'), duel('BBBBBBBB', 'flanker', { opened: true }), duel('CCCCCCCC', 'sudoku')];
  const { load, store } = await app((method, path) => {
    asked.push(`${method} ${path}`);
    if (path.endsWith('/post')) return { ...all.find((d) => path.includes(d.code)), kind: 'open', ghostReady: false };
    return path.startsWith('duels/mine') ? { duels: all } : { open: [], rivals: [], rematches: [], duels: [] };
  });
  store.data.duelGuest = { id: '00000000-0000-4000-8000-000000000001', secret: 's'.repeat(43), nameCode: 7 };
  store.data.duels = all.map((d) => ({ code: d.code, role: 'a', seen: false, added: '2099-01-01' }));
  await load('/src/screens/home.ts'); // first, as in the app
  const { showDuels } = await load('/src/screens/duels.ts');
  showDuels();
  assert.ok(button('A friend'), 'the link challenge is named after the friend it goes to');
  await until(() => text().includes('Link not opened yet'), 'the list');
  assert.strictEqual(document.querySelectorAll('.duel-unsent').length, 1, 'only the one nobody has opened');
  document.querySelector('.duel-unsent').querySelector('.ch-one').click();
  assert.ok(text().includes('No one to send it to?'));
  button('Put it on the board').click();
  await until(() => text().includes('Your challenge is on the board'), 'the challenge posted');
  assert.ok(asked.includes('POST duels/AAAAAAAA/post'));
  assert.ok(!text().includes('ghost'), 'no ghost is promised: nobody else has played these trials');
  assert.strictEqual(store.data.duels.find((d) => d.code === 'AAAAAAAA').open, true, 'counted among those waiting');
  store.data.sudoku = { ...(await load('/src/sudoku/save.ts')).newSudoku(), start: 'good', belt: 2 };
  (await load('/src/screens/sudokuChallenge.ts')).showChallenges(() => {});
  await until(() => text().includes('Link not opened yet'), 'the Sudoku list');
  document.querySelector('.duel-unsent').querySelector('.ch-one').click();
  button('Put it on the board').click();
  await until(() => asked.includes('POST duels/CCCCCCCC/post') && text().includes('on the board'), 'the Sudoku challenge posted');
});

/** The Home with these open challenges waiting on the server. */
async function home(open, setup = () => {}) {
  const asked = [];
  const { load, store } = await app((method, path) => {
    asked.push(`${method} ${path}`);
    if (path.startsWith('duels/open')) return { open };
    if (path.startsWith('duels/mine')) return { duels: store.data.duels.map((d) => ({ code: d.code, kind: 'open', status: 'done', role: 'a', a: 7, b: 8, games: [{ ex: 'sudoku', level: 2 }], results: {}, expires: 0 })) };
    return null;
  });
  const { newSudoku } = await load('/src/sudoku/save.ts');
  store.data.duelGuest = { id: '00000000-0000-4000-8000-000000000001', secret: 's'.repeat(43), nameCode: 7 };
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2 };
  setup(store);
  (await load('/src/screens/home.ts')).showHome();
  await wait(200);
  return { store, asked, load };
}
const waitingOn = (code, ex, level) => ({ code, games: [{ ex, level }], expires: Date.now() + 5 * 3_600_000, a: 3, lang: 'en' });

test('home: who waits is all at the top, one line of each kind', async () => {
  const { asked } = await home([waitingOn('AAAAAAAA', 'flanker', 1), waitingOn('BBBBBBBB', 'sudoku', 2), waitingOn('CCCCCCCC', 'sudoku', 7)]);
  const card = document.querySelector('.ch-you');
  const rows = () => card.querySelectorAll('.duel-row');
  assert.deepStrictEqual(rows().map((x) => x.className), ['duel-row ch-sudoku', 'duel-row ch-games'], 'one of each kind, in its colour; the green-to-black belts are not for an orange belt');
  assert.ok(rows()[0].textContent.includes('Sudoku') && rows()[1].textContent.includes('Flanker'), card.textContent);
  assert.strictEqual(document.querySelector('.challenge-home').querySelectorAll('.waiting').length, 0, 'in one place only');
  assert.strictEqual(asked.filter((a) => a.includes('duels/open')).length <= 2, true);
  button('Accept').click();
  await wait(50);
  assert.ok(asked.includes('GET duels/BBBBBBBB'), asked.join());
});

test('home: under «All challenges», how many more wait beyond the one at the top', async () => {
  await home([waitingOn('AAAAAAAA', 'flanker', 1), ...['BBBBBBBB', 'CCCCCCCC', 'DDDDDDDD'].map((c) => waitingOn(c, 'sudoku', 2))]);
  const more = (kind) => document.querySelector('.challenge-home').querySelector(`.${kind}`).querySelector('.home-more');
  assert.strictEqual(more('ch-sudoku').textContent, '2 more waiting for you');
  assert.strictEqual(more('ch-games').hidden, true, 'the only one is at the top');
  document.querySelector('.ch-you').querySelector('.duel-hide').click();
  assert.strictEqual(more('ch-sudoku').textContent, '1 more waiting for you', 'one set aside, the next one at the top');
});

test('home: «Not now» brings the next one of that kind, then the box goes', async () => {
  await home([waitingOn('AAAAAAAA', 'flanker', 1), waitingOn('BBBBBBBB', 'flanker', 1)]);
  const card = document.querySelector('.ch-you');
  for (const left of [1, 0]) {
    card.querySelector('.duel-hide').click();
    assert.strictEqual(card.querySelectorAll('.duel-row').length, left);
  }
  assert.strictEqual(card.hidden, true);
});

test('home: a Sudoku challenge two belts away shows only after 8 hours of waiting', async () => {
  const shown = async (level, waited) => {
    await home([{ ...waitingOn('BBBBBBBB', 'sudoku', level), expires: Date.now() + (24 - waited) * 3_600_000 }]);
    return !document.querySelector('.ch-you').hidden;
  };
  assert.strictEqual(await shown(3, 1), true, 'one belt away, at once');
  assert.strictEqual(await shown(4, 7.9), false, 'two belts away, too early');
  assert.strictEqual(await shown(4, 8.1), true, 'two belts away, after 8 hours');
  assert.strictEqual(await shown(5, 20), false, 'three belts away, never');
});

test('home: with nobody waiting, the box still leads to every challenge and to the Arena', async () => {
  const { load } = await home([]);
  const box = document.querySelector('.challenge-home');
  assert.deepStrictEqual(box.querySelectorAll('.home-launch').map((b) => b.getAttribute('aria-label')), ['Sudoku: Challenge someone', 'Train your mind: Challenge someone']);
  assert.strictEqual(box.querySelectorAll('.waiting').length, 0);
  assert.strictEqual(box.querySelector('.ch-games').querySelector('.home-side-sub').textContent, '9 skills', 'all the areas, not a few');
  const all = (kind) => box.querySelector(`.${kind}`).querySelector('.home-row');
  assert.deepStrictEqual([all('ch-sudoku'), all('ch-games')].map((r) => r.textContent.replace('›', '')), ['Sudoku: All challenges', 'Train your mind: All challenges']);
  all('ch-sudoku').click();
  await until(() => !document.querySelector('.challenge-home') && text().includes('Sudoku challenges'), 'the Sudoku ones');
  assert.ok(button('Weekly leaderboard') && !text().includes('Duel of the day'), 'only the Sudoku there, the Arena too');
  (await load('/src/screens/home.ts')).showHome();
  document.querySelector('.ch-games').querySelector('.home-row').click();
  await until(() => text().includes('Duel of the day'), 'the brain training ones');
  assert.ok(text().includes('Train your mind') && !text().includes('Sudoku'), 'no Sudoku among them');
  (await load('/src/screens/home.ts')).showHome();
  document.querySelector('.ch-sudoku').querySelector('.home-row').click();
  await until(() => text().includes('Weekly leaderboard'), 'the Arena');
  button('Weekly leaderboard').click();
  await until(() => text().includes('Join the leaderboard'), 'the way into the Arena');
});

test('home: one button under the workout leads to every game', async () => {
  await home([]);
  const all = document.querySelector('.home-all');
  assert.ok(all.textContent.startsWith('All games (40)'));
  assert.strictEqual(all.querySelector('.home-all-icons').getAttribute('aria-hidden'), 'true');
  all.click();
  await until(() => document.querySelectorAll('.ex-card').length === 40, 'the forty games');
  assert.ok(text().includes('All games'));
});

test('home: the other ways in say where one stands', async () => {
  await home([]);
  const tiles = document.querySelectorAll('.home-tile').map((x) => x.textContent);
  assert.strictEqual(tiles.length, 4);
  assert.ok(tiles[0].includes('Crack today’s lock'), tiles[0]);
  assert.ok(tiles[1].includes('10-15 min'), tiles[1]);
  assert.ok(/Progress.*Level \d+/.test(tiles[2]), tiles[2]);
  assert.ok(tiles[3].includes('Weekly leaderboard'), tiles[3]);
});

test('home: a challenge only looked at, or out of time, does not ask to be finished', async () => {
  const mine = (role, added) => [{ code: 'DDDDDDDD', role, seen: true, added }];
  const asks = async (role, added, duel) => {
    const { store } = await home([], (st) => {
      st.data.duels = mine(role, added);
      st.data.sudoku.duel = { code: 'DDDDDDDD', level: 2, game: almostDone(), ...duel };
    });
    assert.strictEqual(!!store.data.sudoku.duel, text().includes('Finish your challenge'));
    return !!store.data.sudoku.duel;
  };
  const today = new Date().toLocaleDateString('sv');
  const later = Date.now() + 3_600_000;
  assert.strictEqual(await asks('a', today, { game: almostDone({ values: PUZZLE }) }), false, 'the level chosen, then back');
  assert.strictEqual(await asks('a', today, { until: later }), true, 'really begun');
  assert.strictEqual(await asks('a', today, { until: Date.now() - 1 }), false, 'out of time');
  assert.strictEqual(await asks('a', '2026-01-01', {}), false, 'an old save, long over');
  assert.strictEqual(await asks('b', today, { until: later, game: almostDone({ values: PUZZLE }) }), true, 'accepted: someone is waiting');
});

test('home: the result of a Sudoku challenge waits on the Sudoku side', async () => {
  await home([], (store) => (store.data.duels = [{ code: 'DDDDDDDD', role: 'a', seen: false, added: '2026-12-26' }]));
  const line = (kind) => document.querySelector(`.${kind}`).querySelector('.home-row').textContent;
  await until(() => line('ch-sudoku').includes('🎁'), 'the result to reveal');
  assert.ok(!line('ch-games').includes('🎁'));
});

/** The Dojo with today's or an earlier daily sudoku in its save. */
async function dojo(sudoku) {
  const { load, store } = await app();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  const { todayKey } = await load('/src/dom.ts');
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2, ...sudoku(todayKey(), todayKey(yesterday)) };
  (await load('/src/screens/sudoku.ts')).showSudoku(() => {});
  await until(() => buttons().length > 3, 'the Dojo');
  return store;
}
const confetti = () => document.querySelectorAll('.confetti-particle').length;

test('daily: opening a sudoku already solved today does not celebrate again', async () => {
  await dojo((today) => ({ daily: { date: today, belt: 2, secs: 300, hints: 0, errors: 0 }, dailyDays: [today] }));
  button("See today's result").click();
  await until(() => !text().includes('Play more') && text().includes('5:00'), 'the result');
  await wait(300);
  assert.strictEqual(confetti(), 0);
});

test('Dojo menu: every way in is there, and only one button is filled at a time', async () => {
  const filled = () => buttons().filter((b) => /home-train|featured/.test(b.className)).map((b) => b.textContent);
  // Today's grid first, then the belt's next step; what was left halfway comes before both.
  await dojo(() => ({}));
  for (const label of ['All the belts', 'Free play', 'Variants', 'Challenges', 'Championship and boards', 'Technique guide', 'Reminder', 'Settings']) button(label);
  assert.deepStrictEqual(filled(), ["Play today's grid"]);
  await dojo((today) => ({ daily: { date: today, belt: 2, secs: 300, hints: 0, errors: 0 }, dailyDays: [today] }));
  assert.strictEqual(filled().length, 1);
  assert.match(filled()[0], /^▶ Lesson/);
  await dojo((today) => ({ game: almostDone({ kind: 'daily', date: today, ref: `daily:${today}` }) }));
  assert.strictEqual(filled().length, 1);
  assert.match(filled()[0], /Resume/);
});

test('daily: a sudoku finished after midnight still shows its result', async () => {
  const store = await dojo((today, yesterday) => ({ game: almostDone({ kind: 'daily', date: yesterday, ref: `daily:${yesterday}` }) }));
  button('Resume').click();
  fillLastCell();
  await until(() => store.data.sudoku.daily, 'the end of the grid');
  await wait(400);
  assert.match(text(), /1:4\d/, 'its time');
  assert.strictEqual(confetti(), 28);
});

test('lock: Enter on a button that was clicked tries the code once', async () => {
  const { load } = await app();
  const { Ctx } = await load('/src/ctx.ts');
  const { byId } = await load('/src/exercises/index.ts');
  const { seededStream, useGameStream } = await load('/src/dom.ts');
  useGameStream(seededStream('a lock that neither 000 nor 500 opens'));
  const stage = document.createElement('div');
  document.getElementById('app').append(stage);
  const ctx = new Ctx(stage, 'train', 1, 1, { progress() {}, combo() {}, toast() {}, answer() {} });
  void byId('crackTheCode').run(ctx).catch(() => {});
  const left = () => Number(document.querySelector('.ctc-tries-badge').textContent.match(/\d+/)[0]);
  const all = left();
  document.querySelector('.ctc-unlock-btn').click();
  assert.strictEqual(left(), all - 1);
  pressKey('5');
  pressKey('Enter');
  assert.strictEqual(left(), all - 2);
});

test('time: seconds with decimals are rounded before being split into minutes', async () => {
  const { load } = await app();
  const { clock } = await load('/src/daily.ts');
  assert.deepStrictEqual([59.4, 59.6, 119.7, 61, 3599.5].map(clock), ['0:59', '1:00', '2:00', '1:01', '60:00']);
});

test('settings: deleting all the data also turns the reminders off on the server', async () => {
  const calls = [];
  const { load, store } = await app((method, path) => (calls.push(`${method} ${path}`), {}));
  const { newSudoku } = await load('/src/sudoku/save.ts');
  store.data.sudoku = { ...newSudoku(), reminder: { id: 'sub', secret: 'r'.repeat(43), minute: 1200, days: 127, daily: true, duels: false } };
  (await load('/src/screens/settings.ts')).showSettings();
  document.querySelector('.btn.danger').click();
  await wait(100);
  assert.ok(calls.includes('DELETE push'), `asked the server: ${calls.join(', ') || 'nothing'}`);
});

test('offline: a link with parameters opens the page kept without them, and nothing else changes', async () => {
  const handlers = {};
  const site = 'https://test.invalid/';
  const kept = [site, `${site}guide`, `${site}assets/a.js`];
  const cache = { put() {}, match: async (r, o) => kept.find((u) => u === (o?.ignoreSearch ? r.url.split('?')[0] : r.url)) };
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self: { registration: { scope: site }, location: new URL(site), addEventListener: (type, fn) => (handlers[type] = fn) },
    caches: { open: async () => cache },
    fetch: async () => {
      throw new TypeError('offline');
    },
    setTimeout,
    clearTimeout,
    URL,
    Error,
  });
  const open = async (path, mode = 'navigate') => {
    let answer;
    handlers.fetch({ request: { method: 'GET', url: site + path, mode }, respondWith: (p) => (answer = p) });
    return answer.catch(() => 'failed');
  };
  assert.strictEqual(await open(''), site);
  assert.strictEqual(await open('?sudoku=daily&from=push'), site, 'the notification’s link');
  assert.strictEqual(await open('games/none?x=1'), 'failed', 'a page never kept');
  assert.strictEqual(await open('assets/a.js?v=2', 'cors'), 'failed', 'another version of a file');
});

test('progress: the best streak is one of days, not of right answers, and every label is translated', async () => {
  const { load, store } = await app();
  await load('/src/exercises/index.ts');
  const { loadLang } = await load('/src/i18n.ts');
  store.data.settings.lang = await loadLang('it');
  // Three days in a row long ago, and today.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  store.data.runs = ['2026-03-02', '2026-03-03', '2026-03-04', today].map((date) => ({ ex: 'reaction', date, score: 50, detail: '' }));
  store.data.bestStreak = 25; // right answers in a row
  (await load('/src/screens/progress.ts')).showProgress('habits');
  const cards = document.querySelectorAll('.progress-stat-card').map((c) => c.textContent);
  assert.ok(cards.some((c) => c.includes('Record serie: 3 giorni')), cards.join(' | '));
  assert.ok(cards.some((c) => c.includes('Giorni attivi')), cards.join(' | '));
});

/** An answer of the server with its status. */
const reply = (code, body = {}) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json' } });

for (const [name, code, error, sent] of [
  ['already received', 409, 'finished', true],
  ['expired', 409, 'expired', false],
  ['deleted', 404, 'not_found', false],
  ['of another identity', 403, 'not_player', false],
])
  test(`stuck challenge: one ${name} does not stay to be finished for ever`, async () => {
    const store = await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() });
    const info = { code: 'ABCDEFGH', kind: 'duel', status: 'waiting', role: 'a', a: 7, b: null, games: [{ ex: 'sudoku', level: 2 }], expires: Date.now() + 3_600_000 };
    globalThis.fetch = async (url) => (String(url).includes('finish') ? reply(code, { error }) : sent ? reply(200, info) : reply(404, { error: 'not_found' }));
    button('Finish your challenge').click();
    fillLastCell();
    await until(() => !text().includes('Undo') && text().length > 30 && !text().includes('Sending'), 'the answer');
    await wait(100);
    assert.strictEqual(store.data.sudoku.duel, null);
    assert.ok(!text().includes('Try again'), text());
    assert.ok(!text().includes('There is no group'), text());
    assert.strictEqual('ABCDEFGH' in store.data.sudoku.chPuzzles, sent, 'the grid is kept for the reveal');
  });

const ME = { id: '00000000-0000-4000-8000-000000000001', secret: 's'.repeat(43), nameCode: 7 };
const waiting = (code) => ({ code, kind: 'duel', status: 'waiting', role: 'a', a: 7, b: null, games: [{ ex: 'flanker', level: 3 }], expires: Date.now() + 3_600_000, results: {} });

test('new duel: one made while the list is being read stays in the list', async () => {
  const { load, store } = await app();
  store.data.duelGuest = { ...ME };
  store.data.duels = ['ABCDEFGH', 'DELETED2'].map((code) => ({ code, role: 'a', seen: false, added: '2026-12-22' }));
  globalThis.fetch = async (url) => {
    if (!String(url).includes('/mine')) return reply(201, { code: 'NEWDUEL2', seed: 'x' });
    await wait(100);
    return reply(200, { duels: [waiting('ABCDEFGH')] });
  };
  const duel = await load('/src/duel.ts');
  const list = duel.myDuels();
  await duel.createDuel('duel', [{ ex: 'flanker', level: 3 }]);
  await list;
  assert.deepStrictEqual(store.data.duels.map((d) => d.code), ['NEWDUEL2', 'ABCDEFGH'], 'the new one stays, the one the server deleted goes');
});

test('guest joins (app): the duels in progress stay in the list', async () => {
  const { load, store } = await app();
  store.data.duelGuest = { ...ME };
  store.data.duels = [{ code: 'ABCDEFGH', role: 'a', seen: false, added: '2026-12-22' }];
  // As the server does: a guest who joins keeps its id, and each identity sees only its own duels.
  globalThis.fetch = async (url, init = {}) => {
    const mine = String(init.headers?.Authorization) === `Bearer ${ME.id}.${ME.secret}`;
    if (String(url).includes('join')) return mine ? reply(201, { id: ME.id, nameCode: 7, ageBand: null }) : reply(201, { id: 'other', secret: 't'.repeat(43), nameCode: 9, ageBand: null });
    return reply(200, String(url).includes('/mine') ? { duels: mine ? [waiting('ABCDEFGH')] : [] } : {});
  };
  await (await load('/src/board.ts')).joinBoard(null, document.createElement('div'));
  assert.deepStrictEqual([store.data.board.id, store.data.board.secret, store.data.duelGuest], [ME.id, ME.secret, null]);
  assert.strictEqual((await (await load('/src/duel.ts')).myDuels()).length, 1);
});

test('belts: a new identity tells the roll of belts again', async () => {
  const { load, store } = await app();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  await load('/src/screens/sudoku.ts'); // the modules in the app's order
  const online = await load('/src/sudoku/online.ts');
  const board = await load('/src/board.ts');
  const other = (n) => ({ ...ME, id: ME.id.replace(/1$/, n), secret: n.repeat(43) });
  const sent = [];
  let known = true;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url).includes('belts')) sent.push(init.headers.Authorization.slice(-1));
    if (String(url).includes('join')) return reply(201, { ...other('5'), ageBand: null });
    return reply(known ? 200 : 401, {});
  };
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2, earned: { 0: '2026-12-19', 1: '2026-12-20' } };
  store.data.duelGuest = { ...ME };
  await online.sendBelts();
  await online.sendBelts();
  assert.deepStrictEqual(sent, ['s'], 'once per identity');
  // The server no longer knows this guest: a new one is made.
  known = false;
  await online.fetchLeague().catch(() => {});
  known = true;
  store.data.duelGuest = other('3');
  await online.sendBelts();
  // Then a new leaderboard member, who leaves and goes back to being a guest.
  await board.joinBoard(null, document.createElement('div'));
  await online.sendBelts();
  await board.leaveBoard();
  await online.sendBelts();
  assert.deepStrictEqual(sent, ['s', '3', '5', '3']);
});

test('the leaderboard server knows every exercise of the game, and no other', async () => {
  const { load } = await app();
  const { EXERCISES } = await load('/src/exercises/index.ts');
  const { BOARD_EXERCISES } = await load('/server/board.ts');
  assert.deepStrictEqual([...BOARD_EXERCISES].sort(), EXERCISES.map((e) => e.id).sort());
});

test('results over the day’s limit wait: the app does not keep asking', async () => {
  const { load, store } = await app();
  const { todayKey } = await load('/src/dom.ts');
  store.data.runs = [{ ex: 'flanker', date: todayKey(), score: 80, detail: '' }];
  store.data.board = { ...ME, ageBand: null, pending: true };
  const timers = [];
  let sent = 0;
  globalThis.fetch = async (url) => (String(url).includes('submit') ? (sent++, reply(429, { error: 'day_limit' })) : reply(200, {}));
  const board = await load('/src/board.ts');
  board.resumeBoardSync();
  await wait(100);
  const realTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (run, ms, ...a) => (timers.push(ms), realTimeout(run, ms, ...a));
  await wait(50);
  globalThis.setTimeout = realTimeout;
  assert.deepStrictEqual([sent, store.data.board.pending, timers.filter((ms) => ms > 20_000)], [1, true, []]);
});

test('yesterday’s results (app): with nothing trained this week there is nothing to send', async () => {
  const { load, store } = await app();
  const { todayKey } = await load('/src/dom.ts');
  const old = new Date();
  old.setDate(old.getDate() - 10);
  store.data.runs = [{ ex: 'flanker', date: todayKey(old), score: 80, detail: '' }];
  store.data.board = { ...ME, ageBand: null, pending: true };
  const sent = [];
  globalThis.fetch = async (url) => (sent.push(String(url)), reply(200, {}));
  (await load('/src/board.ts')).resumeBoardSync();
  await wait(100);
  assert.deepStrictEqual([sent.filter((u) => u.includes('submit')).length, store.data.board.pending], [0, false]);
});

/** A browser with push already allowed and subscribed. */
function pushBrowser() {
  globalThis.PushManager = class {};
  globalThis.Notification = { permission: 'granted', requestPermission: async () => 'granted' };
  const sub = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/me', keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } }) };
  Object.assign(navigator, { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub } }) } });
}

test('reminder: a failure of the server is not called "offline"', async () => {
  const { load } = await app();
  pushBrowser();
  const { saveReminder } = await load('/src/push.ts');
  const error = (answer) => {
    globalThis.fetch = answer;
    return saveReminder({ at: 1200, days: 127, daily: true, duels: true }).then(() => 'saved', (e) => e.message);
  };
  assert.strictEqual(await error(async () => reply(500)), 'server');
  assert.strictEqual(await error(async () => reply(404)), 'not_configured');
  assert.strictEqual(await error(async () => Promise.reject(new TypeError('network'))), 'offline');
});

test('reminder: opening the app where the clock has changed saves it again, at the same local time', async () => {
  const { load, store } = await app();
  pushBrowser();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  const { refreshReminder } = await load('/src/push.ts');
  const tz = -new Date().getTimezoneOffset();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const posts = [];
  globalThis.fetch = async (url, init = {}) => (init.method === 'POST' ? (posts.push(JSON.parse(init.body)), reply(200, { id: 'i', secret: 's' })) : reply(200, { key: 'AAAA' }));
  store.data.sudoku = newSudoku();
  await refreshReminder();
  assert.strictEqual(posts.length, 0, 'off: nothing to do');
  store.data.sudoku.reminder = { id: 'i', secret: 's', at: 1200, days: 3, daily: true, duels: false, tz: tz - 60, zone };
  await refreshReminder();
  assert.deepStrictEqual(posts.map((p) => [(p.minute + p.tz + 1440) % 1440, p.days, p.duels, p.tz, p.zone, p.id]), [[1200, 3, false, tz, zone, 'i']]);
  const { cleanSudoku } = await load('/src/sudoku/save.ts');
  store.data.sudoku = cleanSudoku(JSON.parse(JSON.stringify(store.data.sudoku)));
  await refreshReminder();
  assert.strictEqual(posts.length, 1, 'same clock: not again, even after a reload');
  // Never the browser's question: permission taken away means nothing to refresh.
  store.data.sudoku.reminder.tz = tz - 60;
  Notification.permission = 'denied';
  await refreshReminder();
  assert.strictEqual(posts.length, 1);
});

test('reminder: offered after a game, once a day, and turned on for the daily challenge with a tap', async () => {
  const posts = [];
  const { load, store } = await app();
  pushBrowser();
  const { remindAsk, proposedTime } = await load('/src/screens/remind.ts');
  globalThis.fetch = async (url, init = {}) => {
    if (init.method !== 'POST') return reply(200, { key: 'AAAA' });
    posts.push([String(url).replace(/^.*?api\//, ''), JSON.parse(init.body)]);
    return reply(200, { id: 'i', secret: 's' });
  };
  assert.strictEqual(store.data.sudoku, null, 'the Dojo was never opened');
  const box = remindAsk();
  document.getElementById('app').replaceChildren(box);
  assert.strictEqual(remindAsk(), null, 'once a day');
  button('Turn on').click();
  await until(() => store.data.sudoku.reminder, 'the reminder');
  const sent = posts.find(([path]) => path === 'push')[1];
  assert.deepStrictEqual([sent.daily, sent.tomorrow, sent.days], ['mind', true, 127]);
  assert.ok(store.data.sudoku.reminder.mind);
  const steps = posts.filter(([path]) => path === 'funnel').map(([, b]) => b.step);
  assert.deepStrictEqual(steps, ['rm_seen', 'rm_tap', 'rm_yes']);
  // After a reload it is still about the daily challenge, and a save goes on saying so.
  const { cleanSudoku } = await load('/src/sudoku/save.ts');
  assert.ok(cleanSudoku(JSON.parse(JSON.stringify(store.data.sudoku))).reminder.mind);
  // Two refusals, or five days ignored, and it is never shown again.
  Object.assign(store.data.sudoku, { reminder: null, rmDays: [], rmAsk: 1 });
  document.getElementById('app').replaceChildren(remindAsk());
  button('No, thanks').click();
  store.data.sudoku.rmDays = [];
  assert.strictEqual(remindAsk(), null, 'refused twice');
  Object.assign(store.data.sudoku, { rmAsk: 0, rmDays: ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05'] });
  assert.strictEqual(remindAsk(), null, 'ignored five days');
  assert.deepStrictEqual([[17, 40], [3, 0], [23, 50], [21, 50]].map(([hh, mm]) => proposedTime(new Date(2026, 11, 23, hh, mm))), ['17:30', '19:00', '19:00', '22:00']);
});

test('reminder: what stops it is counted by cause', async () => {
  for (const [cause, expected] of [['offline', 'rm_err_offline'], ['server', 'rm_err_server'], ['push', 'rm_err_push'], ['denied', 'rm_denied']]) {
    const steps = [];
    const { load } = await app();
    pushBrowser();
    if (cause === 'denied') Notification.requestPermission = async () => 'denied';
    if (cause === 'push') {
      const refuse = async () => Promise.reject(new Error('Registration failed - push service error'));
      Object.assign(navigator, { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => null, subscribe: refuse } }) } });
    }
    globalThis.fetch = async (url, init = {}) => {
      if (String(url).includes('funnel')) return steps.push(JSON.parse(init.body).step), reply(204, null);
      if (cause === 'offline') throw new TypeError('Failed to fetch');
      return init.method === 'POST' ? reply(500, {}) : reply(200, { key: 'AAAA' });
    };
    const { remindAsk } = await load('/src/screens/remind.ts');
    document.getElementById('app').replaceChildren(remindAsk());
    button('Turn on').click();
    await until(() => steps.length >= 3, `the count for ${cause}`);
    assert.deepStrictEqual(steps, ['rm_seen', 'rm_tap', expected], cause);
    assert.ok(!button('Turn on').disabled, 'it can be tried again');
  }
});

test('Dojo count: «back» only when a grid was begun on an earlier day, once a day', async () => {
  const steps = [];
  const { load } = await app();
  const { countSudoku, forgetSudokuCount } = await load('/src/board.ts');
  const { todayKey } = await load('/src/dom.ts');
  globalThis.fetch = async (_url, init = {}) => (steps.push(JSON.parse(init.body).step), reply(204, null));
  const KEY = 'synapse_sudoku_counted';
  const day = (kept, ...metrics) => {
    if (kept) localStorage.setItem(KEY, JSON.stringify(kept));
    else localStorage.removeItem(KEY);
    steps.length = 0;
    for (const m of metrics) countSudoku(m);
    return [...steps];
  };
  assert.deepStrictEqual(day(null, 'opened', 'started', 'started'), ['opened', 'started'], 'first day');
  assert.deepStrictEqual(day({ day: '2026-01-01', m: ['opened'] }, 'opened', 'started'), ['opened', 'started'], 'only opened before');
  // What the version before this one left behind is enough.
  assert.deepStrictEqual(day({ day: '2026-01-01', m: ['opened', 'started'] }, 'opened', 'started', 'started'), ['opened', 'started', 'back']);
  // A day in between without a grid does not forget it.
  const kept = JSON.parse(localStorage.getItem(KEY));
  assert.deepStrictEqual([kept.day, kept.before], [todayKey(), true]);
  assert.deepStrictEqual(day({ day: '2026-01-02', m: ['opened'], before: true }, 'started'), ['started', 'back']);
  // «Delete all data» forgets it.
  forgetSudokuCount();
  assert.strictEqual(localStorage.getItem(KEY), null);
});

test('who comes back: new once, back once in the second week, tried again when offline', async () => {
  const sent = [];
  const { load, store } = await app();
  const { countReturn, forgetSudokuCount } = await load('/src/board.ts');
  const { todayKey } = await load('/src/dom.ts');
  const KEY = 'synapse_return_counted';
  const utc = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  let online = false;
  globalThis.fetch = async (_url, init) => {
    if (!online) throw new TypeError('Failed to fetch');
    return sent.push(JSON.parse(init.body)), new Response(null, { status: 204 });
  };
  const go = async () => (countReturn(), await wait(10));
  await go();
  assert.strictEqual(localStorage.getItem(KEY), null, 'nobody trained yet');
  const run = { ex: 'stroop', date: todayKey(), ts: Date.now(), level: 1, score: 1, accuracy: 1 };
  store.data.runs = [run];
  await go();
  assert.strictEqual(localStorage.getItem(KEY), null, 'offline: to be tried again');
  online = true;
  await go();
  await go();
  assert.deepStrictEqual(sent, [{ flow: 'return', step: 'new_web' }], 'new, once');
  store.data.runs = [{ ...run, date: '2026-01-01' }, run];
  localStorage.setItem(KEY, JSON.stringify({ first: utc(9), where: 'app' }));
  await go();
  await go();
  assert.deepStrictEqual(sent.slice(1), [{ flow: 'return', step: 'back_app_9' }], 'back, once');
  // A device that trained before the count existed, and one with the count off, send nothing.
  localStorage.removeItem(KEY);
  await go();
  assert.deepStrictEqual(JSON.parse(localStorage.getItem(KEY)), { old: true });
  localStorage.setItem(KEY, JSON.stringify({ first: utc(8), where: 'web' }));
  store.data.settings.community = false;
  await go();
  assert.strictEqual(sent.length, 2);
  // «Delete all data» forgets it.
  forgetSudokuCount();
  assert.strictEqual(localStorage.getItem(KEY), null);
});

test('devices in use: opening and training once a week each, new or back, tried again when offline', async () => {
  const sent = [];
  const { load, store } = await app();
  const { countActive, forgetSudokuCount } = await load('/src/board.ts');
  const { weekOf } = await load('/src/community.ts');
  const { todayKey } = await load('/src/dom.ts');
  const KEY = 'synapse_active_counted';
  const week = weekOf(Date.now());
  let online = false;
  globalThis.fetch = async (url, init) => {
    if (!online) throw new TypeError('Failed to fetch');
    return sent.push(`${init.method} ${String(url).replace(/^.*api\//, '')}`), new Response(null, { status: 204 });
  };
  const go = async () => (countActive(), await wait(10));
  const take = () => sent.splice(0);
  localStorage.removeItem(KEY);
  store.fresh = true;
  await go();
  store.fresh = false;
  assert.deepStrictEqual(JSON.parse(localStorage.getItem(KEY)), { first: week }, 'offline: new, to be tried again');
  online = true;
  await go();
  await go();
  assert.deepStrictEqual(take(), ['POST active/open_web_new'], 'opened, once');
  store.data.runs = [{ ex: 'stroop', date: todayKey(), ts: Date.now(), level: 1, score: 1, accuracy: 1 }];
  countActive();
  await go();
  assert.deepStrictEqual(take(), ['POST active/play_web_new'], 'trained, once');
  // Another week: both again, as back.
  localStorage.setItem(KEY, JSON.stringify({ first: '2026-11-30', open: '2026-11-30', play: '2026-11-30' }));
  await go();
  await go();
  assert.deepStrictEqual(take(), ['POST active/open_web_back', 'POST active/play_web_back']);
  assert.deepStrictEqual(JSON.parse(localStorage.getItem(KEY)), { first: '2026-11-30', open: week, play: week });
  // A device with a save from before the count is not new.
  localStorage.removeItem(KEY);
  store.data.runs = [];
  await go();
  assert.deepStrictEqual(take(), ['POST active/open_web_back']);
  // «Delete all data» forgets it; with the count off nothing is sent or kept.
  forgetSudokuCount();
  assert.strictEqual(localStorage.getItem(KEY), null);
  store.data.settings.community = false;
  await go();
  assert.deepStrictEqual([sent.length, localStorage.getItem(KEY)], [0, null]);
});

test('another grid: always one that uses the technique practised, the ones seen longest ago first', async () => {
  const { load, store } = await app();
  const { dealFromBank, loadBelt } = await load('/src/sudoku/bank.ts');
  const { TECHS, techBelt } = await load('/src/sudoku/solver.ts');
  for (const { id } of TECHS) {
    const belt = Math.max(1, techBelt(id));
    const list = await loadBelt(belt);
    const all = list.filter((e) => e.techs.includes(id)).length;
    if (!all || all > 30) continue; // none in the bank; or too many to run out here
    localStorage.clear();
    const dealt = [];
    for (let k = 0; k < all * 2 + 2; k++) dealt.push(Number((await dealFromBank(belt, 0.4, id)).ref.split(':')[1]));
    assert.ok(dealt.every((i) => list[i].techs.includes(id)), `${id}: ${dealt}`);
    assert.strictEqual(new Set(dealt.slice(0, all)).size, all, `${id}: every one before any comes back`);
    if (all > 1) assert.ok(dealt.every((i, k) => i !== dealt[k - 1]), `${id}: never the same twice in a row`);
  }
  // Free play, the daily sudoku and the variants: a whole bank goes by before a grid comes back.
  localStorage.clear();
  const { dealDaily, dealVariant } = await load('/src/sudoku/bank.ts');
  await dealDaily(7, '2026-12-22');
  const bank7 = (await loadBelt(7)).length;
  const refs = [];
  for (let k = 0; k < bank7 - 1; k++) refs.push(Number((await dealFromBank(7, 0.5)).ref.split(':')[1]));
  const mark = JSON.parse(localStorage.getItem('synapse_sudoku_recent_grids'));
  assert.strictEqual(new Set(refs).size, bank7 - 1, 'never the same grid');
  assert.strictEqual(new Set(mark).size, bank7, "the day's grid is not dealt again either");
  const score = async (i) => (await loadBelt(7))[i].score;
  assert.ok((await score((await dealFromBank(7, 0)).ref.split(':')[1])) > 0, 'and then it starts again');
  const variants = [];
  for (let k = 0; k < 120; k++) variants.push((await dealVariant('x', 1)).ref.split(':')[1]);
  assert.strictEqual(new Set(variants).size, 120, 'nor the same variant');
  // From the result's screen: a lesson of the yellow belt whose technique has its grids in the bank of another belt.
  const { newSudoku } = await load('/src/sudoku/save.ts');
  const { BELT_LIST } = await load('/src/sudoku/belts.ts');
  const lesson = BELT_LIST[3].lessons.find((l) => l === 'hiddenTriple');
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 3, game: { ...almostDone(), kind: 'practice', ref: 'b3:0:a', belt: 3, tech: lesson } };
  (await load('/src/screens/sudoku.ts')).showSudoku(() => {});
  await until(() => buttons().length > 3, 'the Dojo');
  button('Resume').click();
  fillLastCell();
  await until(() => buttons().some((b) => b.textContent.includes('Another')), 'the result');
  button('Another').click();
  await until(() => store.data.sudoku.game, 'the next grid');
  const next = store.data.sudoku.game;
  assert.ok((await loadBelt(techBelt(lesson)))[Number(next.ref.split(':')[1])].techs.includes(lesson));
  assert.deepStrictEqual([next.kind, next.belt, next.tech, next.ref.split(':')[0]], ['practice', 3, lesson, `b${techBelt(lesson)}`]);
});

test('reveal: Skip shows both grids complete', async () => {
  const { load, store } = await app();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2 };
  const { reveal } = await load('/src/screens/sudokuChallenge.ts');
  const empty = [...PUZZLE].flatMap((c, i) => (c === '0' ? [i] : []));
  const score = (ms) => ({ m: 'solve', ok: 1, n: 1, ms, marks: [1], e: 0, h: 0, seq: empty.map((c, k) => [c, (k + 1) * 20]) });
  reveal({ title: 'x', puzzle: PUZZLE, mine: { name: 'me', score: score(100000) }, theirs: { name: 'you', score: score(120000) }, back() {}, level: 2 });
  await wait(200);
  assert.ok(document.querySelectorAll('.rv-fill').length < empty.length * 2, 'still filling up');
  button('Skip').click();
  assert.strictEqual(document.querySelectorAll('.rv-fill').length, empty.length * 2);
});

test('tangram: every keyboard shortcut works, not only the arrows', async () => {
  const { load } = await app();
  const { Ctx } = await load('/src/ctx.ts');
  const { byId } = await load('/src/exercises/index.ts');
  const { seededStream, useGameStream } = await load('/src/dom.ts');
  useGameStream(seededStream('tangram'));
  const stage = document.createElement('div');
  document.getElementById('app').append(stage);
  byId('tangram').run(new Ctx(stage, 'train', 3, 1, { progress() {}, combo() {}, toast() {}, answer() {} })).catch(() => {});
  await wait(200);
  const look = (e) => (typeof e === 'string' ? e : `${e.tagName}.${e.className}${JSON.stringify(e.attrs)}${e.disabled}[${e.childNodes.map(look).join('')}]`);
  const changes = async (key) => {
    const before = look(stage);
    document.activeElement = document.body;
    pressKey(key);
    await wait(20);
    return look(stage) !== before;
  };
  const dead = [];
  for (const key of ['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D', 'r', 'R', '2', '3', '4', '1']) if (!(await changes(key))) dead.push(key);
  // Only the parallelogram can be mirrored: it is one of the first four pieces here.
  let mirrored = 0;
  for (const key of ['1', '2', '3', '4']) {
    pressKey(key);
    if ((await changes('f')) && (await changes('F'))) mirrored++;
  }
  if (mirrored !== 1) dead.push('f');
  for (const key of ['h', 'z', 'H', 'Z']) if (!(await changes(key))) dead.push(key);
  assert.deepStrictEqual(dead, []);
});

test('daily sudoku: a streak goes past 60 days, also after a reload', async () => {
  const { load, store } = await app();
  const { newSudoku, cleanSudoku } = await load('/src/sudoku/save.ts');
  const { todayKey } = await load('/src/dom.ts');
  const dailyDays = Array.from({ length: 400 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 400 + i);
    return todayKey(d);
  });
  store.data.sudoku = cleanSudoku(JSON.parse(JSON.stringify({ ...newSudoku(), start: 'good', belt: 2, dailyDays, game: { ...almostDone(), kind: 'daily', date: todayKey(), ref: `daily:${todayKey()}` } })));
  (await load('/src/screens/sudoku.ts')).showSudoku(() => {});
  await until(() => buttons().length > 3, 'the Dojo');
  button('Resume').click();
  fillLastCell();
  await until(() => text().includes('days in a row'), 'the result');
  assert.match(text(), /401 days in a row/);
});

test('import: the belts are told again when this device keeps its own identity', async () => {
  const { load, store } = await app();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  const who = (n) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, secret: String(n).repeat(43), nameCode: n });
  const member = (n) => ({ ...who(n), ageBand: null, pending: false });
  const blank = JSON.parse(JSON.stringify(store.data));
  const sentAfter = (here, backup) => {
    Object.assign(store.data, { board: null, duelGuest: null }, here);
    store.replace({ ...blank, ...backup, sudoku: { ...newSudoku(), start: 'good', belt: 2, earned: { 0: '2026-12-19', 1: '2026-12-20' }, beltsSent: 2 } });
    return store.data.sudoku.beltsSent;
  };
  assert.strictEqual(sentAfter({ board: member(1) }, { duelGuest: who(2) }), 0, 'a member here, a guest in the backup');
  assert.strictEqual(sentAfter({ duelGuest: who(1) }, {}), 0, 'a guest here, nobody in the backup');
  assert.strictEqual(sentAfter({ duelGuest: who(1) }, { board: member(2) }), 2, 'the member of the backup had told them');
  assert.strictEqual(sentAfter({ board: member(1) }, { board: member(1) }), 2, 'the same member');
});

test('tangram: when the time is up the page scrolls to the name of the figure', async () => {
  const { load } = await app();
  const { Ctx } = await load('/src/ctx.ts');
  const { byId } = await load('/src/exercises/index.ts');
  const stage = document.createElement('div');
  document.getElementById('app').append(stage);
  const seen = [];
  const proto = Object.getPrototypeOf(stage);
  const { scrollIntoView } = proto;
  proto.scrollIntoView = function () {
    seen.push(this.className);
  };
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...args) => real(fn, ms > 10_000 ? 50 : ms, ...args); // the minutes of the figure
  try {
    byId('tangram').run(new Ctx(stage, 'train', 3, 1, { progress() {}, combo() {}, toast() {}, answer() {} })).catch(() => {});
    await wait(300);
  } finally {
    globalThis.setTimeout = real;
    proto.scrollIntoView = scrollIntoView;
  }
  assert.deepStrictEqual(seen, ['tangram-reveal-banner']);
});

/** The service worker of a build with `assets`, on a cache holding `files` (address → text), online with `site`. */
function worker(assets, files, network) {
  const handlers = {};
  const root = 'https://test.invalid/';
  const page = (body) => new Response(body, { headers: { 'content-type': body.startsWith('<') ? 'text/html' : 'text/javascript' } });
  const kept = new Map(Object.entries(files).map(([path, body]) => [root + path, body]));
  const key = (r) => (typeof r === 'string' ? r : r.url);
  const asked = [];
  const cache = {
    keys: async () => [...kept.keys()].map((url) => ({ url })),
    match: async (r) => (kept.has(key(r)) ? page(kept.get(key(r))) : undefined),
    put: async (r, res) => void kept.set(key(r), await res.text()),
    delete: async (r) => kept.delete(key(r)),
  };
  const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').replace('const ASSETS = [];', `const ASSETS = ${JSON.stringify(assets)};`);
  runInNewContext(source, {
    self: { registration: { scope: root }, location: new URL(root), addEventListener: (type, fn) => (handlers[type] = fn) },
    caches: { open: async () => cache },
    fetch: async (r) => (asked.push(r.url.slice(root.length)), page(await network[r.url.slice(root.length).split('?')[0]])),
    // The wait for a silent network, shortened.
    setTimeout: (fn, ms) => setTimeout(fn, ms / 100),
    clearTimeout,
    URL,
    Error,
  });
  const open = async (path, mode = 'navigate') => {
    let answer;
    const after = [];
    handlers.fetch({ request: { method: 'GET', url: root + path, mode, destination: '' }, respondWith: (p) => (answer = p), waitUntil: (p) => after.push(p) });
    const body = answer && (await (await answer).text());
    await Promise.all(after);
    return body;
  };
  return { open, asked, kept: () => [...kept.keys()].map((u) => u.slice(root.length)).sort() };
}
const OLD_HOME = '<script src="./assets/main-old.js">';
const NEW_HOME = '<script src="./assets/main-new.js">';

test('service worker: Home of a new version deletes the files, pages and copies of the old ones', async () => {
  const files = { '': OLD_HOME, '?duel=ABCDEFGH': OLD_HOME, guide: OLD_HOME, 'games/x': '<p>no files</p>', 'icon.svg': 'x', 'assets/main-old.js': 'old', 'assets/it-new.js': 'it' };
  const sw = worker(['main-new.js', 'it-new.js'], files, { '': NEW_HOME });
  assert.strictEqual(await sw.open('?sudoku=daily&from=push'), NEW_HOME);
  assert.deepStrictEqual(sw.kept(), ['', 'assets/it-new.js', 'games/x', 'icon.svg']);
});

test('service worker: a Home that is not of its version deletes nothing', async () => {
  const sw = worker(['main-new.js'], { '': OLD_HOME, 'assets/main-old.js': 'old' }, { '': OLD_HOME });
  await sw.open('');
  assert.deepStrictEqual(sw.kept(), ['', 'assets/main-old.js']);
});

test('service worker: a page whose network says nothing opens from the kept copy, which stays whole', async () => {
  let answer;
  const network = { '': new Promise((resolve) => (answer = resolve)) };
  const sw = worker(['main-new.js'], { '': OLD_HOME, 'assets/main-old.js': 'old' }, network);
  assert.strictEqual(await sw.open('?sudoku=daily'), OLD_HOME);
  answer(NEW_HOME);
  await wait(20);
  assert.strictEqual(await sw.open('assets/main-old.js', 'cors'), 'old');
  assert.deepStrictEqual(sw.kept(), ['', 'assets/main-old.js'], 'the late answer changes nothing');
  assert.strictEqual(await sw.open(''), NEW_HOME, 'a network that answers comes first again');
});

test('service worker: without a kept copy a slow page is waited for', async () => {
  const sw = worker(['main-new.js'], {}, { '': wait(120).then(() => NEW_HOME) });
  assert.strictEqual(await sw.open(''), NEW_HOME);
  assert.deepStrictEqual(sw.kept(), ['']);
});

test('service worker: hashed files come from the cache, duel links are never kept', async () => {
  const sw = worker(['main-new.js'], {}, { 'assets/main-new.js': 'new', 'assets/gone.js': '<p>404</p>', 'icon.svg': 'x' });
  assert.strictEqual(await sw.open('assets/main-new.js', 'cors'), 'new');
  assert.strictEqual(await sw.open('assets/main-new.js', 'cors'), 'new');
  await sw.open('icon.svg', 'cors');
  await sw.open('icon.svg', 'cors');
  await sw.open('assets/gone.js', 'cors');
  assert.strictEqual(await sw.open('d/ABCDEFGH'), undefined, 'left to the browser');
  assert.deepStrictEqual(sw.asked, ['assets/main-new.js', 'icon.svg', 'icon.svg', 'assets/gone.js']);
  assert.deepStrictEqual(sw.kept(), ['assets/main-new.js', 'icon.svg'], 'no page under the name of a file');
});

test('best streak: counting only from the days a streak stops gives the same as counting from every day', async () => {
  const { store } = await app();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 60; round++) {
    const share = 0.5 + (round % 10) / 20;
    store.data.runs = [];
    for (let i = 0; i < 90; i++) {
      const d = new Date(Date.now() - i * 86_400_000);
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (random() < share) store.data.runs.push({ ex: 'reaction', date, score: 50, detail: '' });
    }
    const every = Math.max(store.streak(), ...[...store.activeDays()].map((day) => store.streak(new Date(`${day}T12:00:00`))));
    assert.strictEqual(store.longestStreak(), every);
  }
});

test('sudoku: the keyboard listener goes when the grid is left or solved', async () => {
  await challenges({ code: 'ABCDEFGH', level: 2, game: almostDone() });
  const keys = new Set();
  const { addEventListener: add, removeEventListener: remove } = document;
  document.addEventListener = function (type, fn, ...rest) {
    if (type === 'keydown') keys.add(fn);
    return add.call(this, type, fn, ...rest);
  };
  document.removeEventListener = function (type, fn, ...rest) {
    keys.delete(fn);
    return remove.call(this, type, fn, ...rest);
  };
  try {
    button('Finish your challenge').click();
    assert.strictEqual(keys.size, 1, 'listening while playing');
    document.querySelector('#app').replaceChildren();
    await wait(400);
    assert.strictEqual(keys.size, 0, 'left, without any key pressed');
  } finally {
    document.addEventListener = add;
    document.removeEventListener = remove;
  }
});

test('sudoku: what is in progress can be deleted, and the path of the belts stays as it was', async () => {
  const path = { belt: 2, earned: { 0: '2026-12-19', 1: '2026-12-20' }, lessons: { rules: 2 }, practice: { nakedSingle: 1 }, solved: [1, 6, 5, 0, 0, 0, 0, 0], pos: [0, 0.2, 0.4, 0, 0, 0, 0, 0] };
  const kept = (s) => Object.fromEntries(Object.keys(path).map((k) => [k, s[k]]));
  const bins = (label) => buttons().filter((b) => b.getAttribute('aria-label') === label);
  const asked = [];
  let answer = false;
  const open = async (sudoku) => {
    const store = await dojo(sudoku);
    globalThis.confirm = (q) => (asked.push(q), answer);
    return store;
  };
  const real = globalThis.confirm;
  try {
    // A free grid, from the Dojo: refused first, then accepted.
    let store = await open(() => ({ ...structuredClone(path), game: almostDone({ kind: 'free' }) }));
    bins('Delete this grid')[0].click();
    assert.ok(store.data.sudoku.game, 'kept when the answer is no');
    answer = true;
    bins('Delete this grid')[0].click();
    assert.strictEqual(store.data.sudoku.game, null);
    assert.ok(!text().includes('Resume'), 'no longer offered');
    assert.deepStrictEqual(kept(store.data.sudoku), path);

    // From inside the grid; it does not come back when the clock ticks.
    store = await open(() => ({ ...structuredClone(path), game: almostDone({ kind: 'free' }) }));
    button('Resume').click();
    button('Delete this grid').click();
    await wait(400);
    assert.strictEqual(store.data.sudoku.game, null);
    assert.strictEqual(JSON.parse(JSON.stringify(store.data)).sudoku.game, null);

    // An exam stops as a whole, so a grid gone wrong cannot be swapped for another; the belt stays.
    store = await open(() => ({ ...structuredClone(path), exam: { belt: 2, results: [true] }, game: almostDone({ kind: 'exam' }) }));
    button('Resume').click();
    button('Stop the exam').click();
    assert.deepStrictEqual([store.data.sudoku.exam, store.data.sudoku.game], [null, null]);
    assert.deepStrictEqual(kept(store.data.sudoku), path);

    // A free grid deleted while an exam waits between two grids: the exam stays, and the other way round.
    store = await open(() => ({ ...structuredClone(path), exam: { belt: 2, results: [true] }, game: almostDone({ kind: 'free' }) }));
    bins('Delete this grid')[0].click();
    assert.deepStrictEqual([store.data.sudoku.exam, store.data.sudoku.game], [{ belt: 2, results: [true] }, null]);
    store = await open(() => ({ ...structuredClone(path), exam: { belt: 2, results: [true] }, game: almostDone({ kind: 'free' }) }));
    bins('Stop the exam')[0].click();
    assert.strictEqual(store.data.sudoku.exam, null);
    assert.ok(store.data.sudoku.game, 'the free grid stays');

    // The placement test ends with the grids solved so far: a belt is always given.
    store = await open(() => ({ belt: 0, placement: [true], game: almostDone({ kind: 'placement' }) }));
    bins('Stop here')[0].click();
    assert.deepStrictEqual([store.data.sudoku.placement, store.data.sudoku.game, store.data.sudoku.belt], [null, null, 2]);
    assert.strictEqual(asked.length, 7);
  } finally {
    globalThis.confirm = real;
  }
});

test('sudoku: the grid in progress can be deleted from the home card', async () => {
  const { load, store } = await app();
  const { newSudoku } = await load('/src/sudoku/save.ts');
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2, game: almostDone({ kind: 'free' }) };
  const { sudokuHomeCard } = await load('/src/screens/sudoku.ts');
  let homes = 0;
  const show = () => (homes++, document.querySelector('#app').replaceChildren(sudokuHomeCard(show)));
  show();
  buttons().find((b) => b.getAttribute('aria-label') === 'Delete this grid').click();
  assert.strictEqual(homes, 2, 'the home screen again, not the Dojo');
  assert.deepStrictEqual([store.data.sudoku.game, store.data.sudoku.belt], [null, 2]);
  assert.ok(!text().includes('Resume'));
});

test('welcome: a newcomer finds the Sudoku and the games, and what a search engine reads names both', async () => {
  const { load, store } = await app();
  store.data.name = '';
  const { showStart } = await load('/src/screens/onboarding.ts');
  showStart();
  assert.match(document.querySelector('h1').textContent, /Sudoku.*40 games/);
  for (const label of ['Start', 'Play now, free', 'Aa']) assert.ok(button(label), label);
  button('Start').click();
  await until(() => text().includes('Play right away'), 'the first choice of the Dojo');
  // The title in the page and the one the app sets, both made of that heading.
  for (const file of ['src/main.ts', 'scripts/build-seo-pages.mjs']) assert.match(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /'landing\.heroTitle'/);
});

test('sudoku: the first visit plays at once, and the level is chosen under the first grid', async () => {
  const { load, store } = await app();
  const { showSudoku } = await load('/src/screens/sudoku.ts');
  const { newSudoku } = await load('/src/sudoku/save.ts');
  const first = async (saved = null) => {
    store.data.sudoku = saved;
    showSudoku(() => {});
    await until(() => text().includes('Play right away'), 'the first visit');
  };
  await first();
  button('▶ Play').click();
  button('▶ Play').click();
  await until(() => store.data.sudoku.game && document.querySelectorAll('.sdk-cell').length === 81, 'a 9×9 grid, with one tap');
  const { game, belt, start, lessons } = store.data.sudoku;
  assert.deepStrictEqual([game.kind, game.belt, belt, start, lessons.rules], ['free', 1, 1, 'rules', 2]);
  assert.ok(!text().includes('Play right away'));

  // Solved: the level is asked now, once.
  const solve = async () => {
    showSudoku(() => {}, 'resume');
    await until(() => document.querySelectorAll('.sdk-cell').length === 81, 'the grid');
    fillLastCell();
    await until(() => text().includes('Another grid'), 'the result');
  };
  store.data.sudoku.game = almostDone({ kind: 'free', belt: 1 });
  await solve();
  for (const s of ['Choose how to go on', "Play today's grid", "I'm good: place me"]) assert.ok(text().includes(s), s);
  store.data.sudoku.game = almostDone({ kind: 'free', belt: 1 });
  await solve();
  assert.ok(!text().includes('Choose how to go on'), 'only after the first grid');

  // Someone who chose the placement test is not asked again.
  store.data.sudoku = { ...newSudoku(), start: 'good', belt: 2, game: almostDone({ kind: 'free' }) };
  await solve();
  assert.ok(!text().includes('Choose how to go on'));

  // The other two ways in.
  await first();
  buttons().find((b) => b.textContent.includes("I've never played")).click();
  assert.deepStrictEqual([store.data.sudoku.start, store.data.sudoku.belt], ['new', 0]);
  await first();
  buttons().find((b) => b.textContent.includes("I'm good")).click();
  assert.strictEqual(store.data.sudoku.start, 'good');
  assert.ok(text().includes('Skip') || button('▶ Start'), 'the placement test');
});

test('service worker: the Home of a language updates the files, and stands in offline for the one never opened', async () => {
  const sw = worker(['main-new.js'], { '': OLD_HOME, 'assets/main-old.js': 'old' }, { 'it/': NEW_HOME, '': new Promise(() => {}) });
  assert.strictEqual(await sw.open('it/'), NEW_HOME);
  assert.deepStrictEqual(sw.kept(), ['it/']);
  assert.strictEqual(await sw.open('?sudoku'), NEW_HOME, 'the installed app opens "/"');
});

test('links to send start from the root, also from the page of a language', async () => {
  const { load } = await app();
  document.baseURI = 'https://test.invalid/';
  globalThis.location.pathname = '/it/';
  assert.strictEqual((await load('/src/board.ts')).inviteLink('ABC'), 'https://test.invalid/?group=ABC');
  assert.strictEqual((await load('/src/transfer.ts')).transferLink('XYZ'), 'https://test.invalid/?transfer=XYZ');
});

test('daily: given up and played again, its clock starts from the time already spent', async () => {
  const daily = (today) => ({ game: almostDone({ kind: 'daily', date: today, ref: `daily:${today}`, errors: 3, hints: 2 }) });
  const again = async (store) => {
    button("Play today's grid").click();
    button('▶ Play').click();
    await until(() => store.data.sudoku.game?.kind === 'daily', 'the daily sudoku');
    const { ms, secs, errors, hints, values, puzzle } = store.data.sudoku.game;
    assert.ok(ms >= 100_000 && ms < 110_000, `its clock: ${ms}`);
    assert.ok(secs >= 100, 'in seconds too');
    assert.deepStrictEqual([errors, hints, values], [0, 0, puzzle]);
  };
  // Deleted, also through a reload of the save.
  const store = await dojo(daily);
  buttons().find((b) => b.getAttribute('aria-label') === 'Delete this grid').click();
  assert.strictEqual(store.data.sudoku.game, null);
  const { cleanSudoku } = await vite.ssrLoadModule('/src/sudoku/save.ts');
  assert.strictEqual(cleanSudoku(JSON.parse(JSON.stringify(store.data.sudoku))).dailySpent.ms, 100_000);
  await again(store);

  // Replaced by a free grid, then given up in its turn.
  const other = await dojo(daily);
  button('Free play').click();
  buttons().find((b) => b.textContent.includes('Orange')).click();
  await until(() => other.data.sudoku.game?.kind === 'free', 'the free grid');
  assert.ok(other.data.sudoku.game.secs < 5, 'a free grid starts from zero');
  button('Delete this grid').click();
  await again(other);

  // Another day, or another belt: another grid, from zero.
  for (const change of [{ date: '2026-12-20' }, { belt: 1 }]) {
    const s = await dojo((today) => ({ dailySpent: { date: today, belt: 2, ms: 100_000, ...change } }));
    button("Play today's grid").click();
    button('▶ Play').click();
    await until(() => s.data.sudoku.game, 'the daily sudoku');
    assert.ok(s.data.sudoku.game.ms < 5000);
  }
});

test('look: an older save keeps its large text, and its silence', async () => {
  const { load } = await app();
  const { parseSave } = await load('/src/storage.ts');
  const { store } = await load('/src/storage.ts');
  const save = (settings) => parseSave({ ...JSON.parse(JSON.stringify(store.data)), settings }).settings;
  assert.deepStrictEqual([save({ bigText: true, sound: true }).textSize, save({ bigText: false }).textSize], ['large', 'auto']);
  // The vibration used to go with the sounds: who had turned them off does not get it back.
  assert.deepStrictEqual([save({ sound: false }).haptics, save({ sound: true }).haptics, save({ sound: false, haptics: true }).haptics], [false, true, true]);
  assert.deepStrictEqual([save({ theme: 'sepia' }).theme, save({ theme: 'pink' }).theme, save({ textSize: 9 }).textSize], ['sepia', 'auto', 'auto']);
});

test('look: the vibration works with the sounds off, and the other way round', async () => {
  const { load, store } = await app();
  let shakes = 0;
  Object.assign(navigator, { vibrate: () => (shakes++, true) });
  const { sfx } = await load('/src/audio.ts');
  store.data.settings.sound = false;
  store.data.settings.haptics = true;
  sfx.ok(1);
  assert.strictEqual(shakes, 1);
  store.data.settings.haptics = false;
  sfx.ok(1);
  assert.strictEqual(shakes, 1);
});

test('look: offered once, over the first grid, and applied as soon as it is chosen', async () => {
  const s = await dojo((today) => ({ game: almostDone({ kind: 'free' }), dailyDays: [today] }));
  const { load } = { load: (p) => vite.ssrLoadModule(p) };
  const { playSudoku } = await load('/src/screens/sudokuGame.ts');
  const play = () => playSudoku(s.data.sudoku.game, { title: 'x', aids: {}, penalties: false, onDone() {}, onQuit() {} });
  play();
  document.querySelector('.sdk-look-open').click();
  const pick = (value) => {
    const input = document.querySelectorAll('input').find((i) => i.getAttribute('value') === value);
    input.dispatchEvent({ type: 'change', target: input });
  };
  pick('sepia');
  assert.deepStrictEqual([s.data.settings.theme, document.documentElement.getAttribute('data-theme')], ['sepia', 'sepia']);
  pick('xlarge');
  assert.strictEqual(document.documentElement.getAttribute('data-text'), 'xlarge');
  play();
  assert.strictEqual(document.querySelector('.sdk-look-open'), null, 'not offered again');
  assert.ok(document.querySelector('.sdk-look'), 'but always within reach');
});

test('look: the brightness darkens the app within its limit, and is kept', async () => {
  const { load, store } = await app();
  const { lookChoices } = await load('/src/screens/look.ts');
  const { applyLook } = await load('/src/look.ts');
  const { parseSave } = await load('/src/storage.ts');
  const root = document.documentElement;
  const settings = (s) => parseSave({ ...JSON.parse(JSON.stringify(store.data)), settings: s }).settings.brightness;
  assert.deepStrictEqual([settings({}), settings({ brightness: 70 }), settings({ brightness: 5 }), settings({ brightness: 'x' })], [100, 70, 100, 100]);
  store.data.settings.theme = 'sepia';
  applyLook();
  assert.strictEqual(root.getAttribute('data-dim'), null, 'nothing over the page at full light');
  const box = document.createElement('div');
  box.append(...lookChoices());
  const slider = box.querySelectorAll('input').find((i) => i.getAttribute('type') === 'range');
  slider.value = '50';
  slider.dispatchEvent({ type: 'input', target: slider });
  slider.dispatchEvent({ type: 'change', target: slider });
  assert.deepStrictEqual([store.data.settings.brightness, root.getAttribute('data-dim'), root.style.getPropertyValue('--dim')], [50, '', '0.5']);
  store.data.settings.theme = 'dark';
  applyLook();
  assert.strictEqual(root.style.getPropertyValue('--dim'), '0.4', 'the dark theme is darkened less');
});

test('look: the full screen is offered where the phone allows it, and comes back at the first tap', async () => {
  const { load, store } = await app();
  const { lookChoices } = await load('/src/screens/look.ts');
  const { applyFullscreen, watchLook } = await load('/src/look.ts');
  const { parseSave } = await load('/src/storage.ts');
  const root = document.documentElement;
  const settings = (s) => parseSave({ ...JSON.parse(JSON.stringify(store.data)), settings: s }).settings.fullscreen;
  assert.deepStrictEqual([settings({}), settings({ fullscreen: true }), settings({ fullscreen: 'yes' })], [false, true, false]);
  const box = () => {
    const el = document.createElement('div');
    el.append(...lookChoices());
    return el.querySelectorAll('input').find((i) => i.getAttribute('name') === 'look-fullscreen');
  };
  assert.ok(!box(), 'not where a page has no full screen, like an iPhone');
  const agent = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
  const listen = document.addEventListener;
  const taps = [];
  let asked = 0;
  try {
    document.fullscreenEnabled = true;
    assert.ok(!box(), 'nor on a computer that has a full screen');
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 12)', configurable: true });
    root.requestFullscreen = async () => (asked++, (document.fullscreenElement = root));
    document.exitFullscreen = async () => (document.fullscreenElement = null);
    document.addEventListener = (type, f) => type === 'click' && taps.push(f);
    watchLook();
    const set = (on) => {
      const input = box();
      input.checked = on;
      input.dispatchEvent({ type: 'change', target: input });
    };
    set(true);
    assert.deepStrictEqual([store.data.settings.fullscreen, document.fullscreenElement], [true, root]);
    document.fullscreenElement = null; // the app opened again, or Android's back button
    taps.forEach((f) => f({}));
    await new Promise((r) => setTimeout(r, 350));
    assert.deepStrictEqual([asked, document.fullscreenElement], [2, root], 'the next tap hides the bars again');
    set(false);
    assert.deepStrictEqual([store.data.settings.fullscreen, document.fullscreenElement], [false, null]);
    applyFullscreen();
    assert.strictEqual(asked, 2, 'never asked when it is off');
  } finally {
    if (agent) Object.defineProperty(navigator, 'userAgent', agent);
    else delete navigator.userAgent;
    document.addEventListener = listen;
    delete document.fullscreenEnabled;
    delete document.fullscreenElement;
  }
});

test('screen reader: each cell says what it holds, and a placed digit is said', async () => {
  const s = await dojo(() => ({ lookOffered: true }));
  const { playSudoku } = await vite.ssrLoadModule('/src/screens/sudokuGame.ts');
  playSudoku(almostDone({ kind: 'free', manual: true }), { title: 'x', aids: { instantErrors: true }, penalties: false, onDone() {}, onQuit() {} });
  const cells = document.querySelectorAll('.sdk-cell');
  const says = (i) => cells[i].getAttribute('aria-label');
  assert.strictEqual(says(1), 'row 1, column 2, 6, given');
  assert.strictEqual(says(80), 'row 9, column 9, empty');
  cells[80].click();
  pressKey('5');
  assert.strictEqual(says(80), 'row 9, column 9, 5, wrong');
  assert.ok(document.querySelectorAll('.sr-only').some((e) => e.textContent === says(80)), 'announced');
  document.querySelector('.sdk-erase').click();
  assert.strictEqual(says(80), 'row 9, column 9, empty');
  assert.strictEqual(document.querySelectorAll('.sdk-key')[3].getAttribute('aria-label'), '4, 1 left');
  assert.ok(s);
});

// ---------- run ----------

const only = process.argv[2] ?? '';
let failed = 0;
const part = /^(\d+)\/(\d+)$/.exec(only);
for (const [name, run] of cases.filter(([n], i) => (part ? i % part[2] === part[1] - 1 : n.includes(only)))) {
  try {
    await run();
    console.log(`✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}\n${String(e?.message ?? e).split('\n').slice(0, 24).map((l) => `    ${l}`).join('\n')}`);
  }
}
await vite?.close();
console.log(failed ? `=== ${failed} APP REGRESSION TEST(S) FAILED ===` : '=== ALL APP REGRESSION TESTS PASSED ===');
process.exit(failed ? 1 : 0);
