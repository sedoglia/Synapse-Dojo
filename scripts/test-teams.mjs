// End-to-end checks of team challenges, group challenges and the server's recomputation of duel results
// (functions/api/duels/, functions/api/groups/[id]/challenges.ts, server/teams.ts, server/verify.ts), against a local
// server with the migrations applied:
//
//   npx wrangler d1 migrations apply synapse-board --local
//   npm run build && npx wrangler pages dev dist --port 8788
//   node scripts/test-teams.mjs [http://localhost:8788]
//
// It empties the duel tables of the LOCAL database first, and moves deadlines into the past with
// `wrangler d1 execute --local`. Each finished game waits a few seconds, because the server refuses results sent
// faster than a game lasts; players of the same match play side by side to keep it short.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answers, lockAnswers } from './duel-answers.mjs';
import { statsBeforeCleanup } from '../server/duelStats.ts';

const BASE = process.argv[2] ?? 'http://localhost:8788';
const GAME_MS = 8_200;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const TMP = mkdtempSync(join(tmpdir(), 'teams-'));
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
  return { status: res.status, data };
}

const member = async () => (await api('POST', '/api/join', null, {})).data;
const guest = async () => (await api('POST', '/api/duels/guest', null, {})).data;
const team = (who, seats, ex = 'flanker', level = 5, extra = {}) =>
  api('POST', '/api/duels', who, { kind: 'team', games: [{ ex, level }], lang: 'it', seats, ...extra });
const take = (code, who, side, extra = {}) => api('POST', `/api/duels/${code}/start`, who, { lang: 'it', team: side, ...extra });
const finish = (code, who, result) => api('POST', `/api/duels/${code}/finish`, who, { results: [result] });
const view = (code, who) => api('GET', `/api/duels/${code}`, who);
/** Several players finish side by side, after one game's minimum time. */
async function playAll(code, plays) {
  await sleep(GAME_MS);
  const out = await Promise.all(plays.map(([who, result]) => finish(code, who, result)));
  out.forEach((r, i) => assert.strictEqual(r.status, 200, `finish ${code} #${i}: ${JSON.stringify(r.data)}`));
  return out.map((r) => r.data);
}
const total = (members) => members.reduce((s, m) => s + (m.results?.[0]?.ok ?? 0), 0);

console.log(`=== TEAMS, GROUP CHALLENGES, VERIFICATION against ${BASE} ===`);
sql('DELETE FROM duel_ghosts; DELETE FROM duel_players; DELETE FROM duels; DELETE FROM duel_stats;');
const [A, B, C, D, E] = [await member(), await member(), await member(), await member(), await member()];
const G = await guest();
assert.ok(A.id && B.id && C.id && D.id && E.id && G.id, 'members and guest created');

// ---- Creating a team match ----
assert.strictEqual((await team(A, 1)).status, 400, 'a team match by link needs at least 2 per team');
assert.strictEqual((await team(A, 6)).status, 400, 'at most 5 per team');
assert.strictEqual(
  (await api('POST', '/api/duels', A, { kind: 'team', games: [{ ex: 'flanker', level: 5 }, { ex: 'math', level: 4 }], seats: 2 })).status,
  400,
  'one game per team match',
);
const t1 = await team(A, 2);
assert.strictEqual(t1.status, 201);
const { code, seed } = t1.data;
assert.strictEqual((await view(code, B)).status, 404, 'nobody else sees it before the challenger has played');
assert.strictEqual((await take(code, B, 'a')).status, 404, 'nor takes a seat');
const mineA = (await view(code, A)).data;
assert.strictEqual(mineA.kind, 'team');
assert.strictEqual(mineA.status, 'open');
assert.strictEqual(mineA.role, 'a');
assert.strictEqual(mineA.seats, 2);
assert.ok(!('seed' in mineA), 'the seed is never in a view');
console.log('✓ team match created: 2–5 per team, one game, hidden until the challenger has played');

// ---- The server recomputes the result from the answers ----
const lying = { ...answers('flanker', 5, seed, 12), ok: 16, marks: Array(16).fill(1) };
const [afterA] = await playAll(code, [[A, lying]]);
assert.strictEqual(afterA.status, 'waiting');
const ownA = afterA.teams.a[0];
assert.strictEqual(ownA.me, true);
assert.strictEqual(ownA.results[0].ok, 12, 'the score claimed (16) is ignored: 12 right answers recomputed from the answers');
assert.strictEqual(ownA.results[0].v, 1, 'marked as recomputed');
assert.ok(!('ans' in ownA.results[0]) && !('rts' in ownA.results[0]), 'the answers themselves are not stored');
const stored = sql(`SELECT p.results FROM duel_players p JOIN duels d ON d.id = p.duel_id WHERE d.code = '${code}' AND p.role = 'a1'`)[0].results;
assert.doesNotMatch(stored, /ans|rts/, 'nor kept in the database');
console.log('✓ the server recomputes a result from the answers and keeps only the result');

// Someone not playing opens the link: «link opened» is counted once per match, however often it is opened.
await view(code, E);
await view(code, E);

// ---- Seats ----
assert.strictEqual((await take(code, B, 'x')).status, 400, 'a team is a or b');
assert.strictEqual((await take(code, B, 'a')).status, 200);
assert.strictEqual((await take(code, B, 'b')).status, 409, 'one seat per person');
assert.strictEqual((await take(code, E, 'a')).status, 409, 'team 🔵 is full');
const seatsCD = await Promise.all([take(code, C, 'b'), take(code, D, 'b')]);
assert.deepStrictEqual(seatsCD.map((r) => r.status), [200, 200], 'two people take the two seats of 🟠 at once');
assert.deepStrictEqual(seatsCD[0].data.rival, [null], 'no live ghost in a team match');
const full = await take(code, E, 'b');
assert.strictEqual(full.status, 409);
assert.strictEqual(full.data.error, 'full');
console.log('✓ seats: one each, first come first served, a full team refuses');

// ---- Impossible answers are refused ----
await sleep(GAME_MS);
const real = answers('flanker', 5, seed, 10);
const refused = [
  { ...real, ans: real.ans.slice(1), rts: real.rts.slice(1) }, // one answer short
  { ...real, rts: real.rts.map(() => -5) }, // negative times
];
assert.strictEqual((await finish(code, D, refused[0])).status, 400, 'the wrong number of answers is refused');
assert.strictEqual((await finish(code, D, refused[1])).status, 400, 'impossible times are refused');
const { ans: _a, rts: _r, ...noAnswers } = real;
assert.strictEqual((await finish(code, D, noAnswers)).status, 400, 'a verified game without its answers is refused');
const fast = answers('flanker', 5, seed, 16, { rt: 120 });
// Anticipations: right answers faster than 150 ms do not count.
const [afterD] = await playAll(code, [[D, fast]]);
assert.strictEqual(afterD.teams.b.find((m) => m.me).results[0].ok, 0, 'answers faster than 150 ms are anticipations, not right');
console.log('✓ impossible answers refused, anticipations counted wrong');

// ---- Visibility before the end, and the result ----
const midC = (await view(code, C)).data;
assert.strictEqual(midC.status, 'waiting');
assert.ok(midC.teams.a.every((m) => !m.results), 'before the end nobody sees the others’ results');
assert.ok(midC.teams.b.every((m) => !m.results), 'not even a teammate’s');
assert.deepStrictEqual(midC.teams.a.map((m) => m.done), [true, false]);
await playAll(code, [
  [B, answers('flanker', 5, seed, 14)],
  [C, answers('flanker', 5, seed, 15)],
]);
const endC = (await view(code, C)).data;
assert.strictEqual(endC.status, 'done', 'every seat played: the match closes');
assert.strictEqual(total(endC.teams.a), 26, '🔵: 12 + 14');
assert.strictEqual(total(endC.teams.b), 15, '🟠: 15 + 0');
for (const v of [endC, (await view(code, A)).data, (await view(code, B)).data, (await view(code, D)).data]) {
  assert.ok([...v.teams.a, ...v.teams.b].every((m) => m.results), 'at the end every player sees everyone’s results');
}
const outsider = (await view(code, E)).data;
assert.ok([...outsider.teams.a, ...outsider.teams.b].every((m) => !m.results), 'someone who did not play never sees results');
assert.strictEqual((await take(code, E, 'a')).status, 409, 'too late to join a finished match');
console.log('✓ results only to players, everyone’s once the match is over; totals added up per team');

// ---- Deadline: a match closes with whoever played, or expires if one team never did ----
const t2 = await team(A, 3, 'math', 4);
await playAll(t2.data.code, [[A, answers('math', 4, t2.data.seed, 9)]]);
assert.strictEqual((await take(t2.data.code, B, 'b', { fresh: true })).status, 200, 'B says they had never played: a newcomer');
await playAll(t2.data.code, [[B, answers('math', 4, t2.data.seed, 7)]]);
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${t2.data.code}'`);
const late = (await view(t2.data.code, A)).data;
assert.strictEqual(late.status, 'done', 'both teams have a result at the deadline: done, empty seats add nothing');
assert.strictEqual(total(late.teams.a), 9);
assert.strictEqual(late.teams.a.length, 1, 'only the seats taken are listed');
const t3 = await team(A, 2, 'gonogo', 3);
await playAll(t3.data.code, [[A, answers('gonogo', 3, t3.data.seed, 15)]]);
sql(`UPDATE duels SET expires = ${Date.now() - 1000} WHERE code = '${t3.data.code}'`);
assert.strictEqual((await view(t3.data.code, A)).data.status, 'expired', 'nobody on 🟠 played: expired');
console.log('✓ at the deadline: done if both teams played, expired otherwise');

// ---- Group challenges ----
const grp = (await api('POST', '/api/groups', A, { name: 'Famiglia' })).data.group;
assert.strictEqual((await api('POST', '/api/groups/join', B, { code: grp.code })).status, 200);
assert.strictEqual((await api('POST', '/api/groups/join', D, { code: grp.code })).status, 200);
assert.strictEqual((await team(C, 2, 'dots', 4, { group: grp.id })).status, 403, 'only members start a group challenge');
assert.strictEqual((await team(G, 2, 'dots', 4, { group: grp.id })).status, 403, 'guests never do');
assert.strictEqual((await team(A, 0, 'dots', 4, { group: grp.id })).status, 400);
const g1 = await team(A, 1, 'dots', 4, { group: grp.id });
assert.strictEqual(g1.status, 201, 'a group challenge can be 1 against 1');
const list = (who) => api('GET', `/api/groups/${grp.id}/challenges`, who);
assert.strictEqual((await list(B)).data.challenges.length, 0, 'not listed before the challenger has played');
assert.strictEqual((await list(A)).data.challenges.length, 1, 'but the challenger sees it');
assert.strictEqual((await list(C)).status, 403, 'outsiders cannot list a group’s challenges');
await playAll(g1.data.code, [[A, answers('dots', 4, g1.data.seed, 11)]]);
const listed = (await list(B)).data.challenges;
assert.strictEqual(listed.length, 1);
assert.strictEqual(listed[0].group, grp.id);
assert.strictEqual(listed[0].status, 'waiting');
assert.strictEqual((await view(g1.data.code, C)).status, 404, 'an outsider cannot see it even with the code');
assert.strictEqual((await take(g1.data.code, C, 'b')).status, 404, 'nor take a seat');
assert.strictEqual((await take(g1.data.code, B, 'b')).status, 200);
await playAll(g1.data.code, [[B, answers('dots', 4, g1.data.seed, 12)]]);
const forD = (await list(D)).data.challenges[0];
assert.strictEqual(forD.status, 'done');
assert.ok([...forD.teams.a, ...forD.teams.b].every((m) => m.done && !m.results), 'a member who did not play sees who played, never the results');
assert.ok((await list(B)).data.challenges[0].teams.a[0].results, 'a player sees them');
const preview = await api('GET', `/d/${g1.data.code}`, null);
assert.strictEqual(preview.status, 302, 'a group challenge has no public link preview');
console.log('✓ group challenges: members only, no link, results only to players');

for (let i = 0; i < 3; i++) assert.strictEqual((await team(B, 2, 'msit', 3, { group: grp.id })).status, 201);
const sixth = await team(D, 2, 'msit', 3, { group: grp.id });
assert.strictEqual(sixth.status, 201, 'the fifth of the day');
const over = await team(D, 2, 'msit', 3, { group: grp.id });
assert.strictEqual(over.status, 429);
assert.strictEqual(over.data.error, 'group_limit');
console.log('✓ at most 5 group challenges a day per group');

// ---- The link preview of a team match ----
const t4 = await team(B, 2, 'clash', 3, { rematch: true });
await playAll(t4.data.code, [[B, answers('clash', 3, t4.data.seed, 10)]]);
const html = await api('GET', `/d/${t4.data.code}`, null);
assert.strictEqual(html.status, 200);
assert.match(html.data, /og:title" content="⚔️ [^"]+ ti invita a una sfida a squadre: [^"]+"/);
assert.doesNotMatch(html.data, /10/, 'no result in the preview');
console.log('✓ a team match link reads “… invites you to a team challenge”');

// ---- Crack the code: the codes tried are checked against the lock rebuilt from the seed ----
const lockDuel = async () => (await api('POST', '/api/duels', E, { kind: 'duel', games: [{ ex: 'crackTheCode', level: 5 }], lang: 'it' })).data;
const l1 = await lockDuel();
await sleep(GAME_MS);
const good = lockAnswers(5, l1.seed, 3);
const code5 = good.ans.at(-1);
assert.strictEqual((await finish(l1.code, E, { ...good, ans: [code5, ...good.ans] })).status, 400, 'the lock would have opened earlier');
assert.strictEqual((await finish(l1.code, E, { ...good, ans: good.ans.slice(0, -1) })).status, 400, 'a lock left shut with attempts to spare');
assert.strictEqual((await finish(l1.code, E, { ...good, ans: [...good.ans.slice(0, -1), `${code5}0`] })).status, 400, 'a code of the wrong length');
const opened = await finish(l1.code, E, { ...good, ok: 0 });
assert.strictEqual(opened.status, 200);
const mine = opened.data.results.a[0];
assert.deepStrictEqual([mine.ok, mine.n, mine.v], [1, 3, 1], 'opened at the third attempt, recomputed by the server');
const l2 = await lockDuel();
await sleep(GAME_MS);
const shut = await finish(l2.code, E, { ...lockAnswers(5, l2.seed, 0), ok: 1 });
assert.strictEqual(shut.status, 200);
assert.strictEqual(shut.data.results.a[0].ok, 0, 'every attempt wrong: not opened, whatever the phone claims');
const l3 = await lockDuel();
await sleep(GAME_MS);
const givenUp = await finish(l3.code, E, { m: 'lock', ok: 0, n: 0, of: 1, ms: 0, marks: [] });
assert.strictEqual(givenUp.status, 200, 'a game given up has no answers to check');
console.log('✓ Crack the code: codes checked against the lock, not the phone’s claim');

// ---- "Delete all data" deletes the team matches one took part in, with the other seats ----
const before = sql(`SELECT COUNT(*) AS n FROM duels WHERE code = '${code}'`)[0].n;
assert.strictEqual(before, 1);
assert.strictEqual((await api('DELETE', '/api/me', D)).status, 200);
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duels WHERE code = '${code}'`)[0].n, 0, 'the match D played is gone');
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duel_players p JOIN duels d ON d.id = p.duel_id WHERE d.code = '${code}'`)[0].n, 0);
assert.strictEqual((await view(code, A)).status, 404);
console.log('✓ deleting a player deletes the team matches they played, every seat included');

// ---- The anonymous daily counts of the challenges (server/duelStats.ts) ----
// Kept after the duels are deleted (D's deletion above): numbers per day, kind and metric, never a player or a duel.
const stats = () =>
  Object.fromEntries(sql('SELECT kind, metric, SUM(n) AS n FROM duel_stats GROUP BY kind, metric').map((r) => [`${r.kind}.${r.metric}`, r.n]));
const counted = stats();
assert.deepStrictEqual(
  [counted['team.created'], counted['group.created'], counted['duel.created']],
  [4, 5, 3],
  'created: 4 team matches by link, 5 group challenges, 3 duels (refused ones not counted)',
);
assert.strictEqual(counted['team.opened'], 1, 'a link opened twice by the same outsider counts once; a group challenge refused to an outsider never');
assert.strictEqual(counted['group.opened'], undefined);
assert.deepStrictEqual([counted['team.accepted'], counted['group.accepted']], [4, 1], 'seats taken, not seats refused');
assert.strictEqual(counted['team.newcomers'], 1);
assert.strictEqual(counted['team.rematches'], 1);
assert.deepStrictEqual([counted['team.done'], counted['group.done']], [1, 1], 'matches closed with every seat played');
const columns = sql("SELECT name FROM pragma_table_info('duel_stats')").map((r) => r.name);
assert.deepStrictEqual(columns, ['day', 'kind', 'metric', 'n'], 'nothing but numbers per day, kind and metric');

// The nightly cleanup's part, run here with the same statements: it counts how old duels ended before deleting them
// (t2: both teams played, done at the deadline; t3: only 🔵 played, expired) and the distinct challengers.
const DAY = 86_400_000;
sql(`UPDATE duels SET expires = ${Date.now() - 8 * DAY} WHERE code IN ('${t2.data.code}', '${t3.data.code}');
     UPDATE duels SET created = ${Date.now() - DAY} WHERE code = '${t4.data.code}';`);
const OLD_DUELS = readFileSync(new URL('../server/board.ts', import.meta.url), 'utf8').match(/const OLD_DUELS = '([^']+)'/)[1];
const literal = (v) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const recorder = {
  prepare: (text) => ({
    bind: (...args) => {
      let next = 0;
      return text.replace(/\?(\d+)?/g, (_, n) => literal(args[n ? Number(n) - 1 : next++]));
    },
  }),
};
const statements = statsBeforeCleanup(recorder, OLD_DUELS, Date.now() - 7 * DAY, Date.now());
sql(statements.join(';\n') + `;\nDELETE FROM duel_players WHERE duel_id IN (${OLD_DUELS.replace('?', Date.now() - 7 * DAY)});\nDELETE FROM duels WHERE id IN (${OLD_DUELS.replace('?', Date.now() - 7 * DAY)});`);
const after = stats();
assert.strictEqual(after['team.expired'], 1, 't3: nobody on 🟠 played');
assert.strictEqual(after['team.done'], 2, 't2 added: closed at the deadline with both teams played');
assert.strictEqual(after['all.challengers'], 1, 'B challenged yesterday (t4)');
assert.strictEqual(after['all.challengers7'], 1);
sql(statsBeforeCleanup(recorder, OLD_DUELS, Date.now() - 7 * DAY, Date.now()).join(';\n') + ';');
assert.deepStrictEqual(stats(), after, 'running the cleanup twice counts nothing twice');
console.log('✓ anonymous daily counts: created, opened, accepted, newcomers, rematches, done, expired, challengers');

// ---- Nightly cleanup: a group challenge goes with its group ----
// The same statements as cleanUp() in server/board.ts, read from it, run on the local database.
const left = sql(`SELECT COUNT(*) AS n FROM duels WHERE grp = '${grp.id}'`)[0].n;
assert.ok(left > 0);
sql(`DELETE FROM group_members WHERE group_id = '${grp.id}'; DELETE FROM friend_groups WHERE id = '${grp.id}';`);
const orphans = readFileSync(new URL('../server/board.ts', import.meta.url), 'utf8').match(/const ORPHAN_GROUP_DUELS = '([^']+)'/)[1];
sql(`DELETE FROM duel_players WHERE duel_id IN (${orphans}); DELETE FROM duels WHERE id IN (${orphans});`);
assert.strictEqual(sql(`SELECT COUNT(*) AS n FROM duels WHERE grp = '${grp.id}'`)[0].n, 0, 'no group, no group challenges');
assert.ok(sql('SELECT COUNT(*) AS n FROM duels WHERE grp IS NULL')[0].n > 0, 'the other duels stay');
console.log(`✓ the nightly cleanup deletes a deleted group's ${left} challenges`);

console.log('=== ALL TEAM TESTS PASSED ===');
