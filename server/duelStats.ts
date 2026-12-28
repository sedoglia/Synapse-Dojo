// Anonymous daily counts of the challenges (migrations/0011_duel_stats.sql): is the challenge link spreading the app?
// The key number is the K factor, new players brought by a link per player who challenges: above 0.3–0.5 every
// promotion is multiplied. scripts/duel-stats.mjs reads the table and prints the funnel and K.
//
// Only numbers per UTC day, kind and metric: nothing about a player, a duel or a network is kept here, so the counts
// stay after the duels themselves are deleted. Counted as things happen: created, rematches, opened (once per duel,
// the first time someone who is not playing in it loads it), accepted (a seat taken), newcomers (accepted by someone
// who had never played), done (closed with every result in). Counted by the nightly cleanup, when it deletes a duel
// a week after it ended: expired (nobody answered), ghost (an open challenge answered by a ghost), done (a team
// match closed at its deadline with both teams played). Set by the nightly cleanup: challengers and challengers7,
// the distinct challengers of the previous day and of the 7 days ending then.
//
// The features that came later, with the same rule (a number per day, nothing else) and the same table, whose kind
// and metric are free text (no migration needed):
// - kind 'direct', a direct rematch from a rivalry (server/rematch.ts), with the usual funnel (created, accepted, done,
//   expired) and: after_win / after_loss / after_draw (how the challenger's last duel with that rival ended, to see
//   whether rematches chase losses), blocked (asked for one while one was already waiting, or at the limit; once a day per player and rivalry);
// - kind 'rivalry': formed (two people finished their RIVALRY_MIN-th duel together), muted;
// - kind 'daily', the duel of the day: played (posted or taken), matched (taken: someone of that level was waiting);
// - metric 'home' under any kind: a challenge accepted from the Home's card (the app says so with a yes, never stored);
// - kind 'page', not a challenge: how far visitors who opened a game from its page on the site got (functions/api/funnel.ts):
//   arrived (the app opened), started (the first round begun), done (the first round finished).
// - kind 'sudoku', the Synapse Sudoku Dojo:
//   - sent by the app, at most once a day per device and metric (functions/api/funnel.ts, SUDOKU_METRICS): opened,
//     started, solved (the Dojo's day), first (someone entered it for the first time), back (a grid begun
//     by a device that had begun one on an earlier day), m_* (what they finished: daily,
//     free, learn, exam, variant, challenge, couch), belt1…belt7 (a belt reached), from_push / from_site (the Dojo
//     opened from a reminder or from the site's sudoku pages); and, for the reminders of the whole app: rm_seen (the
//     offer shown after a game, screens/remind.ts), rm_yes, rm_no, rm_denied (yes, then no to the browser's question),
//     rm_tap ("Turn on" tapped), rm_err_offline, rm_err_server, rm_err_push (then stopped by the network, by the
//     server or by the browser's push service; a tap with no outcome was left waiting),
//     rm_seen_sdk (the offer shown after the daily sudoku), from_mind (the app opened from a daily challenge reminder);
//     look_open (the Appearance dialog opened), look_set (a theme or a size chosen), look_on / look_back (a grid begun
//     with a look of one's own, by a device new to the sudoku / back from an earlier day: against started and back);
//   - counted by the server: ch_* the funnel of the sudoku challenges, also counted under their usual kind
//     (countDuel), so the totals of every challenge stay as they were; push_on, push_off, push_sent (server/push.ts);
//   - set by the nightly cleanup (server/sudoku.ts sudokuSnapshots): board_players (the daily boards of the day before),
//     league_players (the week's leagues), roll0…roll7 (the roll of belts, as the app shows it), ch_challengers / ch_challengers7.
// - kind 'return', who comes back (src/community.ts, RETURN_METRICS): new_app / new_web (a device's first day of
//   training, in the Android or installed app or in a browser) and back_app_7…back_web_13 (that device trained again
//   for the first time in its second week, that many days later: they belong to the day of the new_ ones that many days before).
// - kind 'active', the devices in use each week (src/community.ts, ACTIVE_METRICS): open_* (the app opened) and play_*
//   (trained), each at most once a week per device, on the day it happened: the sum of a week, Monday to Sunday, is
//   devices. _app / _web as above; _new the first week on that device, _back it had been used in an earlier one.

export type StatMetric =
  | 'created'
  | 'rematches'
  | 'opened'
  | 'posted'
  | 'accepted'
  | 'newcomers'
  | 'done'
  | 'home'
  | 'after_win'
  | 'after_loss'
  | 'after_draw'
  | 'blocked'
  | 'formed'
  | 'muted'
  | 'played'
  | 'matched'
  | FunnelStep
  | SudokuMetric
  | ReturnMetric
  | ActiveMetric
  | `ch_${string}`
  | 'push_on'
  | 'push_off'
  | 'push_sent';

/** What the app may report about the Synapse Sudoku Dojo (kind 'sudoku'): each at most once a day per device. */
export const SUDOKU_METRICS = [
  'opened',
  'started',
  'solved',
  'first',
  'back',
  'm_daily',
  'm_free',
  'm_learn',
  'm_exam',
  'm_variant',
  'm_challenge',
  'm_couch',
  'belt1',
  'belt2',
  'belt3',
  'belt4',
  'belt5',
  'belt6',
  'belt7',
  'from_push',
  'from_site',
  'rm_seen',
  'rm_yes',
  'rm_no',
  'rm_denied',
  'rm_tap',
  'rm_err_offline',
  'rm_err_server',
  'rm_err_push',
  'rm_seen_sdk',
  'from_mind',
  'look_open',
  'look_set',
  'look_on',
  'look_back',
] as const;
export type SudokuMetric = (typeof SUDOKU_METRICS)[number];
/**
 * At most this many a day for each Dojo metric: one device sends each once a day. Opening the Dojo comes from every
 * visit (656 in the first 8 hours, on 2026-12-20), the rest only from those who play (111 began a grid that day): each
 * cap stays well above its real count, and all 35 together at most 34,000 writes even in a loop. With the page funnel
 * (14,000), the returns (4,800), the weekly devices (8,000) and the reminders (server/push.ts) the requests without an identity
 * stay around two thirds of the database's daily writes.
 */
const SUDOKU_VISIT_CAP = 3_000;
const SUDOKU_PLAY_CAP = 1_000;
/** The answers to the reminder's offer and the choices of look: each device gives one or two in all. */
const REMINDER_CAP = 500;
export const sudokuDayCap = (metric: SudokuMetric) =>
  metric === 'opened' || metric === 'from_site' ? SUDOKU_VISIT_CAP : (metric.startsWith('rm_') && metric !== 'rm_seen') || metric === 'look_open' || metric === 'look_set' ? REMINDER_CAP : SUDOKU_PLAY_CAP;

/** Who comes back, sent by the app (kind 'return'): each device once as new and at most once as back. */
export type ReturnMetric = `new_${'app' | 'web'}` | `back_${'app' | 'web'}_${7 | 8 | 9 | 10 | 11 | 12 | 13}`;
export const RETURN_METRICS: readonly ReturnMetric[] = (['app', 'web'] as const).flatMap((w) => [`new_${w}` as const, ...([7, 8, 9, 10, 11, 12, 13] as const).map((d) => `back_${w}_${d}` as const)]);
/** A day's cap for each, well above the 160 or so devices that train in a day: at most 4,800 writes in all. */
export const returnDayCap = (metric: ReturnMetric) => (metric.startsWith('new_') ? 1_000 : 200);

/** The devices in use each week, sent by the app (kind 'active'): each at most once a week per device. */
export type ActiveMetric = `${'open' | 'play'}_${'app' | 'web'}_${'new' | 'back'}`;
export const ACTIVE_METRICS: readonly ActiveMetric[] = (['open', 'play'] as const).flatMap((a) => (['app', 'web'] as const).flatMap((w) => (['new', 'back'] as const).map((s) => `${a}_${w}_${s}` as const)));
/**
 * A day's cap for each. The fullest day is Monday, when every device in use is at its first of the week: about 270 open
 * the app and 160 train in a day (December 2026). At most 8,000 writes in all.
 */
export const activeDayCap = (metric: ActiveMetric) => (metric.startsWith('open_') ? 1_500 : 500);

/** The steps of a visit from a game's page to its first finished round (functions/api/funnel.ts). */
export const FUNNEL_STEPS = ['arrived', 'started', 'done'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];
/**
 * At most this many a day for each step: a loop stops there without writing, so the funnel can take at most 14,000 of
 * the database's 100,000 daily writes. Arrivals come from every visit to a game's page (1,336 on 2026-12-17, with the
 * ads running), the later steps only from those who play (under 60 a day): each cap stays well above its real count.
 */
export const FUNNEL_DAY_CAP: Record<FunnelStep, number> = { arrived: 10_000, started: 2_000, done: 2_000 };

/** The kind a duel is counted under: a team match posted in a group is a group challenge, a duel with a recipient a direct rematch. */
export const statKind = (duel: { kind: string; grp?: string | null; target?: string | null }) =>
  duel.grp ? 'group' : duel.target ? 'direct' : duel.kind;

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Whether a duel's games (JSON in the table, or the list) are a Sudoku challenge. */
export const isSudokuDuel = (games: string | { ex: string }[]) =>
  (typeof games === 'string' ? (JSON.parse(games) as { ex: string }[]) : games).some((g) => g.ex === 'sudoku');
/** The SQL test for the same, on the duels table (aliased d). */
export const SUDOKU_DUEL_SQL = `d.games LIKE '%"ex":"sudoku"%'`;

/** Adds one to a metric of today; with `cap`, not once it has reached it (nothing is written then). */
export const countStat = (db: D1Database, kind: string, metric: StatMetric, now = Date.now(), cap = Number.MAX_SAFE_INTEGER) =>
  db
    .prepare('INSERT INTO duel_stats (day, kind, metric, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + 1 WHERE n < ?')
    .bind(day(now), kind, metric, cap);

/**
 * A challenge's count under its usual kind and, for a Sudoku challenge, once more under kind 'sudoku' with ch_ before
 * the metric: the Dojo's challenges can be read apart while the totals of every challenge stay as they were.
 */
export const countDuel = (db: D1Database, duel: { kind: string; grp?: string | null; target?: string | null; games: string | { ex: string }[] }, metric: StatMetric, now = Date.now()) => [
  countStat(db, statKind(duel), metric, now),
  ...(isSudokuDuel(duel.games) ? [countStat(db, 'sudoku', `ch_${metric}`, now)] : []),
];

/** Adds `n` to a metric of a day at once (a run of the reminders, say), only if there is something to add. */
export const addStat = (db: D1Database, kind: string, metric: StatMetric, n: number, now = Date.now()) =>
  db
    .prepare('INSERT INTO duel_stats (day, kind, metric, n) VALUES (?, ?, ?, ?) ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + excluded.n')
    .bind(day(now), kind, metric, n);

/** Aggregated counts are not personal data, but nobody needs them forever. */
const KEEP_STATS_DAYS = 730;
const DAY = 86_400_000;

/**
 * The cleanup's part, run in its batch before it deletes old duels (`oldDuels` selects them, bound to `cutoff`):
 * how the duels about to go ended, and the distinct challengers of the last day and week.
 */
export function statsBeforeCleanup(db: D1Database, oldDuels: string, cutoff: number, now: number) {
  const today = day(now);
  const yesterday = day(now - DAY);
  const weekStart = day(now - 7 * DAY);
  // Unclosed duels about to be deleted: answered by a ghost, a team match that both teams played, or expired.
  // A ghost also closes its duel when someone looks at it (loadDuel in server/duels.ts): those are counted here too.
  const byGhost = `EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id AND p.player_id LIKE 'ghost:%')`;
  const outcome = `CASE
      WHEN ${byGhost} THEN 'ghost'
      WHEN d.ghost IS NOT NULL AND d.kind = 'open'
        AND EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id AND p.role = 'a' AND p.finished IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id AND p.role = 'b') THEN 'ghost'
      WHEN d.kind = 'team'
        AND EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id AND p.role LIKE 'a%' AND p.finished IS NOT NULL)
        AND EXISTS (SELECT 1 FROM duel_players p WHERE p.duel_id = d.id AND p.role LIKE 'b%' AND p.finished IS NOT NULL) THEN 'done'
      ELSE 'expired' END`;
  const challengers = `SELECT COUNT(DISTINCT p.player_id) FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role IN ('a', 'a1')
      WHERE d.created >= ?2 AND d.created < ?3`;
  const start = (d: string) => Date.parse(`${d}T00:00:00Z`);
  return [
    db
      .prepare(
        `INSERT INTO duel_stats (day, kind, metric, n)
          SELECT strftime('%Y-%m-%d', d.expires / 1000, 'unixepoch'),
                 CASE WHEN d.grp IS NOT NULL THEN 'group' WHEN d.target IS NOT NULL THEN 'direct' ELSE d.kind END, ${outcome}, COUNT(*)
            FROM duels d WHERE (d.closed IS NULL OR ${byGhost}) AND d.id IN (${oldDuels}) GROUP BY 1, 2, 3
          ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + excluded.n`,
      )
      .bind(cutoff),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'all', 'challengers', (${challengers}))`)
      .bind(yesterday, start(yesterday), start(today)),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'all', 'challengers7', (${challengers}))`)
      .bind(yesterday, start(weekStart), start(today)),
    // The same for the Sudoku challenges alone: how they ended, and who challenged (for the Dojo's own K factor).
    db
      .prepare(
        `INSERT INTO duel_stats (day, kind, metric, n)
          SELECT strftime('%Y-%m-%d', d.expires / 1000, 'unixepoch'), 'sudoku', 'ch_' || ${outcome}, COUNT(*)
            FROM duels d WHERE (d.closed IS NULL OR ${byGhost}) AND ${SUDOKU_DUEL_SQL} AND d.id IN (${oldDuels}) GROUP BY 1, 3
          ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + excluded.n`,
      )
      .bind(cutoff),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'sudoku', 'ch_challengers', (${challengers} AND ${SUDOKU_DUEL_SQL}))`)
      .bind(yesterday, start(yesterday), start(today)),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'sudoku', 'ch_challengers7', (${challengers} AND ${SUDOKU_DUEL_SQL}))`)
      .bind(yesterday, start(weekStart), start(today)),
    db.prepare('DELETE FROM duel_stats WHERE day < ?').bind(day(now - KEEP_STATS_DAYS * DAY)),
  ];
}
