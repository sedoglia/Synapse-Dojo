// Checks of the API's database reads and protections (functions/api/, server/), with the real handlers on an
// in-memory SQLite database that has all the migrations applied:
//
//   npm run test:api
//
// 1. Leaderboard: ranks, places, neighbours and totals against a brute-force count, on random boards with ties,
//    for every metric, age band, pace and group; and the edge-cache key, which ignores extra parameters.
// 2. Ghosts ready for an open challenge, against a brute-force reading of the table.
// 3. Rivalry by nickname, a refused rematch marked once a day per side, group challenges in order, a player's duels deleted whole, last-seen written once an hour.
// 4. Bodies: size limit without Content-Length, Turnstile hostname, names that only exist on Object.prototype.
// 5. Funnel: each step stops at its own daily cap, and a request past it writes nothing.
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

/** What the edge cache was asked for, to check its keys. */
const cacheKeys = [];
globalThis.caches = {
  default: {
    match: async (req) => {
      cacheKeys.push(req.url);
      return undefined;
    },
    put: async () => {},
  },
};

const { onRequestGet: board } = await import('../functions/api/board.ts');
const { onRequestGet: stats } = await import('../functions/api/stats.ts');
const { onRequestGet: ghosts } = await import('../functions/api/duels/ghosts.ts');
const { onRequestGet: groupChallenges } = await import('../functions/api/groups/[id]/challenges.ts');
const { onRequestGet: me } = await import('../functions/api/me.ts');
const { onRequestPost: funnel } = await import('../functions/api/funnel.ts');
const { FUNNEL_DAY_CAP } = await import('../server/duelStats.ts');
const { isoWeek, readBody, humanCheck, deleteDuelsOf, cleanUp } = await import('../server/board.ts');
const { parseGames, ghostOwner, GHOST_PICK_DAYS, LANG_GAMES } = await import('../server/duels.ts');
const { rivalByName, markBlocked } = await import('../server/rematch.ts');

// ---- A D1 database on node:sqlite, as much of the API as the handlers use ----
const MIGRATIONS = new URL('../migrations/', import.meta.url);
function newDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  const exec = (sql, args) => {
    const st = sqlite.prepare(sql);
    const params = args.map((a) => (typeof a === 'boolean' ? Number(a) : a));
    if (st.columns().length > 0) return { results: st.all(...params), success: true, meta: { changes: 0 } };
    const r = st.run(...params);
    return { results: [], success: true, meta: { changes: Number(r.changes) } };
  };
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => statement(sql, a),
    run: async () => exec(sql, args),
    all: async () => exec(sql, args),
    first: async () => exec(sql, args).results[0] ?? null,
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    batch: async (list) => list.map((s) => exec(s.sql, s.args)),
    q: (sql, ...args) => sqlite.prepare(sql).all(...args),
  };
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
const ctx = (db, url, auth, extra = {}) => ({
  request: new Request(url, { headers: auth ? { Authorization: `Bearer ${auth.id}.${auth.secret}` } : {} }),
  env: { DB: db, TURNSTILE_SECRET: 'test-secret' },
  waitUntil: () => undefined,
  params: {},
  ...extra,
});

// Deterministic randomness, so a failure can be replayed.
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = (xs) => xs[Math.floor(rnd() * xs.length)];

function addPlayer(db, band = null) {
  const id = randomUUID();
  const secret = `secret-${id}`.replace(/[^\w-]/g, '').padEnd(24, 'x');
  db.q('INSERT INTO players (id, secret_hash, name_code, age_band, created, last_seen) VALUES (?, ?, ?, ?, ?, ?)', id, sha(secret), Math.floor(rnd() * 1e9), band, 0, 0);
  return { id, secret, band };
}

// ---- 1. Leaderboard ----
const BANDS = ['u30', '30-49', '50-64', '65-74', '75+'];
const week = isoWeek(new Date());
const COLS = { days: ['points', 'points_at', '_all'], improvement: ['improvement', 'improvement_at', 'flanker'], best: ['best', 'best_at', 'flanker'], duels: ['points', 'points_at', '_duels'] };

let checkedViews = 0;
for (let round = 0; round < 6; round++) {
  const db = newDb();
  const players = Array.from({ length: 20 + Math.floor(rnd() * 120) }, () => addPlayer(db, rnd() < 0.8 ? pick(BANDS) : null));
  const groupId = randomUUID();
  db.q('INSERT INTO friend_groups (id, code, name, owner, created) VALUES (?, ?, ?, ?, ?)', groupId, 'ABCDEFGHJK', 'g', players[0].id, 0);
  for (const p of players) if (rnd() < 0.4) db.q('INSERT INTO group_members (group_id, player_id, joined) VALUES (?, ?, ?)', groupId, p.id, 0);
  // Few distinct values: many ties, broken by the time each was reached (milliseconds, never equal in practice:
  // a row equal on both is left out of the neighbours by the board, before and after this change alike).
  let t = 1_000;
  const stamp = () => (t += 1 + Math.floor(rnd() * 10));
  for (const p of players) {
    for (const ex of ['_all', 'flanker', '_duels']) {
      if (rnd() < 0.15) continue;
      const points = Math.floor(rnd() * 8) * 11;
      const improvement = Math.round((rnd() * 40 - 10) * 3) / 3;
      db.q(
        `INSERT INTO entries (player_id, week, ex, days, points, improvement, best, relaxed, updated, points_at, improvement_at, best_at, day_counts)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id, week, ex, Math.floor(rnd() * 7), points, improvement, Math.floor(rnd() * 6), rnd() < 0.3 ? 1 : 0, 1,
        stamp(), stamp(), stamp(), '[1,2,0,0,3,0,0]',
      );
    }
  }
  const members = new Set(db.q('SELECT player_id FROM group_members WHERE group_id = ?', groupId).map((r) => r.player_id));

  for (const metric of Object.keys(COLS)) {
    const [col, at, ex] = COLS[metric];
    for (const band of [null, pick(BANDS)]) {
      for (const pace of metric === 'best' ? [0, 1] : [0]) {
        for (const group of [null, groupId]) {
          const rows = db
            .q(`SELECT e.player_id, p.name_code, p.age_band, e.${col} AS value, e.${at} AS reached, e.relaxed FROM entries e JOIN players p ON p.id = e.player_id WHERE e.week = ? AND e.ex = ?`, week, ex)
            .filter((r) => (!band || r.age_band === band) && (metric !== 'best' || r.relaxed === pace) && (!group || members.has(r.player_id)));
          // The list's order; rows equal on value and time have no order of their own, so compare those by place only.
          rows.sort((x, y) => y.value - x.value || x.reached - y.reached);
          const rank = (v) => 1 + rows.filter((r) => r.value > v).length;
          const posOf = (r) => 1 + rows.filter((o) => o.value > r.value || (o.value === r.value && o.reached < r.reached)).length;
          const viewers = [null, ...players.filter((p) => !group || members.has(p.id)).slice(0, 25)];
          for (const viewer of viewers) {
            const q = new URLSearchParams({ metric, ...(metric === 'improvement' || metric === 'best' ? { ex: 'flanker' } : {}) });
            if (band) q.set('band', band);
            if (pace) q.set('pace', 'relaxed');
            if (group) q.set('group', group);
            if (group && !viewer) continue;
            const res = await board(ctx(db, `https://synapsedojo.com/api/board?${q}`, viewer));
            assert.strictEqual(res.status, 200, `${metric} ${q}`);
            const got = await res.json();
            assert.strictEqual(got.total, rows.length, `total ${q}`);
            const check = (entry, label) => {
              assert.strictEqual(entry.rank, rank(rows.find((r) => r.name_code === entry.nameCode).value), `${label} rank ${q}`);
              assert.strictEqual(entry.value, Math.round(rows.find((r) => r.name_code === entry.nameCode).value * 10) / 10, `${label} value`);
            };
            got.top.forEach((t, i) => {
              assert.strictEqual(t.pos, i + 1);
              assert.strictEqual(rows[i].value, rows.find((r) => r.name_code === t.nameCode).value, `top order ${q}`);
              check(t, 'top');
            });
            assert.strictEqual(got.top.length, Math.min(3, rows.length));
            const mine = viewer && rows.find((r) => r.player_id === viewer.id);
            if (!mine) {
              assert.strictEqual(got.me, null);
              continue;
            }
            const pos = posOf(mine);
            assert.strictEqual(got.me.pos, pos, `my place ${q}`);
            assert.strictEqual(got.me.me, true);
            check(got.me, 'me');
            for (const [list, dir] of [[got.above, -1], [got.below, 1]]) {
              list.forEach((e, i) => {
                const expectedPos = dir < 0 ? pos - list.length + i : pos + 1 + i;
                assert.strictEqual(e.pos, expectedPos, `neighbour place ${q}`);
                const r = rows.find((o) => o.name_code === e.nameCode);
                const p = posOf(r);
                // A row tied on value and time with the next one has no fixed place among them.
                const tiedWith = rows.filter((o) => o.value === r.value && o.reached === r.reached).length;
                assert.ok(expectedPos >= p && expectedPos < p + tiedWith, `neighbour order ${q}`);
                check(e, 'neighbour');
              });
            }
            const ahead = pos - 1;
            const behind = rows.length - pos;
            assert.strictEqual(got.above.length, Math.min(5, ahead));
            assert.strictEqual(got.below.length, Math.min(5, behind));
            checkedViews++;
          }
        }
      }
    }
  }
}
console.log(`1. Leaderboard: ${checkedViews} views checked against a brute-force count (ties, bands, pace, groups): ok`);

// Small boards, written out by hand: empty, one player, two tied, the viewer last.
{
  const db = newDb();
  const view = async (who, q = 'metric=days') => {
    const res = await board(ctx(db, `https://synapsedojo.com/api/board?${q}`, who));
    const body = await res.json();
    assert.strictEqual(res.status, 200, JSON.stringify(body));
    return body;
  };
  const put = (p, points, at) =>
    db.q(
      "INSERT INTO entries (player_id, week, ex, days, points, updated, points_at, day_counts) VALUES (?, ?, '_all', 1, ?, 1, ?, '[1,0,0,0,0,0,0]')",
      p.id, week, points, at,
    );
  const brief = (r) => r && { rank: r.rank, pos: r.pos, value: r.value, me: !!r.me };
  const shape = (r) => ({ total: r.total, top: r.top.map(brief), me: brief(r.me), above: r.above.map(brief), below: r.below.map(brief) });

  const [p1, p2, p3, p4] = [addPlayer(db), addPlayer(db), addPlayer(db), addPlayer(db)];
  const empty = { total: 0, top: [], me: null, above: [], below: [] };
  assert.deepStrictEqual(shape(await view(null)), empty, 'empty board, anonymous');
  assert.deepStrictEqual(shape(await view(p1)), empty, 'empty board, a member with no results');
  assert.deepStrictEqual(shape(await view(p1, 'metric=best&ex=flanker&pace=relaxed')), empty, 'empty relaxed board');

  put(p1, 30, 100);
  const one = { rank: 1, pos: 1, value: 30, me: true };
  assert.deepStrictEqual(shape(await view(p1)), { total: 1, top: [one], me: one, above: [], below: [] }, 'alone on the board');
  assert.deepStrictEqual(shape(await view(p2)), { total: 1, top: [{ ...one, me: false }], me: null, above: [], below: [] }, 'not on it');

  put(p2, 30, 200); // same points, reached later: same rank, second place
  assert.deepStrictEqual(shape(await view(p2)), {
    total: 2,
    top: [{ rank: 1, pos: 1, value: 30, me: false }, { rank: 1, pos: 2, value: 30, me: true }],
    me: { rank: 1, pos: 2, value: 30, me: true },
    above: [{ rank: 1, pos: 1, value: 30, me: false }],
    below: [],
  }, 'two tied');

  put(p3, 20, 50);
  put(p4, 10, 10);
  const r = shape(await view(p4));
  assert.deepStrictEqual(r.me, { rank: 4, pos: 4, value: 10, me: true }, 'last, below everyone');
  assert.deepStrictEqual(r.above.map((x) => [x.rank, x.pos]), [[1, 1], [1, 2], [3, 3]], 'tied pair shares rank 1, next is 3');
  assert.deepStrictEqual(r.below, []);
  assert.deepStrictEqual(shape(await view(p1)).below.map((x) => [x.rank, x.pos]), [[1, 2], [3, 3], [4, 4]], 'first, above everyone');

  // A result whose player is gone (impossible with D1's foreign keys, simulated here with them off): the nightly
  // cleanup removes it, so the counts that read only `entries` never include it.
  db.sqlite.exec('PRAGMA foreign_keys = OFF');
  db.q("INSERT INTO entries (player_id, week, ex, points, updated, points_at) VALUES ('gone', ?, '_all', 99, 1, 1)", week);
  db.sqlite.exec('PRAGMA foreign_keys = ON');
  assert.strictEqual((await view(p4)).total, 5, 'counted until the cleanup');
  db.q('UPDATE players SET last_seen = ?', Date.now()); // active players: the cleanup must keep them
  const removed = await cleanUp(db);
  assert.strictEqual(db.q("SELECT COUNT(*) AS n FROM entries WHERE player_id = 'gone'")[0].n, 0, 'orphan result deleted');
  assert.ok(removed.entries >= 1);
  assert.deepStrictEqual(shape(await view(p4)).me, { rank: 4, pos: 4, value: 10, me: true }, 'ranks as before the orphan');
  assert.strictEqual((await view(p4)).total, 4);
  assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM entries')[0].n, 4, 'the real results stay');
  console.log('   small boards (empty, one, two tied, viewer first and last) and results without a player: ok');
}

{
  const db = newDb();
  cacheKeys.length = 0;
  await board(ctx(db, 'https://synapsedojo.com/api/board?metric=days&x=1'));
  await board(ctx(db, 'https://synapsedojo.com/api/board?zz=9&metric=days'));
  await stats(ctx(db, `https://synapsedojo.com/api/stats?date=${new Date().toISOString().slice(0, 10)}&bust=${Math.random()}`));
  await stats(ctx(db, `https://synapsedojo.com/api/stats?date=${new Date().toISOString().slice(0, 10)}`));
  assert.strictEqual(cacheKeys[0], cacheKeys[1], 'extra parameters must not change the board cache key');
  assert.ok(!cacheKeys[0].includes('x=1') && !cacheKeys[1].includes('zz'));
  assert.strictEqual(cacheKeys[2], cacheKeys[3], 'extra parameters must not change the stats cache key');
  assert.strictEqual((await board(ctx(db, 'https://synapsedojo.com/api/board?metric=toString'))).status, 400);
  assert.strictEqual((await board(ctx(db, 'https://synapsedojo.com/api/board?metric=constructor'))).status, 400);
  console.log('   cache keys ignore extra parameters; metric=toString refused: ok');
}

// ---- 2. Ghosts ready for an open challenge ----
{
  const db = newDb();
  const env = { DB: db, TURNSTILE_SECRET: 'test-secret' };
  const now = Date.now();
  const someone = addPlayer(db);
  const myOwner = await ghostOwner(env, someone.id);
  const owners = [myOwner, 'o1', 'o2', 'o3'];
  const games = ['flanker', 'rotate', 'anagrams', 'vault', 'math'];
  const seeds = Array.from({ length: 30 }, (_, i) => `seed${i}`);
  const used = new Set();
  for (let i = 0; i < 400; i++) {
    const owner = pick(owners);
    const s = pick(seeds);
    if (used.has(`${owner}|${s}`)) continue;
    used.add(`${owner}|${s}`);
    const ex = pick(games);
    db.q(
      'INSERT INTO duel_ghosts (id, ex, level, seed, lang, owner, name_code, results, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      randomUUID(), ex, 1 + Math.floor(rnd() * 4), s, LANG_GAMES.includes(ex) ? pick(['it', 'en']) : null, owner, 1,
      rnd() < 0.8 ? '{}' : null, now - Math.floor(rnd() * 35) * 86_400_000,
    );
  }
  const all = db.q('SELECT * FROM duel_ghosts');
  for (let t = 0; t < 60; t++) {
    const asked = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => `${pick(games)}.${1 + Math.floor(rnd() * 4)}`))];
    const lang = pick(['it', 'en', null]);
    const who = pick([someone, null]);
    const owner = who ? myOwner : '';
    const seen = new Set(all.filter((g) => g.owner === owner).map((g) => g.seed));
    const expected = new Set(
      all
        .filter((g) => g.created > now - GHOST_PICK_DAYS * 86_400_000 && g.results !== null && g.owner !== owner && !seen.has(g.seed))
        .filter((g) => !LANG_GAMES.includes(g.ex) || g.lang === lang)
        .filter((g) => asked.includes(`${g.ex}.${g.level}`))
        .map((g) => g.ex),
    );
    const url = `https://synapsedojo.com/api/duels/ghosts?games=${asked.join(',')}${lang ? `&lang=${lang}` : ''}`;
    const got = (await (await ghosts(ctx(db, url, who))).json()).games;
    assert.deepStrictEqual(new Set(got), expected, url);
    assert.strictEqual(got.length, expected.size, 'no game twice');
  }
  const res = await (await ghosts(ctx(db, 'https://synapsedojo.com/api/duels/ghosts?games=toString.1,constructor.2'))).json();
  assert.deepStrictEqual(res.games, []);
  console.log('2. Ghosts: 60 random requests against a brute-force reading, members and anonymous, by language: ok');
}

// ---- 3. Rivalries, group challenges, deleting a player's duels, last seen ----
{
  const db = newDb();
  const env = { DB: db, TURNSTILE_SECRET: 'test-secret' };
  const a = addPlayer(db);
  const b = addPlayer(db);
  const c = addPlayer(db);
  const guest = randomUUID();
  db.q('INSERT INTO duel_guests (id, secret_hash, name_code, created, last_seen) VALUES (?, ?, ?, ?, ?)', guest, 'x', 777, 0, 0);
  const nameOf = (id) => db.q('SELECT name_code FROM players WHERE id = ?', id)[0].name_code;
  const hist = JSON.stringify([{ r: 1, c: 0, t: 1 }, { r: -1, c: 1, t: 2 }]);
  const rival = (x, y) => (x < y ? [x, y] : [y, x]);
  db.q('INSERT INTO rivalries (a_id, b_id, history, updated) VALUES (?, ?, ?, ?)', ...rival(a.id, b.id), hist, 1);
  db.q('INSERT INTO rivalries (a_id, b_id, history, updated, muted_a, muted_b) VALUES (?, ?, ?, ?, ?, ?)', ...rival(a.id, guest), hist, 1, 1, 0);
  assert.strictEqual((await rivalByName(env, a.id, nameOf(b.id))).other, b.id);
  assert.strictEqual((await rivalByName(env, b.id, nameOf(a.id))).other, a.id);
  const g = await rivalByName(env, a.id, 777);
  assert.strictEqual(g.other, guest);
  assert.strictEqual(g.mutedByMe, a.id < guest);
  assert.strictEqual(await rivalByName(env, a.id, nameOf(c.id)), null, 'no rivalry with c');
  assert.strictEqual(await rivalByName(env, c.id, nameOf(a.id)), null);
  // A refused rematch writes once a day per player and rivalry, never again until the next day.
  const day1 = Date.parse('2026-12-11T10:00:00Z');
  assert.strictEqual(await markBlocked(env, a.id, b.id, day1), true, 'first refusal of the day');
  assert.strictEqual(await markBlocked(env, a.id, b.id, day1 + 3_600_000), false, 'asked again the same day: no write');
  assert.strictEqual(await markBlocked(env, b.id, a.id, day1), true, 'the other side counts on its own');
  assert.strictEqual(await markBlocked(env, a.id, b.id, day1 + 86_400_000), true, 'the next day');
  assert.strictEqual(await markBlocked(env, a.id, c.id, day1), false, 'no rivalry, nothing written');

  // Group challenges: newest first, the ones whose creator has not played hidden from others.
  const groupId = randomUUID();
  db.q('INSERT INTO friend_groups (id, code, name, owner, created) VALUES (?, ?, ?, ?, ?)', groupId, 'ABCDEFGHJM', 'g', a.id, 0);
  db.q('INSERT INTO group_members (group_id, player_id, joined) VALUES (?, ?, ?), (?, ?, ?)', groupId, a.id, 0, groupId, b.id, 0);
  const now = Date.now();
  const codes = ['AAAAAAA2', 'AAAAAAA3', 'AAAAAAA4'];
  codes.forEach((code, i) => {
    const id = `d${i}`;
    db.q("INSERT INTO duels (id, code, kind, games, seed, created, expires, seats, grp) VALUES (?, ?, 'team', ?, 's', ?, ?, 2, ?)", id, code, '[{"ex":"flanker","level":3}]', now - i * 1000, now + 3_600_000, groupId);
    db.q("INSERT INTO duel_players (duel_id, role, player_id, name_code, started, finished) VALUES (?, 'a1', ?, 1, ?, ?)", id, a.id, now, i === 1 ? null : now);
  });
  const listFor = async (who) => (await (await groupChallenges(ctx(db, 'https://synapsedojo.com/x', who, { params: { id: groupId } }))).json()).challenges.map((x) => x.code);
  assert.deepStrictEqual(await listFor(a), codes, 'the creator sees all, newest first');
  assert.deepStrictEqual(await listFor(b), [codes[0], codes[2]], 'others do not see one not played yet');

  // Deleting a player's duels removes every seat of those duels, and nothing else.
  db.q("INSERT INTO duels (id, code, kind, games, seed, created, expires) VALUES ('other', 'BBBBBBB2', 'duel', '[]', 's', 0, 0)");
  db.q("INSERT INTO duel_players (duel_id, role, player_id, name_code, started) VALUES ('other', 'a', ?, 1, 0), ('d0', 'b1', ?, 1, 0)", c.id, b.id);
  await db.batch(deleteDuelsOf(db, a.id));
  assert.deepStrictEqual(db.q('SELECT id FROM duels').map((r) => r.id), ['other']);
  assert.deepStrictEqual(db.q('SELECT duel_id, player_id FROM duel_players').map((r) => [r.duel_id, r.player_id]), [['other', c.id]]);
  assert.strictEqual(db.q('SELECT COUNT(*) AS n FROM rivalries WHERE a_id = ? OR b_id = ?', a.id, a.id)[0].n, 0);

  // Last seen: any request a member or a guest signs counts as use (the cleanup deletes them after weeks without it):
  // the leaderboard, a group, the challenges. Written when older than an hour, never more often, never on a bad secret.
  const gSecret = 'guest-secret-0123456789abcdef';
  const g2 = { id: randomUUID(), secret: gSecret };
  db.q('INSERT INTO duel_guests (id, secret_hash, name_code, created, last_seen) VALUES (?, ?, ?, ?, ?)', g2.id, sha(gSecret), 778, 0, 0);
  const lastSeen = (table, id) => db.q(`SELECT last_seen FROM ${table} WHERE id = ?`, id)[0].last_seen;
  const requests = [
    ['players', b, () => board(ctx(db, 'https://synapsedojo.com/api/board?metric=days', b))],
    ['players', b, () => groupChallenges(ctx(db, 'https://synapsedojo.com/x', b, { params: { id: groupId } }))],
    ['players', b, () => ghosts(ctx(db, 'https://synapsedojo.com/api/duels/ghosts?games=flanker.3', b))],
    ['players', b, () => me(ctx(db, 'https://synapsedojo.com/api/me', b))],
    ['duel_guests', g2, () => ghosts(ctx(db, 'https://synapsedojo.com/api/duels/ghosts?games=flanker.3', g2))],
  ];
  for (const [table, who, send] of requests) {
    const now = Date.now();
    db.q(`UPDATE ${table} SET last_seen = ? WHERE id = ?`, now - 2 * 3_600_000, who.id);
    await send();
    assert.ok(lastSeen(table, who.id) >= now, `${table}: a read marks them seen`);
    db.q(`UPDATE ${table} SET last_seen = ? WHERE id = ?`, now - 30 * 60_000, who.id);
    await send();
    assert.strictEqual(lastSeen(table, who.id), now - 30 * 60_000, `${table}: not again within the hour`);
  }
  for (const [table, who] of [['players', b], ['duel_guests', g2]]) {
    db.q(`UPDATE ${table} SET last_seen = 5 WHERE id = ?`, who.id);
    await ghosts(ctx(db, 'https://synapsedojo.com/api/duels/ghosts?games=flanker.3', { id: who.id, secret: 'wrong-secret-0123456789' }));
    await board(ctx(db, 'https://synapsedojo.com/api/board?metric=days', { id: who.id, secret: 'wrong-secret-0123456789' }));
    assert.strictEqual(lastSeen(table, who.id), 5, `${table}: a wrong secret marks nothing`);
  }

  console.log('3. Rivalry by nickname, group challenges, duels deleted whole, any signed request marks seen, once an hour: ok');
}

// ---- 4. Bodies, Turnstile, prototype names ----
{
  const chunked = (text, chunk = 1000) =>
    new Request('https://synapsedojo.com/api/x', {
      method: 'POST',
      duplex: 'half',
      body: new ReadableStream({
        start(c) {
          const bytes = new TextEncoder().encode(text);
          for (let i = 0; i < bytes.length; i += chunk) c.enqueue(bytes.slice(i, i + chunk));
          c.close();
        },
      }),
    });
  assert.deepStrictEqual(await readBody(chunked(JSON.stringify({ a: 'è€😀', b: 1 }), 3)), { a: 'è€😀', b: 1 }, 'multi-byte characters split across chunks');
  assert.strictEqual(await readBody(chunked(JSON.stringify({ a: 'x'.repeat(9000) }))), null, 'over the limit without Content-Length');
  assert.strictEqual(await readBody(chunked(JSON.stringify({ a: 'x'.repeat(100) })), 50), null);
  assert.strictEqual(await readBody(new Request('https://synapsedojo.com/api/x', { method: 'POST', body: '[1]' })), null, 'not an object');
  assert.strictEqual(await readBody(new Request('https://synapsedojo.com/api/x', { method: 'POST' })), null, 'no body');

  const realFetch = globalThis.fetch;
  const verify = async (answer, secret = 'real-secret', host = 'synapsedojo.com') => {
    globalThis.fetch = async () => new Response(JSON.stringify(answer));
    try {
      return await humanCheck(new Request(`https://${host}/api/join`), { TURNSTILE_SECRET: secret }, 'token');
    } finally {
      globalThis.fetch = realFetch;
    }
  };
  assert.strictEqual(await verify({ success: true, hostname: 'synapsedojo.com' }), true);
  assert.strictEqual(await verify({ success: true, hostname: 'evil.example' }), false, 'solved on another site');
  assert.strictEqual(await verify({ success: true }), false, 'no hostname');
  assert.strictEqual(await verify({ success: false, hostname: 'synapsedojo.com' }), false);
  assert.strictEqual(await verify({ success: true, hostname: 'example.com' }, '1x0000000000000000000000000000000AA'), true, 'test key');
  assert.strictEqual(await verify({ success: true, hostname: 'x.pages.dev' }, 'real-secret', 'x.pages.dev'), true, 'preview deployment');

  for (const ex of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    assert.strictEqual(parseGames('duel', [{ ex, level: 3 }]), null, ex);
  }
  assert.deepStrictEqual(parseGames('duel', [{ ex: 'flanker', level: 3 }]), [{ ex: 'flanker', level: 3 }]);
  console.log('4. Bodies without Content-Length, Turnstile hostname, names from Object.prototype refused: ok');
}

// ---- 5. Funnel caps ----
{
  const db = newDb();
  const post = (step) =>
    funnel({ ...ctx(db, 'https://synapsedojo.com/api/funnel'), request: new Request('https://synapsedojo.com/api/funnel', { method: 'POST', body: JSON.stringify({ step }) }) });
  const today = new Date().toISOString().slice(0, 10);
  const count = (step) => db.q("SELECT n FROM duel_stats WHERE kind = 'page' AND metric = ?", step)[0]?.n ?? 0;
  assert.deepStrictEqual(FUNNEL_DAY_CAP, { arrived: 10_000, started: 2_000, done: 2_000 });
  for (const step of ['arrived', 'started', 'done']) {
    assert.strictEqual((await post(step)).status, 204);
    assert.strictEqual(count(step), 1, step);
    db.q("UPDATE duel_stats SET n = ? WHERE kind = 'page' AND metric = ? AND day = ?", FUNNEL_DAY_CAP[step] - 1, step, today);
    await post(step);
    assert.strictEqual(count(step), FUNNEL_DAY_CAP[step], `${step} reaches its cap`);
    const before = db.sqlite.prepare('SELECT total_changes() AS c').get().c;
    assert.strictEqual((await post(step)).status, 204);
    assert.strictEqual(count(step), FUNNEL_DAY_CAP[step], `${step} stays at its cap`);
    assert.strictEqual(db.sqlite.prepare('SELECT total_changes() AS c').get().c, before, `${step} past the cap writes nothing`);
  }
  assert.strictEqual((await post('toString')).status, 400);
  console.log('5. Funnel: 10,000 arrivals, 2,000 starts and ends a day, nothing written past the cap: ok');
}

console.log('=== ALL API QUERY AND PROTECTION TESTS PASSED ===');
