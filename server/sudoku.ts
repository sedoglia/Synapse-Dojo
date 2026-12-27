// The Synapse Sudoku Dojo online (migrations/0017_sudoku.sql, docs/basi-scientifiche.md §2.12): grids checked against the
// seed, the daily sudoku of each belt, the championship and the roll of belts.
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
import { smallPuzzle } from '../src/sudoku/generator';
import { DIVISIONS, GROUP_SIZE, LEAGUE_DAY_CAP, MIN_POINTS, POINTS_CHALLENGE, POINTS_FIRST, PROMOTED, SEASON_ONE, STAGES, BEST, WEEK_GOAL, goesUp, gridPoints, seasonAt } from '../src/sudoku/league';
import { seededStream } from '../src/trials';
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

/** A small grid of the white belt, from its ref "s<4|6>:<1 easy|0>:<seed>" (src/sudoku/bank.ts dealSmall). */
export function smallGrid(ref: unknown): { puzzle: string; tiny: boolean } | null {
  const m = typeof ref === 'string' ? /^s([46]):([01]):([0-9a-z]{1,12})$/.exec(ref) : null;
  if (!m) return null;
  return { puzzle: smallPuzzle(m[1] === '4' ? 4 : 6, seededStream(m[3]), m[2] === '1').puzzle, tiny: m[1] === '4' };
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

// ---------- The championship: weekly groups, four divisions, seasons of four weeks (rules: src/sudoku/league.ts) ----------

/** Groups made when each belt had its own (migrations/0023) are numbered from here up: nobody new joins them. */
const OLD_GROUPS = 1000;

interface LeagueRow {
  player_id: string;
  name_code: number;
  pts: number;
  joined: number;
}

export interface Group {
  division: number;
  members: (LeagueRow & { up: boolean })[];
}

/**
 * The group of 20 a player sits in for a week: people of the same division, in the order they joined. The group is
 * fixed when they join (joinWeek), so only its own rows are read, however many play. `up`: goes up a division if the
 * week ends like this.
 */
export async function groupOf(env: Env, week: string, playerId: string): Promise<Group | null> {
  const me = await env.DB.prepare('SELECT division, grp FROM sudoku_league WHERE week = ? AND player_id = ?')
    .bind(week, playerId)
    .first<{ division: number; grp: number }>();
  if (!me) return null;
  const { results } = await env.DB.prepare(
    'SELECT player_id, name_code, pts, joined FROM sudoku_league WHERE week = ? AND division = ? AND grp = ? LIMIT ?',
  )
    .bind(week, me.division, me.grp, GROUP_SIZE * 2)
    .all<LeagueRow>();
  // The weeks before the first season lead nowhere: it starts from Bronze for everyone.
  const open = me.division < DIVISIONS - 1 && week >= isoWeek(new Date(SEASON_ONE));
  const members = results
    .sort((a, b) => b.pts - a.pts || a.joined - b.joined)
    .map((m, i) => ({ ...m, up: open && goesUp(i + 1, m.pts) }));
  return { division: me.division, members };
}

/** The ISO week before the one of `now`. */
export const weekBefore = (now: number) => isoWeek(new Date(now - 7 * DAY));

/**
 * The division a player starts this week in. Every season starts from Bronze; within it, one up if they earned it in
 * the last week they played, however long ago, otherwise the one they had: nobody goes down.
 */
export async function divisionFor(env: Env, playerId: string, now: number): Promise<number> {
  const kept = await env.DB.prepare('SELECT division, week FROM sudoku_divisions WHERE player_id = ?').bind(playerId).first<{ division: number; week: string }>();
  if (!kept) return 0;
  const season = seasonAt(now);
  if (season && kept.week < isoWeek(new Date(season.start))) return 0;
  if (kept.week >= isoWeek(new Date(now))) return kept.division;
  const group = await groupOf(env, kept.week, playerId); // still there: the cleanup keeps as many weeks as a season has
  return kept.division + (group?.members.find((m) => m.player_id === playerId)?.up ? 1 : 0);
}

/**
 * The badges of the season just over: the highest division reached, the promotions earned in its last stages included.
 * Run every night before the old weeks are deleted; running it again changes nothing.
 */
function settleSeason(db: D1Database, now: number) {
  const season = seasonAt(now);
  if (!season || season.n === 1) return [];
  const rows = 'l.player_id = sudoku_season.player_id AND l.week IN (?2, ?3, ?4, ?5)';
  return [
    db
      .prepare(
        `UPDATE sudoku_season SET division = MAX(division, (
           SELECT MAX(l.division + (l.division < ?6 AND (l.pts >= ?7 OR (l.pts >= ?8 AND ?9 > (
             SELECT COUNT(*) FROM sudoku_league o WHERE o.week = l.week AND o.division = l.division AND o.grp = l.grp
                AND (o.pts > l.pts OR (o.pts = l.pts AND o.joined < l.joined)))))))
             FROM sudoku_league l WHERE ${rows}))
          WHERE season = ?1 AND EXISTS (SELECT 1 FROM sudoku_league l WHERE ${rows})`,
      )
      .bind(season.n - 1, ...seasonWeeks(season.start - STAGES * 7 * DAY), DIVISIONS - 1, WEEK_GOAL, MIN_POINTS, PROMOTED),
  ];
}

/** Joins this week's stage if not in it yet. The belt is only noted: groups mix every belt. */
export async function joinWeek(env: Env, playerId: string, nameCode: number, belt: number, now = Date.now()): Promise<string> {
  const week = isoWeek(new Date(now));
  const there = await env.DB.prepare('SELECT 1 FROM sudoku_league WHERE week = ? AND player_id = ?').bind(week, playerId).first();
  if (there) return week;
  const division = await divisionFor(env, playerId, now);
  await env.DB.batch([
    // The group is the next one with room: those already in this division this week, by 20 (cast: a number bound from
    // JavaScript may arrive as a real, and the group must be a whole one).
    env.DB.prepare(
      `INSERT OR IGNORE INTO sudoku_league (week, player_id, name_code, belt, division, joined, updated, grp)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, CAST((SELECT COUNT(*) FROM sudoku_league WHERE week = ?1 AND division = ?5 AND grp < ?8) / ?7 AS INTEGER))`,
    ).bind(week, playerId, nameCode, belt, division, now, GROUP_SIZE, OLD_GROUPS),
    env.DB.prepare('INSERT INTO sudoku_divisions (player_id, division, week) VALUES (?, ?, ?) ON CONFLICT (player_id) DO UPDATE SET division = excluded.division, week = excluded.week')
      .bind(playerId, division, week),
  ]);
  return week;
}

/** The four ISO weeks of a season. */
const seasonWeeks = (start: number) => Array.from({ length: STAGES }, (_, i) => isoWeek(new Date(start + i * 7 * DAY)));

/** A player's row in the season's standings, worked out again from their weeks (all still there: cleanup keeps four). */
function seasonRow(env: Env, playerId: string, nameCode: number, now: number) {
  const season = seasonAt(now);
  if (!season) return null;
  return env.DB.prepare(
    `INSERT INTO sudoku_season (season, player_id, name_code, division, pts, updated)
     SELECT ?1, ?2, ?3, MAX(division), SUM(pts) - CASE WHEN COUNT(*) > ?4 THEN MIN(pts) ELSE 0 END, ?5
       FROM sudoku_league WHERE player_id = ?2 AND week IN (?6, ?7, ?8, ?9) HAVING COUNT(*) > 0
     ON CONFLICT (season, player_id) DO UPDATE SET name_code = excluded.name_code, division = excluded.division, pts = excluded.pts, updated = excluded.updated`,
  ).bind(season.n, playerId, nameCode, BEST, now, ...seasonWeeks(season.start));
}

/**
 * Adds a grid's points to this week's stage and to the season, within the daily cap, once per grid (`ref`); the first
 * of the day (UTC) earns POINTS_FIRST more. Returns the points actually added and the week's total.
 */
export async function addPoints(env: Env, playerId: string, nameCode: number, belt: number, ref: string, pts: number, now = Date.now()): Promise<{ pts: number; week: number }> {
  const db = env.DB;
  const week = await joinWeek(env, playerId, nameCode, belt, now);
  const slot = `$[${(new Date(now).getUTCDay() + 6) % 7}]`;
  const row = await db.prepare('SELECT pts, json_extract(day_counts, ?) AS today FROM sudoku_league WHERE week = ? AND player_id = ?')
    .bind(slot, week, playerId)
    .first<{ pts: number; today: number }>();
  const today = row?.today ?? 0;
  const had = row?.pts ?? 0;
  const add = Math.max(0, Math.min(pts + (today === 0 ? POINTS_FIRST : 0), LEAGUE_DAY_CAP - today));
  // With the day's points already full nothing is written: grids sent past the cap cost no rows.
  if (!add) return { pts: 0, week: had };
  const fresh = await db.prepare('INSERT OR IGNORE INTO sudoku_counted (player_id, ref, created) VALUES (?, ?, ?)').bind(playerId, ref, now).run();
  if (!fresh.meta.changes) return { pts: 0, week: had };
  const season = seasonRow(env, playerId, nameCode, now);
  await db.batch([
    db
      .prepare('UPDATE sudoku_league SET pts = pts + ?1, day_counts = json_set(day_counts, ?2, json_extract(day_counts, ?2) + ?1), updated = ?3 WHERE week = ?4 AND player_id = ?5')
      .bind(add, slot, now, week, playerId),
    ...(season ? [season] : []),
  ]);
  return { pts: add, week: had + add };
}

/**
 * A sudoku challenge played to the end, won or lost: its grid's points and POINTS_CHALLENGE more, once per challenge.
 * The player's belt comes from the roll of belts (a row is an exam passed, so they hold the next one).
 */
export async function addChallengePoints(env: Env, me: { id: string; nameCode: number }, duelId: string, level: number, hints: number, now = Date.now()) {
  const roll = await env.DB.prepare('SELECT MAX(belt) AS top FROM sudoku_belts WHERE player_id = ?').bind(me.id).first<{ top: number | null }>();
  const own = Math.min(7, (roll?.top ?? -1) + 1);
  const gridBelt = level === LIGHTNING ? 0 : level;
  return addPoints(env, me.id, me.nameCode, own, `duel:${duelId}`, gridPoints(gridBelt, own, hints) + POINTS_CHALLENGE, now);
}

interface SeasonRow {
  player_id: string;
  name_code: number;
  pts: number;
  division: number;
}
/** The first places of the season shown to everyone, and the places shown on each side of the player. */
const SEASON_TOP = 5;
const SEASON_NEAR = 2;

/**
 * The season's standings as a player sees them: the first places, those around their own, how many take part, and the
 * badges of the seasons over. Never the whole list: most people would only read how far down they are.
 */
export async function seasonView(env: Env, playerId: string, now: number) {
  const season = seasonAt(now);
  if (!season) return null;
  const db = env.DB;
  const cols = 'player_id, name_code, pts, division';
  const [{ results: mineAll }, { results: first }, count] = await Promise.all([
    db.prepare('SELECT season, division, pts FROM sudoku_season WHERE player_id = ? ORDER BY season DESC LIMIT 13').bind(playerId).all<{ season: number; division: number; pts: number }>(),
    db.prepare(`SELECT ${cols} FROM sudoku_season WHERE season = ? ORDER BY pts DESC LIMIT ?`).bind(season.n, SEASON_TOP).all<SeasonRow>(),
    db.prepare('SELECT COUNT(*) AS n FROM sudoku_season WHERE season = ?').bind(season.n).first<{ n: number }>(),
  ]);
  const mine = mineAll.find((r) => r.season === season.n);
  // People with the same points share the place.
  const place = async (pts: number) => 1 + ((await db.prepare('SELECT COUNT(*) AS n FROM sudoku_season WHERE season = ? AND pts > ?').bind(season.n, pts).first<{ n: number }>())?.n ?? 0);
  const view = (r: SeasonRow, rank: number) => ({ rank, name: r.name_code, pts: r.pts, division: r.division, me: r.player_id === playerId });
  const top = first.map((r) => view(r, 1 + first.filter((o) => o.pts > r.pts).length));
  let near: typeof top = [];
  let rank: number | null = null;
  if (mine) {
    rank = await place(mine.pts);
    if (!top.some((r) => r.me)) {
      const [{ results: above }, { results: below }] = await Promise.all([
        db.prepare(`SELECT ${cols} FROM sudoku_season WHERE season = ? AND pts > ? ORDER BY pts LIMIT ?`).bind(season.n, mine.pts, SEASON_NEAR).all<SeasonRow>(),
        db.prepare(`SELECT ${cols} FROM sudoku_season WHERE season = ? AND pts <= ? AND player_id != ? ORDER BY pts DESC LIMIT ?`).bind(season.n, mine.pts, playerId, SEASON_NEAR).all<SeasonRow>(),
      ]);
      const inTop = new Set(first.map((r) => r.player_id));
      const around: SeasonRow[] = [...above.reverse(), { player_id: playerId, name_code: 0, pts: mine.pts, division: mine.division }, ...below].filter((r) => !inTop.has(r.player_id));
      near = await Promise.all(around.map(async (r) => view(r, r.pts === mine.pts ? rank! : await place(r.pts))));
    }
  }
  return {
    n: season.n,
    stage: season.stage,
    stages: STAGES,
    best: BEST,
    ends: season.ends,
    count: count?.n ?? 0,
    pts: mine?.pts ?? 0,
    rank,
    top,
    near,
    badges: mineAll.filter((r) => r.season < season.n).map((r) => ({ n: r.season, division: r.division, pts: r.pts })),
  };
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
    ...settleSeason(db, now),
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
    db.prepare(`DELETE FROM sudoku_season WHERE ${GONE}`),
    db.prepare(`UPDATE push_subs SET player_id = NULL WHERE player_id IS NOT NULL AND ${GONE}`),
  ];
}

/** Everything about one player in the Sudoku tables (when they delete their data). */
export const deleteSudokuOf = (db: D1Database, id: string) => [
  db.prepare('DELETE FROM sudoku_daily WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_league WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_divisions WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_season WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_belts WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM sudoku_counted WHERE player_id = ?').bind(id),
  db.prepare('UPDATE push_subs SET player_id = NULL WHERE player_id = ?').bind(id),
];
