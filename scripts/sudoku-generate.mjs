// Makes the 9×9 puzzle banks of the Synapse Sudoku Dojo, one file per belt, and the examples of each technique used by the
// lessons. Puzzles that need one precise technique are rare, so this runs offline:
//
//   node --import ./scripts/ts-hooks.mjs scripts/sudoku-generate.mjs <seed> --add   (more grids, after the ones there)
//   node --import ./scripts/ts-hooks.mjs scripts/sudoku-generate.mjs [seed]         (new banks from nothing)
//
// Output: src/sudoku/banks/belt-<1..7>.json, entries "puzzle|score|techniques", each batch sorted from easiest
// to hardest (src/sudoku/deal.ts byScore sorts the whole bank; techniques as indexes into TECHS, joined by "."), and src/sudoku/banks/lessons.json, technique → puzzles whose
// hardest technique it is. The place of a grid in its file is its name (saved games, refs sent to the server): only
// append, with --add and a seed never used (v1: the first grids, v2: the second batch), or bump BANK_VERSION in
// src/sudoku/deal.ts. --add leaves the lessons as they are.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePuzzle } from '../src/sudoku/generator.ts';
import { TECHS } from '../src/sudoku/solver.ts';
import { seededStream } from '../src/trials.ts';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'sudoku', 'banks');
mkdirSync(OUT, { recursive: true });

const ADD = process.argv.includes('--add');
/** Grids made per belt in a run. */
const QUOTA = { 1: 400, 2: 300, 3: 300, 4: 300, 5: 250, 6: 200, 7: 120 };
const LESSON_EXAMPLES = 8;
const MAX_TRIES = 1_500_000;
const rng = seededStream(`synapse-dojo/sudoku-banks/${process.argv[2] ?? 'v1'}`);

const banks = Object.fromEntries(Object.keys(QUOTA).map((b) => [b, new Map()]));
const lessons = Object.fromEntries(TECHS.filter((t) => t.belt >= 1 && t.id !== 'fullHouse' && t.id !== 'hiddenSingle').map((t) => [t.id, []]));
/** The lines already in each bank, kept first and as they are. */
const before = Object.fromEntries(Object.keys(QUOTA).map((b) => [b, ADD ? JSON.parse(readFileSync(join(OUT, `belt-${b}.json`), 'utf8')) : []]));
const known = new Set(Object.values(before).flatMap((l) => l.map((x) => x.split('|')[0])));
const idx = Object.fromEntries(TECHS.map((t, i) => [t.id, i]));

/** Too rare to wait for: kept when found, never required (they have no lesson of their own). */
const RARE = new Set(['nakedQuad', 'hiddenQuad', 'jellyfish']);
const full = () =>
  Object.entries(QUOTA).every(([b, q]) => banks[b].size >= q) &&
  (ADD || Object.entries(lessons).every(([t, l]) => RARE.has(t) || l.length >= LESSON_EXAMPLES));

const t0 = Date.now();
let tries = 0;
for (; tries < MAX_TRIES && !full(); tries++) {
  // A third of the yellow-belt puzzles keep more clues: the first 9×9 games must be gentle.
  const gentle = tries % 3 === 0 && banks[1].size < QUOTA[1];
  const m = gentle ? makePuzzle(9, rng, { minClues: 30 + Math.floor(rng() * 9), maxBelt: 1 }) : makePuzzle(9, rng);
  const g = m.grade;
  if (!g.solved || g.belt < 1 || g.belt > 7 || known.has(m.puzzle)) continue;
  const techs = Object.keys(g.used).map((t) => idx[t]).sort((a, b) => a - b).join('.');
  const entry = `${m.puzzle}|${g.score}|${techs}`;
  if (banks[g.belt].size < QUOTA[g.belt]) banks[g.belt].set(m.puzzle, { entry, score: g.score });
  const list = lessons[g.hardest];
  if (list && list.length < LESSON_EXAMPLES && !list.includes(m.puzzle)) list.push(m.puzzle);
  if (tries % 20000 === 0 && tries) {
    const counts = Object.entries(banks).map(([b, m]) => `${b}:${m.size}`).join(' ');
    const rare = Object.entries(lessons).filter(([, l]) => l.length < LESSON_EXAMPLES).map(([t, l]) => `${t}:${l.length}`).join(' ');
    console.log(`${tries} tries, ${Math.round((Date.now() - t0) / 1000)} s — ${counts} — lessons missing ${rare}`);
  }
}

for (const [b, m] of Object.entries(banks)) {
  const list = [...m.values()].sort((x, y) => x.score - y.score).map((x) => x.entry);
  writeFileSync(join(OUT, `belt-${b}.json`), JSON.stringify([...before[b], ...list]));
}
if (!ADD) writeFileSync(join(OUT, 'lessons.json'), JSON.stringify(lessons));
const missing = Object.entries(lessons).filter(([, l]) => !l.length).map(([t]) => t);
console.log(`done: ${tries} tries in ${Math.round((Date.now() - t0) / 1000)} s; banks ${Object.entries(banks).map(([b, m]) => `${b}:${m.size}`).join(' ')}`);
if (!ADD && missing.length) console.log(`no example found for: ${missing.join(', ')}`);
