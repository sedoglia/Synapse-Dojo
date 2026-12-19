// The «Challenges» leaderboard and the private rivalries (docs/basi-scientifiche.md §2.11, migrations/0012).
//
// Challenge points count how many challenges someone plays and with how many different people, never who wins:
// a contest whose winner is told "you are better" lowers the loser's intrinsic motivation (Reeve & Deci 1996;
// Deci, Koestner & Ryan 1999), and with players matched by level a count of wins would mostly measure how much one
// plays. A daily cap keeps it about spreading play over the week (Cepeda et al. 2006), not playing for hours.
//
// A rivalry is the running score between two people who keep challenging each other, seen only by the two of them,
// over their last 10 duels: a close, known opponent raises effort (Kilduff, Elfenbein & Staw 2010), a short window
// keeps a bad streak from becoming a permanent verdict. No prize ever depends on it.
import { isoWeek, type Env } from './board';
import { isGhost, type DuelRow, type PlayerRow } from './duels';
import { countStat } from './duelStats';
import { tally, type Comparable } from '../src/duelCompare';

/** The row of `entries` that holds a member's challenge points for a week. */
export const DUELS_ROW = '_duels';
/** The row of the Synapse Sudoku Dojo's Arena: the same points, from the Sudoku challenges alone. */
export const ARENA_ROW = '_arena';
export const POINTS = { duel: 3, series: 5, team: 3, ghost: 1, newFoe: 2 } as const;
/** Challenge points a day: about five challenges. */
export const DUEL_DAY_CAP = 15;
/** Duels a day with the same opponent that earn points: rematches stay free, they just stop adding up. */
export const SAME_FOE_PER_DAY = 2;
/** Duels a rivalry remembers, and how many make one. */
export const RIVALRY_LENGTH = 10;
export const RIVALRY_MIN = 2;
export const KEEP_RIVALRY_DAYS = 60;

const DAY = 86_400_000;
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Monday of the UTC week of `ms`, as "YYYY-MM-DD". */
const mondayKey = (ms: number) => {
  const d = new Date(ms);
  return dayKey(ms - ((d.getUTCDay() + 6) % 7) * DAY);
};

const teamOf = (p: PlayerRow) => p.role[0];
const parse = (v: string | null): Comparable[] => (v ? (JSON.parse(v) as Comparable[]) : []);

/**
 * Credits the challenge points a finished duel or team match owes and is not yet credited, and records the duel in
 * the rivalry of its two players. Call it with the duel's current rows after anyone finishes, and when an open
 * challenge gets its ghost. Each seat is claimed once (pts NULL → set), so two calls at once never pay twice.
 * - duel, series, open challenge: once both have played; the challenger alone gets the ghost's point;
 * - team match: every member who has played, once both teams have at least one result.
 */
export async function settleDuel(env: Env, duel: DuelRow, players: PlayerRow[], now = Date.now()): Promise<void> {
  const owed: { p: PlayerRow; foe: null; base: number }[] = [];
  if (duel.kind === 'team') {
    const played = players.filter((p) => p.finished);
    if (!played.some((p) => teamOf(p) === 'a') || !played.some((p) => teamOf(p) === 'b')) return;
    for (const p of played) if (p.pts === null) owed.push({ p, foe: null, base: POINTS.team });
  } else {
    const a = players.find((p) => p.role === 'a');
    const b = players.find((p) => p.role === 'b');
    if (!a?.finished || !b?.finished) return;
    if (isGhost(b)) {
      if (a.pts === null) owed.push({ p: a, foe: null, base: POINTS.ghost });
    } else {
      const base = duel.kind === 'series' ? POINTS.series : POINTS.duel;
      // The challenger's seat is claimed once: whoever claims it also records the duel in the rivalry.
      if (await credit(env, duel, a, b, base, now)) await recordRivalry(env, a, b, now);
      await credit(env, duel, b, a, base, now);
      return;
    }
  }
  for (const o of owed) await credit(env, duel, o.p, o.foe, o.base, now);
}

/** Pays one seat what it is owed; returns false if it was already claimed. */
async function credit(env: Env, duel: DuelRow, p: PlayerRow, foe: PlayerRow | null, base: number, now: number): Promise<boolean> {
  const db = env.DB;
  const day = dayKey(now);
  // Claim the seat first: whoever gets here second finds it taken and pays nothing.
  const claim = await db.prepare('UPDATE duel_players SET pts = 0, pts_day = ? WHERE duel_id = ? AND role = ? AND pts IS NULL').bind(day, duel.id, p.role).run();
  if (!claim.meta.changes) return false;
  if (isGhost(p) || !(await db.prepare('SELECT 1 FROM players WHERE id = ?').bind(p.player_id).first())) return true; // guests have no board

  let pts = base;
  if (foe) {
    // Earlier duels with this opponent credited to this player: today (the cap) and this week (a new opponent?).
    const earlier = await db
      .prepare(
        `SELECT SUM(m.pts_day = ?3) AS today, COUNT(*) AS week FROM duel_players m
           JOIN duel_players o ON o.duel_id = m.duel_id AND o.role != m.role AND o.player_id = ?2
          WHERE m.player_id = ?1 AND m.pts_day >= ?4 AND m.duel_id != ?5`,
      )
      .bind(p.player_id, foe.player_id, day, mondayKey(now), duel.id)
      .first<{ today: number | null; week: number }>();
    if ((earlier?.today ?? 0) >= SAME_FOE_PER_DAY) return true;
    if (!earlier?.week) pts += POINTS.newFoe;
  }

  const week = isoWeek(new Date(now));
  const slot = `$[${(new Date(now).getUTCDay() + 6) % 7}]`;
  // All in SQL, so two duels ending at once for the same player both count: SET reads the row as it was.
  const today = `json_extract(day_counts, ?4)`;
  const add = (row: string) => [
    db.prepare(`INSERT OR IGNORE INTO entries (player_id, week, ex, day_counts, points, updated, points_at) VALUES (?, ?, ?, '[0,0,0,0,0,0,0]', 0, ?, ?)`)
      .bind(p.player_id, week, row, now, now),
    db.prepare(
      `UPDATE entries SET
         points = points + MAX(0, MIN(?5, ?6 - ${today})),
         points_at = CASE WHEN ${today} < ?6 THEN ?3 ELSE points_at END,
         day_counts = json_set(day_counts, ?4, MIN(?6, ${today} + ?5)),
         updated = ?3
       WHERE player_id = ?1 AND week = ?2 AND ex = ?7`,
    ).bind(p.player_id, week, now, slot, pts, DUEL_DAY_CAP, row),
  ];
  // A Sudoku challenge counts for the Challenges and, on its own row, for the Dojo's Arena.
  const sudoku = (JSON.parse(duel.games) as { ex: string }[]).some((g) => g.ex === 'sudoku');
  await db.batch([
    ...add(DUELS_ROW),
    ...(sudoku ? add(ARENA_ROW) : []),
    db.prepare('UPDATE duel_players SET pts = ? WHERE duel_id = ? AND role = ?').bind(pts, duel.id, p.role),
    // A member who only duels stays on the board like one who trains.
    db.prepare('UPDATE players SET last_seen = ? WHERE id = ?').bind(now, p.player_id),
  ]);
  return true;
}

export interface RivalryEntry {
  /** 1 if a won, -1 if b won, 0 for a draw. */
  r: number;
  /** 1 if decided by one right answer or less. */
  c: number;
  t: number;
}

/** Adds a finished one-on-one duel to the rivalry of its two players (kept ordered: a_id < b_id). */
async function recordRivalry(env: Env, x: PlayerRow, y: PlayerRow, now: number) {
  const [a, b] = x.player_id < y.player_id ? [x, y] : [y, x];
  const ra = parse(a.results);
  const rb = parse(b.results);
  const { mine, theirs } = tally(ra, rb);
  const gap = ra.reduce((sum, s, i) => sum + Math.abs(s.ok - (rb[i]?.ok ?? 0)), 0);
  const entry: RivalryEntry = { r: Math.sign(mine - theirs), c: gap <= 1 ? 1 : 0, t: now };
  const db = env.DB;
  const row = await db.prepare('SELECT history FROM rivalries WHERE a_id = ? AND b_id = ?').bind(a.player_id, b.player_id).first<{ history: string }>();
  const history = [...(row ? (JSON.parse(row.history) as RivalryEntry[]) : []), entry].slice(-RIVALRY_LENGTH);
  await db.batch([
    db
      .prepare('INSERT INTO rivalries (a_id, b_id, history, updated) VALUES (?, ?, ?, ?) ON CONFLICT (a_id, b_id) DO UPDATE SET history = excluded.history, updated = excluded.updated')
      .bind(a.player_id, b.player_id, JSON.stringify(history), now),
    // A rivalry is born when it starts being shown: only the number per day (server/duelStats.ts).
    ...(history.length === RIVALRY_MIN ? [countStat(db, 'rivalry', 'formed', now)] : []),
  ]);
}

/** One rivalry as one of its two players sees it. */
export interface RivalryView {
  /** The other player's nickname code. */
  name: number;
  mine: number;
  theirs: number;
  draws: number;
  /** Duels decided by one right answer or less. */
  close: number;
  /** Duels counted (at most RIVALRY_LENGTH). */
  n: number;
  /** When the last one ended. */
  last: number;
  /** This player has a direct rematch waiting for the other one (server/rematch.ts): one at a time per rivalry. */
  pending: boolean;
  /** The code of a direct rematch the other one has played for this player, to answer it: rematches never cross. */
  incoming: string | null;
}

/**
 * This player's rivalries with at least RIVALRY_MIN duels, the most recent first. A rivalry this player muted is left
 * out (the other player still sees it, and is never told).
 */
export async function rivalriesOf(env: Env, me: string, limit = 20, now = Date.now()): Promise<RivalryView[]> {
  const { results } = await env.DB.prepare(
    `SELECT x.history, x.updated, x.side,
            COALESCE((SELECT name_code FROM players WHERE id = x.other), (SELECT name_code FROM duel_guests WHERE id = x.other)) AS name,
            EXISTS (SELECT 1 FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
                     WHERE d.target = x.other AND p.player_id = ?1 AND d.closed IS NULL AND d.expires > ?3) AS pending,
            (SELECT d.code FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
              WHERE d.target = ?1 AND p.player_id = x.other AND p.finished IS NOT NULL AND d.closed IS NULL AND d.expires > ?3
                AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b') LIMIT 1) AS incoming
       FROM (SELECT history, updated, CASE WHEN a_id = ?1 THEN b_id ELSE a_id END AS other, CASE WHEN a_id = ?1 THEN 1 ELSE -1 END AS side
               FROM rivalries WHERE (a_id = ?1 AND muted_a = 0) OR (b_id = ?1 AND muted_b = 0)) x
      ORDER BY x.updated DESC LIMIT ?2`,
  )
    .bind(me, limit, now)
    .all<{ history: string; updated: number; name: number | null; pending: number; incoming: string | null; side: number }>();
  const out: RivalryView[] = [];
  for (const row of results) {
    const h = JSON.parse(row.history) as RivalryEntry[];
    if (h.length < RIVALRY_MIN || row.name === null) continue; // the other player is gone: nobody to challenge
    const side = row.side;
    out.push({
      name: row.name,
      mine: h.filter((e) => e.r === side).length,
      theirs: h.filter((e) => e.r === -side).length,
      draws: h.filter((e) => e.r === 0).length,
      close: h.filter((e) => e.c === 1).length,
      n: h.length,
      last: row.updated,
      pending: row.pending === 1,
      incoming: row.incoming,
    });
  }
  return out;
}

/** Retention: rivalries without a duel for 60 days, and those whose player no longer exists. */
export const cleanRivalries = (db: D1Database, now: number) => [
  db.prepare('DELETE FROM rivalries WHERE updated < ?').bind(now - KEEP_RIVALRY_DAYS * DAY),
  db.prepare(
    `DELETE FROM rivalries WHERE a_id NOT IN (SELECT id FROM players UNION SELECT id FROM duel_guests)
        OR b_id NOT IN (SELECT id FROM players UNION SELECT id FROM duel_guests)`,
  ),
];

/** A player's rivalries, when they delete their data. */
export const deleteRivalriesOf = (db: D1Database, id: string) => db.prepare('DELETE FROM rivalries WHERE a_id = ? OR b_id = ?').bind(id, id);
