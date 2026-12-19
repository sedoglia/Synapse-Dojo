/**
 * Grids that come from a seed, the same on the phone and on the server: the daily sudoku, the grids of a challenge
 * and the grids of the bank seen through a known symmetry. Nothing here touches the page or the storage, so the
 * server (server/sudoku.ts) imports it to check a grid without trusting the phone.
 */
import { seededStream } from '../trials';
import { format, geometry, parse, sizeOf, solution, transform } from './grid';
import { smallPuzzle } from './generator';
import { encodeCages, parseVariantLine, transformVariant, variantSolveCount, type Variant } from './variants';

/** Bump when the banks are regenerated: it changes the seeds of the daily grids. */
export const BANK_VERSION = 1;

/** Challenge levels: 1-7 a 9×9 grid of that belt; LIGHTNING a quick 6×6. */
export const LIGHTNING = 8;
export const CHALLENGE_LEVELS = [LIGHTNING, 1, 2, 3, 4, 5, 6, 7];

/** The puzzle of a bank line ("puzzle|score|techs"). */
export const linePuzzle = (line: string) => line.split('|')[0];

/** Where today's grid of a belt sits in its bank: the middle, neither the gentlest nor the hardest grids. */
export function dailyPuzzle(lines: readonly string[] | null, belt: number, date: string): string {
  const seed = `synapse-dojo/sudoku-daily/v${BANK_VERSION}/${date}/${belt}`;
  if (belt === 0 || !lines) return smallPuzzle(6, seededStream(seed), false).puzzle;
  const rng = seededStream(seed);
  const lo = Math.floor(lines.length * 0.25);
  const hi = Math.floor(lines.length * 0.85);
  const i = lo + Math.floor(rng() * (hi - lo));
  return transform(linePuzzle(lines[i]), rng);
}

/** The grid of game `index` of a challenge with this seed. */
export function challengePuzzle(lines: readonly string[] | null, level: number, seed: string, index = 0): string {
  const rng = seededStream(`${seed}|sudoku|${index}`);
  if (level === LIGHTNING || !lines) return smallPuzzle(6, rng, false).puzzle;
  // Away from the very easiest grids of the belt, where two players would tie on speed alone.
  const lo = Math.floor(lines.length * 0.15);
  const i = lo + Math.floor(rng() * (lines.length - lo));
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

/** The solution of a puzzle as a string (null if it has none). */
export const solutionOf = (puzzle: string) => {
  const s = solution(puzzle);
  return s ? format(s) : null;
};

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
