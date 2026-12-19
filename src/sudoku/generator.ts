/**
 * Puzzle generator: a random full grid, then clues taken away in symmetric pairs (180° rotation, as in printed
 * sudoku) while the solution stays unique. Small grids (4×4, 6×6) are made on the phone in a moment; the 9×9 banks
 * are made in advance by scripts/sudoku-generate.mjs, because a puzzle that needs one precise hard technique can take
 * thousands of attempts to find.
 */
import type { Rng } from '../trials';
import { format, geometry, randomFull, solveCount, type Size } from './grid';
import { grade, type Grade } from './solver';

export interface Made {
  puzzle: string;
  solution: string;
  grade: Grade;
}

/**
 * One puzzle. `minClues` stops taking clues away early (easier puzzles keep more clues); `maxBelt` keeps only
 * removals after which the puzzle can still be solved with techniques up to that belt.
 */
export function makePuzzle(n: Size, rng: Rng, opts: { minClues?: number; maxBelt?: number } = {}): Made {
  const g = geometry(n);
  const full = randomFull(g, rng);
  const v = [...full];
  const order = Array.from({ length: Math.ceil(g.cells / 2) }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let clues = g.cells;
  for (const i of order) {
    const j = g.cells - 1 - i;
    const pair = i === j ? [i] : [i, j];
    if (opts.minClues && clues - pair.length < opts.minClues) continue;
    const saved = pair.map((x) => v[x]);
    for (const x of pair) v[x] = 0;
    let ok = solveCount(g, v, 2) === 1;
    if (ok && opts.maxBelt !== undefined) {
      const gr = grade(g, v);
      ok = gr.solved && gr.belt <= opts.maxBelt;
    }
    if (ok) clues -= pair.length;
    else pair.forEach((x, k) => (v[x] = saved[k]));
  }
  return { puzzle: format(v), solution: format(full), grade: grade(g, v) };
}

/** A small grid for the white belt: 4×4 or 6×6, solvable with singles, with clues enough for a first game. */
export function smallPuzzle(n: 4 | 6, rng: Rng, easy: boolean): Made {
  const minClues = n === 4 ? (easy ? 8 : 6) : easy ? 18 : 14;
  return makePuzzle(n, rng, { minClues, maxBelt: 1 });
}
