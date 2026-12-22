/**
 * Grids that come from a seed, the same on the phone and on the server: the daily sudoku, the grids of a challenge
 * and the grids of the bank seen through a known symmetry. Nothing here touches the page or the storage, so the
 * server (server/sudoku.ts) imports it to check a grid without trusting the phone.
 */
import { seededStream, type Rng } from '../trials';
import { geometry, parse, sizeOf, transform } from './grid';
import { smallPuzzle } from './generator';
import { encodeCages, parseVariantLine, transformVariant, variantSolveCount, type Variant } from './variants';

/** Bump when the banks are regenerated (not when grids are added at the end of them): it changes the seeds of the daily grids. */
export const BANK_VERSION = 1;

/** Challenge levels: 1-7 a 9×9 grid of that belt; LIGHTNING a quick 6×6. */
export const LIGHTNING = 8;

/** The puzzle of a bank line ("puzzle|score|techs"). */
export const linePuzzle = (line: string) => line.split('|')[0];

/**
 * How many grids each bank had when the Dojo opened, the first of its file. A challenge carries only a seed, kept up
 * to 30 days as a ghost and opened by phones with an older version of the app: its grid must always come out the
 * same, so a seed without FULL_MARK draws from these and never from the ones added later.
 */
const FIRST_BATCH: Record<number, number> = { 1: 400, 2: 300, 3: 300, 4: 300, 5: 250, 6: 200, 7: 120 };

/** From this day the daily sudoku and the new challenges draw from the whole bank, once every phone has a version that knows it. */
export const FULL_FROM = '2027-01-07';

/**
 * Starts the seed of a challenge that draws from the whole bank. The server puts it on the seeds it makes from
 * FULL_FROM on (server/duels.ts); its random seeds are base64url, without dots, so no older one starts like this.
 */
export const FULL_MARK = '2.';

/** A new challenge's seed, marked from FULL_FROM (UTC) on. */
export const markSeed = (seed: string, now: number) => (now >= Date.parse(`${FULL_FROM}T00:00:00Z`) ? FULL_MARK + seed : seed);

const orders = new WeakMap<readonly string[], number[]>();
/** The places of a bank's lines from the easiest to the hardest (the file is sorted only within each batch). */
export function byScore(lines: readonly string[]): number[] {
  let order = orders.get(lines);
  if (!order) {
    const score = lines.map((l) => Number(l.split('|')[1]));
    order = lines.map((_, i) => i).sort((a, b) => score[a] - score[b] || a - b);
    orders.set(lines, order);
  }
  return order;
}

/**
 * The place in its bank of the daily grid of a belt: from the middle, neither the gentlest nor the hardest grids.
 * `rng` is the day's stream, which then draws the symmetry. From FULL_FROM the days go through the middle in a
 * fixed shuffled order, so a grid comes back only after all the others.
 */
export function dailyIndex(lines: readonly string[], belt: number, date: string, rng: Rng): number {
  const full = date >= FULL_FROM;
  const n = full ? lines.length : Math.min(lines.length, FIRST_BATCH[belt]);
  const lo = Math.floor(n * 0.25);
  const hi = Math.floor(n * 0.85);
  if (!full) return lo + Math.floor(rng() * (hi - lo));
  const pool = byScore(lines).slice(lo, hi);
  const mix = seededStream(`synapse-dojo/sudoku-daily-order/v${BANK_VERSION}/${belt}`);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(mix() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool[Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000) % pool.length];
}

/** The seed of a belt's daily grid. */
export const dailySeed = (belt: number, date: string) => `synapse-dojo/sudoku-daily/v${BANK_VERSION}/${date}/${belt}`;

/** Today's grid of a belt. */
export function dailyPuzzle(lines: readonly string[] | null, belt: number, date: string): string {
  const rng = seededStream(dailySeed(belt, date));
  if (belt === 0 || !lines) return smallPuzzle(6, rng, false).puzzle;
  const i = dailyIndex(lines, belt, date, rng);
  return transform(linePuzzle(lines[i]), rng);
}

/** The place in its bank of a challenge's grid; `rng` is the challenge's stream, which then draws the symmetry. */
export function challengeIndex(lines: readonly string[], level: number, seed: string, rng: Rng): number {
  const full = seed.startsWith(FULL_MARK);
  const n = full ? lines.length : Math.min(lines.length, FIRST_BATCH[level]);
  // Away from the very easiest grids of the belt, where two players would tie on speed alone.
  const lo = Math.floor(n * 0.15);
  const i = lo + Math.floor(rng() * (n - lo));
  return full ? byScore(lines)[i] : i;
}

/** The seed of game `index` of a challenge. */
export const challengeSeed = (seed: string, index: number) => `${seed}|sudoku|${index}`;

/** The grid of game `index` of a challenge with this seed. */
export function challengePuzzle(lines: readonly string[] | null, level: number, seed: string, index = 0): string {
  const rng = seededStream(challengeSeed(seed, index));
  if (level === LIGHTNING || !lines) return smallPuzzle(6, rng, false).puzzle;
  const i = challengeIndex(lines, level, seed, rng);
  return transform(linePuzzle(lines[i]), rng);
}

/** A bank grid seen through the symmetry of `tseed`: how a free grid can be checked by the server. */
export const bankPuzzle = (lines: readonly string[], index: number, tseed: string) => transform(linePuzzle(lines[index]), seededStream(tseed));

/**
 * Whether `grid` is the solution of `puzzle`: complete, every unit with each digit once, and every given kept. A
 * puzzle of the banks has one solution only, so a valid grid that keeps the givens is that solution.
 */
export function solves(puzzle: string, grid: string): boolean {
  if (typeof grid !== 'string' || grid.length !== puzzle.length) return false;
  const n = sizeOf(puzzle);
  const g = geometry(n);
  const p = parse(puzzle);
  const v = parse(grid);
  if (v.some((d, i) => !(d >= 1 && d <= n) || (p[i] && p[i] !== d))) return false;
  for (const u of g.units) {
    let seen = 0;
    for (const i of u) seen |= 1 << v[i];
    if (seen !== ((1 << (n + 1)) - 2)) return false;
  }
  return true;
}

/** A variant grid of its bank through the symmetry of `tseed` (src/sudoku/variants.ts), with its rule. */
export function variantPuzzle(lines: readonly string[], index: number, tseed: string): { puzzle: string; variant: Variant } | null {
  const parsed = lines[index] ? parseVariantLine(lines[index]) : null;
  return parsed ? transformVariant(parsed.puzzle, parsed.variant, seededStream(tseed)) : null;
}

/** A variant as the save keeps it: "x", or "k" and the encoded cages. */
export const variantCode = (v: Variant) => (v.kind === 'x' ? 'x' : `k${encodeCages(v.cages ?? [])}`);

/** The solution of a variant puzzle (null if none). */
export function variantSolution(puzzle: string, v: Variant): string | null {
  const out: number[] = [];
  return variantSolveCount(parse(puzzle), v, 1, out) ? out.join('') : null;
}

/** Empty cells of a puzzle. */
export const emptyCells = (puzzle: string) => [...puzzle].filter((c) => c === '0').length;
