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

const all = sql(`SELECT day, kind, metric, n FROM duel_stats WHERE day BETWEEN '${from}' AND '${to}' ORDER BY day`);
// Kinds 'page' and 'sudoku' are not challenges of their own: visits from a game's page on the site and the Synapse
// Sudoku Dojo (whose challenges are also counted under their usual kind), printed at the end.
const rows = all.filter((r) => r.kind !== 'page' && r.kind !== 'sudoku' && r.kind !== 'return' && r.kind !== 'active');
const sum = (metric, kinds) => rows.filter((r) => r.metric === metric && (!kinds || kinds.includes(r.kind))).reduce((s, r) => s + r.n, 0);
const KINDS = ['duel', 'series', 'team', 'open', 'group', 'direct'];
const METRICS = ['created', 'rematches', 'opened', 'posted', 'accepted', 'home', 'newcomers', 'done', 'ghost', 'expired'];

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
console.log(`  put on the board:   ${sum('posted', LINK)}`);
console.log(`  accepted (seats):   ${sum('accepted', LINK)}`);
console.log(`  played to the end:  ${sum('done', LINK)} (${pct(sum('done', LINK), sum('created', LINK))})`);
console.log(`Rematches:            ${sum('rematches')} (${pct(sum('rematches'), sum('done'))} of the challenges finished)`);
console.log(`Distinct challengers: ${challengers} in the 7 days to ${latest?.day ?? '–'}`);
console.log(`New players by link:  ${newcomers}`);
console.log(`K factor:             ${challengers ? (newcomers / challengers).toFixed(2) : '–'}${days === 7 ? '' : ' (newcomers over the whole window, challengers over its last 7 days)'}`);

// The features that came later (server/duelStats.ts): direct rematches, rivalries, the duel of the day, the Home's card.
const direct = (m) => sum(m, ['direct']);
const asked = direct('after_win') + direct('after_loss') + direct('after_draw');
console.log(`
Direct rematches:     ${direct('created')} sent, ${direct('accepted')} accepted (${pct(direct('accepted'), direct('created'))}), ${direct('done')} played to the end, ${direct('expired')} expired`);
console.log(`  after a win:        ${direct('after_win')} (${pct(direct('after_win'), asked)})`);
console.log(`  after a defeat:     ${direct('after_loss')} (${pct(direct('after_loss'), asked)})`);
console.log(`  after a draw:       ${direct('after_draw')}`);
console.log(`  refused by a limit: ${direct('blocked')} (one already waiting, one incoming, or 3 in all)`);
console.log(`Rivalries:            ${sum('formed', ['rivalry'])} born, ${sum('muted', ['rivalry'])} muted`);
console.log(`Duel of the day:      ${sum('played', ['daily'])} played, ${sum('matched', ['daily'])} found someone waiting (${pct(sum('matched', ['daily']), sum('played', ['daily']))})`);
console.log(`Accepted from Home:   ${sum('home')} (${pct(sum('home'), sum('accepted'))} of the seats taken)`);

// The Challenges leaderboard: how many people earned challenge points in the last two weeks (rows of the leaderboard
// itself, kept 2 weeks: only counted here, never listed).
const board = sql(`SELECT week, COUNT(*) AS players FROM entries WHERE ex = '_duels' GROUP BY week ORDER BY week DESC LIMIT 2`);
for (const w of board) console.log(`Challenges leaderboard ${w.week}: ${w.players} players with points`);

// Who comes back (server/duelStats.ts, kind 'return'): of the devices that trained for the first time on a day, how
// many trained again 7 to 13 days later. Always the last 5 weeks; a day is complete once its 13 days are over.
const DAY = 86_400_000;
const returns = sql(`SELECT day, metric, n FROM duel_stats WHERE kind = 'return' AND day >= '${dayOf(Date.now() - 35 * DAY)}'`);
if (returns.length) {
  const starts = {};
  const startOf = (d) => (starts[d] ??= { app: { new: 0, back: 0 }, web: { new: 0, back: 0 } });
  for (const { day, metric, n } of returns) {
    const [what, where, after] = metric.split('_');
    startOf(what === 'new' ? day : dayOf(Date.parse(day) - after * DAY))[where][what] += n;
  }
  const list = Object.entries(starts).sort(([a], [b]) => (a < b ? -1 : 1));
  // The day still open counts too: complete from the 14th day after the start.
  const complete = (d) => Date.parse(d) + 14 * DAY <= Date.now();
  console.log('\nWho comes back (by first day of training: devices new → trained again 7 to 13 days later):');
  console.table(
    Object.fromEntries(
      list.map(([d, { app, web }]) => [d, { 'app new': app.new, 'app back': app.back, 'app %': pct(app.back, app.new), 'web new': web.new, 'web back': web.back, 'web %': pct(web.back, web.new), complete: complete(d) ? 'yes' : 'not yet' }]),
    ),
  );
  const done = list.filter(([d]) => complete(d)).map(([, v]) => v);
  const tot = (where, what) => done.reduce((s, v) => s + v[where][what], 0);
  console.log(
    done.length
      ? `  complete days together: app ${tot('app', 'back')} of ${tot('app', 'new')} (${pct(tot('app', 'back'), tot('app', 'new'))}), browser ${tot('web', 'back')} of ${tot('web', 'new')} (${pct(tot('web', 'back'), tot('web', 'new'))})`
      : '  no complete day yet: the percentages can only grow',
  );
}

// The devices in use each week (server/duelStats.ts, kind 'active'): each counted once a week, so a week's sum is
// devices. Always the last 8 weeks, Monday to Sunday (UTC).
const { weekOf } = await import('../src/community.ts');
const active = sql(`SELECT day, metric, n FROM duel_stats WHERE kind = 'active' AND day >= '${weekOf(Date.now() - 49 * DAY)}'`);
if (active.length) {
  const weeks = {};
  for (const { day, metric, n } of active) {
    const w = (weeks[weekOf(Date.parse(day))] ??= {});
    w[metric] = (w[metric] ?? 0) + n;
  }
  const row = (w, where) => {
    const [oNew = 0, oBack = 0, pNew = 0, pBack = 0] = ['open', 'play'].flatMap((a) => ['new', 'back'].map((s) => w[`${a}_${where}_${s}`]));
    return { [`${where} open`]: oNew + oBack, [`${where} back`]: oBack, [`${where} trained`]: pNew + pBack, [`${where} trained back`]: pBack };
  };
  console.log('\nDevices in use each week (each counted once; back: already used in an earlier week):');
  console.table(
    Object.fromEntries(
      Object.entries(weeks)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([w, v]) => [w, { ...row(v, 'app'), ...row(v, 'web'), complete: Date.parse(w) + 7 * DAY <= Date.now() ? 'yes' : 'not yet' }]),
    ),
  );
  console.log('  "app open" of a complete week against the installed base on Google Play: the installs really in use');
}

// Visits from a game's page on the site (/games/<slug> → "Play"): the app opened, the first round begun, finished.
const page = all.filter((r) => r.kind === 'page');
if (page.length) {
  const byDay = {};
  for (const r of page) (byDay[r.day] ??= { arrived: 0, started: 0, done: 0 })[r.metric] = r.n;
  console.log('\nFrom a game page to its first round (arrived → started → done):');
  console.table(
    Object.fromEntries(
      Object.entries(byDay).map(([d, v]) => [d, { ...v, 'started %': pct(v.started, v.arrived), 'done %': pct(v.done, v.arrived) }]),
    ),
  );
}

// The Synapse Sudoku Dojo (server/duelStats.ts, kind 'sudoku'). The app's counts are devices: each sends a metric at
// most once a day, so a day's «solved» is how many devices solved at least one grid.
const sdk = all.filter((r) => r.kind === 'sudoku');
if (sdk.length) {
  const of = (metric) => sdk.filter((r) => r.metric === metric).reduce((s, r) => s + r.n, 0);
  const at = (d, metric) => sdk.find((r) => r.day === d && r.metric === metric)?.n ?? 0;
  const lastOf = (metric) => sdk.filter((r) => r.metric === metric).at(-1);
  // People who trained each day (the anonymous signals, any activity), to see the Dojo's share of them.
  const trained = Object.fromEntries(
    sql(`SELECT day, SUM(n) AS n FROM community_days WHERE day BETWEEN '${from}' AND '${to}' GROUP BY day`).map((r) => [r.day, r.n]),
  );
  const daysIn = [...new Set(sdk.map((r) => r.day))].sort();
  console.log('\nSynapse Sudoku Dojo, devices a day (opened → started → solved; share of those who trained that day):');
  console.table(
    Object.fromEntries(
      daysIn.map((d) => [
        d,
        {
          opened: at(d, 'opened'),
          started: at(d, 'started'),
          solved: at(d, 'solved'),
          'solved %': pct(at(d, 'solved'), at(d, 'opened')),
          new: at(d, 'first'),
          back: at(d, 'back'),
          'back %': pct(at(d, 'back'), at(d, 'started')),
          'of trained': pct(at(d, 'solved'), trained[d] ?? 0),
          push: at(d, 'from_push'),
          site: at(d, 'from_site'),
        },
      ]),
    ),
  );
  console.log('(back: began a grid after beginning one on an earlier day, share of started; counted from version 0.50.1)');
  const MODES = ['daily', 'free', 'learn', 'exam', 'variant', 'challenge', 'couch'];
  console.log(`What they finished (device-days): ${MODES.map((m) => `${m} ${of(`m_${m}`)}`).join(' · ')}`);
  console.log(`Belts reached:        ${[1, 2, 3, 4, 5, 6, 7].map((b) => `${b}:${of(`belt${b}`)}`).join(' ')}`);
  const roll = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => lastOf(`roll${b}`)?.n ?? 0);
  console.log(`Roll of belts (online players, latest): ${roll.join(' / ')}`);
  console.log(`Daily boards:         ${of('board_players')} entries over the window · leagues: ${lastOf('league_players')?.n ?? 0} players in the latest week`);
  const ch = (m) => of(`ch_${m}`);
  const chLatest = lastOf('ch_challengers7');
  console.log(
    `Sudoku challenges:    ${ch('created')} created, ${ch('opened')} links opened, ${ch('accepted')} accepted, ${ch('done')} played to the end, ${ch('expired')} expired, ${ch('ghost')} answered by a ghost`,
  );
  console.log(
    `  newcomers ${ch('newcomers')}, challengers ${chLatest?.n ?? 0} in the 7 days to ${chLatest?.day ?? '–'}, K ${chLatest?.n ? (ch('newcomers') / chLatest.n).toFixed(2) : '–'}`,
  );
  console.log(`Reminders:            ${of('push_on')} turned on, ${of('push_off')} turned off, ${of('push_sent')} sent, ${of('from_push')} + ${of('from_mind')} opened (sudoku + daily challenge)`);
  console.log(
    `  offered after a game to ${of('rm_seen')} device-days: ${of('rm_yes')} yes (${pct(of('rm_yes'), of('rm_seen'))}), ${of('rm_no')} no, ${of('rm_denied')} permission refused; after the daily sudoku to ${of('rm_seen_sdk')}`,
  );
  // From version 0.66.1. Each at most once a day per device: someone who tries again can be in two counts.
  console.log(
    `  "Turn on" tapped by ${of('rm_tap')}; stopped by the network ${of('rm_err_offline')}, by the server ${of('rm_err_server')}, by the browser's push service ${of('rm_err_push')}`,
  );
  // From version 0.52.0. A share of returning devices among those with a look of their own, against all the others.
  const own = of('look_on') + of('look_back');
  console.log(
    `Appearance:           opened ${of('look_open')}, changed ${of('look_set')}; grids begun with a look of one's own by ${own} device-days, ${pct(of('look_back'), own)} of them back from an earlier day (all the others: ${pct(of('back') - of('look_back'), of('started') - own)})`,
  );
}
