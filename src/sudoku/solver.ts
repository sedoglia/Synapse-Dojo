/**
 * The "human" solver: it solves a sudoku the way a person does, one technique at a time, always trying the easiest
 * technique first. It serves three purposes:
 * - grading a puzzle by the hardest technique it needs (Pelánek 2014: what makes a sudoku hard for people is the
 *   techniques required, not the number of clues);
 * - the hints that teach: the next step, with where to look, the technique's name and the cells involved;
 * - the lessons: each technique is shown on a real grid, at the moment that grid first needs it.
 */
import { bit, digitsOf, popcount, type Geometry } from './grid';

export type TechId =
  | 'fullHouse'
  | 'hiddenSingle'
  | 'nakedSingle'
  | 'pointing'
  | 'claiming'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'nakedQuad'
  | 'hiddenQuad'
  | 'xWing'
  | 'skyscraper'
  | 'twoStringKite'
  | 'xyWing'
  | 'xyzWing'
  | 'wWing'
  | 'swordfish'
  | 'simpleColoring'
  | 'uniqueRectangle'
  | 'jellyfish'
  | 'finnedXWing'
  | 'xChain'
  | 'xyChain'
  | 'forcingChain';

export interface Cand {
  cell: number;
  digit: number;
}

export interface Step {
  tech: TechId;
  place: Cand[];
  elim: Cand[];
  /** The cells that make the pattern (highlighted in hints and lessons). */
  cells: number[];
  /** The digits the pattern is about. */
  digits: number[];
  /** Units the pattern lives in: the "where to look" of the first hint. */
  units: number[];
}

export interface State {
  g: Geometry;
  v: number[];
  c: number[];
}

/** Belt of each technique: 0 white (4×4, 6×6) … 6 black; the dan (7) uses the black techniques more and the forcing chain. */
export const TECHS: { id: TechId; belt: number; weight: number }[] = [
  { id: 'fullHouse', belt: 0, weight: 1 },
  { id: 'hiddenSingle', belt: 0, weight: 2 },
  { id: 'nakedSingle', belt: 1, weight: 4 },
  { id: 'pointing', belt: 2, weight: 15 },
  { id: 'claiming', belt: 2, weight: 16 },
  { id: 'nakedPair', belt: 2, weight: 18 },
  { id: 'hiddenPair', belt: 3, weight: 25 },
  { id: 'nakedTriple', belt: 3, weight: 28 },
  { id: 'hiddenTriple', belt: 3, weight: 34 },
  { id: 'nakedQuad', belt: 3, weight: 38 },
  { id: 'hiddenQuad', belt: 3, weight: 42 },
  { id: 'xWing', belt: 4, weight: 60 },
  { id: 'skyscraper', belt: 4, weight: 62 },
  { id: 'twoStringKite', belt: 4, weight: 64 },
  { id: 'xyWing', belt: 4, weight: 66 },
  { id: 'xyzWing', belt: 4, weight: 72 },
  { id: 'wWing', belt: 5, weight: 90 },
  { id: 'swordfish', belt: 5, weight: 95 },
  { id: 'simpleColoring', belt: 5, weight: 100 },
  { id: 'uniqueRectangle', belt: 5, weight: 105 },
  { id: 'jellyfish', belt: 5, weight: 115 },
  { id: 'finnedXWing', belt: 6, weight: 140 },
  { id: 'xChain', belt: 6, weight: 160 },
  { id: 'xyChain', belt: 6, weight: 170 },
  { id: 'forcingChain', belt: 7, weight: 260 },
];

export const techBelt = (id: TechId) => TECHS.find((t) => t.id === id)!.belt;

export function makeState(g: Geometry, values: readonly number[], cand?: readonly number[]): State {
  const v = [...values];
  let c: number[];
  if (cand) c = cand.map((m, i) => (v[i] ? 0 : m));
  else {
    c = new Array(g.cells).fill(0);
    for (let i = 0; i < g.cells; i++) {
      if (v[i]) continue;
      let m = g.all;
      for (const j of g.peers[i]) if (v[j]) m &= ~bit(v[j]);
      c[i] = m;
    }
  }
  return { g, v, c };
}

export const cloneState = (s: State): State => ({ g: s.g, v: [...s.v], c: [...s.c] });

export function apply(s: State, step: Step) {
  for (const { cell, digit } of step.place) place(s, cell, digit);
  for (const { cell, digit } of step.elim) s.c[cell] &= ~bit(digit);
}

function place(s: State, cell: number, digit: number) {
  s.v[cell] = digit;
  s.c[cell] = 0;
  const m = ~bit(digit);
  for (const j of s.g.peers[cell]) s.c[j] &= m;
}

const solved = (s: State) => s.v.every((x) => x > 0);

/** Cells of a unit that can still hold a digit. */
function where(s: State, u: number, d: number): number[] {
  const m = bit(d);
  const out: number[] = [];
  for (const i of s.g.units[u]) if (s.c[i] & m) out.push(i);
  return out;
}

const unitHas = (s: State, u: number, d: number) => s.g.units[u].some((i) => s.v[i] === d);

/** Cells that see every cell of `cells` and can hold `d` (the cells themselves excluded). */
function seeingAll(s: State, cells: number[], d: number): number[] {
  const m = bit(d);
  const out: number[] = [];
  for (let i = 0; i < s.g.cells; i++) {
    if (!(s.c[i] & m) || cells.includes(i)) continue;
    if (cells.every((x) => s.g.sees[i][x])) out.push(i);
  }
  return out;
}

const step = (tech: TechId, p: Partial<Step>): Step => ({ tech, place: [], elim: [], cells: [], digits: [], units: [], ...p });

/** Unit order for scanning: boxes first, as people do, then rows, then columns. */
function unitOrder(g: Geometry): number[] {
  const n = g.n;
  return [...Array.from({ length: n }, (_, i) => 2 * n + i), ...Array.from({ length: 2 * n }, (_, i) => i)];
}

function* combos<T>(arr: T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield acc;
    return;
  }
  for (let i = start; i <= arr.length - (k - acc.length); i++) yield* combos(arr, k, i + 1, [...acc, arr[i]]);
}

// ---------- singles ----------

function fullHouse(s: State): Step | null {
  for (const u of unitOrder(s.g)) {
    const empty = s.g.units[u].filter((i) => !s.v[i]);
    if (empty.length === 1 && popcount(s.c[empty[0]]) === 1) {
      const d = digitsOf(s.c[empty[0]])[0];
      return step('fullHouse', { place: [{ cell: empty[0], digit: d }], cells: empty, digits: [d], units: [u] });
    }
  }
  return null;
}

function hiddenSingle(s: State): Step | null {
  for (const u of unitOrder(s.g)) {
    for (let d = 1; d <= s.g.n; d++) {
      if (unitHas(s, u, d)) continue;
      const w = where(s, u, d);
      if (w.length === 1) return step('hiddenSingle', { place: [{ cell: w[0], digit: d }], cells: w, digits: [d], units: [u] });
    }
  }
  return null;
}

function nakedSingle(s: State): Step | null {
  for (let i = 0; i < s.g.cells; i++) {
    if (!s.v[i] && popcount(s.c[i]) === 1) {
      const d = digitsOf(s.c[i])[0];
      return step('nakedSingle', { place: [{ cell: i, digit: d }], cells: [i], digits: [d], units: [...s.g.unitsOf[i]] });
    }
  }
  return null;
}

// ---------- locked candidates ----------

function lockedCandidates(s: State, tech: 'pointing' | 'claiming'): Step | null {
  const g = s.g;
  const n = g.n;
  const boxes = Array.from({ length: n }, (_, i) => 2 * n + i);
  const lines = Array.from({ length: 2 * n }, (_, i) => i);
  for (const base of tech === 'pointing' ? boxes : lines) {
    for (let d = 1; d <= n; d++) {
      const w = where(s, base, d);
      if (w.length < 2) continue;
      // The other kind of unit that holds all of them.
      const targets = tech === 'pointing' ? [g.unitsOf[w[0]][0], g.unitsOf[w[0]][1]] : [g.unitsOf[w[0]][2]];
      for (const t of targets) {
        if (!w.every((i) => g.units[t].includes(i))) continue;
        const elim = where(s, t, d)
          .filter((i) => !w.includes(i))
          .map((cell) => ({ cell, digit: d }));
        if (elim.length) return step(tech, { elim, cells: w, digits: [d], units: [base, t] });
      }
    }
  }
  return null;
}

// ---------- naked and hidden subsets ----------

function nakedSubset(s: State, k: number, tech: TechId): Step | null {
  for (const u of unitOrder(s.g)) {
    const empty = s.g.units[u].filter((i) => !s.v[i] && popcount(s.c[i]) <= k);
    if (s.g.units[u].filter((i) => !s.v[i]).length <= k) continue;
    for (const set of combos(empty, k)) {
      let m = 0;
      for (const i of set) m |= s.c[i];
      if (popcount(m) !== k) continue;
      const elim: Cand[] = [];
      for (const i of s.g.units[u]) {
        if (s.v[i] || set.includes(i)) continue;
        for (const d of digitsOf(s.c[i] & m)) elim.push({ cell: i, digit: d });
      }
      if (elim.length) return step(tech, { elim, cells: set, digits: digitsOf(m), units: [u] });
    }
  }
  return null;
}

function hiddenSubset(s: State, k: number, tech: TechId): Step | null {
  for (const u of unitOrder(s.g)) {
    const digits: number[] = [];
    for (let d = 1; d <= s.g.n; d++) {
      if (unitHas(s, u, d)) continue;
      const w = where(s, u, d);
      if (w.length >= 2 && w.length <= k) digits.push(d);
    }
    if (s.g.units[u].filter((i) => !s.v[i]).length <= k) continue;
    for (const set of combos(digits, k)) {
      const cells = new Set<number>();
      for (const d of set) for (const i of where(s, u, d)) cells.add(i);
      if (cells.size !== k) continue;
      let keep = 0;
      for (const d of set) keep |= bit(d);
      const elim: Cand[] = [];
      for (const i of cells) for (const d of digitsOf(s.c[i] & ~keep)) elim.push({ cell: i, digit: d });
      if (elim.length) return step(tech, { elim, cells: [...cells], digits: set, units: [u] });
    }
  }
  return null;
}

// ---------- fish ----------

function fish(s: State, k: number, tech: TechId): Step | null {
  const n = s.g.n;
  for (let d = 1; d <= n; d++) {
    for (const byRow of [true, false]) {
      const base: { unit: number; lines: number[]; cells: number[] }[] = [];
      for (let x = 0; x < n; x++) {
        const unit = byRow ? x : n + x;
        const cells = where(s, unit, d);
        if (cells.length >= 2 && cells.length <= k) base.push({ unit, cells, lines: cells.map((i) => (byRow ? i % n : Math.floor(i / n))) });
      }
      for (const set of combos(base, k)) {
        const cover = new Set(set.flatMap((b) => b.lines));
        if (cover.size !== k) continue;
        const baseUnits = set.map((b) => b.unit);
        const elim: Cand[] = [];
        for (const line of cover) {
          const unit = byRow ? n + line : line;
          for (const i of where(s, unit, d)) {
            const own = byRow ? Math.floor(i / n) : n + (i % n);
            if (!baseUnits.includes(own)) elim.push({ cell: i, digit: d });
          }
        }
        if (elim.length)
          return step(tech, { elim, cells: set.flatMap((b) => b.cells), digits: [d], units: [...baseUnits, ...[...cover].map((l) => (byRow ? n + l : l))] });
      }
    }
  }
  return null;
}

function finnedXWing(s: State): Step | null {
  const g = s.g;
  const n = g.n;
  for (let d = 1; d <= n; d++) {
    for (const byRow of [true, false]) {
      const lineOf = (i: number) => (byRow ? i % n : Math.floor(i / n));
      const rows: { unit: number; cells: number[] }[] = [];
      for (let x = 0; x < n; x++) {
        const unit = byRow ? x : n + x;
        const cells = where(s, unit, d);
        if (cells.length >= 2) rows.push({ unit, cells });
      }
      for (const [a, b] of combos(rows, 2)) {
        // a is the perfect line (two cells), its two lines are the cover.
        for (const [p, q] of [
          [a, b],
          [b, a],
        ]) {
          if (p.cells.length !== 2) continue;
          const cover = p.cells.map(lineOf);
          const inCover = q.cells.filter((i) => cover.includes(lineOf(i)));
          const fins = q.cells.filter((i) => !cover.includes(lineOf(i)));
          if (!inCover.length || !fins.length) continue;
          const box = g.unitsOf[fins[0]][2];
          if (!fins.every((i) => g.unitsOf[i][2] === box)) continue;
          const elim: Cand[] = [];
          for (const line of cover) {
            const unit = byRow ? n + line : line;
            for (const i of where(s, unit, d)) {
              const own = byRow ? Math.floor(i / n) : n + (i % n);
              if (own === p.unit || own === q.unit) continue;
              if (g.unitsOf[i][2] === box) elim.push({ cell: i, digit: d });
            }
          }
          if (elim.length) return step('finnedXWing', { elim, cells: [...p.cells, ...q.cells], digits: [d], units: [p.unit, q.unit, box] });
        }
      }
    }
  }
  return null;
}

// ---------- single-digit patterns with strong links ----------

/** Strong links of a digit: pairs of cells that are the only two places for it in some unit. */
function strongLinks(s: State, d: number): { a: number; b: number; unit: number }[] {
  const out: { a: number; b: number; unit: number }[] = [];
  for (let u = 0; u < 3 * s.g.n; u++) {
    const w = where(s, u, d);
    if (w.length === 2) out.push({ a: w[0], b: w[1], unit: u });
  }
  return out;
}

function skyscraperOrKite(s: State, tech: 'skyscraper' | 'twoStringKite'): Step | null {
  const g = s.g;
  const n = g.n;
  for (let d = 1; d <= n; d++) {
    const links = strongLinks(s, d).filter((l) => l.unit < 2 * n); // rows and columns
    for (const [l1, l2] of combos(links, 2)) {
      if (tech === 'skyscraper' && (l1.unit < n) !== (l2.unit < n)) continue;
      if (tech === 'twoStringKite' && (l1.unit < n) === (l2.unit < n)) continue;
      for (const [x1, y1] of [
        [l1.a, l1.b],
        [l1.b, l1.a],
      ]) {
        for (const [x2, y2] of [
          [l2.a, l2.b],
          [l2.b, l2.a],
        ]) {
          if (x1 === x2 || y1 === y2 || x1 === y2 || y1 === x2) continue;
          // x1 and x2 are the joined ends; y1 and y2 the free ones.
          if (tech === 'skyscraper') {
            const lineOf = (i: number) => (l1.unit < n ? i % n : Math.floor(i / n));
            if (lineOf(x1) !== lineOf(x2) || lineOf(y1) === lineOf(y2)) continue;
          } else if (g.unitsOf[x1][2] !== g.unitsOf[x2][2]) continue;
          if (g.sees[y1][y2]) continue;
          const elim = seeingAll(s, [y1, y2], d).map((cell) => ({ cell, digit: d }));
          if (elim.length) return step(tech, { elim, cells: [x1, y1, x2, y2], digits: [d], units: [l1.unit, l2.unit] });
        }
      }
    }
  }
  return null;
}

function simpleColoring(s: State): Step | null {
  const g = s.g;
  for (let d = 1; d <= g.n; d++) {
    const links = strongLinks(s, d);
    const adj = new Map<number, number[]>();
    for (const { a, b } of links) {
      (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
      (adj.get(b) ?? adj.set(b, []).get(b)!).push(a);
    }
    const color = new Map<number, number>();
    for (const start of adj.keys()) {
      if (color.has(start)) continue;
      const comp: number[] = [];
      const queue = [start];
      color.set(start, 0);
      while (queue.length) {
        const x = queue.shift()!;
        comp.push(x);
        for (const y of adj.get(x)!) {
          if (!color.has(y)) {
            color.set(y, 1 - color.get(x)!);
            queue.push(y);
          }
        }
      }
      if (comp.length < 4) continue; // shorter chains are the patterns above
      const sides = [comp.filter((x) => color.get(x) === 0), comp.filter((x) => color.get(x) === 1)];
      // Two cells of one colour see each other: that colour is false.
      for (const side of sides) {
        const clash = side.some((x) => side.some((y) => x !== y && g.sees[x][y]));
        if (clash) return step('simpleColoring', { elim: side.map((cell) => ({ cell, digit: d })), cells: comp, digits: [d] });
      }
      // A cell that sees both colours cannot hold the digit.
      const elim: Cand[] = [];
      const m = bit(d);
      for (let i = 0; i < g.cells; i++) {
        if (!(s.c[i] & m) || color.has(i)) continue;
        if (sides[0].some((x) => g.sees[i][x]) && sides[1].some((x) => g.sees[i][x])) elim.push({ cell: i, digit: d });
      }
      if (elim.length) return step('simpleColoring', { elim, cells: comp, digits: [d] });
    }
  }
  return null;
}

/** Alternating chains on one digit: strong, weak, strong… starting and ending with a strong link. */
function xChain(s: State): Step | null {
  const g = s.g;
  const MAX = 9;
  for (let d = 1; d <= g.n; d++) {
    const links = strongLinks(s, d);
    const strong = new Map<number, number[]>();
    for (const { a, b } of links) {
      (strong.get(a) ?? strong.set(a, []).get(a)!).push(b);
      (strong.get(b) ?? strong.set(b, []).get(b)!).push(a);
    }
    const m = bit(d);
    const cellsWith: number[] = [];
    for (let i = 0; i < g.cells; i++) if (s.c[i] & m) cellsWith.push(i);
    let found: Step | null = null;
    const dfs = (path: number[], strongCount: number) => {
      if (found) return;
      const last = path[path.length - 1];
      // After a strong link: a possible end.
      if (strongCount >= 3 && path.length % 2 === 0) {
        const elim = seeingAll(s, [path[0], last], d)
          .filter((i) => !path.includes(i))
          .map((cell) => ({ cell, digit: d }));
        if (elim.length) {
          found = step('xChain', { elim, cells: [...path], digits: [d] });
          return;
        }
      }
      if (path.length >= MAX * 2) return;
      if (path.length % 2 === 1) {
        for (const y of strong.get(last) ?? []) if (!path.includes(y)) dfs([...path, y], strongCount + 1);
      } else {
        for (const y of cellsWith) if (!path.includes(y) && g.sees[last][y] && strong.has(y)) dfs([...path, y], strongCount);
      }
    };
    for (const start of strong.keys()) {
      dfs([start], 0);
      if (found) return found;
    }
  }
  return null;
}

// ---------- wings and chains of two-candidate cells ----------

function xyWing(s: State): Step | null {
  const g = s.g;
  const bi = s.c.map((m, i) => (popcount(m) === 2 ? i : -1)).filter((i) => i >= 0);
  for (const p of bi) {
    const [x, y] = digitsOf(s.c[p]);
    const wings = bi.filter((i) => i !== p && g.sees[p][i]);
    for (const a of wings) {
      if (!(s.c[a] & bit(x)) || s.c[a] & bit(y)) continue;
      const z = digitsOf(s.c[a] & ~bit(x))[0];
      for (const b of wings) {
        if (b === a || s.c[b] !== (bit(y) | bit(z))) continue;
        const elim = seeingAll(s, [a, b], z)
          .filter((i) => i !== p)
          .map((cell) => ({ cell, digit: z }));
        if (elim.length) return step('xyWing', { elim, cells: [p, a, b], digits: [x, y, z] });
      }
    }
  }
  return null;
}

function xyzWing(s: State): Step | null {
  const g = s.g;
  for (let p = 0; p < g.cells; p++) {
    if (popcount(s.c[p]) !== 3) continue;
    const pm = s.c[p];
    const wings = g.peers[p].filter((i) => popcount(s.c[i]) === 2 && (s.c[i] & pm) === s.c[i]);
    for (const [a, b] of combos(wings, 2)) {
      if ((s.c[a] | s.c[b]) !== pm || s.c[a] === s.c[b]) continue;
      const z = digitsOf(s.c[a] & s.c[b])[0];
      const elim = seeingAll(s, [p, a, b], z).map((cell) => ({ cell, digit: z }));
      if (elim.length) return step('xyzWing', { elim, cells: [p, a, b], digits: digitsOf(pm) });
    }
  }
  return null;
}

function wWing(s: State): Step | null {
  const g = s.g;
  const bi = s.c.map((m, i) => (popcount(m) === 2 ? i : -1)).filter((i) => i >= 0);
  for (const [a, b] of combos(bi, 2)) {
    if (s.c[a] !== s.c[b] || g.sees[a][b]) continue;
    const [x, y] = digitsOf(s.c[a]);
    for (const [link, other] of [
      [x, y],
      [y, x],
    ]) {
      for (const l of strongLinks(s, link)) {
        if ([l.a, l.b].some((i) => i === a || i === b)) continue;
        const ok = (g.sees[l.a][a] && g.sees[l.b][b]) || (g.sees[l.a][b] && g.sees[l.b][a]);
        if (!ok) continue;
        const elim = seeingAll(s, [a, b], other).map((cell) => ({ cell, digit: other }));
        if (elim.length) return step('wWing', { elim, cells: [a, b, l.a, l.b], digits: [x, y], units: [l.unit] });
      }
    }
  }
  return null;
}

function xyChain(s: State): Step | null {
  const g = s.g;
  const MAX = 8;
  const bi = s.c.map((m, i) => (popcount(m) === 2 ? i : -1)).filter((i) => i >= 0);
  let found: Step | null = null;
  // path of cells; `exit` is the digit that is true in the last cell if the first cell's start digit is false.
  const dfs = (path: number[], start: number, exit: number) => {
    if (found) return;
    const last = path[path.length - 1];
    if (path.length >= 4 && exit === start) {
      const elim = seeingAll(s, [path[0], last], start)
        .filter((i) => !path.includes(i))
        .map((cell) => ({ cell, digit: start }));
      if (elim.length) {
        found = step('xyChain', { elim, cells: [...path], digits: [start] });
        return;
      }
    }
    if (path.length >= MAX) return;
    for (const y of bi) {
      if (path.includes(y) || !g.sees[last][y] || !(s.c[y] & bit(exit))) continue;
      dfs([...path, y], start, digitsOf(s.c[y] & ~bit(exit))[0]);
    }
  };
  for (const a of bi) {
    for (const start of digitsOf(s.c[a])) {
      dfs([a], start, digitsOf(s.c[a] & ~bit(start))[0]);
      if (found) return found;
    }
  }
  return null;
}

// ---------- uniqueness ----------

function uniqueRectangle(s: State): Step | null {
  const g = s.g;
  const n = g.n;
  for (let r1 = 0; r1 < n; r1++) {
    for (let r2 = r1 + 1; r2 < n; r2++) {
      for (let c1 = 0; c1 < n; c1++) {
        for (let c2 = c1 + 1; c2 < n; c2++) {
          const cells = [r1 * n + c1, r1 * n + c2, r2 * n + c1, r2 * n + c2];
          if (cells.some((i) => s.v[i])) continue;
          const boxes = new Set(cells.map((i) => g.unitsOf[i][2]));
          if (boxes.size !== 2) continue;
          const pairs = cells.filter((i) => popcount(s.c[i]) === 2);
          if (pairs.length !== 3 || !pairs.every((i) => s.c[i] === s.c[pairs[0]])) continue;
          const odd = cells.find((i) => !pairs.includes(i))!;
          const m = s.c[pairs[0]];
          if ((s.c[odd] & m) !== m) continue;
          return step('uniqueRectangle', { elim: digitsOf(m).map((digit) => ({ cell: odd, digit })), cells, digits: digitsOf(m) });
        }
      }
    }
  }
  return null;
}

// ---------- last resort ----------

/** Fills singles until stuck; false on a contradiction. */
function propagate(s: State): boolean {
  for (let guard = 0; guard < 200; guard++) {
    for (let i = 0; i < s.g.cells; i++) if (!s.v[i] && !s.c[i]) return false;
    for (let u = 0; u < 3 * s.g.n; u++) {
      for (let d = 1; d <= s.g.n; d++) if (!unitHas(s, u, d) && !where(s, u, d).length) return false;
    }
    const st = hiddenSingle(s) ?? nakedSingle(s);
    if (!st) return true;
    apply(s, st);
  }
  return true;
}

/** Assume a digit in a two-candidate cell: if the singles that follow lead to a contradiction, it is false. */
function forcingChain(s: State): Step | null {
  for (let i = 0; i < s.g.cells; i++) {
    if (popcount(s.c[i]) !== 2) continue;
    for (const d of digitsOf(s.c[i])) {
      const t = cloneState(s);
      place(t, i, d);
      if (!propagate(t)) return step('forcingChain', { elim: [{ cell: i, digit: d }], cells: [i], digits: [d], units: [...s.g.unitsOf[i]] });
    }
  }
  return null;
}

const FINDERS: Record<TechId, (s: State) => Step | null> = {
  fullHouse,
  hiddenSingle,
  nakedSingle,
  pointing: (s) => lockedCandidates(s, 'pointing'),
  claiming: (s) => lockedCandidates(s, 'claiming'),
  nakedPair: (s) => nakedSubset(s, 2, 'nakedPair'),
  hiddenPair: (s) => hiddenSubset(s, 2, 'hiddenPair'),
  nakedTriple: (s) => nakedSubset(s, 3, 'nakedTriple'),
  hiddenTriple: (s) => hiddenSubset(s, 3, 'hiddenTriple'),
  nakedQuad: (s) => nakedSubset(s, 4, 'nakedQuad'),
  hiddenQuad: (s) => hiddenSubset(s, 4, 'hiddenQuad'),
  xWing: (s) => fish(s, 2, 'xWing'),
  skyscraper: (s) => skyscraperOrKite(s, 'skyscraper'),
  twoStringKite: (s) => skyscraperOrKite(s, 'twoStringKite'),
  xyWing,
  xyzWing,
  wWing,
  swordfish: (s) => fish(s, 3, 'swordfish'),
  simpleColoring,
  uniqueRectangle,
  jellyfish: (s) => fish(s, 4, 'jellyfish'),
  finnedXWing,
  xChain,
  xyChain,
  forcingChain,
};

/** The next step: the easiest technique that does something. `only` limits the search (lessons). */
export function nextStep(s: State, only?: readonly TechId[]): Step | null {
  for (const { id } of TECHS) {
    if (only && !only.includes(id)) continue;
    if (s.g.n < 9 && TECHS.findIndex((t) => t.id === id) > 2) break; // small grids: singles only
    const st = FINDERS[id](s);
    if (st) return st;
  }
  return null;
}

/** A specific technique only, if it applies now. */
export const findTech = (s: State, id: TechId) => FINDERS[id](s);

export interface Grade {
  solved: boolean;
  /** Techniques used, with how many times. */
  used: Partial<Record<TechId, number>>;
  hardest: TechId | null;
  belt: number;
  score: number;
  steps: number;
}

/** Solves a puzzle by technique and says how hard it is. */
export function grade(g: Geometry, values: readonly number[]): Grade {
  const s = makeState(g, values);
  const used: Partial<Record<TechId, number>> = {};
  let score = 0;
  let steps = 0;
  let hardestIdx = -1;
  while (!solved(s)) {
    const st = nextStep(s);
    if (!st) break;
    apply(s, st);
    used[st.tech] = (used[st.tech] ?? 0) + 1;
    const idx = TECHS.findIndex((t) => t.id === st.tech);
    score += TECHS[idx].weight;
    hardestIdx = Math.max(hardestIdx, idx);
    steps++;
  }
  const hardest = hardestIdx >= 0 ? TECHS[hardestIdx].id : null;
  let belt = hardest ? TECHS[hardestIdx].belt : 0;
  if (g.n === 9) belt = Math.max(1, belt);
  // Several steps of the black belt make a dan puzzle.
  const black = TECHS.filter((t) => t.belt === 6).reduce((a, t) => a + (used[t.id] ?? 0), 0);
  if (belt === 6 && black >= 3) belt = 7;
  // Beyond the techniques taught: never dealt.
  if (!solved(s)) belt = 8;
  return { solved: solved(s), used, hardest, belt, score, steps };
}
