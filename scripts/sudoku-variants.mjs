// Makes the banks of the Dojo's variants, Diagonal and Killer sudoku, three levels each, offline:
//
//   node --import ./scripts/ts-hooks.mjs scripts/sudoku-variants.mjs <seed> --add   (more grids, after the ones there)
//   node --import ./scripts/ts-hooks.mjs scripts/sudoku-variants.mjs [seed]         (new banks from nothing)
//
// Output: src/sudoku/banks/variants.json, { x1, x2, x3, k1, k2, k3 }: lists of lines "x|puzzle" or
// "k|puzzle|cage letters|sums" (src/sudoku/variants.ts parseVariantLine). Every puzzle has exactly one solution.
// - Diagonal: a random full grid whose two diagonals hold 1-9, emptied cell by cell while the solution stays unique;
//   the level is how many givens are left (more givens, gentler).
// - Killer: a random full grid cut into cages of distinct digits (small cages are gentler), with a few givens at the
//   gentle levels; givens are added back only where needed to keep the solution unique.
// Changing a bank changes which puzzle a ref points at: only append (--add, with a seed never used: v1 and v2 are),
// or bump BANK_VERSION in src/sudoku/deal.ts.

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeCages, variantSolveCount } from '../src/sudoku/variants.ts';
import { geometry } from '../src/sudoku/grid.ts';
import { seededStream } from '../src/trials.ts';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'sudoku', 'banks', 'variants.json');
const QUOTA = Number(process.env.VQUOTA ?? 60);
const rng = seededStream(`synapse-dojo/sudoku-variants/${process.argv[2] ?? 'v1'}`);
const g = geometry(9);

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function fullGrid(variant) {
  const out = [];
  variantSolveCount(new Array(81).fill(0), variant, 1, out, rng);
  return out;
}

/** Diagonal: empty cells in a random order (in symmetric pairs) while the solution stays unique, down to `minClues`. */
function diagonal(minClues) {
  const v = { kind: 'x' };
  const full = fullGrid(v);
  const vals = [...full];
  let clues = 81;
  for (const i of shuffle([...Array(41).keys()])) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (clues - pair.length < minClues) continue;
    const saved = pair.map((x) => vals[x]);
    pair.forEach((x) => (vals[x] = 0));
    if (variantSolveCount(vals, v, 2) === 1) clues -= pair.length;
    else pair.forEach((x, k) => (vals[x] = saved[k]));
  }
  return { line: `x|${vals.join('')}`, clues };
}

/** Killer: cages of distinct digits grown at random, sums from the solution, givens only where uniqueness needs them. */
function killer(level) {
  const full = fullGrid({ kind: 'killer', cages: [] });
  const maxSize = level === 1 ? 3 : level === 2 ? 4 : 5;
  const cageOf = new Array(81).fill(-1);
  const cages = [];
  for (const start of shuffle([...Array(81).keys()])) {
    if (cageOf[start] >= 0) continue;
    const size = 1 + Math.floor(rng() * maxSize) + (rng() < 0.6 ? 1 : 0);
    const cells = [start];
    cageOf[start] = cages.length;
    while (cells.length < Math.min(size, maxSize)) {
      const options = [];
      for (const c of cells) {
        const r = Math.floor(c / 9);
        const col = c % 9;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const rr = r + dr;
          const cc = col + dc;
          if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
          const j = rr * 9 + cc;
          if (cageOf[j] < 0 && !cells.some((x) => full[x] === full[j])) options.push(j);
        }
      }
      if (!options.length) break;
      const j = options[Math.floor(rng() * options.length)];
      cageOf[j] = cages.length;
      cells.push(j);
    }
    cages.push({ cells: cells.sort((a, b) => a - b), sum: cells.reduce((s, i) => s + full[i], 0) });
  }
  if (cages.length > 62) return null;
  const variant = { kind: 'killer', cages };
  // Givens: the gentle levels start with some, then givens are added at random until the solution is unique.
  const vals = new Array(81).fill(0);
  const order = shuffle([...Array(81).keys()]);
  const start = level === 1 ? 22 : level === 2 ? 6 : 0;
  let k = 0;
  for (; k < start; k++) vals[order[k]] = full[order[k]];
  let guard = 0;
  while (variantSolveCount(vals, variant, 2) !== 1) {
    if (k >= 81 || ++guard > 40) return null;
    vals[order[k]] = full[order[k]];
    k++;
  }
  // The hard level keeps as few givens as it can: drop the ones that are not needed.
  if (level === 3) {
    for (const i of order.slice(0, k)) {
      if (!vals[i]) continue;
      const d = vals[i];
      vals[i] = 0;
      if (variantSolveCount(vals, variant, 2) !== 1) vals[i] = d;
    }
  }
  const enc = encodeCages(cages);
  return { line: `k|${vals.join('')}|${enc}`, clues: vals.filter(Boolean).length };
}

const before = process.argv.includes('--add') ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const known = new Set(Object.values(before).flat());
const banks = { x1: [], x2: [], x3: [], k1: [], k2: [], k3: [] };
const t0 = Date.now();
for (const [key, min] of [['x1', 36], ['x2', 28], ['x3', 18]]) {
  while (banks[key].length < QUOTA) {
    const p = diagonal(min);
    // Each level keeps a band of clue counts, so a gentle grid is never as bare as a hard one.
    const ok = key === 'x1' ? p.clues >= 36 && p.clues <= 40 : key === 'x2' ? p.clues >= 28 && p.clues <= 32 : p.clues <= 26;
    if (ok && !known.has(p.line)) banks[key].push(p.line);
  }
  console.log(key, banks[key].length, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
for (const level of [1, 2, 3]) {
  const key = `k${level}`;
  while (banks[key].length < QUOTA) {
    const p = killer(level);
    if (p && !known.has(p.line)) banks[key].push(p.line);
  }
  console.log(key, banks[key].length, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(banks).map(([k, l]) => [k, [...(before[k] ?? []), ...l]]))));
console.log('written', OUT, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
void g;
