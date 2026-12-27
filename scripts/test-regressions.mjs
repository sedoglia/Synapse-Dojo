// One check for each bug fixed after the audit of December 2026, so that none comes back:
//
//   npm run test:regressions            all of them
//   npm run test:regressions -- push    only those whose name contains "push"
//
// The server's run its real functions on an in-memory SQLite database with all the migrations applied and a simulated
// clock. No network and no production service is ever reached: `fetch` is always replaced.
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const RealDate = Date;
let clock = null; // null: the real time
globalThis.Date = class extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(clock ?? RealDate.now());
    else super(...args);
  }
  static now() {
    return clock ?? RealDate.now();
  }
};
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

globalThis.fetch = async (url) => {
  throw new Error(`no network in the tests: ${url}`);
};

// ---- D1 on node:sqlite ----
function newDb() {
  const sqlite = new DatabaseSync(':memory:');
  const dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) sqlite.exec(readFileSync(new URL(f, dir), 'utf8'));
  const exec = (sql, args) => {
    const st = sqlite.prepare(sql);
    if (st.columns().length > 0) return { results: st.all(...args), success: true, meta: { changes: 0 } };
    return { results: [], success: true, meta: { changes: Number(st.run(...args).changes) } };
  };
  const statement = (sql, args = []) => ({ sql, args, bind: (...a) => statement(sql, a), run: async () => exec(sql, args), all: async () => exec(sql, args), first: async () => exec(sql, args).results[0] ?? null });
  return { prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => exec(s.sql, s.args)), q: (sql, ...a) => sqlite.prepare(sql).all(...a) };
}

const cases = [];
const test = (name, run) => cases.push([name, run]);

// ---------- server ----------

/** The reminders' server with a fake push service: `sent` gets the local time (UTC+1) of every reminder that goes. */
async function pushServer() {
  const { b64u, dailyReminders } = await import('../server/push.ts');
  const raw = async (pair) => b64u.encode(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  const vapid = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const p256dh = await raw(await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']));
  const auth = b64u.encode(crypto.getRandomValues(new Uint8Array(16)));
  const db = newDb();
  const env = { DB: db, VAPID_PUBLIC_KEY: await raw(vapid), VAPID_PRIVATE_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', vapid.privateKey)) };
  const sent = [];
  globalThis.fetch = async () => (sent.push(new RealDate(clock + HOUR).toISOString().slice(0, 16)), new Response(null, { status: 201 }));
  return {
    db,
    sent,
    /** Someone in Italy (UTC+1) who chose this local time and these days (bit 0 Monday). */
    subscribe: (hour, minute, days = 127, key = p256dh) =>
      db.q("INSERT INTO push_subs (id, secret_hash, endpoint, p256dh, auth, minute, days, tz, lang, daily, duels, created, updated) VALUES ('me', 'x', 'https://fcm.googleapis.com/fcm/send/me', ?, ?, ?, ?, 60, 'it', 1, 0, 0, 0)", key, auth, (hour * 60 + minute - 60 + 1440) % 1440, days),
    /** The cron, every 5 minutes. */
    async run(from, until) {
      for (clock = from; clock < until; clock += 300_000) await dailyReminders(env);
    },
  };
}

test('push: a reminder late in the evening comes once a day, at its time', async () => {
  const p = await pushServer();
  p.subscribe(22, 30);
  const monday = RealDate.UTC(2026, 11, 21, 11); // noon in Italy
  await p.run(monday, monday + 3 * DAY);
  assert.deepStrictEqual(p.sent, ['2026-12-21T22:30', '2026-12-22T22:30', '2026-12-23T22:30']);
});

test('push: a late reminder on Mondays only comes on Monday evening', async () => {
  const p = await pushServer();
  p.subscribe(22, 30, 1);
  const sunday = RealDate.UTC(2026, 11, 20, 11);
  await p.run(sunday, sunday + 8 * DAY);
  assert.deepStrictEqual(p.sent, ['2026-12-21T22:30']);
});

test('push: an address whose key cannot be used is dropped after five tries', async () => {
  const p = await pushServer();
  p.subscribe(20, 0, 127, 'AAAA');
  console.error = () => {}; // the cause goes to the Worker's logs
  const monday = RealDate.UTC(2026, 11, 21, 11);
  await p.run(monday, monday + 8 * DAY);
  assert.strictEqual(p.db.q('SELECT fails FROM push_subs')[0].fails, 5);
});

test('rematch: a neutral game even when the oldest duel was on a game the server does not check', async () => {
  const { neutralGame, REMATCH_GAMES } = await import('../server/rematch.ts');
  const db = newDb();
  // Oldest first: sudoku, then every game a rematch can be on.
  ['sudoku', ...REMATCH_GAMES].forEach((ex, i) => {
    db.q("INSERT INTO duels (id, code, kind, games, seed, created, expires) VALUES (?, ?, 'duel', ?, 's', ?, ?)", `d${i}`, `CODE${i}`, JSON.stringify([{ ex, level: 1 }]), i, i + DAY);
    for (const [role, id] of [['a', 'me'], ['b', 'rival']]) db.q('INSERT INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, ?, ?, 1, 0)', `d${i}`, role, id);
  });
  const game = await neutralGame({ DB: db }, 'me', { other: 'rival', name: 1, history: [{ t: 1 }], mutedByMe: false, mutedByOther: false });
  assert.strictEqual(game, REMATCH_GAMES[0], 'the rematch game played longest ago');
});

test('sudoku: a grid solved after more than two hours on the clock is accepted', async () => {
  const { checkPlay } = await import('../server/sudoku.ts');
  const { bankPuzzle } = await import('../src/sudoku/deal.ts');
  const { solution } = await import('../src/sudoku/grid.ts');
  const puzzle = bankPuzzle(JSON.parse(readFileSync(new URL('../src/sudoku/banks/belt-2.json', import.meta.url), 'utf8')), 10, 'abc');
  const solvedIn = (raw) => checkPlay(puzzle, { grid: solution(puzzle).join(''), raw, errors: 0, hints: 0, seq: [[puzzle.indexOf('0'), raw / 100]] });
  assert.ok(solvedIn(1.9 * HOUR), 'under two hours');
  assert.ok(solvedIn(2.1 * HOUR), 'over two hours');
  assert.ok(solvedIn(4 * HOUR), 'up to the four hours the clock allows');
  assert.strictEqual(solvedIn(4 * HOUR + 100), null, 'and no further');
});

test('stats: open challenges answered by a ghost are counted, those the challenger never played are not', async () => {
  const { statsBeforeCleanup } = await import('../server/duelStats.ts');
  const db = newDb();
  clock = RealDate.UTC(2026, 11, 21, 3);
  const expired = clock - 9 * DAY;
  const duel = (id, closed, ...players) => {
    db.q(`INSERT INTO duels (id, code, kind, games, seed, created, expires, closed, ghost) VALUES (?, ?, 'open', '[{"ex":"sudoku","level":2}]', 's', ?, ?, ?, 'g')`, id, id, expired - DAY, expired, closed);
    for (const [role, player, finished] of players) db.q('INSERT INTO duel_players (duel_id, role, player_id, name_code, started, finished) VALUES (?, ?, ?, 1, 0, ?)', id, role, player, finished);
  };
  duel('seen', expired + HOUR, ['a', 'p1', 1], ['b', 'ghost:g', expired]); // the challenger came back: the ghost closed it
  duel('unseen', null, ['a', 'p2', 1]); // nobody looked at it again: the ghost's all the same
  duel('unplayed', null, ['a', 'p3', null]); // left before the end: no ghost ever answers
  duel('taken', null, ['a', 'p4', 1], ['b', 'p5', null]); // someone took it and never finished
  duel('played', expired, ['a', 'p6', 1], ['b', 'p7', 1]); // counted when it was finished
  await db.batch(statsBeforeCleanup(db, 'SELECT id FROM duels WHERE COALESCE(closed, expires) < ?', clock - 7 * DAY, clock));
  const count = (kind) => Object.fromEntries(db.q("SELECT metric, n FROM duel_stats WHERE kind = ? AND metric NOT LIKE '%challengers%' ORDER BY metric", kind).map((r) => [r.metric, r.n]));
  assert.deepStrictEqual([count('open'), count('sudoku')], [{ expired: 2, ghost: 2 }, { ch_expired: 2, ch_ghost: 2 }]);
});

const request = (method, path, who, body) =>
  new Request(`http://localhost${path}`, { method, headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${who.id}.${who.secret}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
/** A leaderboard member, or a duel guest, already in the database. */
async function person(db, table = 'players') {
  const { sha256 } = await import('../server/board.ts');
  const p = { id: crypto.randomUUID(), secret: 's'.repeat(43) };
  db.q(`INSERT INTO ${table} (id, secret_hash, name_code, created, last_seen) VALUES (?, ?, 7, ?, ?)`, p.id, await sha256(p.secret), Date.now(), Date.now());
  return p;
}

test('guest joins (server): the duel guest becomes the member, so its duels stay its own', async () => {
  const { onRequestPost } = await import('../functions/api/join.ts');
  const { authenticateDueler } = await import('../server/duels.ts');
  const env = { DB: newDb() };
  const guest = await person(env.DB, 'duel_guests');
  const join = async (who) => {
    const res = await onRequestPost({ request: request('POST', '/api/join', who, { ageBand: '30-49' }), env });
    return [res.status, await res.json()];
  };
  const [status, me] = await join(guest);
  assert.deepStrictEqual([status, me.id, me.nameCode, me.ageBand], [201, guest.id, 7, '30-49']);
  assert.deepStrictEqual(await authenticateDueler(request('GET', '/', guest), env), { id: guest.id, nameCode: 7, guest: false });
  assert.strictEqual(env.DB.q('SELECT COUNT(*) AS n FROM duel_guests')[0].n, 0);
  assert.strictEqual((await join(guest))[1].id, guest.id, 'the answer was lost: joining again finds the same member');
  // Anyone else, or a wrong secret, is a new player as always.
  for (const who of [null, { ...guest, secret: 'x'.repeat(43) }]) {
    const [, other] = await join(who);
    assert.ok(other.id !== guest.id && other.secret.length > 20);
  }
  assert.strictEqual(env.DB.q('SELECT COUNT(*) AS n FROM players')[0].n, 3);
});

test('finish twice at once: a duel is counted as finished once', async () => {
  const { onRequestPost: create } = await import('../functions/api/duels/index.ts');
  const { onRequestPost: start } = await import('../functions/api/duels/[code]/start.ts');
  const { onRequestPost: finish } = await import('../functions/api/duels/[code]/finish.ts');
  const env = { DB: newDb() };
  clock = RealDate.UTC(2026, 11, 22, 9);
  const [a, b] = [await person(env.DB), await person(env.DB)];
  const call = async (run, who, body, code) => {
    const res = await run({ request: request('POST', '/api/duels', who, body), env, params: { code }, waitUntil() {} });
    return res.json();
  };
  const results = [{ m: 'trials', ok: 10, n: 16, ms: 600, marks: Array.from({ length: 16 }, (_, i) => (i < 10 ? 1 : 0)) }];
  const { code } = await call(create, a, { kind: 'duel', games: [{ ex: 'rotate', level: 3 }], lang: 'it' });
  clock += 60_000;
  await call(finish, a, { results }, code);
  await call(start, b, { lang: 'it' }, code);
  clock += 60_000;
  const both = await Promise.all([call(finish, b, { results }, code), call(finish, b, { results }, code)]);
  assert.ok(both.some((d) => d.status === 'done'), JSON.stringify(both));
  assert.strictEqual(env.DB.q("SELECT n FROM duel_stats WHERE kind = 'duel' AND metric = 'done'")[0].n, 1);
});

test('yesterday’s results (server): the week is saved even with nothing done today', async () => {
  const { onRequestPost } = await import('../functions/api/submit.ts');
  const env = { DB: newDb() };
  clock = RealDate.UTC(2026, 11, 22, 9);
  const me = await person(env.DB);
  const send = async (todayCount) => {
    clock += HOUR;
    const body = { today: '2026-12-22', todayCount, relaxed: false, improvement: 0, exercises: [{ ex: 'flanker', improvement: 5, best: 50 }] };
    return (await onRequestPost({ request: request('POST', '/api/submit', me, body), env })).status;
  };
  assert.strictEqual(await send(0), 200);
  assert.strictEqual(env.DB.q("SELECT best FROM entries WHERE ex = 'flanker'")[0].best, 50);
  const day = () => ({ ...env.DB.q('SELECT days, points FROM entries WHERE days > 0 OR points > 0')[0] });
  assert.deepStrictEqual(day(), {}, 'no training day is added');
  assert.strictEqual(await send(2), 200);
  assert.deepStrictEqual(day(), { days: 1, points: 12 });
  await send(0);
  assert.deepStrictEqual(day(), { days: 1, points: 12 }, 'nor taken away');
  assert.strictEqual(await send(-1), 400);
});

test('results: only real exercises, only what changed, and a daily limit per profile', async () => {
  const { onRequestPost } = await import('../functions/api/submit.ts');
  const { BOARD_EXERCISES, PLAYER_DAY_LIMITS } = await import('../server/board.ts');
  const env = { DB: newDb() };
  clock = RealDate.UTC(2026, 11, 22, 9);
  const [me, other] = [await person(env.DB), await person(env.DB)];
  const send = async (exercises, { who = me, improvement = 0, relaxed = false, wait = 31_000 } = {}) => {
    clock += wait;
    const today = new RealDate(clock).toISOString().slice(0, 10);
    const res = await onRequestPost({ request: request('POST', '/api/submit', who, { today, todayCount: 1, relaxed, improvement, exercises }), env });
    return [res.status, (await res.json()).error];
  };
  const spent = (who = me) => env.DB.q('SELECT COALESCE(SUM(n), 0) AS n FROM player_limits WHERE player_id = ?', who.id)[0].n;
  const row = (ex) => ({ ...env.DB.q('SELECT improvement, best, relaxed, updated FROM entries WHERE player_id = ? AND ex = ?', me.id, ex)[0] });

  // Made-up names are left out, the rest is saved.
  await send([{ ex: 'flanker', improvement: 5, best: 50 }, { ex: 'madeUp1', improvement: 5, best: 50 }, { ex: 'toString', improvement: 5, best: 50 }]);
  assert.deepStrictEqual(env.DB.q("SELECT ex FROM entries ORDER BY ex").map((r) => r.ex), ['_all', 'flanker']);
  assert.strictEqual(spent(), 2);
  // The same numbers again: no row is rewritten.
  const first = clock;
  await send([{ ex: 'flanker', improvement: 5, best: 50 }]);
  assert.deepStrictEqual([row('flanker').updated, row('_all').updated, spent()], [first, first, 3]);
  // Each kind of change is saved; a lower best is not one.
  await send([{ ex: 'flanker', improvement: 5, best: 40 }]);
  assert.strictEqual(row('flanker').updated, first);
  await send([{ ex: 'flanker', improvement: 5, best: 60 }]);
  await send([{ ex: 'flanker', improvement: -3, best: 10 }], { improvement: 7 });
  await send([{ ex: 'flanker', improvement: -3, best: 10 }], { improvement: 7, relaxed: true });
  assert.deepStrictEqual([row('flanker').improvement, row('flanker').best, row('flanker').relaxed, row('_all').improvement, row('_all').relaxed], [-3, 60, 1, 7, 1]);

  // A loop with every number changed each time stops at the day's limit, also with requests sent together.
  const all = (k) => [...BOARD_EXERCISES].map((ex) => ({ ex, improvement: k, best: k }));
  let last;
  for (let k = 1; k <= 12; k++) last = await send(all(k));
  assert.deepStrictEqual(last, [429, 'day_limit']);
  assert.ok(spent() <= PLAYER_DAY_LIMITS.submit);
  clock += 60_000;
  await Promise.all(Array.from({ length: 20 }, (_, k) => send(all(k + 30), { who: other, wait: 0 })));
  assert.ok(spent(other) <= PLAYER_DAY_LIMITS.submit, String(spent(other)));
  // A long day of real training fits: 100 sessions, each changing one exercise.
  const fan = await person(env.DB);
  for (let k = 0; k < 100; k++) assert.strictEqual((await send([{ ex: 'flanker', improvement: k, best: k }], { who: fan }))[0], 200);
  // The next day starts again.
  assert.strictEqual((await send(all(50), { wait: DAY }))[0], 200);
});

test('groups and nickname: a daily limit per profile; leaving is never refused', async () => {
  const { onRequestPost: create } = await import('../functions/api/groups/index.ts');
  const { onRequestPost: join } = await import('../functions/api/groups/join.ts');
  const { onRequestPost: newCode } = await import('../functions/api/groups/[id]/code.ts');
  const { onRequestDelete: leave } = await import('../functions/api/groups/[id].ts');
  const { onRequestPatch, onRequestDelete: leaveBoard } = await import('../functions/api/me.ts');
  const { PLAYER_DAY_LIMITS } = await import('../server/board.ts');
  const { sudokuCleanup } = await import('../server/sudoku.ts');
  const env = { DB: newDb() };
  clock = RealDate.UTC(2026, 11, 22, 9);
  const [me, friend] = [await person(env.DB), await person(env.DB)];
  const call = async (run, who, method, body, id) => {
    const res = await run({ request: request(method, '/api/x', who, body), env, params: { id } });
    return [res.status, await res.json()];
  };
  const spent = () => env.DB.q('SELECT COALESCE(SUM(n), 0) AS n FROM player_limits WHERE player_id = ?', me.id)[0].n;
  // Nothing changes: nothing is written nor counted.
  assert.deepStrictEqual([(await call(onRequestPatch, me, 'PATCH', { ageBand: null }))[0], spent()], [200, 0]);
  assert.deepStrictEqual([(await call(onRequestPatch, me, 'PATCH', { ageBand: '30-49' }))[1].ageBand, spent()], ['30-49', 1]);
  const [, { group }] = await call(create, me, 'POST', { name: 'Prova' });
  assert.strictEqual((await call(newCode, me, 'POST', null, group.id))[0], 200);
  assert.strictEqual((await call(onRequestPatch, me, 'PATCH', { rename: true }))[0], 200);
  while (spent() < PLAYER_DAY_LIMITS.account) assert.strictEqual((await call(onRequestPatch, me, 'PATCH', { rename: true }))[0], 200);
  const [, theirs] = await call(create, friend, 'POST', { name: 'Altro' });
  const refused = [
    await call(onRequestPatch, me, 'PATCH', { rename: true }),
    await call(newCode, me, 'POST', null, group.id),
    await call(create, me, 'POST', { name: 'Ancora' }),
    await call(join, me, 'POST', { code: theirs.group.code }),
  ];
  assert.deepStrictEqual(refused.map(([s, b]) => [s, b.error]), Array(4).fill([429, 'day_limit']));
  assert.strictEqual((await call(leave, me, 'DELETE', null, group.id))[0], 200);
  // The next day it works again; the counts of the day before go at night, a player's own with the player.
  clock += DAY;
  assert.strictEqual((await call(join, me, 'POST', { code: theirs.group.code }))[0], 200);
  await env.DB.batch(sudokuCleanup(env.DB, clock));
  assert.deepStrictEqual(env.DB.q('SELECT day, n FROM player_limits').map((r) => ({ ...r })), [{ day: '2026-12-23', n: 1 }]);
  await call(leaveBoard, me, 'DELETE');
  assert.strictEqual(env.DB.q('SELECT COUNT(*) AS n FROM player_limits')[0].n, 0);
});

test('group joined twice at once: no error, one member', async () => {
  const { onRequestPost: create } = await import('../functions/api/groups/index.ts');
  const { onRequestPost: join } = await import('../functions/api/groups/join.ts');
  const env = { DB: newDb() };
  const [owner, friend] = [await person(env.DB), await person(env.DB)];
  const { group } = await (await create({ request: request('POST', '/api/groups', owner, { name: 'Prova' }), env })).json();
  // Both requests have looked for the member before either writes it.
  const slow = (st, sql) => ({ ...st, bind: (...a) => slow(st.bind(...a), sql), run: async () => (await new Promise((r) => setTimeout(r, sql.includes('INTO group_members') ? 50 : 0)), st.run()) });
  const both = { DB: { ...env.DB, prepare: (sql) => slow(env.DB.prepare(sql), sql) } };
  const once = async () => {
    const res = await join({ request: request('POST', '/api/groups/join', friend, { code: group.code }), env: both });
    return [res.status, (await res.json()).group.members];
  };
  assert.deepStrictEqual(await Promise.all([once(), once()]), [[200, 2], [200, 2]]);
  assert.strictEqual(env.DB.q('SELECT COUNT(*) AS n FROM group_members')[0].n, 2);
});

test('push: 20:00 stays 20:00 when the clocks change', async () => {
  const p = await pushServer();
  p.subscribe(20, 0);
  p.db.q("UPDATE push_subs SET zone = 'Europe/Rome'");
  const rome = [];
  globalThis.fetch = async () => (rome.push(new RealDate(clock).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).slice(5, 16)), new Response(null, { status: 201 }));
  for (const from of [RealDate.UTC(2027, 2, 26, 11), RealDate.UTC(2027, 9, 29, 11)]) await p.run(from, from + 4 * DAY);
  assert.deepStrictEqual(rome, ['03-26', '03-27', '03-28', '03-29', '10-29', '10-30', '10-31', '11-01'].map((d) => `${d} 20:00`));
});

test('push: the time zone is kept with the reminder, only if it is a real one', async () => {
  const { onRequestPost } = await import('../functions/api/push.ts');
  const env = { DB: newDb() };
  const send = async (zone, ids = {}) => {
    const body = { endpoint: 'https://fcm.googleapis.com/fcm/send/me', keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) }, minute: 1140, days: 127, tz: 60, zone, lang: 'it', daily: true, duels: true, ...ids };
    const res = await onRequestPost({ request: request('POST', '/api/push', null, body), env });
    return [await res.json(), env.DB.q('SELECT zone FROM push_subs')[0].zone];
  };
  const [ids, first] = await send('Europe/Rome');
  assert.strictEqual(first, 'Europe/Rome');
  assert.strictEqual((await send('Asia/Tokyo', ids))[1], 'Asia/Tokyo');
  for (const bad of [undefined, 7, 'Nowhere/Land', 'x'.repeat(200)]) assert.strictEqual((await send(bad, ids))[1], null);
});

test('push: a reminder for the daily challenge, from the day after it is turned on', async () => {
  const { onRequestPost } = await import('../functions/api/push.ts');
  const p = await pushServer();
  const env = { DB: p.db };
  p.subscribe(9, 0);
  const keys = p.db.q('SELECT p256dh, auth FROM push_subs')[0];
  p.db.q('DELETE FROM push_subs');
  clock = RealDate.UTC(2026, 11, 23, 17, 40); // 18:40 in Italy
  const send = async (more) => {
    const body = { endpoint: 'https://fcm.googleapis.com/fcm/send/me', keys, minute: 17 * 60 + 30, days: 127, tz: 60, lang: 'it', duels: true, ...more };
    return (await onRequestPost({ request: request('POST', '/api/push', null, body), env })).json();
  };
  const ids = await send({ daily: 'mind', tomorrow: true });
  assert.deepStrictEqual({ ...p.db.q('SELECT daily, last_sent FROM push_subs')[0] }, { daily: 2, last_sent: '2026-12-23' });
  await p.run(clock, clock + 2 * DAY);
  assert.deepStrictEqual(p.sent, ['2026-12-24T18:30', '2026-12-25T18:30']);
  // Another choice keeps what was already sent; the choices of the versions before are read as they were.
  await send({ daily: true, ...ids });
  assert.deepStrictEqual({ ...p.db.q('SELECT daily, last_sent FROM push_subs')[0] }, { daily: 1, last_sent: '2026-12-25' });
  await send({ daily: false, ...ids });
  assert.strictEqual(p.db.q('SELECT daily FROM push_subs')[0].daily, 0);
  const { pushText } = await import('../server/pushTexts.ts');
  assert.strictEqual(pushText('it', 'mind').title, 'La sfida del giorno è pronta');
  assert.notStrictEqual(pushText('zh-TW', 'mind').title, pushText('zh', 'mind').title);
});

test('push: saves are limited per network by the hour and the day, and in all; a refusal writes nothing', async () => {
  const { onRequestPost, onRequestDelete } = await import('../functions/api/push.ts');
  const { PUSH_HOUR_LIMIT, PUSH_DAY_LIMIT, PUSH_TOTAL_LIMIT } = await import('../server/push.ts');
  const { sudokuCleanup } = await import('../server/sudoku.ts');
  const env = { DB: newDb() };
  const start = RealDate.UTC(2026, 11, 22, 9);
  clock = start;
  let k = 0;
  const from = (ip, method, body) => {
    const r = request(method, '/api/push', null, body);
    r.headers.set('CF-Connecting-IP', ip);
    return { request: r, env };
  };
  const save = (ip, extra = {}) =>
    onRequestPost(from(ip, 'POST', { endpoint: `https://fcm.googleapis.com/fcm/send/${k++}`, keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) }, minute: 600, days: 127, tz: 60, lang: 'it', ...extra }));
  const count = (sql) => env.DB.q(sql)[0].n;
  const rows = () => count('SELECT COUNT(*) AS n FROM push_subs');
  const total = () => count("SELECT n FROM push_limits WHERE net = '*'");

  // An invalid request is refused before it counts.
  assert.strictEqual((await save('203.0.113.1', { days: 0 })).status, 400);
  assert.strictEqual(count('SELECT COUNT(*) AS n FROM push_limits'), 0);

  const first = await (await save('203.0.113.1')).json();
  for (let i = 1; i < PUSH_HOUR_LIMIT; i++) assert.strictEqual((await save('203.0.113.1')).status, 201);
  const refused = await save('203.0.113.1');
  assert.strictEqual(refused.status, 429);
  assert.ok(refused.headers.get('Retry-After'));
  // Changing one's own reminder is a write too: same limit. Turning it off always works.
  assert.strictEqual((await save('203.0.113.1', first)).status, 429);
  assert.deepStrictEqual([rows(), total()], [PUSH_HOUR_LIMIT, PUSH_HOUR_LIMIT]);
  assert.strictEqual((await onRequestDelete(from('203.0.113.1', 'DELETE', first))).status, 200);
  // Another network is not affected; an IPv6 /64 counts as one.
  assert.strictEqual((await save('203.0.113.2')).status, 201);
  for (let i = 0; i < PUSH_HOUR_LIMIT; i++) assert.strictEqual((await save(`2001:db8:1:2::${i + 1}`)).status, 201);
  assert.strictEqual((await save('2001:db8:1:2:ffff::1')).status, 429);

  // The next hours open again, up to the day's limit; the next day starts from zero.
  let ok = PUSH_HOUR_LIMIT;
  for (let h = 1; h <= 5; h++) {
    clock = start + h * 3_600_000;
    for (let i = 0; i < PUSH_HOUR_LIMIT; i++) if ((await save('203.0.113.1')).status === 201) ok++;
  }
  assert.strictEqual(ok, PUSH_DAY_LIMIT);
  clock = start + 24 * 3_600_000;
  assert.strictEqual((await save('203.0.113.1')).status, 201);

  // Everyone together: past the total nothing more is saved, from any network.
  env.DB.q("UPDATE push_limits SET n = ? WHERE net = '*' AND day = '2026-12-23'", PUSH_TOTAL_LIMIT - 1);
  assert.strictEqual((await save('198.51.100.1')).status, 201);
  const before = rows();
  assert.strictEqual((await save('198.51.100.2')).status, 503);
  assert.strictEqual(rows(), before);

  // No address is stored, and the counts go once their day is over.
  assert.ok(env.DB.q('SELECT net FROM push_limits').every((r) => r.net === '*' || /^[0-9a-f]{32}$/.test(r.net)));
  await env.DB.batch(sudokuCleanup(env.DB, clock));
  assert.deepStrictEqual(env.DB.q('SELECT DISTINCT day FROM push_limits').map((r) => r.day), ['2026-12-23']);
});

test('team match: the last two finishing at once close it, counted once', async () => {
  const { onRequestPost: create } = await import('../functions/api/duels/index.ts');
  const { onRequestPost: start } = await import('../functions/api/duels/[code]/start.ts');
  const { onRequestPost: finish } = await import('../functions/api/duels/[code]/finish.ts');
  const env = { DB: newDb() };
  clock = RealDate.UTC(2026, 11, 22, 9);
  const [a, b, c, d] = [await person(env.DB), await person(env.DB), await person(env.DB), await person(env.DB)];
  const call = async (run, who, body, code) => {
    const res = await run({ request: request('POST', '/api/duels', who, body), env, params: { code }, waitUntil() {} });
    return res.json();
  };
  const results = [{ m: 'trials', ok: 10, n: 16, ms: 600, marks: Array.from({ length: 16 }, (_, i) => (i < 10 ? 1 : 0)) }];
  const { code } = await call(create, a, { kind: 'team', games: [{ ex: 'rotate', level: 3 }], seats: 2, lang: 'it' });
  clock += 60_000;
  await call(finish, a, { results }, code);
  for (const [who, team] of [[b, 'a'], [c, 'b'], [d, 'b']]) await call(start, who, { lang: 'it', team }, code);
  clock += 60_000;
  assert.strictEqual((await call(finish, b, { results }, code)).status, 'waiting');
  assert.strictEqual(env.DB.q('SELECT closed FROM duels')[0].closed, null, 'still open with two seats to play');
  await Promise.all([call(finish, c, { results }, code), call(finish, d, { results }, code)]);
  assert.strictEqual(env.DB.q('SELECT closed FROM duels')[0].closed, clock, 'closed');
  assert.strictEqual(env.DB.q("SELECT n FROM duel_stats WHERE kind = 'team' AND metric = 'done'")[0]?.n, 1);
});

// ---------- run ----------

test('delete: the rematches sent to a player who leaves go too, with their id and nickname', async () => {
  const { deletePlayer } = await import('../server/board.ts');
  const db = newDb();
  for (const id of ['me', 'rival', 'other']) db.q("INSERT INTO players (id, secret_hash, name_code, created, last_seen) VALUES (?, 'h', 1, 0, 0)", id);
  for (const [id, target] of [['d1', 'me'], ['d2', 'other']]) {
    db.q("INSERT INTO duels (id, code, kind, games, seed, created, expires, target, target_name) VALUES (?, ?, 'duel', '[]', 's', 0, 1, ?, 1)", id, id, target);
    db.q("INSERT INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, 'a', 'rival', 1, 0)", id);
  }
  await db.batch(deletePlayer(db, 'me'));
  assert.deepStrictEqual(db.q('SELECT id FROM duels').map((d) => d.id), ['d2']);
  assert.deepStrictEqual(db.q('SELECT duel_id FROM duel_players').map((d) => d.duel_id), ['d2']);
});

test('cleanup: a failure in the first part does not stop the second, and the run still fails', async () => {
  const { default: worker } = await import('../cleanup/index.ts');
  const db = newDb();
  console.error = () => {};
  db.q("INSERT INTO player_limits (day, player_id, kind, n) VALUES ('2020-01-01', 'p', 'submit', 1)");
  let batches = 0;
  const broken = { ...db, batch: async (list) => (batches++ ? db.batch(list) : Promise.reject(new Error('D1 down'))) };
  const log = console.log;
  console.log = () => {};
  try {
    await assert.rejects(worker.scheduled({ cron: '0 3 * * *' }, { DB: broken }), /D1 down/);
  } finally {
    console.log = log;
  }
  assert.strictEqual(db.q('SELECT * FROM player_limits').length, 0, 'the second part ran');
});

test('errors: the text of a 500 is kept, with nothing about who was asking', async () => {
  const { onRequest } = await import('../functions/api/_middleware.ts');
  const { ERROR_DAY_LIMIT, ROUTE_NAMES, errorText, recordError } = await import('../server/apiErrors.ts');
  const { sudokuCleanup } = await import('../server/sudoku.ts');
  console.error = () => {};
  const db = newDb();
  clock = RealDate.UTC(2026, 11, 24, 17, 1);
  const ask = async (path, next, DB = db) => {
    const later = [];
    const res = await onRequest({ request: new Request(`https://x${path}`, { method: 'POST' }), env: { DB }, next, waitUntil: (p) => later.push(p) });
    await Promise.all(later);
    return res;
  };
  const rows = () => db.q('SELECT day, method, route, message FROM api_errors ORDER BY message').map((r) => ({ ...r }));

  const good = Response.json({ ok: 1 });
  assert.strictEqual(await ask('/api/stats', async () => good), good, 'a good answer passes untouched');
  assert.strictEqual((await ask('/api/push', async () => Response.json({ error: 'busy' }, { status: 503 }))).status, 503);
  assert.strictEqual(rows().length, 0);

  const res = await ask('/api/duels/K7P2QX8M/finish?secret=abc', async () => {
    throw new Error('D1_ERROR: Network connection lost.');
  });
  assert.strictEqual(res.status, 500);
  assert.deepStrictEqual(await res.json(), { error: 'server_error' });
  const own = await ask('/api/duels', async () => Response.json({ error: 'code_generation_failed' }, { status: 500 }));
  assert.deepStrictEqual(await own.json(), { error: 'code_generation_failed' });
  assert.deepStrictEqual(rows(), [
    { day: '2026-12-24', method: 'POST', route: '/api/duels/*/finish', message: 'Error: D1_ERROR: Network connection lost.' },
    { day: '2026-12-24', method: 'POST', route: '/api/duels', message: 'error:code_generation_failed' },
  ]);

  assert.strictEqual(errorText(new Error('bad "mario@example.com" for 0f8fad5b-d9cb-469f-a165-70867728950e', { cause: new Error('why') })), 'Error: bad "…" for # (cause: Error: why)');
  assert.ok(errorText(new Error('x '.repeat(5000))).length <= 300);

  // The database out of reach for the first two tries: written once at the third.
  let calls = 0;
  const shaky = { prepare: (sql) => (++calls <= 2 ? (() => { throw new Error('down'); })() : db.prepare(sql)) };
  await recordError(shaky, new Request('https://x/api/submit'), new Error('zz'), clock, [0, 1, 1, 1]);
  assert.strictEqual(calls, 3);
  assert.strictEqual(rows().filter((r) => r.message === 'Error: zz').length, 1);

  for (let i = 0; i < ERROR_DAY_LIMIT + 5; i++) await recordError(db, new Request('https://x/api/me'), 'loop', clock);
  assert.strictEqual(rows().length, ERROR_DAY_LIMIT);

  await db.batch(sudokuCleanup(db, clock + 30 * DAY));
  assert.strictEqual(rows().length, ERROR_DAY_LIMIT);
  await db.batch(sudokuCleanup(db, clock + 31 * DAY));
  assert.strictEqual(rows().length, 0);

  // Every name of a route is known, or it would be written as '*'.
  const names = readdirSync(new URL('../functions/api/', import.meta.url), { recursive: true }).flatMap((f) => f.replace(/\.ts$/, '').split(/[\\/]/));
  for (const n of names) if (!/^\[|^_|^index$/.test(n)) assert.ok(ROUTE_NAMES.has(n), n);
});

test('reminders: a push service has ten seconds, and its unread answer is closed', async () => {
  const p = await pushServer();
  p.subscribe(20, 0, 127);
  let closed = false;
  let signal;
  globalThis.fetch = async (_url, init) => {
    signal = init.signal;
    return new Response(new ReadableStream({ cancel: () => void (closed = true) }), { status: 201 });
  };
  const monday = RealDate.UTC(2026, 11, 21, 18, 30);
  await p.run(monday, monday + HOUR);
  assert.ok(signal instanceof AbortSignal);
  assert.ok(closed);
  assert.strictEqual(p.db.q('SELECT fails FROM push_subs')[0].fails, 0);
});

test('IndexNow: only the pages whose content has changed are reported', async () => {
  const { changes, fileOf, fingerprint } = await import('./indexnow.mjs');
  assert.deepStrictEqual(['/', '/it/', '/it/games/stroop'].map(fileOf), ['index.html', 'it/index.html', 'it/games/stroop.html']);
  const page = (hash, title) =>
    `<title>${title}</title><script type="module" crossorigin src="/assets/index-${hash}.js"></script><link rel="stylesheet" href="/assets/index-${hash}.css"><img src="/assets/logo-${hash}.png">`;
  assert.strictEqual(fingerprint(page('AbCd1234', 'Sudoku')), fingerprint(page('Zy_x-987', 'Sudoku')));
  assert.notStrictEqual(fingerprint(page('AbCd1234', 'Sudoku')), fingerprint(page('AbCd1234', 'Memory')));
  const data = (n) => `<script type="application/ld+json">{"n":${n}}</script>`;
  assert.notStrictEqual(fingerprint(data(1)), fingerprint(data(2)));
  assert.deepStrictEqual(changes({ '/': 'a', '/old': 'b', '/same': 'c' }, { '/': 'x', '/new': 'd', '/same': 'c' }), ['/', '/new', '/old']);
});

const only = process.argv[2] ?? '';
let failed = 0;
const realError = console.error;
for (const [name, run] of cases.filter(([n]) => n.includes(only))) {
  try {
    await run();
    console.log(`✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}\n${String(e?.message ?? e).split('\n').slice(0, 24).map((l) => `    ${l}`).join('\n')}`);
  } finally {
    clock = null;
    console.error = realError;
  }
}
console.log(failed ? `=== ${failed} REGRESSION TEST(S) FAILED ===` : '=== ALL REGRESSION TESTS PASSED ===');
process.exit(failed ? 1 : 0);
