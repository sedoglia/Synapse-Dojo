// The challenges' viral funnel and K factor, from the anonymous daily counts (server/duelStats.ts):
//
//   node scripts/duel-stats.mjs            # the production database (wrangler d1 execute --remote)
//   node scripts/duel-stats.mjs --local    # the local one
//   node scripts/duel-stats.mjs --days 28  # a longer window (default the last 7 days, today included so far)
//
// K factor: new players brought by a link per player who challenged, over the window. Above 0.3–0.5 every
// promotion is multiplied. Outcomes (expired, ghost, team matches closed at the deadline) are counted when the
// nightly cleanup deletes a duel, a week after it ended: the last days' «expired» are still to come.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const where = args.includes('--local') ? '--local' : '--remote';
const days = Number(args[args.indexOf('--days') + 1]) || 7;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const to = dayOf(Date.now());
const from = dayOf(Date.now() - (days - 1) * 86_400_000);

// --command, not --file: on the remote database --file runs as an import and returns no rows. Wrangler is run by
// node itself, with no shell, so the query reaches it as one argument on every system.
const WRANGLER = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
function sql(command) {
  const out = execFileSync(process.execPath, [WRANGLER, 'd1', 'execute', 'synapse-board', where, '--json', '--command', command], {
    encoding: 'utf8',
  });
  return JSON.parse(out.slice(out.search(/^\[/m)))[0].results;
}

const rows = sql(`SELECT day, kind, metric, n FROM duel_stats WHERE day BETWEEN '${from}' AND '${to}' ORDER BY day`);
const sum = (metric, kinds) => rows.filter((r) => r.metric === metric && (!kinds || kinds.includes(r.kind))).reduce((s, r) => s + r.n, 0);
const KINDS = ['duel', 'series', 'team', 'open', 'group'];
const METRICS = ['created', 'rematches', 'opened', 'accepted', 'newcomers', 'done', 'ghost', 'expired'];

console.log(`Challenges from ${from} to ${to} (${where === '--local' ? 'local' : 'production'} database)\n`);
console.table(Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries(METRICS.map((m) => [m, sum(m, [k])]))])));

// Only duels, series and team matches travel by link; open and group challenges are taken inside the app.
const LINK = ['duel', 'series', 'team'];
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
// Set each night for the day before: the latest one in the window.
const latest = rows.filter((r) => r.metric === 'challengers7').at(-1);
const challengers = latest?.n ?? 0;
const newcomers = sum('newcomers');
console.log(`Links created:        ${sum('created', LINK)}`);
console.log(`  opened by someone:  ${sum('opened', LINK)} (${pct(sum('opened', LINK), sum('created', LINK))})`);
console.log(`  accepted (seats):   ${sum('accepted', LINK)}`);
console.log(`  played to the end:  ${sum('done', LINK)} (${pct(sum('done', LINK), sum('created', LINK))})`);
console.log(`Rematches:            ${sum('rematches')} (${pct(sum('rematches'), sum('done'))} of the challenges finished)`);
console.log(`Distinct challengers: ${challengers} in the 7 days to ${latest?.day ?? '–'}`);
console.log(`New players by link:  ${newcomers}`);
console.log(`K factor:             ${challengers ? (newcomers / challengers).toFixed(2) : '–'}${days === 7 ? '' : ' (newcomers over the whole window, challengers over its last 7 days)'}`);
