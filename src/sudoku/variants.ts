/**
 * The variants of the Dojo: Diagonal sudoku (both long diagonals hold 1-9 too) and Killer sudoku (cages of cells
 * whose digits add up to the number in the corner, never repeating inside a cage). Pure code, shared by the app, the
 * generator (scripts/sudoku-generate.mjs) and the server (server/sudoku.ts), which checks a variant's grid with it.
 */
import type { Rng } from '../trials';
import { bit, geometry, parse, type Geometry } from './grid';

export type VariantKind = 'x' | 'killer';
export interface Cage {
  cells: number[];
  sum: number;
}
export interface Variant {
  kind: VariantKind;
  cages?: Cage[];
}

/** The levels of a variant: 1 gentle, 2 medium, 3 hard. */
export const VARIANT_LEVELS = [1, 2, 3] as const;

const g9 = () => geometry(9);
export const DIAGONALS = [Array.from({ length: 9 }, (_, i) => i * 10), Array.from({ length: 9 }, (_, i) => (i + 1) * 8)];

/** The extra units of a variant: the two diagonals, or the cages. */
export const extraUnits = (v: Variant | null | undefined): number[][] => (!v ? [] : v.kind === 'x' ? DIAGONALS : (v.cages ?? []).map((c) => c.cells));

/** Every cell's peers, with the variant's extra units. */
export function variantPeers(g: Geometry, v: Variant | null | undefined): number[][] {
  const extra = extraUnits(v);
  if (!extra.length) return g.peers;
  return g.peers.map((ps, i) => {
    const set = new Set(ps);
    for (const u of extra) if (u.includes(i)) for (const j of u) if (j !== i) set.add(j);
    return [...set];
  });
}

/** The cage of each cell (index into cages), -1 for none. */
export function cageOf(v: Variant | null | undefined): number[] {
  const out = new Array(81).fill(-1);
  (v?.cages ?? []).forEach((c, k) => c.cells.forEach((i) => (out[i] = k)));
  return out;
}

// ---------- encoding (banks, save, server) ----------

const ID = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Cages as 81 cage letters and the sums: "aabbc…|12.7.15…". */
export function encodeCages(cages: Cage[]): string {
  const ids = new Array(81).fill('0');
  cages.forEach((c, k) => c.cells.forEach((i) => (ids[i] = ID[k])));
  return `${ids.join('')}|${cages.map((c) => c.sum).join('.')}`;
}

export function decodeCages(s: string): Cage[] | null {
  const [ids, sums] = s.split('|');
  if (!ids || ids.length !== 81 || !sums) return null;
  const list = sums.split('.').map(Number);
  const cages: Cage[] = list.map((sum) => ({ cells: [], sum }));
  for (let i = 0; i < 81; i++) {
    const k = ID.indexOf(ids[i]);
    if (k < 0 || k >= cages.length) return null;
    cages[k].cells.push(i);
  }
  return cages.every((c) => c.cells.length > 0 && c.sum >= 1 && c.sum <= 45) ? cages : null;
}

// ---------- checking ----------

/** Whether a complete grid keeps the variant's own rule (the usual rows, columns and boxes are checked apart). */
export function keepsVariant(grid: string, v: Variant): boolean {
  const d = parse(grid);
  for (const u of extraUnits(v)) {
    const seen = new Set(u.map((i) => d[i]));
    if (seen.size !== u.length) return false;
  }
  if (v.kind === 'killer') for (const c of v.cages ?? []) if (c.cells.reduce((s, i) => s + d[i], 0) !== c.sum) return false;
  return true;
}

// ---------- solving (generator and checks) ----------

/**
 * Counts the solutions of a variant puzzle, up to `limit`: backtracking on the cell with the fewest candidates, with
 * cage sums pruned (the digits left must still be able to reach the sum). `out` receives the first solution.
 */
export function variantSolveCount(values: readonly number[], v: Variant, limit = 2, out?: number[], rng?: Rng): number {
  const g = g9();
  const peers = variantPeers(g, v);
  const cages = v.kind === 'killer' ? (v.cages ?? []) : [];
  const cage = cageOf(v);
  const vals = [...values];
  let count = 0;
  const cageOk = (k: number): boolean => {
    const c = cages[k];
    let sum = 0;
    let free = 0;
    let used = 0;
    for (const i of c.cells) {
      if (vals[i]) (sum += vals[i]), (used |= bit(vals[i]));
      else free++;
    }
    const left = c.sum - sum;
    if (free === 0) return left === 0;
    // Smallest and largest sums of `free` distinct digits not used yet.
    let lo = 0;
    let hi = 0;
    let n = 0;
    for (let dd = 1; dd <= 9 && n < free; dd++) if (!(used & bit(dd))) (lo += dd), n++;
    n = 0;
    for (let dd = 9; dd >= 1 && n < free; dd--) if (!(used & bit(dd))) (hi += dd), n++;
    return left >= lo && left <= hi;
  };
  /** Digits a cage's empty cells can still take: those in some set of distinct free digits that makes the sum. */
  const cageMask = (k: number) => {
    const c = cages[k];
    let left = c.sum;
    let free = 0;
    let used = 0;
    for (const i of c.cells) {
      if (vals[i]) (left -= vals[i]), (used |= bit(vals[i]));
      else free++;
    }
    return comboMask(free, left, 0x1ff & ~used);
  };
  const cand = (i: number) => {
    let m = 0x1ff;
    for (const j of peers[i]) if (vals[j]) m &= ~bit(vals[j]);
    if (cage[i] >= 0 && cages.length) m &= cageMask(cage[i]);
    return m;
  };
  const rec = (): void => {
    let best = -1;
    let bestM = 0;
    let bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (vals[i]) continue;
      const m = cand(i);
      const n = popcount9(m);
      if (n === 0) return;
      if (n < bestN) (best = i), (bestM = m), (bestN = n);
      if (n === 1) break;
    }
    if (best < 0) {
      count++;
      if (out && count === 1) out.splice(0, 81, ...vals);
      return;
    }
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) if (bestM & bit(d)) digits.push(d);
    if (rng) for (let k = digits.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [digits[k], digits[j]] = [digits[j], digits[k]];
    }
    for (const d of digits) {
      vals[best] = d;
      if (cage[best] < 0 || cageOk(cage[best])) rec();
      vals[best] = 0;
      if (count >= limit) return;
    }
  };
  // Givens that already break a cage: no solution.
  if (cages.some((_, k) => !cageOk(k))) return 0;
  rec();
  return count;
}

const comboMemo = new Map<number, number>();
/** Union of the digits of every set of `n` distinct digits from `avail` adding up to `sum` (0 if there is none). */
function comboMask(n: number, sum: number, avail: number): number {
  if (n === 0) return sum === 0 ? 0x200 : 0;
  if (sum <= 0) return 0;
  const key = (n * 64 + sum) * 1024 + avail;
  const hit = comboMemo.get(key);
  if (hit !== undefined) return hit;
  let out = 0;
  for (let d = 1; d <= 9; d++) {
    if (!(avail & bit(d)) || d > sum) continue;
    // Only higher digits after d: each set is counted once.
    const rest = comboMask(n - 1, sum - d, avail & ~((1 << d) - 1));
    if (rest) out |= bit(d) | (rest & 0x1ff);
  }
  comboMemo.set(key, out);
  return out;
}

const popcount9 = (m: number) => {
  let n = 0;
  while (m) (m &= m - 1), n++;
  return n;
};

/**
 * An equivalent variant puzzle through one of the 8 symmetries of the square (which keep both diagonals and every
 * cage's shape), and for the Diagonal sudoku the digits renamed too (a Killer's sums would change).
 */
export function transformVariant(puzzle: string, v: Variant, rng: Rng): { puzzle: string; variant: Variant } {
  const s = Math.floor(rng() * 8);
  const map = (i: number) => {
    let r = Math.floor(i / 9);
    let c = i % 9;
    if (s & 1) [r, c] = [c, r];
    if (s & 2) r = 8 - r;
    if (s & 4) c = 8 - c;
    return r * 9 + c;
  };
  const digits = Array.from({ length: 9 }, (_, i) => i + 1);
  if (v.kind === 'x') for (let k = 8; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [digits[k], digits[j]] = [digits[j], digits[k]];
  }
  const src = parse(puzzle);
  const out = new Array(81).fill(0);
  for (let i = 0; i < 81; i++) out[map(i)] = src[i] ? digits[src[i] - 1] : 0;
  const cages = v.cages?.map((c) => ({ cells: c.cells.map(map).sort((a, b) => a - b), sum: c.sum }));
  return { puzzle: out.join(''), variant: cages ? { kind: v.kind, cages } : { kind: v.kind } };
}

/** A variant bank line: "x|puzzle" or "k|puzzle|cages|sums". */
export function parseVariantLine(line: string): { puzzle: string; variant: Variant } | null {
  const parts = line.split('|');
  if (parts[0] === 'x' && parts[1]?.length === 81) return { puzzle: parts[1], variant: { kind: 'x' } };
  if (parts[0] === 'k' && parts[1]?.length === 81) {
    const cages = decodeCages(`${parts[2]}|${parts[3]}`);
    return cages ? { puzzle: parts[1], variant: { kind: 'killer', cages } } : null;
  }
  return null;
}
