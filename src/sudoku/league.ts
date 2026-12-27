/**
 * The rules of the Synapse Sudoku Dojo championship, the same on the phone and on the server (server/sudoku.ts). Points
 * reward playing at one's own level, day after day, never speed or winning: every belt can earn the same, so people
 * of all belts play together (docs/basi-scientifiche.md §2.12).
 */

/** A grid against the player's own belt: at it, above it, below it; a 4×4 (a minute's play) counts as below. */
export const POINTS_OWN = 3;
export const POINTS_ABOVE = 5;
export const POINTS_BELOW = 1;
/** On top of the grid: the first of the day, and a challenge played to the end, won or lost. */
export const POINTS_FIRST = 2;
export const POINTS_CHALLENGE = 2;
/** Points a day at most: the weekly goal takes at least two days. */
export const LEAGUE_DAY_CAP = 20;

export const GROUP_SIZE = 20;
export const DIVISIONS = 4;
/** Who goes up: whoever reaches the goal, however many they are, and the first PROMOTED of the group with at least MIN_POINTS. */
export const WEEK_GOAL = 25;
export const PROMOTED = 5;
export const MIN_POINTS = 10;

/** A season: STAGES weeks, of which each player's best BEST count. Each one starts from Bronze for everyone. */
export const STAGES = 4;
export const BEST = 3;
/** The Monday the first season starts (UTC). */
export const SEASON_ONE = Date.UTC(2026, 11, 28);
const WEEK = 7 * 86_400_000;

/** The season and stage of a moment (both from 1), and when the season ends; null before the first one. */
export function seasonAt(now: number): { n: number; stage: number; start: number; ends: number } | null {
  const week = Math.floor((now - SEASON_ONE) / WEEK);
  if (week < 0) return null;
  const n = Math.floor(week / STAGES) + 1;
  const start = SEASON_ONE + (n - 1) * STAGES * WEEK;
  return { n, stage: (week % STAGES) + 1, start, ends: start + STAGES * WEEK };
}

/** Points of a grid for a player of belt `own`; hints halve them (rounded up). */
export function gridPoints(gridBelt: number, own: number, hints: number, tiny = false): number {
  const base = tiny || gridBelt < own ? POINTS_BELOW : gridBelt > own ? POINTS_ABOVE : POINTS_OWN;
  return hints > 0 ? Math.ceil(base / 2) : base;
}

/** A variant (level 1-3, like the belts 2, 4 and 6) is never below one's belt: its rules are a new thing to learn. */
export const variantPoints = (level: number, own: number, hints: number) => gridPoints(Math.max(2 * level, own), own, hints);

/** Whether a place goes up a division at the end of the week. */
export const goesUp = (rank: number, pts: number, min = MIN_POINTS) => pts >= WEEK_GOAL || (rank <= PROMOTED && pts >= min);
