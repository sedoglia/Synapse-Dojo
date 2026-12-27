// End-to-end checks of the open challenges, the board and the ghosts (functions/api/duels/, server/duels.ts),
// against a local server with an empty database:
//
//   npx wrangler d1 migrations apply synapse-board --local
//   npm run build && npx wrangler pages dev dist --port 8788
//   node scripts/test-open-duels.mjs [http://localhost:8788]
//
// It empties the duel tables of the LOCAL database first. Deadlines are moved into the past with
// `wrangler d1 execute --local`, so the test does not wait 24 hours. It
// waits a few seconds per finished game instead, because the server refuses results sent faster than a game lasts.
// Flanker and Math sprint are verified games: their results carry real answers, built from the seed
// (scripts/duel-answers.mjs), and the server recomputes them.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answers } from './duel-answers.mjs';

const BASE = process.argv[2] ?? 'http://localhost:8788';
const GAME_MS = 8_200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TMP = mkdtempSync(join(tmpdir(), 'open-duels-'));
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
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

const member = async () => (await api('POST', '/api/join', null, {})).data;
const trials = (ok, n = 16, ms = 600) => ({ m: 'trials', ok, n, ms, marks: Array.from({ length: n }, (_, i) => (i < ok ? 1 : 0)) });
const solve = (ok, n, ms) => ({ m: 'solve', ok, n, ms, marks: Array.from({ length: n }, (_, i) => (i < ok ? 1 : 0)) });

async function play(code, who, results) {
  await sleep(GAME_MS);
  const r = await api('POST', `/api/duels/${code}/finish`, who, { results });
  assert.strictEqual(r.status, 200, `finish ${code}: ${JSON.stringify(r.data)}`);
  return r.data;
}
const expire = (code) => sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${code}'`);
const board = (who, games, lang = 'it') => api('GET', `/api/duels/open?lang=${lang}&games=${games}`, who);
const open = (who, ex, level, lang = 'it') => api('POST', '/api/duels', who, { kind: 'open', games: [{ ex, level }], lang });

console.log(`=== OPEN CHALLENGES against ${BASE} ===`);
// The local database only: start from empty duel tables, so earlier runs' ghosts are not reused.
sql('DELETE FROM duel_ghosts; DELETE FROM duel_players; DELETE FROM duels;');
const [A, B, C, D] = [await member(), await member(), await member(), await member()];
const G = (await api('POST', '/api/duels/guest', null, {})).data;
const H = (await api('POST', '/api/duels/guest', null, {})).data;
assert.ok(A.id && B.id && C.id && D.id && G.id && H.id, 'members and guests created');

// The board for everyone: without an identity it lists the waiting challenges, and the app picks the suited ones.
const list = (who, lang = 'it') => api('GET', `/api/duels/open?lang=${lang}`, who);

// A posts an open challenge and plays it: on the board only once played, never for A.
const a1 = await open(A, 'flanker', 5);
assert.strictEqual(a1.status, 201);
assert.strictEqual((await board(B, 'flanker.5')).data.open.length, 0, 'not on the board before the challenger has played');
assert.strictEqual((await list(null)).data.open.length, 0);
await play(a1.data.code, A, [answers('flanker', 5, a1.data.seed, 14)]);
const anon = (await list(null)).data.open;
assert.strictEqual(anon.length, 1, 'anyone can see the board, with nothing sent about them');
assert.strictEqual(anon[0].code, a1.data.code);
assert.deepStrictEqual(anon[0].games, [{ ex: 'flanker', level: 5 }]);
assert.strictEqual((await list(A)).data.open.length, 0, 'never one’s own');
assert.strictEqual((await list(G)).data.open.length, 1, 'guests see it too');
// The app before 0.36 sends its levels and gets the suited ones back.
const seen = (await board(B, 'flanker.5,rotate.2')).data.open;
assert.strictEqual(seen.length, 1);
assert.strictEqual(seen[0].code, a1.data.code);
assert.strictEqual(seen[0].a, A.nameCode);
assert.ok(seen[0].expires > Date.now() + 23 * 3600_000, 'about 24 hours to answer');
assert.strictEqual((await board(B, 'flanker.6')).data.open.length, 1, 'one level apart: suitable');
assert.strictEqual((await board(B, 'flanker.7')).data.open.length, 0, 'two levels apart: not yet');
assert.strictEqual((await board(A, 'flanker.5')).data.open.length, 0, 'never one’s own');
// After 8 hours of waiting, two levels apart too, never three.
sql(`UPDATE duels SET expires = ${Date.now() + 15 * 3600_000} WHERE code = '${a1.data.code}'`);
assert.strictEqual((await board(B, 'flanker.7')).data.open.length, 1, 'two levels apart after 8 hours');
assert.strictEqual((await board(B, 'flanker.8')).data.open.length, 0, 'three levels apart: never');
console.log('✓ board: for everyone, level ±1, ±2 after 8 hours, never one’s own');

// The first to accept takes it; the second is refused and the board no longer shows it.
const takeB = await api('POST', `/api/duels/${a1.data.code}/start`, B, { lang: 'it' });
assert.strictEqual(takeB.status, 200);
assert.strictEqual(takeB.data.seed, a1.data.seed, 'same trials as the challenger');
assert.deepStrictEqual(takeB.data.rival, [answers('flanker', 5, a1.data.seed, 14).marks], 'Flanker is fast: the challenger is seen live');
const takeC = await api('POST', `/api/duels/${a1.data.code}/start`, C, { lang: 'it' });
assert.strictEqual(takeC.status, 409);
assert.strictEqual((await board(C, 'flanker.5')).data.open.length, 0);
const done1 = await play(a1.data.code, B, [answers('flanker', 5, a1.data.seed, 15)]);
assert.strictEqual(done1.status, 'done');
assert.strictEqual(done1.ghost, false);
assert.ok(done1.results.a && done1.results.b, 'both results once both have played');
console.log('✓ first to accept takes it, the others are refused');

// A guest posts an open challenge, and another guest takes it.
const g1 = await open(G, 'rotate', 4);
assert.strictEqual(g1.status, 201, 'guests post open challenges');
await play(g1.data.code, G, [trials(12, 16)]);
const takeH = await api('POST', `/api/duels/${g1.data.code}/start`, H, { lang: 'it' });
assert.strictEqual(takeH.status, 200, 'and take them');
console.log('✓ guests post and take open challenges');

// Every finished first game is now an anonymous ghost on that seed: no player id is stored.
const ghosts = sql(`SELECT * FROM duel_ghosts WHERE seed = '${a1.data.seed}'`);
assert.strictEqual(ghosts.length, 2);
assert.ok(ghosts.every((g) => g.owner !== A.id && g.owner !== B.id && !JSON.stringify(g).includes(A.id) && !JSON.stringify(g).includes(B.id)));
console.log('✓ ghosts recorded without player ids');

// Which games have a ghost ready at a player's level: flanker 5 for C and D, but not for A (who played that seed).
const ghostsFor = async (who, games) => (await api('GET', `/api/duels/ghosts?lang=it&games=${games}`, who)).data.games;
assert.deepStrictEqual(await ghostsFor(C, 'flanker.5,rotate.2'), ['flanker']);
assert.deepStrictEqual(await ghostsFor(C, 'flanker.6'), [], 'another level: no ghost');
assert.deepStrictEqual(await ghostsFor(A, 'flanker.5'), [], 'never one’s own ghost or trials already seen');
assert.deepStrictEqual(await ghostsFor(null, 'flanker.5'), ['flanker']);
console.log('✓ the games with a ghost ready');

// C posts the same game and level: the challenge reuses that seed, and with nobody accepting the ghost answers it.
const c1 = await open(C, 'flanker', 5);
assert.strictEqual(c1.data.seed, a1.data.seed, 'reuses a ghost’s seed');
await play(c1.data.code, C, [answers('flanker', 5, c1.data.seed, 13)]);
expire(c1.data.code);
const mineC = (await api('GET', `/api/duels/mine?codes=${c1.data.code}`, C)).data.duels[0];
assert.strictEqual(mineC.status, 'done');
assert.strictEqual(mineC.ghost, true);
assert.ok([A.nameCode, B.nameCode].includes(mineC.b), 'the ghost is A or B, by nickname');
assert.strictEqual(mineC.results.b.length, 1);
assert.strictEqual((await api('POST', `/api/duels/${c1.data.code}/start`, D, { lang: 'it' })).status, 409, 'too late to take it');
console.log('✓ nobody accepted in 24 hours: a real ghost, declared as such');

// A has played that seed: their next challenge never reuses it, so it has no ghost and simply expires.
const a2 = await open(A, 'flanker', 5);
assert.notStrictEqual(a2.data.seed, a1.data.seed, 'never the same trials twice, never one’s own ghost');
await play(a2.data.code, A, [answers('flanker', 5, a2.data.seed, 12)]);
expire(a2.data.code);
const mineA = (await api('GET', `/api/duels/mine?codes=${a2.data.code}`, A)).data.duels[0];
assert.strictEqual(mineA.status, 'expired');
assert.strictEqual(mineA.ghost, false);
console.log('✓ no ghost available: the challenge expires without penalty');

// Someone who quits, or answers nothing right, leaves no ghost; but having seen those trials, never gets them again.
const q1 = await open(D, 'math', 4);
await play(q1.data.code, D, [answers('math', 4, q1.data.seed, 0)]);
const quitter = await member();
assert.strictEqual((await api('POST', `/api/duels/${q1.data.code}/start`, quitter, { lang: 'it' })).status, 200);
await play(q1.data.code, quitter, [{ m: 'trials', ok: 0, n: 0, ms: 0, marks: [] }]);
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duel_ghosts WHERE seed = '${q1.data.seed}' AND results IS NOT NULL`)[0].n, 0, 'no ghost from nothing right or a give-up');
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duel_ghosts WHERE seed = '${q1.data.seed}'`)[0].n, 2, 'both have seen the trials');
const q2 = await open(D, 'math', 4);
assert.notStrictEqual(q2.data.seed, q1.data.seed);
const q3 = await open(quitter, 'math', 4);
assert.notStrictEqual(q3.data.seed, q1.data.seed, 'never the trials one quit');
// A real ghost on another seed, from someone who played it well: it is offered to the quitter, not the trials seen.
await play(q2.data.code, D, [answers('math', 4, q2.data.seed, 9)]);
const q4 = await open(C, 'math', 4);
assert.strictEqual(q4.data.seed, q2.data.seed, 'the only real ghost of that game and level');
console.log('✓ a give-up or a game with nothing right is never a ghost, and its trials are never offered again');

// D has played nothing on that seed but sees no challenge from C (closed by its ghost).
assert.strictEqual((await board(D, 'flanker.5')).data.open.length, 0);

// At most 5 open challenges waiting at once (A may already have some waiting): no daily cap.
const waitingOf = (who) =>
  sql(`SELECT COUNT(*) AS n FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
    WHERE d.kind = 'open' AND p.player_id = '${who.id}' AND d.expires > ${Date.now()}
      AND NOT EXISTS (SELECT 1 FROM duel_players q WHERE q.duel_id = d.id AND q.role = 'b')`)[0].n;
const posted = [];
let refused;
while ((refused = await open(A, 'rotate', 3)).status === 201) posted.push(refused);
assert.strictEqual(refused.status, 429);
assert.strictEqual(refused.data.error, 'open_limit');
assert.strictEqual(waitingOf(A), 5);
assert.ok(posted.length >= 3, `posted ${posted.length}`);
const a3 = posted[0];
console.log('✓ at most 5 open challenges waiting at once');

// A challenge started over an hour ago and never finished was given up: the app forgets it, and so does the limit.
sql(`UPDATE duels SET created = created - 7200000 WHERE code = '${posted[0].data.code}'`);
assert.strictEqual((await open(A, 'rotate', 3)).status, 201, 'a given-up challenge does not count');
assert.strictEqual((await open(A, 'rotate', 3)).status, 429);
// Someone takes one: its place is free at once.
await play(posted[1].data.code, A, [trials(10, 20)]);
assert.strictEqual((await api('POST', `/api/duels/${posted[1].data.code}/start`, B, { lang: 'it' })).status, 200);
assert.strictEqual((await open(A, 'rotate', 3)).status, 201, 'a taken challenge frees its place');
assert.strictEqual((await open(A, 'rotate', 3)).status, 429);
// One expires (a ghost answers it, or nobody): its place is free too.
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${posted[2].data.code}'`);
assert.strictEqual((await open(A, 'rotate', 3)).status, 201, 'an expired challenge frees its place');
assert.strictEqual((await open(A, 'rotate', 3)).status, 429);
console.log('✓ a place frees up when a challenge is taken, expires or is given up');

// A link challenge nobody took goes on the board: the challenger sees whether the link was opened, and may post it.
{
  const [P, Q, R] = [await member(), await member(), await member()];
  const post = (code, who) => api('POST', `/api/duels/${code}/post`, who, {});
  const link = async (kind, games) => (await api('POST', '/api/duels', P, { kind, games, lang: 'it' })).data;
  const l1 = await link('duel', [{ ex: 'flanker', level: 9 }]);
  assert.strictEqual((await post(l1.code, P)).status, 409, 'not before playing it');
  await play(l1.code, P, [answers('flanker', 9, l1.seed, 12)]);
  const mine = async () => (await api('GET', `/api/duels/mine?codes=${l1.code}`, P)).data.duels[0];
  assert.strictEqual((await mine()).opened, false, 'nobody has opened the link');
  assert.strictEqual((await api('GET', `/api/duels/${l1.code}`, Q)).data.opened, undefined, 'only the challenger is told');
  assert.strictEqual((await mine()).opened, true, 'someone has');
  assert.strictEqual((await board(R, 'flanker.9')).data.open.length, 0);
  assert.strictEqual((await post(l1.code, Q)).status, 403, 'only by the challenger');
  sql(`UPDATE duels SET expires = ${Date.now() + 3600_000} WHERE code = '${l1.code}'`);
  const posted1 = await post(l1.code, P);
  assert.deepStrictEqual([posted1.status, posted1.data.kind, posted1.data.ghostReady], [200, 'open', false]);
  assert.ok(posted1.data.expires > Date.now() + 23 * 3600_000, '24 new hours');
  assert.strictEqual((await post(l1.code, P)).status, 200, 'sent twice: the same answer');
  assert.strictEqual((await board(R, 'flanker.9')).data.open[0].code, l1.code, 'on the board');
  assert.strictEqual(waitingOf(P), 1, 'and among the challenges waiting');
  assert.strictEqual((await api('GET', `/api/duels/${l1.code}`, Q)).status, 200, 'the link still works');
  const took = await api('POST', `/api/duels/${l1.code}/start`, R, { lang: 'it' });
  assert.deepStrictEqual([took.status, took.data.seed], [200, l1.seed]);
  assert.strictEqual((await play(l1.code, R, [answers('flanker', 9, l1.seed, 10)])).status, 'done');
  assert.ok(sql(`SELECT SUM(n) AS n FROM duel_stats WHERE kind = 'duel' AND metric = 'posted'`)[0].n >= 1, 'counted');
  // Taken from the link first: no longer to be posted. A series has no place on the board.
  const l2 = await link('duel', [{ ex: 'rotate', level: 9 }]);
  await play(l2.code, P, [trials(12, 16)]);
  await api('POST', `/api/duels/${l2.code}/start`, Q, { lang: 'it' });
  const late = await post(l2.code, P);
  assert.deepStrictEqual([late.status, late.data.error], [409, 'taken']);
  const l3 = await link('duel', [{ ex: 'rotate', level: 9 }]);
  await play(l3.code, P, [trials(12, 16)]);
  expire(l3.code);
  assert.strictEqual((await post(l3.code, P)).data.error, 'expired');
  // With 5 challenges waiting already there is no room.
  const l4 = await link('duel', [{ ex: 'rotate', level: 9 }]);
  await play(l4.code, P, [trials(12, 16)]);
  while ((await open(P, 'rotate', 3)).status === 201);
  assert.strictEqual((await post(l4.code, P)).data.error, 'open_limit');
  console.log('✓ a link challenge nobody took can be put on the board');
}

// Requests sent all at once never pass the 5 together, whether they create open challenges or post link ones.
{
  const [M, N] = [await member(), await member()];
  const tally = (all) => [201, 200, 429].map((s) => all.filter((r) => r.status === s).length);
  const made = await Promise.all(Array.from({ length: 9 }, () => open(M, 'rotate', 3)));
  assert.deepStrictEqual(tally(made), [5, 0, 4], 'created at once');
  assert.ok(made.every((r) => r.status === 201 || r.data.error === 'open_limit'));
  assert.strictEqual(waitingOf(M), 5);
  assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duels d WHERE NOT EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id)`)[0].n, 0, 'no duel left without its challenger');
  const links = [];
  for (let i = 0; i < 8; i++) links.push((await api('POST', '/api/duels', N, { kind: 'duel', games: [{ ex: 'rotate', level: 9 }], lang: 'it' })).data.code);
  await sleep(GAME_MS);
  for (const code of links) assert.strictEqual((await api('POST', `/api/duels/${code}/finish`, N, { results: [trials(12, 16)] })).status, 200);
  const sent = await Promise.all(links.map((code) => api('POST', `/api/duels/${code}/post`, N, {})));
  assert.deepStrictEqual(tally(sent), [0, 5, 3], 'posted at once');
  assert.ok(sent.every((r) => r.status === 200 || r.data.error === 'open_limit'));
  assert.strictEqual(waitingOf(N), 5);
  console.log('✓ at most 5 even when the requests arrive together');
}

// Word games: only between people with the same language, on the board and by link.
const d1 = await open(D, 'anagrams', 2, 'it');
await sleep(GAME_MS);
assert.strictEqual((await api('POST', `/api/duels/${d1.data.code}/finish`, D, { results: [solve(5, 6, 1000)] })).status, 400, 'a whole game in 1 s is refused');
assert.strictEqual((await api('POST', `/api/duels/${d1.data.code}/finish`, D, { results: [solve(5, 6, 95_000)] })).status, 200);
assert.strictEqual((await board(B, 'anagrams.2', 'en')).data.open.length, 0, 'another language: not shown');
assert.strictEqual((await board(B, 'anagrams.2', 'it')).data.open.length, 1, 'same language: shown');
const friend = await api('POST', '/api/duels', B, { kind: 'duel', games: [{ ex: 'vault', level: 3 }], lang: 'it' });
await play(friend.data.code, B, [trials(10, 12)]);
const preview = await api('GET', `/api/duels/${friend.data.code}`, null);
assert.strictEqual(preview.data.lang, 'it');
assert.strictEqual((await api('POST', `/api/duels/${friend.data.code}/start`, C, { lang: 'en' })).status, 409, 'another language: refused');
const takeVault = await api('POST', `/api/duels/${friend.data.code}/start`, C, { lang: 'it' });
assert.strictEqual(takeVault.status, 200);
assert.deepStrictEqual(takeVault.data.rival, [null], 'a word game: the opponent only at the end');
assert.strictEqual((await api('POST', '/api/duels', B, { kind: 'duel', games: [{ ex: 'pairs', level: 3 }] })).status, 400, 'a word game needs a language');
console.log('✓ word games only within one language');

// Every game of groups A and B can be played online; group C cannot.
assert.strictEqual((await api('POST', '/api/duels', B, { kind: 'duel', games: [{ ex: 'tangram', level: 2 }], lang: 'it' })).status, 201);
assert.strictEqual((await api('POST', '/api/duels', B, { kind: 'duel', games: [{ ex: 'reaction', level: 2 }], lang: 'it' })).status, 400);
console.log('✓ games of groups A and B allowed, group C refused');

// The link's preview: the challenger's nickname and game, in their language, never a result.
const page = await api('GET', `/d/${a3.data.code}`, null);
assert.strictEqual(page.status, 302, 'an open challenge has no link preview');
const fresh = await api('POST', '/api/duels', A, { kind: 'duel', games: [{ ex: 'flanker', level: 4 }], lang: 'it' });
assert.strictEqual((await api('GET', `/d/${fresh.data.code}`, null)).status, 302, 'not described before the challenger has played');
await play(fresh.data.code, A, [answers('flanker', 4, fresh.data.seed, 11)]);
const html = await api('GET', `/d/${fresh.data.code}`, null);
assert.strictEqual(html.status, 200);
assert.match(html.data, /og:title" content="⚔️ [^"]+ ti sfida: [^"]*Flanker"/);
assert.match(html.data, /url=\/\?duel=/);
assert.doesNotMatch(html.data, /11/, 'no result in the preview');
assert.match(html.data, /og:image" content="https:\/\/synapsedojo\.com\/duel-cards\/flanker\.jpg"/);
assert.strictEqual((await api('GET', '/duel-cards/flanker.jpg', null)).status, 200, 'the card exists');
console.log('✓ link preview with nickname, game and its card, in the challenger’s language');

// «Bridge»: the challenger learns that someone new started playing through their link, and nobody else does.
const newcomer = (await api('POST', '/api/duels/guest', null, {})).data;
assert.strictEqual((await api('POST', `/api/duels/${fresh.data.code}/start`, newcomer, { lang: 'it', fresh: true })).status, 200);
await play(fresh.data.code, newcomer, [answers('flanker', 4, fresh.data.seed, 9)]);
const forA = (await api('GET', `/api/duels/mine?codes=${fresh.data.code}`, A)).data.duels[0];
const forNew = (await api('GET', `/api/duels/mine?codes=${fresh.data.code}`, newcomer)).data.duels[0];
assert.strictEqual(forA.bNew, true);
assert.strictEqual(forNew.bNew, false, 'only the challenger is told');
assert.strictEqual(forA.status, 'done');
console.log('✓ a newcomer brought by a link is known to the challenger only');

// The duel of the day: one game for everyone. The first plays and waits; the next one of a similar level answers.
const VERIFIED = ['flanker', 'gonogo', 'msit', 'clash', 'dots', 'math'];
const resultOf = (ex, level, seed, ok) => (VERIFIED.includes(ex) ? answers(ex, level, seed, ok) : trials(ok, 16));
const daily = (who, level) => api('POST', '/api/duels/daily', who, { level, lang: 'it' });
// Whatever today's game is, no challenge from the checks above may be waiting in it.
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE kind = 'open' AND closed IS NULL`);
const [P1, P2, P3] = [await member(), await member(), await member()];
const p1 = await daily(P1, 4);
assert.strictEqual(p1.status, 201);
assert.strictEqual(p1.data.role, 'a', 'nobody waiting: plays first');
const today = p1.data.games[0].ex;
assert.ok(!['anagrams', 'fluency', 'vault', 'pairs'].includes(today), 'never a word game');
assert.strictEqual(p1.data.games[0].level, 4);
await play(p1.data.code, P1, [resultOf(today, 4, p1.data.seed, 10)]);
const again = await daily(P1, 4);
assert.strictEqual(again.status, 409);
assert.strictEqual(again.data.error, 'daily_done', 'once a day');
const p2 = await daily(P2, 5);
assert.strictEqual(p2.status, 200);
assert.strictEqual(p2.data.role, 'b', 'someone one level away was waiting: answered at once');
assert.strictEqual(p2.data.code, p1.data.code);
assert.strictEqual(p2.data.seed, p1.data.seed, 'on the very same trials');
assert.deepStrictEqual(p2.data.games, [{ ex: today, level: 4 }], 'at the level of the challenge');
assert.strictEqual(p2.data.a, P1.nameCode);
const p2done = await play(p2.data.code, P2, [resultOf(today, 4, p2.data.seed, 9)]);
assert.strictEqual(p2done.status, 'done');
const p3 = await daily(P3, 9);
assert.strictEqual(p3.data.role, 'a', 'nobody close to level 9: plays first');
assert.strictEqual(p3.data.games[0].level, 9);
const guestDaily = await daily(H, 4);
assert.strictEqual(guestDaily.status, 201, 'guests play the duel of the day too');
assert.strictEqual((await api('POST', '/api/duels/daily', P3, { level: 0 })).status, 400);
console.log(`✓ duel of the day (${today}): first plays and waits, the next of a similar level answers at once, once a day`);

// "Delete all data" also deletes one's ghosts (found through the keyed hash).
const before = sql('SELECT COUNT(*) AS n FROM duel_ghosts')[0].n;
assert.strictEqual((await api('DELETE', '/api/me', B)).status, 200);
const after = sql('SELECT COUNT(*) AS n FROM duel_ghosts')[0].n;
assert.ok(after < before, `ghosts of B deleted (${before} → ${after})`);
console.log('✓ deleting a player deletes their ghosts');

console.log('=== ALL OPEN CHALLENGE TESTS PASSED ===');
