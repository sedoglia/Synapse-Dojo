// End-to-end checks of the direct rematch from a private rivalry (server/rematch.ts, functions/api/duels/rematch.ts,
// rematches.ts, rivals.ts), against a local server with migrations applied:
//
//   npx wrangler d1 migrations apply synapse-board --local
//   npm run build && npx wrangler pages dev dist --port 8788
//   node scripts/test-rematch.mjs [http://localhost:8788]
//
// It empties the duel tables and the rivalries of the LOCAL database first. It waits a few seconds per finished game,
// because the server refuses results sent faster than a game lasts. The rematch games are verified games: their
// results carry real answers built from the seed (scripts/duel-answers.mjs).
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answers, lockAnswers } from './duel-answers.mjs';

const BASE = process.argv[2] ?? 'http://localhost:8788';
const GAME_MS = 8_200;
const LEVEL = 3;
const VERIFIED = ['flanker', 'gonogo', 'msit', 'clash', 'math', 'dots', 'crackTheCode'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TMP = mkdtempSync(join(tmpdir(), 'rematch-'));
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
const trials = (ok, n = 16) => ({ m: 'trials', ok, n, ms: 600, marks: Array.from({ length: n }, (_, i) => (i < ok ? 1 : 0)) });
/** A verified game played with `ok` right answers (Crack the code: opened at attempt `ok`, or never with 0). */
const result = (ex, seed, ok) => (ex === 'crackTheCode' ? lockAnswers(LEVEL, seed, ok ? 2 : 0) : answers(ex, LEVEL, seed, ok));

/** A friend duel on Mental rotation (not a verified game), to build a rivalry. */
async function duel(a, b, okA, okB) {
  const { code } = (await api('POST', '/api/duels', a, { kind: 'duel', games: [{ ex: 'rotate', level: 3 }], lang: 'it' })).data;
  await sleep(GAME_MS);
  assert.strictEqual((await api('POST', `/api/duels/${code}/finish`, a, { results: [trials(okA)] })).status, 200);
  assert.strictEqual((await api('POST', `/api/duels/${code}/start`, b, { lang: 'it' })).status, 200);
  await sleep(GAME_MS);
  assert.strictEqual((await api('POST', `/api/duels/${code}/finish`, b, { results: [trials(okB)] })).status, 200);
}

/** A rivalry written straight into the database: two duels long ago, enough to allow a rematch. */
function fakeRivalry(x, y) {
  const [a, b] = [x.id, y.id].sort();
  sql(`INSERT OR REPLACE INTO rivalries (a_id, b_id, history, updated) VALUES ('${a}', '${b}', '[{"r":1,"c":0,"t":1},{"r":-1,"c":1,"t":2}]', ${Date.now()})`);
}

const pick = (who, rival) => api('GET', `/api/duels/rematch?rival=${rival.nameCode}`, who);
const send = (who, rival, ex) => api('POST', '/api/duels', who, { kind: 'duel', games: [{ ex, level: LEVEL }], lang: 'it', rival: rival.nameCode });
const incoming = async (who) => (await api('GET', '/api/duels/rematches', who)).data.rematches;
const rivals = async (who) => (await api('GET', '/api/duels/rivals', who)).data.rivals;

console.log(`=== DIRECT REMATCH against ${BASE} ===`);
sql('DELETE FROM rivalries; DELETE FROM duel_players; DELETE FROM duels; DELETE FROM duel_ghosts; DELETE FROM duel_stats;');
/** Today's anonymous count of a metric (server/duelStats.ts). */
const stat = (kind, metric) => sql(`SELECT COALESCE(SUM(n), 0) AS n FROM duel_stats WHERE kind = '${kind}' AND metric = '${metric}'`)[0].n;
const [A, B, C, D, E, F] = [await member(), await member(), await member(), await member(), await member(), await member()];
const G = await guest();

// No rivalry, no rematch.
assert.strictEqual((await pick(A, B)).status, 404, 'no rivalry yet');
await duel(A, B, 12, 10);
assert.strictEqual((await pick(A, B)).status, 404, 'one duel is not a rivalry yet');
await duel(B, A, 11, 10);
console.log('✓ a rematch needs a rivalry (two finished duels)');

// The game: a verified one, chosen by the server, the same whoever asks and however often.
const ex = (await pick(A, B)).data.ex;
assert.ok(VERIFIED.includes(ex), `a verified game: ${ex}`);
assert.strictEqual((await pick(A, B)).data.ex, ex, 'asking again gives the same game');
assert.strictEqual((await pick(B, A)).data.ex, ex, 'the same for the other player');
const other = VERIFIED.find((x) => x !== ex);
assert.strictEqual((await send(A, B, other)).status, 409, 'another game than the server’s is refused');
console.log(`✓ neutral ground: ${ex}, chosen by the server, never by the player`);

// A sends it, plays first; nobody else can take it, and B finds it only once A has played.
const sent = await send(A, B, ex);
assert.strictEqual(sent.status, 201, JSON.stringify(sent.data));
const { code, seed } = sent.data;
assert.strictEqual((await api('POST', `/api/duels/${code}/start`, C, { lang: 'it' })).status, 404, 'for B only');
assert.deepStrictEqual(await incoming(B), [], 'not before A has played');
assert.strictEqual((await pick(A, B)).status, 409, 'one rematch at a time per rivalry');
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${code}/finish`, A, { results: [result(ex, seed, 9)] })).status, 200);
const inB = await incoming(B);
assert.strictEqual(inB.length, 1);
assert.deepStrictEqual([inB[0].code, inB[0].a, inB[0].games[0].ex], [code, A.nameCode, ex]);
assert.deepStrictEqual(await incoming(C), [], 'nobody else sees it');
assert.strictEqual((await rivals(A)).find((r) => r.name === B.nameCode).pending, true);
const mineA = (await api('GET', `/api/duels/mine?codes=${code}`, A)).data.duels[0];
assert.deepStrictEqual([mineA.direct, mineA.to, mineA.status], [true, B.nameCode, 'waiting']);
console.log('✓ delivered to B only, once A has played; one at a time');

// B plays it: a duel like any other, the rivalry moves on.
assert.strictEqual((await api('POST', `/api/duels/${code}/start`, B, { lang: 'it', home: true })).status, 200);
await sleep(GAME_MS);
const done = await api('POST', `/api/duels/${code}/finish`, B, { results: [result(ex, seed, 11)] });
assert.strictEqual(done.data.status, 'done');
const rAB = (await rivals(A)).find((r) => r.name === B.nameCode);
assert.deepStrictEqual([rAB.n, rAB.pending], [3, false]);
assert.deepStrictEqual(await incoming(B), []);
assert.notStrictEqual((await pick(A, B)).data.ex, ex, 'the next rematch is on another game');
console.log('✓ played like any duel; the next rematch goes to another game');

// At most 3 rematches waiting in all.
for (const x of [C, D, E, F]) fakeRivalry(A, x);
let toC = null;
for (const x of [C, D, E]) {
  const g = (await pick(A, x)).data.ex;
  const r = await send(A, x, g);
  assert.strictEqual(r.status, 201, JSON.stringify(r.data));
  if (x === C) {
    toC = r.data.code;
    const early = await pick(C, A);
    assert.deepStrictEqual([early.status, early.data.error], [409, 'rematch_incoming'], 'no crossing even before A has played');
    await sleep(GAME_MS);
    assert.strictEqual((await api('POST', `/api/duels/${r.data.code}/finish`, A, { results: [result(g, r.data.seed, 8)] })).status, 200);
  }
}
assert.strictEqual((await pick(A, F)).status, 429, 'a fourth one waits');
console.log('✓ at most 3 rematches waiting');

// Rematches never cross: C answers A's instead of sending one back.
const rCA = (await rivals(C)).find((r) => r.name === A.nameCode);
assert.deepStrictEqual([rCA.incoming, rCA.pending], [toC, false]);
const back = await pick(C, A);
assert.deepStrictEqual([back.status, back.data.error], [409, 'rematch_incoming']);
const posts = await Promise.all(VERIFIED.map((g) => send(C, A, g)));
assert.ok(posts.every((r) => r.status === 409) && posts.some((r) => r.data.error === 'rematch_incoming'), 'nor by POST');
assert.strictEqual((await rivals(A)).find((r) => r.name === C.nameCode).incoming, null);
console.log('✓ rematches never cross: the other one answers instead');

// C mutes the rivalry: it disappears for C, the rematch is no longer delivered; A sees nothing different.
assert.strictEqual((await incoming(C)).length, 1);
assert.strictEqual((await api('POST', '/api/duels/rivals', C, { rival: A.nameCode, mute: true })).status, 200);
assert.deepStrictEqual(await incoming(C), [], 'no rematch from a muted rivalry');
assert.ok(!(await rivals(C)).some((r) => r.name === A.nameCode), 'gone for C');
assert.ok((await rivals(A)).some((r) => r.name === C.nameCode && r.pending), 'still there for A, rematch “waiting”');
assert.strictEqual((await pick(C, A)).status, 404, 'C cannot send one either');
console.log('✓ muting: gone for the one who mutes, the other is never told');

// Guests have rivalries, and rematches too.
fakeRivalry(G, D);
const gx = await pick(G, D);
assert.strictEqual(gx.status, 200);
assert.strictEqual((await send(G, D, gx.data.ex)).status, 201);
console.log('✓ guests send rematches too');

// Deleting a player deletes the rivalries (mutes included) and the rematches with them.
assert.strictEqual((await api('DELETE', '/api/me', C)).status, 200);
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM rivalries WHERE a_id = '${C.id}' OR b_id = '${C.id}'`)[0].n, 0);
console.log('✓ deleted with the player');

// The anonymous daily counts (server/duelStats.ts): numbers only, for the direct rematches and the rivalries.
const E2 = await member();
assert.strictEqual((await api('POST', '/api/duels/daily', E2, { level: 3, lang: 'it' })).status, 201);
assert.deepStrictEqual(
  {
    created: stat('direct', 'created'),
    accepted: stat('direct', 'accepted'),
    home: stat('direct', 'home'),
    done: stat('direct', 'done'),
    after: stat('direct', 'after_win') + stat('direct', 'after_loss') + stat('direct', 'after_draw'),
    blocked: stat('direct', 'blocked'),
    duelCreated: stat('duel', 'created'),
    formed: stat('rivalry', 'formed'),
    muted: stat('rivalry', 'muted'),
    daily: stat('daily', 'played'),
  },
  // 5 rematches, each counted once as after a win, a defeat or a draw; 3 refusals: one already waiting for B, one
  // while A's was open for C (C asked twice, but it counts once a day per player and rivalry), the fourth in all;
  // only A–B became a rivalry by playing (the others were written in).
  { created: 5, accepted: 1, home: 1, done: 1, after: 5, blocked: 3, duelCreated: 2, formed: 1, muted: 1, daily: 1 },
);
// A lost the second duel to B just before asking for the first rematch.
assert.ok(stat('direct', 'after_loss') >= 1);
assert.strictEqual(sql("SELECT COUNT(*) AS n FROM duel_stats WHERE kind NOT IN ('duel', 'direct', 'rivalry', 'daily', 'open')")[0].n, 0);
console.log('✓ anonymous daily counts: direct rematches, after a win or a defeat, refusals, rivalries, duel of the day, Home');

console.log('All direct rematch checks passed.');
