// End-to-end checks of the «Challenges» leaderboard and the private rivalries (server/duelPoints.ts), against a local
// server with migrations applied:
//
//   npx wrangler d1 migrations apply synapse-board --local
//   npm run build && npx wrangler pages dev dist --port 8788
//   node scripts/test-duel-points.mjs [http://localhost:8788]
//
// It empties the duel tables, the rivalries and the challenge points of the LOCAL database first. It waits a few
// seconds per finished game, because the server refuses results sent faster than a game lasts (about two minutes).
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] ?? 'http://localhost:8788';
const GAME_MS = 8_200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TMP = mkdtempSync(join(tmpdir(), 'duel-points-'));
/** Runs SQL on the local database (through a file: on Windows the shell would split a command at its spaces). */
function sql(command) {
  const file = join(TMP, 'q.sql');
  writeFileSync(file, command);
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'synapse-board', '--local', '--json', '--file', file], {
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  return JSON.parse(out)[0].results;
}

async function api(method, path, who, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (who) headers.Authorization = `Bearer ${who.id}.${who.secret}`;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const member = async () => (await api('POST', '/api/join', null, {})).data;
const guest = async () => (await api('POST', '/api/duels/guest', null, {})).data;
const trials = (ok, n = 16, ms = 600) => ({ m: 'trials', ok, n, ms, marks: Array.from({ length: n }, (_, i) => (i < ok ? 1 : 0)) });

/** A whole duel between `a` (challenger) and `b`: one game each per entry of `games`, with the right answers given. */
async function duel(kind, a, b, games, okA, okB) {
  const created = await api('POST', '/api/duels', a, { kind, games: games.map((ex) => ({ ex, level: 3 })), lang: 'it' });
  assert.strictEqual(created.status, 201, JSON.stringify(created.data));
  const { code } = created.data;
  await sleep(GAME_MS * games.length);
  let r = await api('POST', `/api/duels/${code}/finish`, a, { results: okA.map((ok) => trials(ok)) });
  assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  r = await api('POST', `/api/duels/${code}/start`, b, { lang: 'it' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  await sleep(GAME_MS * games.length);
  r = await api('POST', `/api/duels/${code}/finish`, b, { results: okB.map((ok) => trials(ok)) });
  assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  assert.strictEqual(r.data.status, 'done');
  return code;
}

const points = async (who) => {
  const r = await api('GET', '/api/board?metric=duels', who);
  assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  return r.data.me?.value ?? 0;
};
const rivals = async (who) => {
  const r = await api('GET', '/api/duels/rivals', who);
  assert.strictEqual(r.status, 200, JSON.stringify(r.data));
  return r.data.rivals;
};

console.log(`=== CHALLENGE POINTS AND RIVALRIES against ${BASE} ===`);
sql("DELETE FROM rivalries; DELETE FROM duel_players; DELETE FROM duels; DELETE FROM duel_ghosts; DELETE FROM entries WHERE ex = '_duels';");
const [A, B, C] = [await member(), await member(), await member()];
const G = await guest();
assert.ok(A.id && B.id && C.id && G.id);

// The board rejects an exercise for the challenge points, like consistency.
assert.strictEqual((await api('GET', '/api/board?metric=duels&ex=flanker', A)).status, 400);

// A first duel with someone new: 3 + 2 to both, whoever wins. No rivalry yet (it takes two duels).
await duel('duel', A, B, ['rotate'], [12], [10]);
assert.strictEqual(await points(A), 5, 'winner: 3 + 2 for a new opponent');
assert.strictEqual(await points(B), 5, 'loser: the same points');
assert.deepStrictEqual(await rivals(A), [], 'one duel is not a rivalry yet');
console.log('✓ same points to winner and loser, +2 for a new opponent');

// A second one, decided by one right answer: 3 more (the opponent is no longer new), and the rivalry appears.
await duel('duel', A, B, ['rotate'], [10], [11]);
assert.strictEqual(await points(A), 8);
assert.strictEqual(await points(B), 8);
const ra = await rivals(A);
const rb = await rivals(B);
assert.strictEqual(ra.length, 1);
assert.deepStrictEqual({ ...ra[0], last: 0 }, { name: B.nameCode, mine: 1, theirs: 1, draws: 0, close: 1, n: 2, last: 0 });
assert.deepStrictEqual([rb[0].name, rb[0].mine, rb[0].theirs], [A.nameCode, 1, 1], 'each sees it from their own side');
assert.deepStrictEqual(await rivals(C), [], 'nobody else sees it');
console.log('✓ the rivalry after two duels, from each side, close games counted');

// A third duel with the same person on the same day: no points, the rivalry still counts it.
await duel('duel', B, A, ['rotate'], [9], [13]);
assert.strictEqual(await points(A), 8, 'third duel of the day with the same person: no points');
assert.strictEqual(await points(B), 8);
const ra3 = (await rivals(A))[0];
assert.deepStrictEqual([ra3.mine, ra3.theirs, ra3.n], [2, 1, 3]);
console.log('✓ at most 2 duels a day with the same person earn points');

// A series with someone new: 5 + 2; for A it hits the daily cap of 15.
await duel('series', A, C, ['rotate', 'matrix', 'odd'], [12, 12, 12], [11, 11, 11]);
assert.strictEqual(await points(A), 15, '8 + 7 = 15');
assert.strictEqual(await points(C), 7);
console.log('✓ a series: 5 + 2');

// Past the cap: a duel with a guest adds nothing to A today; the guest has no board but the rivalry counts guests.
await duel('duel', G, A, ['rotate'], [10], [10]);
assert.strictEqual(await points(A), 15, 'capped at 15 a day');
const seats = sql(`SELECT pts, pts_day FROM duel_players WHERE player_id = '${G.id}'`);
assert.ok(seats.length === 1 && seats[0].pts === 0 && seats[0].pts_day, 'a guest’s seat is settled with no points');
console.log('✓ capped at 15 a day; guests settled without points');

// The board: points as earned, highest first.
const top = (await api('GET', '/api/board?metric=duels', C)).data;
assert.strictEqual(top.total, 3);
assert.deepStrictEqual(top.top.map((r) => [r.rank, r.value]), [[1, 15], [2, 8], [3, 7]]);
console.log('✓ the Challenges board');

// A team match: points to each member who played, once both teams have a result; no rivalry between teams.
const [D, E, F] = [await member(), await member(), await member()];
const t = await api('POST', '/api/duels', D, { kind: 'team', games: [{ ex: 'rotate', level: 3 }], seats: 2, lang: 'it' });
assert.strictEqual(t.status, 201, JSON.stringify(t.data));
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${t.data.code}/finish`, D, { results: [trials(12)] })).status, 200);
assert.strictEqual(await points(D), 0, 'only one team has played: nothing yet');
assert.strictEqual((await api('POST', `/api/duels/${t.data.code}/start`, E, { lang: 'it', team: 'b' })).status, 200);
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${t.data.code}/finish`, E, { results: [trials(10)] })).status, 200);
assert.deepStrictEqual([await points(D), await points(E)], [3, 3], 'both teams have played: 3 each');
assert.strictEqual((await api('POST', `/api/duels/${t.data.code}/start`, F, { lang: 'it', team: 'a' })).status, 200);
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${t.data.code}/finish`, F, { results: [trials(9)] })).status, 200);
assert.deepStrictEqual([await points(D), await points(E), await points(F)], [3, 3, 3], 'a late member gets theirs, nobody twice');
assert.deepStrictEqual(await rivals(D), [], 'no rivalry from a team match');
console.log('✓ team matches: 3 to every member who played, once both teams have');

// An open challenge nobody takes: the ghost answers it and the challenger gets 1 point, no rivalry.
const first = await api('POST', '/api/duels', D, { kind: 'open', games: [{ ex: 'matrix', level: 3 }], lang: 'it' });
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${first.data.code}/finish`, D, { results: [trials(11)] })).status, 200);
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${first.data.code}'`); // D's play is now a ghost
const o = await api('POST', '/api/duels', F, { kind: 'open', games: [{ ex: 'matrix', level: 3 }], lang: 'it' });
assert.strictEqual(o.data.seed, first.data.seed, 'reuses D’s ghost');
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${o.data.code}/finish`, F, { results: [trials(10)] })).status, 200);
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${o.data.code}'`);
const answered = (await api('GET', `/api/duels/mine?codes=${o.data.code}`, F)).data.duels[0];
assert.strictEqual(answered.ghost, true);
assert.strictEqual(await points(F), 4, '3 from the team match + 1 for the ghost');
assert.deepStrictEqual(await rivals(F), [], 'never a rivalry with a ghost');
console.log('✓ a ghost: 1 point to the challenger');

// The A–G duel made a one-duel rivalry; make it two duels so it shows. Deleting a guest's data deletes their rivalries too; a member's rivalries go with their data.
sql(`INSERT OR REPLACE INTO rivalries (a_id, b_id, history, updated) VALUES ('${[A.id, G.id].sort()[0]}', '${[A.id, G.id].sort()[1]}', '[{"r":0,"c":1,"t":1},{"r":0,"c":1,"t":2}]', ${Date.now()})`);
assert.strictEqual((await rivals(A)).length, 2);
assert.strictEqual((await api('DELETE', '/api/duels/guest', G)).status, 200);
assert.strictEqual((await rivals(A)).length, 1, 'the guest’s rivalry is gone');
assert.strictEqual((await api('DELETE', '/api/me', B)).status, 200);
assert.strictEqual((await rivals(A)).length, 0, 'the member’s rivalry is gone');
console.log('✓ rivalries deleted with either player');

console.log('All challenge point and rivalry checks passed.');
