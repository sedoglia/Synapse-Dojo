// The Synapse Sudoku Dojo's server (functions/api/sudoku, server/sudoku.ts, the 'sudoku' game of the duels, server/push.ts),
// with the real handlers on an in-memory SQLite database that has all the migrations applied, and a simulated clock:
//
//   npm run test:sudoku-api
//
// 1. A solved grid is checked against the bank (a wrong grid, a made-up ref, a time faster than typing: refused),
//    pays league points once, within the daily cap.
// 2. The championship: groups of 20 by division in the order people joined, every belt together; the goal or a place
//    in the first 5 goes up, even after weeks away; seasons of four weeks, best three, each from Bronze, with a badge;
//    challenges count.
// 3. The daily board inside a belt, with the duel of the day.
// 4. A Sudoku challenge through the duel API: the grid comes from the seed, the server checks it, the faster wins,
//    the Arena row is credited, a given-up grid loses.
// 5. Variants and the roll of belts; push: encryption round trip, the subscription API, the daily window.
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const RealDate = Date;
let clock = RealDate.UTC(2026, 11, 21, 10); // Monday 21 December 2026, 10:00 UTC
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(clock);
    else super(...args);
  }
  static now() {
    return clock;
  }
};
const cache = new Map();
globalThis.caches = { default: { match: async (r) => cache.get(r.url)?.clone(), put: async (r, res) => cache.set(r.url, res) } };

const { onRequestPost: solved } = await import('../functions/api/sudoku/solved.ts');
const { onRequestGet: league } = await import('../functions/api/sudoku/league.ts');
const { onRequestGet: daily } = await import('../functions/api/sudoku/daily.ts');
const belts = await import('../functions/api/sudoku/belts.ts');
const { onRequestPost: createDuel } = await import('../functions/api/duels/index.ts');
const { onRequestPost: startDuel } = await import('../functions/api/duels/[code]/start.ts');
const { onRequestPost: finishDuel } = await import('../functions/api/duels/[code]/finish.ts');
const push = await import('../functions/api/push.ts');
const { onRequestPost: funnel } = await import('../functions/api/funnel.ts');
const { onRequestPost: active } = await import('../functions/api/active/[step].ts');
const { sudokuDayCap } = await import('../server/duelStats.ts');
const { encryptPayload, b64u, dailyReminders, localDay, privateJwk, PER_RUN } = await import('../server/push.ts');
const { bankPuzzle, challengePuzzle, dailyPuzzle, variantPuzzle, variantSolution } = await import('../src/sudoku/deal.ts');
const { solution } = await import('../src/sudoku/grid.ts');
const { sudokuCleanup } = await import('../server/sudoku.ts');
const { LEAGUE_DAY_CAP, seasonAt, gridPoints, variantPoints } = await import('../src/sudoku/league.ts');
const { smallPuzzle } = await import('../src/sudoku/generator.ts');
const { seededStream } = await import('../src/trials.ts');

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const bank = (b) => JSON.parse(readFileSync(new URL(`../src/sudoku/banks/belt-${b}.json`, import.meta.url), 'utf8'));
const vbank = JSON.parse(readFileSync(new URL('../src/sudoku/banks/variants.json', import.meta.url), 'utf8'));

// ---- D1 on node:sqlite ----
function newDb() {
  const sqlite = new DatabaseSync(':memory:');
  const dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(f, dir), 'utf8'));
  const exec = (sql, args) => {
    const st = sqlite.prepare(sql);
    const params = args.map((a) => (typeof a === 'boolean' ? Number(a) : a === undefined ? null : a));
    if (st.columns().length > 0) return { results: st.all(...params), success: true, meta: { changes: 0 } };
    const r = st.run(...params);
    return { results: [], success: true, meta: { changes: Number(r.changes) } };
  };
  const statement = (sql, args = []) => ({ sql, args, bind: (...a) => statement(sql, a), run: async () => exec(sql, args), all: async () => exec(sql, args), first: async () => exec(sql, args).results[0] ?? null });
  return { prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => exec(s.sql, s.args)), q: (sql, ...a) => sqlite.prepare(sql).all(...a) };
}

const db = newDb();
const env = { DB: db, TURNSTILE_SECRET: 'test' };
const pending = [];
const ctx = (request, params = {}) => ({ request, env, params, waitUntil: (p) => pending.push(p) });

let n = 0;
function guest() {
  n++;
  const id = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const secret = `secret-of-guest-number-${n}-xxxxxxxx`;
  db.prepare('INSERT INTO duel_guests (id, secret_hash, name_code, created, last_seen, net) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, createHash('sha256').update(secret).digest('hex'), 1000 + n, clock, clock, null)
    .run();
  return { id, auth: `Bearer ${id}.${secret}` };
}
const req = (url, auth, body, method = body ? 'POST' : 'GET') =>
  new Request(`https://synapsedojo.com/api/${url}`, {
    method,
    headers: { ...(auth ? { Authorization: auth } : {}), ...(body ? { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const call = async (fn, url, auth, body, params, method) => {
  const res = await fn(ctx(req(url, auth, body, method), params));
  return { status: res.status, body: await res.json().catch(() => null) };
};

const sol = (p) => solution(p).join('');
const empty = (p) => [...p].filter((c) => c === '0').length;
const play = (puzzle, extra = {}) => ({ grid: sol(puzzle), raw: empty(puzzle) * 2000, errors: 0, hints: 0, seq: [...puzzle].flatMap((c, i) => (c === '0' ? [[i, i]] : [])), ...extra });

// ---------- 1. solved grids ----------
const a = guest();
const b1 = bank(2);
const ref = 'b2:10:abc';
const puzzle = bankPuzzle(b1, 10, 'abc');
let r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref, ...play(puzzle) });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
assert.deepStrictEqual(r.body, { pts: 5, week: 5 }, 'a grid of one’s belt pays 3, the first of the day 2 more');
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref, ...play(puzzle) });
assert.strictEqual(r.body.pts, 0, 'the same grid never pays twice');
const bad = play(puzzle);
bad.grid = bad.grid.slice(0, 80) + (bad.grid[80] === '1' ? '2' : '1');
assert.strictEqual((await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b2:11:abc', ...bad })).status, 400, 'a wrong grid is refused');
assert.strictEqual((await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b2:11:abd', ...play(puzzle) })).status, 400, 'a grid of another ref is refused');
assert.strictEqual((await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b2:12:abc', ...play(bankPuzzle(b1, 12, 'abc'), { raw: 3000 }) })).status, 400, 'faster than typing is refused');
assert.strictEqual((await call(solved, 'sudoku/solved', null, { belt: 2, kind: 'free', ref, ...play(puzzle) })).status, 401);
// Below one's belt: 1 point; with hints: half.
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b1:3:x', ...play(bankPuzzle(bank(1), 3, 'x')) });
assert.strictEqual(r.body.pts, 1);
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b3:3:x', ...play(bankPuzzle(bank(3), 3, 'x'), { hints: 2 }) });
assert.strictEqual(r.body.pts, 3, 'above one’s belt 5, halved with hints');
// The white belt's small grids, rebuilt from the seed in their ref: a 6×6 is a grid of the belt, a 4×4 a warm-up.
const small = (size, easy, seed) => smallPuzzle(size, seededStream(seed), !!easy).puzzle;
r = await call(solved, 'sudoku/solved', a.auth, { belt: 0, kind: 'free', ref: 's6:0:abc', ...play(small(6, 0, 'abc')) });
assert.strictEqual(r.body.pts, 3);
r = await call(solved, 'sudoku/solved', a.auth, { belt: 0, kind: 'free', ref: 's4:1:abd', ...play(small(4, 1, 'abd')) });
assert.strictEqual(r.body.pts, 1);
assert.strictEqual((await call(solved, 'sudoku/solved', a.auth, { belt: 0, kind: 'free', ref: 's6:0:abe', ...play(small(6, 0, 'abc')) })).status, 400, 'a small grid of another seed is refused');
// The daily cap.
let total = 5 + 1 + 3 + 3 + 1;
for (let i = 20; i < 40; i++) total += (await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: `b7:${i}:q`, ...play(bankPuzzle(bank(7), i, 'q')) })).body.pts;
assert.strictEqual(total, LEAGUE_DAY_CAP, 'never more than the daily cap');
assert.strictEqual(db.q('SELECT pts FROM sudoku_league WHERE player_id = ?', a.id)[0].pts, LEAGUE_DAY_CAP);
clock += DAY;
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'free', ref: 'b7:50:q', ...play(bankPuzzle(bank(7), 50, 'q')) });
assert.deepStrictEqual(r.body, { pts: 7, week: 27 }, 'a new day, a new cap');
// Every belt earns the same for a grid of its own; a variant is never below one's belt.
for (let b = 0; b < 8; b++) assert.strictEqual(gridPoints(b, b, 0), 3);
assert.deepStrictEqual([variantPoints(1, 7, 0), variantPoints(2, 2, 0), variantPoints(3, 7, 1)], [3, 5, 2]);
console.log('✓ solved grids checked, counted once, capped per day');

// ---------- 2. the championship ----------
const row = (p, week) => db.q('SELECT * FROM sudoku_league WHERE week = ? AND player_id = ?', week, p.id)[0];
const setPts = (p, week, pts) => db.q('UPDATE sudoku_league SET pts = ? WHERE week = ? AND player_id = ?', pts, week, p.id);
let gridNo = 0;
const solveOne = async (p, belt = 2) => {
  const seed = `z${++gridNo}`;
  const lines = bank(belt);
  const res = await call(solved, 'sudoku/solved', p.auth, { belt, kind: 'free', ref: `b${belt}:${gridNo % 100}:${seed}`, ...play(bankPuzzle(lines, gridNo % 100, seed)) });
  assert.strictEqual(res.status, 200, JSON.stringify(res.body));
  return res.body;
};
const view = async (p) => (await call(league, 'sudoku/league', p.auth)).body;
const people = [a, ...Array.from({ length: 24 }, () => guest())];
for (const [i, p] of people.entries()) {
  if (i === 0) continue;
  clock += 60_000;
  await solveOne(p, 1 + (i % 7));
  setPts(p, '2026-W52', i <= 6 ? 26 - i : i === 21 ? 12 : i === 22 ? 9 : 3);
}
let v = await view(a);
assert.strictEqual(v.group.length, 20, 'a group holds 20 people, of every belt');
assert.ok(new Set(db.q("SELECT belt FROM sudoku_league WHERE week = '2026-W52' AND grp = 0").map((x) => x.belt)).size > 3);
assert.strictEqual(v.division, 0);
assert.ok(v.group[0].me, 'the most points first');
assert.ok(v.group.every((m) => !m.up), 'before the first season nobody goes up: it starts from Bronze');
assert.strictEqual(v.season, null, 'no season before the first one');
assert.strictEqual((await view(people[24])).group.length, 5, 'the 21st joins a second group');
// Groups made under the old rules (one per belt, migrations/0023): their division ends with them.
const old = guest();
db.q("INSERT INTO sudoku_league (week, player_id, name_code, belt, division, pts, joined, updated, grp) VALUES ('2026-W52', ?, 1, 1, 1, 30, 1, 1, 2000)", old.id);
db.q("INSERT INTO sudoku_divisions (player_id, division, week) VALUES (?, 1, '2026-W52')", old.id);

clock = RealDate.UTC(2026, 11, 28, 10); // Monday: season 1, stage 1
v = await view(old);
assert.deepStrictEqual([v.division, v.group, v.last.up, v.season.n, v.season.stage], [0, null, false, 1, 1], 'everyone starts from Bronze');
for (const [i, p] of people.entries()) {
  clock += 60_000;
  await solveOne(p);
  setPts(p, '2026-W53', i === 0 ? 27 : i <= 6 ? 26 - i : i === 21 ? 12 : i === 22 ? 9 : 3);
}
assert.ok(people.every((p) => row(p, '2026-W53').division === 0));
// Going up: 27 and 25 reach the goal, then the first 5 with at least 10.
v = await view(a);
assert.deepStrictEqual(v.group.map((m) => m.up).slice(0, 8), [true, true, true, true, true, false, false, false]);
assert.deepStrictEqual((await view(people[24])).group.map((m) => [m.pts, m.up]), [[12, true], [9, false], [3, false], [3, false], [3, false]], 'a small group: at least 10 points');
setPts(people[5], '2026-W53', 25);
setPts(people[6], '2026-W53', 25);
assert.strictEqual((await view(a)).group.filter((m) => m.up).length, 5);
setPts(people[4], '2026-W53', 25);
setPts(people[3], '2026-W53', 25);
setPts(people[2], '2026-W53', 25);
assert.strictEqual((await view(a)).group.filter((m) => m.up).length, 7, 'the goal takes up everyone who reaches it');
clock = RealDate.UTC(2027, 0, 4, 10); // stage 2
assert.deepStrictEqual([(await view(a)).last.up, (await view(people[22])).last.up], [true, false]);
for (const p of [a, people[10], people[21], people[22]]) await solveOne(p);
assert.deepStrictEqual([a, people[10], people[21], people[22]].map((p) => row(p, '2027-W01').division), [1, 0, 1, 0]);
setPts(a, '2027-W01', 25);
// Weeks away within the season, with the nightly cleanup in between: the promotion is still there.
clock = RealDate.UTC(2027, 0, 18, 10); // stage 4
await db.batch(sudokuCleanup(db, clock));
assert.strictEqual((await view(people[1])).division, 1, 'back after two weeks');
assert.strictEqual((await view(a)).division, 2);
await solveOne(a);
setPts(a, '2027-W03', 25);
// A new season: Bronze again for everyone; the badge counts the promotion of the last stage too, however often settled.
clock = RealDate.UTC(2027, 0, 25, 10);
await db.batch(sudokuCleanup(db, clock));
await db.batch(sudokuCleanup(db, clock));
v = await view(a);
assert.deepStrictEqual([v.division, v.last.up, v.season.n, v.season.badges[0].division], [0, false, 2, 3], 'Gold in the last stage, up to Diamond on the badge');
assert.deepStrictEqual([people[1], people[10]].map((p) => db.q('SELECT division FROM sudoku_season WHERE season = 1 AND player_id = ?', p.id)[0].division), [1, 0]);
await solveOne(a);
assert.strictEqual(row(a, '2027-W04').division, 0);
await db.batch(sudokuCleanup(db, RealDate.UTC(2027, 1, 16, 10)));
assert.strictEqual(db.q('SELECT division FROM sudoku_season WHERE season = 1 AND player_id = ?', a.id)[0].division, 3, 'the badge stays once the weeks are gone');
db.q('DELETE FROM sudoku_season');

// The season: the best 3 of 4 stages, places shared by equal points, the badge once it is over.
clock = RealDate.UTC(2026, 11, 28, 11);
const s1 = guest();
const weeks = ['2026-W53', '2027-W01', '2027-W02', '2027-W03'];
for (const [i, w] of [10, 4, 12, 5].entries()) {
  clock = RealDate.UTC(2026, 11, 28 + 7 * i, 11);
  await solveOne(s1);
  assert.ok(row(s1, weeks[i]), weeks[i]);
  setPts(s1, weeks[i], w);
}
await solveOne(s1); // 5 + 3 = 8 in the last stage: 10 + 12 + 8, the 4 left out
v = await view(s1);
assert.deepStrictEqual([v.season.pts, v.season.stage, v.season.stages, v.season.best], [30, 4, 4, 3]);
assert.strictEqual(v.season.rank, 1);
for (let i = 0; i < 9; i++) {
  const p = guest();
  db.q('INSERT INTO sudoku_season (season, player_id, name_code, division, pts, updated) VALUES (1, ?, 5, 0, ?, 0)', p.id, 60 - 5 * i);
}
v = await view(s1);
assert.strictEqual(v.season.top.length, 5);
assert.deepStrictEqual(v.season.near.map((x) => [x.rank, x.pts, x.me]), [[6, 35, false], [7, 30, true], [7, 30, false], [9, 25, false]].filter((x) => x), 'the places around one’s own');
assert.strictEqual(v.season.rank, 7);
clock = RealDate.UTC(2027, 0, 25, 11);
v = await view(s1);
assert.deepStrictEqual(v.season.badges, [{ n: 1, division: row(s1, '2027-W03').division, pts: 30 }], 'the badge of the season over');
assert.deepStrictEqual([seasonAt(RealDate.UTC(2026, 11, 27, 23, 59)), seasonAt(clock).n, seasonAt(clock).stage], [null, 2, 1]);
clock = RealDate.UTC(2026, 11, 28, 12);
console.log('✓ championship: mixed groups of 20, goal and first 5, promotions kept, seasons from Bronze, badges');

// ---------- 3. the daily board ----------
const day = '2026-12-28';
const dp = dailyPuzzle(bank(3), 3, day);
const times = [400, 300, 500, 350];
const dailyPeople = times.map(() => guest());
let last;
for (const [i, p] of dailyPeople.entries()) last = await call(solved, 'sudoku/solved', p.auth, { belt: 3, kind: 'daily', dbelt: 3, date: day, ...play(dp, { raw: times[i] * 1000, errors: i === 0 ? 1 : 0 }) });
assert.strictEqual(last.status, 200);
assert.strictEqual(last.body.daily.count, 4);
assert.strictEqual(last.body.daily.rank, 2, '350 s is second after 300 s');
assert.ok(last.body.daily.rival && last.body.daily.rival.seq.length > 0, 'the duel of the day has someone to meet, with their moves');
const board = await call(daily, `sudoku/daily?belt=3&date=${day}`, dailyPeople[0].auth);
assert.strictEqual(board.body.top[0].ms, 300_000);
assert.strictEqual(board.body.rank, 3, 'a mistake costs 20 s: 420 s is third, before 500 s');
assert.strictEqual((await call(solved, 'sudoku/solved', a.auth, { belt: 3, kind: 'daily', dbelt: 3, date: '2026-12-20', ...play(dailyPuzzle(bank(3), 3, '2026-12-20')) })).status, 400, 'an old date is refused');
console.log('✓ daily board inside the belt, penalties, duel of the day');

// ---------- 4. a Sudoku challenge ----------
const x = guest();
const y = guest();
let c = await call(createDuel, 'duels', x.auth, { kind: 'duel', games: [{ ex: 'sudoku', level: 3 }], lang: 'it' });
assert.strictEqual(c.status, 201, JSON.stringify(c.body));
const { code, seed } = c.body;
const cp = challengePuzzle(bank(3), 3, seed, 0);
assert.strictEqual((await call(createDuel, 'duels', x.auth, { kind: 'duel', games: [{ ex: 'sudoku', level: 9 }] })).status, 400, 'no such level');
clock += 5 * 60_000;
const mineX = { m: 'solve', ok: 1, n: 1, ms: 0, marks: [1], ...play(cp, { raw: 240_000, hints: 1 }) };
r = await call(finishDuel, `duels/${code}/finish`, x.auth, { results: [{ ...mineX, grid: mineX.grid.replace(/^./, (d) => (d === '1' ? '2' : '1')) }] }, { code });
assert.strictEqual(r.status, 400, 'a wrong challenge grid is refused');
r = await call(finishDuel, `duels/${code}/finish`, x.auth, { results: [mineX] }, { code });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
assert.strictEqual(r.body.results.a[0].ms, 300_000, '240 s + one hint (60 s)');
r = await call(startDuel, `duels/${code}/start`, y.auth, { lang: 'it' }, { code });
assert.strictEqual(r.body.seed, seed, 'both get the same seed, so the same grid');
clock += 5 * 60_000;
r = await call(finishDuel, `duels/${code}/finish`, y.auth, { results: [{ m: 'solve', ok: 1, n: 1, ms: 0, marks: [1], ...play(cp, { raw: 290_000 }) }] }, { code });
assert.strictEqual(r.body.status, 'done');
assert.ok(r.body.results.b[0].ms < r.body.results.a[0].ms, 'the faster time with penalties wins');
assert.ok(Array.isArray(r.body.results.a[0].seq), 'the moves are kept for the reveal');
await Promise.all(pending);
// The challenge counts for the championship, won or lost, once each: for a white belt a green grid pays 5 (3 with a
// hint), 2 for the challenge and 2 for the first of the day.
assert.deepStrictEqual([x, y].map((p) => db.q('SELECT pts FROM sudoku_league WHERE player_id = ?', p.id)[0].pts), [7, 9]);
assert.strictEqual(db.q('SELECT pts FROM sudoku_season WHERE player_id = ?', y.id)[0].pts, 9, 'and for the season');
// Guests have no Arena row (members only), but the duel was settled.
assert.ok(db.q('SELECT pts FROM duel_players WHERE player_id = ?', x.id)[0].pts !== null);
// Members (not guests) get the Arena row: the challenge points of the Sudoku, apart from the other duels.
function member() {
  const g = guest();
  const [, secret] = g.auth.slice(7).split('.');
  db.prepare('INSERT INTO players (id, secret_hash, name_code, created, last_seen, last_submit) VALUES (?, ?, ?, ?, ?, 0)')
    .bind(g.id, createHash('sha256').update(secret).digest('hex'), 500 + n, clock, clock)
    .run();
  return g;
}
const m1 = member();
const m2 = member();
c = await call(createDuel, 'duels', m1.auth, { kind: 'duel', games: [{ ex: 'sudoku', level: 8 }], lang: 'en' });
assert.strictEqual(c.status, 201, JSON.stringify(c.body));
const lp = challengePuzzle(null, 8, c.body.seed, 0);
assert.strictEqual(lp.length, 36, 'lightning: a 6×6 grid');
const lightning = (raw) => ({ m: 'solve', ok: 1, n: 1, ms: 0, marks: [1], ...play(lp, { raw }) });
clock += 3 * 60_000;
r = await call(finishDuel, `duels/${c.body.code}/finish`, m1.auth, { results: [lightning(60_000)] }, { code: c.body.code });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
r = await call(startDuel, `duels/${c.body.code}/start`, m2.auth, {}, { code: c.body.code });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
clock += 3 * 60_000;
r = await call(finishDuel, `duels/${c.body.code}/finish`, m2.auth, { results: [lightning(90_000)] }, { code: c.body.code });
assert.strictEqual(r.body.status, 'done');
await Promise.all(pending);
const arena = db.q("SELECT player_id, points FROM entries WHERE ex = '_arena'");
assert.ok(arena.some((e) => e.player_id === m1.id && e.points > 0), 'the winner has Arena points');
// Giving up: no grid sent, the challenge is lost.
c = await call(createDuel, 'duels', m1.auth, { kind: 'duel', games: [{ ex: 'sudoku', level: 1 }] });
r = await call(finishDuel, `duels/${c.body.code}/finish`, m1.auth, { results: [{ m: 'solve', ok: 0, n: 1, ms: 0, marks: [0] }] }, { code: c.body.code });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
assert.strictEqual(r.body.results.a[0].ok, 0, 'a given-up grid counts as not solved');
await Promise.all(pending);
assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM sudoku_counted WHERE player_id = ?', m1.id)[0].n, 1, 'and earns nothing');
console.log('✓ challenges: same grid from the seed, checked, penalties, reveal moves');

// ---------- 5. variants, belts, push ----------
const vline = vbank.k2;
const vp = variantPuzzle(vline, 4, 'zz');
const vs = variantSolution(vp.puzzle, vp.variant);
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'variant', ref: 'vk2:4:zz', grid: vs, raw: empty(vp.puzzle) * 2000, errors: 0, hints: 0, seq: [] });
assert.strictEqual(r.status, 200, JSON.stringify(r.body));
assert.strictEqual(r.body.pts, 7, 'a level 2 killer is above an orange belt: 5, and the first of the day');
r = await call(solved, 'sudoku/solved', a.auth, { belt: 2, kind: 'variant', ref: 'vk2:5:zz', grid: vs, raw: 999_999, errors: 0, hints: 0, seq: [] });
assert.strictEqual(r.status, 400, 'a variant grid of another puzzle is refused');

assert.strictEqual((await call(belts.onRequestPost, 'sudoku/belts', a.auth, { belts: { 0: '2026-12-19', 1: '2026-12-20' } })).status, 200);
assert.strictEqual((await call(belts.onRequestPost, 'sudoku/belts', x.auth, { belts: { 0: '2026-12-21' } })).status, 200);
const counts = (await call(belts.onRequestGet, 'sudoku/belts')).body.counts;
assert.deepStrictEqual(counts.slice(0, 3), [2, 1, 0]);

// Encryption: decrypt what the server encrypts, as a browser would (RFC 8291).
const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const uaPub = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
const authSecret = crypto.getRandomValues(new Uint8Array(16));
const sealed = await encryptPayload(b64u.encode(uaPub), b64u.encode(authSecret), '{"title":"ciao"}');
{
  const salt = sealed.slice(0, 16);
  const idlen = sealed[20];
  const asPub = sealed.slice(21, 21 + idlen);
  const cipher = sealed.slice(21 + idlen);
  const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
  const cat = (...p) => Uint8Array.from(p.flatMap((x) => [...x]));
  const hkdf = async (s, ikm, info, len) => (await hmac(await hmac(s, ikm), cat(info, [1]))).slice(0, len);
  const te = new TextEncoder();
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, ua.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cipher));
  assert.strictEqual(new TextDecoder().decode(plain.slice(0, -1)), '{"title":"ciao"}');
  assert.strictEqual(plain.at(-1), 2);
}

// The subscription API and the daily window, with a fake push service.
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64u.encode(uaPub), auth: b64u.encode(authSecret) } };
const vapid = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
env.VAPID_PUBLIC_KEY = b64u.encode(new Uint8Array(await crypto.subtle.exportKey('raw', vapid.publicKey)));
env.VAPID_PRIVATE_KEY = JSON.stringify(await crypto.subtle.exportKey('jwk', vapid.privateKey));
assert.strictEqual((await call(push.onRequestPost, 'push', null, { ...sub, endpoint: 'https://evil.example/x', minute: 600, days: 127, tz: 60 })).status, 400, 'only the browsers’ push services');
const created = await call(push.onRequestPost, 'push', a.auth, { ...sub, minute: 9 * 60, days: 127, tz: 60, lang: 'it', daily: true, duels: true });
assert.strictEqual(created.status, 201);
const sent = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => (sent.push({ url, init }), new Response(null, { status: 201 }));
clock = RealDate.UTC(2026, 11, 29, 9, 5); // 09:05 UTC: the minute 540 is due (within the catch-up window)
assert.strictEqual(await dailyReminders(env), 1);
assert.strictEqual(sent[0].url, sub.endpoint);
assert.match(sent[0].init.headers.Authorization, /^vapid t=.+, k=/);
assert.strictEqual(await dailyReminders(env), 0, 'one a day at most');
clock += DAY;
assert.strictEqual(await dailyReminders(env), 1, 'again the next day');
assert.strictEqual(localDay(60, RealDate.UTC(2026, 11, 29, 23, 30)).day, '2026-12-30', 'the person’s own day');
globalThis.fetch = async () => new Response(null, { status: 410 });
clock += DAY;
await dailyReminders(env);
assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM push_subs')[0].n, 0, 'an address the service says is gone is deleted');
// The private key read even when pasted with escaped or wrapped quotes (dashboards, .dev.vars).
const jwkText = env.VAPID_PRIVATE_KEY;
assert.deepStrictEqual(privateJwk(JSON.stringify(jwkText)), JSON.parse(jwkText), 'quoted and escaped');
assert.deepStrictEqual(privateJwk(`'${jwkText}'`), JSON.parse(jwkText), 'single quotes');
env.VAPID_PRIVATE_KEY = JSON.stringify(jwkText);
// A broken address never stops the others in the same window.
const pushRow = (id, endpoint, p256dh) =>
  db.q("INSERT INTO push_subs (id, secret_hash, endpoint, p256dh, auth, minute, days, tz, lang, daily, duels, created, updated) VALUES (?, 'x', ?, ?, ?, 540, 127, 60, 'it', 1, 0, 0, 0)", id, endpoint, p256dh, b64u.encode(authSecret));
pushRow('bad', 'https://fcm.googleapis.com/fcm/send/bad', 'not-a-key');
pushRow('good', 'https://fcm.googleapis.com/fcm/send/good', b64u.encode(uaPub));
const sentTo = [];
globalThis.fetch = async (url) => (sentTo.push(url), new Response(null, { status: 201 }));
const quiet = console.error;
console.error = () => {};
clock = RealDate.UTC(2027, 0, 4, 9, 5);
assert.strictEqual(await dailyReminders(env), 1, 'the good one still goes');
console.error = quiet;
assert.deepStrictEqual(sentTo, ['https://fcm.googleapis.com/fcm/send/good']);
env.VAPID_PRIVATE_KEY = jwkText;
globalThis.fetch = realFetch;

// Nightly cleanup: someone removed as idle (here: deleted from players) leaves no belts or division behind.
db.q('DELETE FROM players WHERE id = ?', a.id);
db.q('DELETE FROM duel_guests WHERE id = ?', a.id);
await db.batch(sudokuCleanup(db, clock));
assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM sudoku_belts WHERE player_id = ?', a.id)[0].n, 0, 'no orphan belts');
assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM sudoku_divisions WHERE player_id = ?', a.id)[0].n, 0, 'no orphan division');
assert.ok(db.q('SELECT COUNT(*) AS n FROM sudoku_belts WHERE player_id = ?', x.id)[0].n > 0, 'the others keep theirs');
console.log('✓ variants, roll of belts, push encryption, reminders once a day');

// ---------- 6. limits for the free plan ----------
// Past the day's cap a grid writes nothing (no counted row).
{
  const g = guest();
  clock = RealDate.UTC(2027, 0, 11, 10); // Monday
  for (let i = 0; i < 6; i++) await call(solved, 'sudoku/solved', g.auth, { belt: 0, kind: 'free', ref: `b7:${60 + i}:c`, ...play(bankPuzzle(bank(7), 60 + i, 'c')) });
  const counted = db.q('SELECT COUNT(*) AS n FROM sudoku_counted WHERE player_id = ?', g.id)[0].n;
  assert.strictEqual(counted, 4, // 7 + 5 + 5 + 3
    'grids past the cap are not stored');
}
// The daily board answers only for the days it keeps.
assert.strictEqual((await call(daily, 'sudoku/daily?belt=3&date=2020-01-01')).status, 400, 'no reading of old dates');
assert.strictEqual((await call(daily, 'sudoku/daily?belt=3&date=2027-01-12')).status, 200, "tomorrow's grid (time zones)");
// Reminders: at most PER_RUN a run, the rest in the next runs, the oldest first.
{
  db.q('DELETE FROM push_subs');
  for (let i = 0; i < PER_RUN + 5; i++)
    db.q("INSERT INTO push_subs (id, secret_hash, endpoint, p256dh, auth, minute, days, tz, lang, daily, duels, created, updated) VALUES (?, 'x', ?, ?, ?, ?, 127, 0, 'it', 1, 0, 0, 0)", `r${i}`, `https://fcm.googleapis.com/fcm/send/r${i}`, b64u.encode(uaPub), b64u.encode(authSecret), 600 + (i % 10));
  // Off today (only Sundays; 11 January 2027 is a Monday): never read.
  db.q("INSERT INTO push_subs (id, secret_hash, endpoint, p256dh, auth, minute, days, tz, lang, daily, duels, created, updated) VALUES ('sun', 'x', 'https://fcm.googleapis.com/fcm/send/sun', ?, ?, 600, 64, 0, 'it', 1, 0, 0, 0)", b64u.encode(uaPub), b64u.encode(authSecret));
  const to = [];
  globalThis.fetch = async (url) => (to.push(url), new Response(null, { status: 201 }));
  clock = RealDate.UTC(2027, 0, 11, 10, 14);
  assert.strictEqual(await dailyReminders(env), PER_RUN, 'one run sends at most PER_RUN');
  clock += 5 * 60_000; // the next run
  assert.strictEqual(await dailyReminders(env), 5, 'the rest go in the next run');
  assert.strictEqual(await dailyReminders(env), 0, 'once a day');
  assert.ok(!new Set(to).has('https://fcm.googleapis.com/fcm/send/sun'), 'not on a day the person left out');
  assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM push_subs WHERE fails > 0')[0].n, 0);
  globalThis.fetch = realFetch;
  // An address still reminded every day stays, however old its choices are.
  db.q("UPDATE push_subs SET updated = 0, last_sent = '2027-01-11' WHERE id = 'r0'");
  db.q("UPDATE push_subs SET updated = 0, last_sent = '2025-01-01' WHERE id = 'r1'");
  await db.batch(sudokuCleanup(db, clock));
  assert.strictEqual(db.q("SELECT COUNT(*) AS n FROM push_subs WHERE id = 'r0'")[0].n, 1, 'still in use: kept');
  assert.strictEqual(db.q("SELECT COUNT(*) AS n FROM push_subs WHERE id = 'r1'")[0].n, 0, 'unused for a year: gone');
}
console.log('✓ free-plan limits: nothing written past the cap, dates checked, reminders by batches');

// ---------- 7. the Dojo's anonymous numbers ----------
{
  const stat = (metric, kind = 'sudoku') => db.q('SELECT COALESCE(SUM(n), 0) AS n FROM duel_stats WHERE kind = ? AND metric = ?', kind, metric)[0].n;
  // Sent by the app: only the known metrics, a number per day and nothing else, up to the cap.
  assert.strictEqual((await call(funnel, 'funnel', null, { flow: 'sudoku', step: 'solved' })).status, 204);
  assert.strictEqual((await call(funnel, 'funnel', null, { flow: 'sudoku', step: 'back' })).status, 204);
  assert.strictEqual((await call(funnel, 'funnel', null, { flow: 'sudoku', step: 'grid:123' })).status, 400, 'unknown metrics refused');
  assert.strictEqual((await call(funnel, 'funnel', null, { step: 'arrived' })).status, 204, 'the page funnel still works');
  assert.strictEqual(stat('solved'), 1);
  assert.strictEqual(stat('arrived', 'page'), 1);
  db.q("UPDATE duel_stats SET n = ? WHERE kind = 'sudoku' AND metric = 'solved'", sudokuDayCap('solved'));
  await call(funnel, 'funnel', null, { flow: 'sudoku', step: 'solved' });
  assert.strictEqual(stat('solved'), sudokuDayCap('solved'), 'nothing past the day’s cap');
  // Who comes back: its own metrics only, up to their cap.
  for (const step of ['new_app', 'back_web_13']) assert.strictEqual((await call(funnel, 'funnel', null, { flow: 'return', step })).status, 204, step);
  for (const step of ['back_app_6', 'back_app_14', 'solved', 'toString', 7]) assert.strictEqual((await call(funnel, 'funnel', null, { flow: 'return', step })).status, 400, `${step} refused`);
  assert.deepStrictEqual([stat('new_app', 'return'), stat('back_web_13', 'return')], [1, 1]);
  db.q("UPDATE duel_stats SET n = 200 WHERE kind = 'return' AND metric = 'back_web_13'");
  await call(funnel, 'funnel', null, { flow: 'return', step: 'back_web_13' });
  assert.strictEqual(stat('back_web_13', 'return'), 200, 'nothing past the day’s cap');
  // The devices in use each week: the step in the address, its own metrics only, up to their cap.
  const use = async (step) => (await call(active, `active/${step}`, null, undefined, { step }, 'POST')).status;
  for (const step of ['open_app_new', 'open_app_new', 'play_web_back']) assert.strictEqual(await use(step), 204, step);
  for (const step of ['open_app', 'new_app', 'open_app_old', 'toString']) assert.strictEqual(await use(step), 400, `${step} refused`);
  assert.deepStrictEqual([stat('open_app_new', 'active'), stat('play_web_back', 'active')], [2, 1]);
  db.q("UPDATE duel_stats SET n = 500 WHERE kind = 'active' AND metric = 'play_web_back'");
  await use('play_web_back');
  assert.strictEqual(stat('play_web_back', 'active'), 500, 'nothing past the day’s cap');
  // The Sudoku challenges are counted twice: under their kind (totals unchanged) and under 'sudoku' with ch_.
  assert.ok(stat('ch_created') >= 1, 'sudoku challenges created');
  assert.ok(stat('ch_accepted') >= 1 && stat('ch_done') >= 1, 'accepted and finished');
  assert.strictEqual(stat('ch_created'), db.q("SELECT COUNT(*) AS n FROM duels WHERE games LIKE '%\"ex\":\"sudoku\"%'")[0].n, 'one per sudoku challenge');
  assert.ok(stat('created', 'duel') + stat('created', 'open') >= stat('ch_created'), 'still in the usual totals');
  // Reminders: turned on, sent (one write a run), turned off.
  db.q('DELETE FROM push_subs');
  const on = await call(push.onRequestPost, 'push', null, { ...sub, endpoint: 'https://fcm.googleapis.com/fcm/send/count', minute: 600, days: 127, tz: 0 });
  assert.strictEqual(on.status, 201);
  assert.ok(stat('push_on') >= 1);
  const sentBefore = stat('push_sent');
  globalThis.fetch = async () => new Response(null, { status: 201 });
  clock = RealDate.UTC(2027, 0, 12, 10, 5);
  assert.strictEqual(await dailyReminders(env), 1);
  globalThis.fetch = realFetch;
  assert.strictEqual(stat('push_sent'), sentBefore + 1);
  const offBefore = stat('push_off');
  await call(push.onRequestDelete, 'push', null, { id: on.body.id, secret: on.body.secret }, {}, 'DELETE');
  assert.strictEqual(stat('push_off'), offBefore + 1);
  // The nightly snapshots: yesterday's daily boards, the week's leagues, the roll of belts.
  const g = guest();
  db.q("INSERT INTO sudoku_daily (day, belt, player_id, name_code, ms, hints, errors, seq, created) VALUES ('2027-01-11', 2, ?, 1, 1, 0, 0, '[]', 0)", g.id);
  db.q("INSERT INTO sudoku_belts (player_id, belt, earned) VALUES (?, 3, '2027-01-11')", g.id);
  await db.batch(sudokuCleanup(db, RealDate.UTC(2027, 0, 12, 3)));
  const snap = (metric) => db.q("SELECT n FROM duel_stats WHERE day = '2027-01-11' AND kind = 'sudoku' AND metric = ?", metric)[0]?.n;
  assert.strictEqual(snap('board_players'), 1, 'daily boards of the day before');
  assert.ok(snap('league_players') >= 1, 'players in that week of leagues');
  assert.ok(snap('roll3') >= 1, 'the roll of belts');
  // Nothing in these numbers points to a person: only day, kind, metric and a count.
  assert.deepStrictEqual(db.q('PRAGMA table_info(duel_stats)').map((c) => c.name), ['day', 'kind', 'metric', 'n']);
}
console.log('✓ the Dojo’s anonymous numbers: app metrics capped, sudoku challenges apart, reminders, nightly snapshots');

// ---------- 8. challenges on the whole bank from 7 January ----------
{
  const make = async (who, kind, games = [{ ex: 'sudoku', level: 7 }]) => {
    const made = await call(createDuel, 'duels', who.auth, { kind, games, lang: 'it' });
    assert.strictEqual(made.status, 201, JSON.stringify(made.body));
    return made.body;
  };
  const result = (seed) => ({ results: [{ m: 'solve', ok: 1, n: 1, ms: 0, marks: [1], ...play(challengePuzzle(bank(7), 7, seed, 0), { raw: 240_000 }) }] });
  const finish = (who, made) => call(finishDuel, `duels/${made.code}/finish`, who.auth, result(made.seed), { code: made.code });
  db.q('DELETE FROM duel_ghosts');
  // The last second before the switch: an open challenge whose play is kept as a ghost, on the first grids.
  clock = RealDate.UTC(2027, 0, 6, 23, 59, 59);
  const before = guest();
  const old = await make(before, 'open');
  assert.ok(!old.seed.includes('.'), 'no mark before the switch');
  clock += 5 * 60_000;
  r = await finish(before, old);
  assert.strictEqual(r.status, 200, `finished after midnight: ${JSON.stringify(r.body)}`);
  // After it: a new challenge is marked, and both players' grids are checked on the whole bank.
  const [p1, p2, p3] = [guest(), guest(), guest()];
  const made = await make(p1, 'duel');
  assert.ok(made.seed.startsWith('2.'), 'marked from 7 January');
  clock += 5 * 60_000;
  assert.strictEqual((await finish(p1, made)).status, 200);
  r = await call(startDuel, `duels/${made.code}/start`, p2.auth, { lang: 'it' }, { code: made.code });
  assert.strictEqual(r.body.seed, made.seed, 'the mark reaches the second player');
  clock += 5 * 60_000;
  r = await finish(p2, made);
  assert.strictEqual(r.body.status, 'done', JSON.stringify(r.body));
  // An open challenge that reuses the old ghost keeps its seed, so the grid that was really played.
  db.q('DELETE FROM duel_ghosts WHERE seed != ?', old.seed);
  const reused = await make(p3, 'open');
  assert.strictEqual(reused.seed, old.seed, "a ghost's seed is never marked");
  clock += 5 * 60_000;
  assert.strictEqual((await finish(p3, reused)).status, 200);
  // The other games keep their seeds as they are.
  assert.ok(!(await make(guest(), 'duel', [{ ex: 'flanker', level: 3 }])).seed.includes('.'));
}
console.log('✓ challenges from 7 January: marked seeds on the whole bank, old ghosts on their own grids');
console.log('=== ALL SUDOKU API TESTS PASSED ===');
