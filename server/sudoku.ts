// The Synapse Sudoku Dojo online (migrations/0017_sudoku.sql, docs/basi-scientifiche.md §2.12): grids checked against the
// seed, the daily sudoku of each belt, the weekly belt leagues and the roll of belts.
//
// The server never trusts a grid from the phone: it rebuilds the puzzle from the bank, the date or the challenge
// seed (src/sudoku/deal.ts, the same code the app runs) and checks that the grid sent solves it. Times can still be
// made up, so the stakes stay low on purpose: points count regular play, never winning, and a time faster than
// anyone can type is refused.
import b1 from '../src/sudoku/banks/belt-1.json';
import b2 from '../src/sudoku/banks/belt-2.json';
import b3 from '../src/sudoku/banks/belt-3.json';
import b4 from '../src/sudoku/banks/belt-4.json';
import b5 from '../src/sudoku/banks/belt-5.json';
import b6 from '../src/sudoku/banks/belt-6.json';
import b7 from '../src/sudoku/banks/belt-7.json';
import variants from '../src/sudoku/banks/variants.json';
import { LIGHTNING, bankPuzzle, challengePuzzle, dailyPuzzle, emptyCells, solves, variantPuzzle } from '../src/sudoku/deal';
import { keepsVariant } from '../src/sudoku/variants';
import { isoWeek, shiftDay, type Env } from './board';

const BANKS: Record<number, string[]> = { 1: b1, 2: b2, 3: b3, 4: b4, 5: b5, 6: b6, 7: b7 };
export const bankOf = (belt: number) => BANKS[belt] ?? null;

const DAY = 86_400_000;
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Penalties in a challenge and on the daily board, said before playing: a mistake +20 s, a hint +60 s. */
export const ERROR_MS = 20_000;
export const HINT_MS = 60_000;
/** Nobody fills a cell faster than this, thinking included. */
const MS_PER_CELL = 350;
/** The longest time on the clock a grid may take: four hours. */
const MAX_MS = 4 * 3_600_000;

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** The order the cells were filled in and when (tenths of a second): for the reveal, at most one entry per cell. */
export function cleanSeq(v: unknown, cells: number): number[][] | null {
  if (!Array.isArray(v) || v.length > cells) return null;
  const out: number[][] = [];
  for (const x of v) {
    if (!Array.isArray(x) || x.length !== 2 || !int(x[0], 0, cells - 1) || !int(x[1], 0, MAX_MS / 100)) return null;
    out.push([x[0], x[1]]);
  }
  return out;
}

export interface SudokuPlay {
  /** Time on the clock, without penalties. */
  raw: number;
  errors: number;
  hints: number;
  seq: number[][];
}

/** Checks a solved grid against its puzzle and reads the play that goes with it; null if anything does not hold. */
export function checkPlay(puzzle: string, body: Record<string, unknown>): SudokuPlay | null {
  const { grid, raw, errors, hints, seq } = body;
  if (typeof grid !== 'string' || !solves(puzzle, grid)) return null;
  if (!int(raw, 0, MAX_MS) || !int(errors, 0, 500) || !int(hints, 0, 200)) return null;
  // A hint fills a cell for you: those cells take no typing time.
  if ((raw as number) < Math.max(0, emptyCells(puzzle) - (hints as number)) * MS_PER_CELL) return null;
  const clean = cleanSeq(seq ?? [], puzzle.length);
  if (!clean) return null;
  return { raw: raw as number, errors: errors as number, hints: hints as number, seq: clean };
}

export const penalised = (p: SudokuPlay) => p.raw + p.errors * ERROR_MS + p.hints * HINT_MS;

/** The puzzle of a challenge game (server/duels.ts parseResults). */
export const challengeGrid = (level: number, seed: string, index: number) => challengePuzzle(bankOf(level), level, seed, index);
export const isChallengeLevel = (level: number) => level === LIGHTNING || !!bankOf(level);

/**
 * A daily grid's date is the player's own day: today in UTC, or the day before or after (time zones). Returns the
 * puzzle, or null for any other date.
 */
export function dailyGrid(belt: unknown, date: unknown, now = Date.now()): string | null {
  if (!int(belt, 0, 7) || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const today = dayKey(now);
  if (date !== today && date !== shiftDay(today, -1) && date !== shiftDay(today, 1)) return null;
  return dailyPuzzle(belt === 0 ? null : bankOf(belt), belt, date);
}

/** A free grid of the bank, from its ref "b<belt>:<index>:<symmetry seed>" (src/sudoku/bank.ts dealFromBank). */
export function bankGrid(ref: unknown): { puzzle: string; belt: number } | null {
  const m = typeof ref === 'string' ? /^b([1-7]):(\d{1,4}):([0-9a-z]{1,12})$/.exec(ref) : null;
  if (!m) return null;
  const belt = Number(m[1]);
  const lines = bankOf(belt)!;
  const index = Number(m[2]);
  if (index >= lines.length) return null;
  return { puzzle: bankPuzzle(lines, index, m[3]), belt };
}

/**
 * A variant grid from its ref "v<x|k><level>:<index>:<symmetry seed>" (src/sudoku/bank.ts dealVariant), and whether
 * a grid solves it: the usual rules, then the variant's own (diagonals, cage sums).
 */
export function variantGrid(ref: unknown): { puzzle: string; level: number; check: (grid: string) => boolean } | null {
  const m = typeof ref === 'string' ? /^v([xk])([1-3]):(\d{1,4}):([0-9a-z]{1,12})$/.exec(ref) : null;
  if (!m) return null;
  const lines = (variants as Record<string, string[]>)[`${m[1]}${m[2]}`] ?? [];
  const made = variantPuzzle(lines, Number(m[3]), m[4]);
  if (!made) return null;
  return { puzzle: made.puzzle, level: Number(m[2]), check: (grid) => keepsVariant(grid, made.variant) };
}
/** League points of a variant grid by level: like a belt of the middle. */
export const VARIANT_POINTS = [0, 4, 6, 8];

// ---------- Leagues ----------

export const GROUP_SIZE = 20;
export const PROMOTED = 5;
export const DIVISIONS = 4;
/** League points a day: about a handful of grids. Spread over the week, not crammed into one evening. */
export const LEAGUE_DAY_CAP = 40;
/** Points of a grid of each belt: harder grids count more, but never so much that one long session decides a week. */
export const BELT_POINTS = [2, 3, 4, 5, 6, 7, 8, 9];

/** League points of a solved grid: at or above one's belt, by its belt; below it, 1; halved with hints. */
export function gridPoints(gridBelt: number, ownBelt: number, hints: number): number {
  const base = gridBelt >= ownBelt ? BELT_POINTS[gridBelt] : 1;
  return hints > 0 ? Math.ceil(base / 2) : base;
}

interface LeagueRow {
  player_id: string;
  name_code: number;
  pts: number;
  joined: number;
}

/**
 * The group of 20 a player sits in for a week: people of the same belt and division, in the order they joined. The
 * group is fixed when they join (joinWeek), so only its own rows are read, however many play that belt.
 */
export async function groupOf(env: Env, week: string, playerId: string): Promise<{ belt: number; division: number; members: LeagueRow[] } | null> {
  const me = await env.DB.prepare('SELECT belt, division, grp FROM sudoku_league WHERE week = ? AND player_id = ?')
    .bind(week, playerId)
    .first<{ belt: number; division: number; grp: number }>();
  if (!me) return null;
  const { results } = await env.DB.prepare(
    'SELECT player_id, name_code, pts, joined FROM sudoku_league WHERE week = ? AND belt = ? AND division = ? AND grp = ? LIMIT ?',
  )
    .bind(week, me.belt, me.division, me.grp, GROUP_SIZE * 2)
    .all<LeagueRow>();
  const members = results.sort((a, b) => b.pts - a.pts || a.joined - b.joined);
  return { belt: me.belt, division: me.division, members };
}

/** The ISO week before `week`. */
const weekBefore = (now: number) => isoWeek(new Date(now - 7 * DAY));

/**
 * The division a player starts a week in: one up if they finished last week in the first PROMOTED of their group
 * with some points, otherwise the one they had. Nobody ever goes down: the leagues reward coming back.
 */
async function divisionFor(env: Env, playerId: string, now: number): Promise<number> {
  // Played last week: the place in that group decides (the first 5 go up). Otherwise the division last held stays.
  const group = await groupOf(env, weekBefore(now), playerId);
  if (group) {
    const rank = group.members.findIndex((m) => m.player_id === playerId);
    if (rank >= 0 && rank < PROMOTED && group.members[rank].pts > 0) return Math.min(DIVISIONS - 1, group.division + 1);
    return group.division;
  }
  const kept = await env.DB.prepare('SELECT division FROM sudoku_divisions WHERE player_id = ?').bind(playerId).first<{ division: number }>();
  return kept?.division ?? 0;
}

/** Joins this week's league if not in it yet (with the belt the player has now). */
export async function joinWeek(env: Env, playerId: string, nameCode: number, belt: number, now = Date.now()): Promise<string> {
  const week = isoWeek(new Date(now));
  const there = await env.DB.prepare('SELECT 1 FROM sudoku_league WHERE week = ? AND player_id = ?').bind(week, playerId).first();
  if (there) return week;
  const division = await divisionFor(env, playerId, now);
  await env.DB.batch([
    // The group is the next one with room: those already in this belt and division this week, by 20 (cast: a number
    // bound from JavaScript may arrive as a real, and the group must be a whole one).
    env.DB.prepare(
      `INSERT OR IGNORE INTO sudoku_league (week, player_id, name_code, belt, division, joined, updated, grp)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, CAST((SELECT COUNT(*) FROM sudoku_league WHERE week = ?1 AND belt = ?4 AND division = ?5) / ?7 AS INTEGER))`,
    ).bind(week, playerId, nameCode, belt, division, now, GROUP_SIZE),
    env.DB.prepare('INSERT INTO sudoku_divisions (player_id, division, week) VALUES (?, ?, ?) ON CONFLICT (player_id) DO UPDATE SET division = excluded.division, week = excluded.week')
      .bind(playerId, division, week),
  ]);
  return week;
}

/**
 * Adds a grid's points to this week's league, within the daily cap, once per grid (`ref`). The player's day of the
 * week (0 Monday) comes from the app; the cap is per day of the week, as in the leaderboard (server/board.ts).
 * Returns the points actually added.
 */
export async function addPoints(env: Env, playerId: string, nameCode: number, belt: number, ref: string, pts: number, now = Date.now()): Promise<number> {
  const db = env.DB;
  const week = await joinWeek(env, playerId, nameCode, belt, now);
  const slot = `$[${(new Date(now).getUTCDay() + 6) % 7}]`;
  const row = await db.prepare('SELECT json_extract(day_counts, ?) AS today FROM sudoku_league WHERE week = ? AND player_id = ?')
    .bind(slot, week, playerId)
    .first<{ today: number }>();
  const add = Math.max(0, Math.min(pts, LEAGUE_DAY_CAP - (row?.today ?? 0)));
  // With the day's points already full nothing is written: grids sent past the cap cost no rows.
  if (!add) return 0;
  const fresh = await db.prepare('INSERT OR IGNORE INTO sudoku_counted (player_id, ref, created) VALUES (?, ?, ?)').bind(playerId, ref, now).run();
  if (!fresh.meta.changes) return 0;
  await db
    .prepare('UPDATE sudoku_league SET pts = pts + ?1, day_counts = json_set(day_counts, ?2, json_extract(day_counts, ?2) + ?1), updated = ?3 WHERE week = ?4 AND player_id = ?5')
    .bind(add, slot, now, week, playerId)
    .run();
  return add;
}

/** When the week ends (next Monday 00:00 UTC). */
export function weekEnds(now = Date.now()): number {
  const d = new Date(now);
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ((d.getUTCDay() + 6) % 7) * DAY;
  return monday + 7 * DAY;
}

// ---------- Cleanup ----------

const GONE = 'player_id NOT IN (SELECT id FROM players) AND player_id NOT IN (SELECT id FROM duel_guests)';

/**
 * The Dojo's numbers that live only in tables kept a few days, set every night into the anonymous daily counts
 * (server/duelStats.ts, kind 'sudoku') before the cleanup deletes them: how many played the daily boards of the day
 * before, how many are in that day's week of leagues, how many hold each belt. Counts only, under the day before.
 */
export function sudokuSnapshots(db: D1Database, now: number) {
  const yesterday = dayKey(now - DAY);
  const set = `INSERT INTO duel_stats (day, kind, metric, n) VALUES (?1, 'sudoku', ?2, (%s)) ON CONFLICT (day, kind, metric) DO UPDATE SET n = excluded.n`;
  return [
    db.prepare(set.replace('%s', 'SELECT COUNT(*) FROM sudoku_daily WHERE day = ?1')).bind(yesterday, 'board_players'),
    db.prepare(set.replace('%s', 'SELECT COUNT(*) FROM sudoku_league WHERE week = ?3')).bind(yesterday, 'league_players', isoWeek(new Date(now - DAY))),
    db
      .prepare(
        `INSERT INTO duel_stats (day, kind, metric, n) SELECT ?1, 'sudoku', 'roll' || belt, COUNT(*) FROM sudoku_belts GROUP BY belt
          ON CONFLICT (day, kind, metric) DO UPDATE SET n = excluded.n`,
      )
      .bind(yesterday),
  ];
}

/** Retention of the Sudoku tables, run every night after the rest (server/board.ts cleanUp); the numbers first. */
export function sudokuCleanup(db: D1Database, now: number) {
  const oldWeek = isoWeek(new Date(now - 3 * 7 * DAY));
  return [
    ...sudokuSnapshots(db, now),
    db.prepare('DELETE FROM sudoku_daily WHERE day < ?').bind(dayKey(now - 3 * DAY)),
    db.prepare('DELETE FROM sudoku_league WHERE week < ?').bind(oldWeek),
    db.prepare('DELETE FROM sudoku_counted WHERE created < ?').bind(now - 8 * DAY),
    // A division is kept for someone who comes back after a while; gone after 90 days away, like an idle player.
    db.prepare('DELETE FROM sudoku_divisions WHERE week < ?').bind(isoWeek(new Date(now - 90 * DAY))),
    db.prepare('DELETE FROM push_limits WHERE day < ?').bind(dayKey(now)),
    db.prepare('DELETE FROM player_limits WHERE day < ?').bind(dayKey(now)),
    db.prepare('DELETE FROM api_errors WHERE day < ?').bind(dayKey(now - 30 * DAY)),
    // Push addresses that kept failing (the browser dropped them), or neither changed nor reminded for a year: one
    // still receiving its reminders stays, however old its choices are.
    db.prepare('DELETE FROM push_subs WHERE fails >= 5 OR (updated < ? AND (last_sent IS NULL OR last_sent < ?))').bind(now - 365 * DAY, dayKey(now - 365 * DAY)),
    // Whoever the nightly cleanup removed as idle (players, duel guests) leaves nothing behind here.
    db.prepare(`DELETE FROM sudoku_belts WHERE ${GONE}`),
    db.prepare(`DELETE FROM sudoku_divisions WHERE ${GONE}`),
    db.prepare(`UPDATE push_subs SET player_id = NULL WHERE player_id IS NOT NULL AND ${GONE}`),
  ];
}

/** Everything about one player in the Sudoku tables (when they delete their data). */
export const deleteSudokuOf = (db: D1Database, id: string) => [
  db.prepare('DELETE FROM sudoku_daily WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_league WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_divisions WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_belts WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_counted WHERE player_id = ?').bind(id),
  db.prepare('UPDATE push_subs SET player_id = NULL WHERE player_id = ?').bind(id),
];
