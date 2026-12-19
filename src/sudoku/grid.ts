/**
 * Sudoku geometry and the fast solver used to check that a puzzle has one solution.
 *
 * Grids are 4×4 (2×2 boxes), 6×6 (boxes of 2 rows × 3 columns) or 9×9 (3×3 boxes). Cells are numbered row by row;
 * units are the rows (0…n-1), then the columns (n…2n-1), then the boxes (2n…3n-1). Candidates are bit masks: bit d-1
 * stands for digit d. A puzzle is written as a string of n² characters, '0' or '.' for an empty cell.
 */
import type { Rng } from '../trials';

export type Size = 4 | 6 | 9;

export interface Geometry {
  n: Size;
  /** Rows and columns of a box. */
  br: number;
  bc: number;
  cells: number;
  all: number;
  units: number[][];
  /** The three units of each cell: [row, column, box]. */
  unitsOf: [number, number, number][];
  /** The cells that share a unit with each cell (itself excluded). */
  peers: number[][];
  /** peerSet[a][b]: a and b see each other. */
  sees: Uint8Array[];
}

const cache = new Map<Size, Geometry>();

export function geometry(n: Size): Geometry {
  const hit = cache.get(n);
  if (hit) return hit;
  const br = n === 9 ? 3 : 2;
  const bc = n === 4 ? 2 : 3;
  const cells = n * n;
  const units: number[][] = [];
  for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c));
  for (let b = 0; b < n; b++) {
    const r0 = Math.floor(b / (n / bc)) * br;
    const c0 = (b % (n / bc)) * bc;
    const u: number[] = [];
    for (let r = 0; r < br; r++) for (let c = 0; c < bc; c++) u.push((r0 + r) * n + c0 + c);
    units.push(u);
  }
  const unitsOf: [number, number, number][] = [];
  for (let i = 0; i < cells; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const b = Math.floor(r / br) * (n / bc) + Math.floor(c / bc);
    unitsOf.push([r, n + c, 2 * n + b]);
  }
  const sees = Array.from({ length: cells }, () => new Uint8Array(cells));
  const peers: number[][] = [];
  for (let i = 0; i < cells; i++) {
    const set = new Set<number>();
    for (const u of unitsOf[i]) for (const j of units[u]) if (j !== i) set.add(j);
    peers.push([...set]);
    for (const j of set) sees[i][j] = 1;
  }
  const g: Geometry = { n, br, bc, cells, all: (1 << n) - 1, units, unitsOf, peers, sees };
  cache.set(n, g);
  return g;
}

export const rowOf = (g: Geometry, i: number) => Math.floor(i / g.n);
export const colOf = (g: Geometry, i: number) => i % g.n;
export const boxOf = (g: Geometry, i: number) => g.unitsOf[i][2] - 2 * g.n;

export function popcount(m: number): number {
  let c = 0;
  while (m) {
    m &= m - 1;
    c++;
  }
  return c;
}

/** Digits (1-based) in a mask, smallest first. */
export function digitsOf(m: number): number[] {
  const out: number[] = [];
  for (let d = 1; m; d++, m >>= 1) if (m & 1) out.push(d);
  return out;
}

export const bit = (d: number) => 1 << (d - 1);

export function sizeOf(puzzle: string): Size {
  if (puzzle.length === 16) return 4;
  if (puzzle.length === 36) return 6;
  if (puzzle.length === 81) return 9;
  throw new Error(`not a sudoku: ${puzzle.length} cells`);
}

export function parse(puzzle: string): number[] {
  return [...puzzle].map((ch) => (ch >= '1' && ch <= '9' ? ch.charCodeAt(0) - 48 : 0));
}

export const format = (values: readonly number[]) => values.map((v) => (v ? String(v) : '0')).join('');

/**
 * Backtracking with bit masks and the most constrained cell first. Counts solutions up to `limit` (2 is enough to
 * know a puzzle is unique) and keeps the first one found in `out`. With `rng` the digits are tried in a random
 * order, which turns it into the generator of full grids.
 */
export function solveCount(g: Geometry, values: readonly number[], limit = 2, out?: number[], rng?: Rng): number {
  const v = [...values];
  const rowM = new Array(g.n).fill(0);
  const colM = new Array(g.n).fill(0);
  const boxM = new Array(g.n).fill(0);
  for (let i = 0; i < g.cells; i++) {
    if (!v[i]) continue;
    const [r, c, b] = g.unitsOf[i];
    const m = bit(v[i]);
    if ((rowM[r] | colM[c - g.n] | boxM[b - 2 * g.n]) & m) return 0; // two equal digits in a unit
    rowM[r] |= m;
    colM[c - g.n] |= m;
    boxM[b - 2 * g.n] |= m;
  }
  let count = 0;
  const empties: number[] = [];
  for (let i = 0; i < g.cells; i++) if (!v[i]) empties.push(i);

  const rec = (left: number): boolean => {
    if (left === 0) {
      count++;
      if (out && count === 1) out.splice(0, out.length, ...v);
      return count >= limit;
    }
    // The empty cell with the fewest options.
    let best = -1;
    let bestMask = 0;
    let bestN = 99;
    for (let k = 0; k < left; k++) {
      const i = empties[k];
      const [r, c, b] = g.unitsOf[i];
      const m = g.all & ~(rowM[r] | colM[c - g.n] | boxM[b - 2 * g.n]);
      const p = popcount(m);
      if (p < bestN) {
        bestN = p;
        best = k;
        bestMask = m;
        if (p <= 1) break;
      }
    }
    if (bestN === 0) return false;
    const i = empties[best];
    empties[best] = empties[left - 1];
    empties[left - 1] = i;
    const [r, c, b] = g.unitsOf[i];
    let ds = digitsOf(bestMask);
    if (rng) ds = shuffled(rng, ds);
    for (const d of ds) {
      const m = bit(d);
      v[i] = d;
      rowM[r] |= m;
      colM[c - g.n] |= m;
      boxM[b - 2 * g.n] |= m;
      if (rec(left - 1)) return true;
      rowM[r] &= ~m;
      colM[c - g.n] &= ~m;
      boxM[b - 2 * g.n] &= ~m;
    }
    v[i] = 0;
    empties[left - 1] = empties[best];
    empties[best] = i;
    return false;
  };
  rec(empties.length);
  return count;
}

function shuffled<T>(rng: Rng, arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The solution of a puzzle, or null if it has none. */
export function solution(puzzle: string): number[] | null {
  const g = geometry(sizeOf(puzzle));
  const out: number[] = [];
  return solveCount(g, parse(puzzle), 1, out) ? out : null;
}

/** A random full grid. */
export function randomFull(g: Geometry, rng: Rng): number[] {
  const out: number[] = [];
  solveCount(g, new Array(g.cells).fill(0), 1, out, rng);
  return out;
}

/** Plain candidates from the digits placed: what each empty cell can still hold. */
export function baseCandidates(g: Geometry, values: readonly number[]): number[] {
  const cand = new Array(g.cells).fill(0);
  for (let i = 0; i < g.cells; i++) {
    if (values[i]) continue;
    let m = g.all;
    for (const j of g.peers[i]) if (values[j]) m &= ~bit(values[j]);
    cand[i] = m;
  }
  return cand;
}

/**
 * An equivalent puzzle: digits renamed, rows swapped inside their bands and bands swapped, the same for columns,
 * and for square boxes possibly mirrored on the diagonal. The techniques needed stay exactly the same, so one puzzle
 * of the bank looks like many.
 */
export function transform(puzzle: string, rng: Rng): string {
  const n = sizeOf(puzzle);
  const g = geometry(n);
  const digits = shuffled(rng, Array.from({ length: n }, (_, i) => i + 1));
  const order = (groups: number, per: number) =>
    shuffled(rng, Array.from({ length: groups }, (_, i) => i)).flatMap((grp) => shuffled(rng, Array.from({ length: per }, (_, i) => grp * per + i)));
  const rows = order(n / g.br, g.br);
  const cols = order(n / g.bc, g.bc);
  const flip = g.br === g.bc && rng() < 0.5;
  const src = parse(puzzle);
  const out: number[] = new Array(g.cells).fill(0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const sr = rows[r];
      const sc = cols[c];
      const v = flip ? src[sc * n + sr] : src[sr * n + sc];
      out[r * n + c] = v ? digits[v - 1] : 0;
    }
  }
  return format(out);
}
