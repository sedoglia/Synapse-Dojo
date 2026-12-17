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

export type StatMetric =
  | 'created'
  | 'rematches'
  | 'opened'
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
  | FunnelStep;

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

/** Adds one to a metric of today; with `cap`, not once it has reached it (nothing is written then). */
export const countStat = (db: D1Database, kind: string, metric: StatMetric, now = Date.now(), cap = Number.MAX_SAFE_INTEGER) =>
  db
    .prepare('INSERT INTO duel_stats (day, kind, metric, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + 1 WHERE n < ?')
    .bind(day(now), kind, metric, cap);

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
  const outcome = `CASE
      WHEN d.ghost IS NOT NULL AND d.kind = 'open' THEN 'ghost'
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
            FROM duels d WHERE d.closed IS NULL AND d.id IN (${oldDuels}) GROUP BY 1, 2, 3
          ON CONFLICT (day, kind, metric) DO UPDATE SET n = n + excluded.n`,
      )
      .bind(cutoff),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'all', 'challengers', (${challengers}))`)
      .bind(yesterday, start(yesterday), start(today)),
    db
      .prepare(`INSERT OR REPLACE INTO duel_stats (day, kind, metric, n) VALUES (?1, 'all', 'challengers7', (${challengers}))`)
      .bind(yesterday, start(weekStart), start(today)),
    db.prepare('DELETE FROM duel_stats WHERE day < ?').bind(day(now - KEEP_STATS_DAYS * DAY)),
  ];
}
