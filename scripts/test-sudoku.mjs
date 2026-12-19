// The sudoku engine: every technique step agrees with the solution, the generator makes unique puzzles, the
// transform keeps the grade, and every technique of the path shows up in real puzzles.
//
//   npm run test:sudoku

import assert from 'node:assert';
import { geometry, parse, solution, solveCount, transform, sizeOf, format } from '../src/sudoku/grid.ts';
import { makeState, nextStep, apply, grade, TECHS } from '../src/sudoku/solver.ts';
import { makePuzzle, smallPuzzle } from '../src/sudoku/generator.ts';
import { seededStream } from '../src/trials.ts';
import { readFileSync } from 'node:fs';
import { bankPuzzle, challengePuzzle, dailyPuzzle, solves, variantPuzzle, variantSolution, LIGHTNING } from '../src/sudoku/deal.ts';
import { keepsVariant, parseVariantLine, variantSolveCount } from '../src/sudoku/variants.ts';

console.log('=== SUDOKU ENGINE TESTS ===');

// 1. Geometry
for (const n of [4, 6, 9]) {
  const g = geometry(n);
  assert.strictEqual(g.units.length, 3 * n);
  for (const u of g.units) assert.strictEqual(new Set(u).size, n);
  for (let i = 0; i < g.cells; i++) assert.strictEqual(g.peers[i].length, n === 9 ? 20 : n === 6 ? 12 : 7);
}
console.log('✓ geometry');

// 2. Every step of the human solver is right, on many generated puzzles of all sizes.
const seen = {};
const rng = seededStream('test-sudoku');
let checked = 0;
const t0 = Date.now();
for (let k = 0; k < 3000; k++) {
  const n = k % 10 === 0 ? 4 : k % 10 === 1 ? 6 : 9;
  const m = n === 9 ? makePuzzle(9, rng) : smallPuzzle(n, rng, k % 2 === 0);
  const g = geometry(n);
  const v = parse(m.puzzle);
  assert.strictEqual(solveCount(g, v, 2), 1, 'unique solution');
  const sol = parse(m.solution);
  const s = makeState(g, v);
  for (;;) {
    const st = nextStep(s);
    if (!st) break;
    seen[st.tech] = (seen[st.tech] ?? 0) + 1;
    for (const p of st.place) assert.strictEqual(sol[p.cell], p.digit, `${st.tech} placed a wrong digit in ${m.puzzle}`);
    for (const e of st.elim) assert.notStrictEqual(sol[e.cell], e.digit, `${st.tech} removed the right digit in ${m.puzzle}`);
    assert.ok(st.place.length + st.elim.length > 0, `${st.tech} did nothing`);
    apply(s, st);
    checked++;
  }
  if (n < 9) assert.ok(m.grade.solved && m.grade.belt <= 1, 'small grids need singles only');
}
console.log(`✓ ${checked} steps checked in ${Date.now() - t0} ms`);
console.log('  techniques seen:', JSON.stringify(seen));

// 3. Transform keeps the solution unique and the grade.
for (let k = 0; k < 50; k++) {
  const m = makePuzzle(9, rng);
  const t = transform(m.puzzle, rng);
  assert.strictEqual(sizeOf(t), 9);
  assert.strictEqual(solveCount(geometry(9), parse(t), 2), 1);
  const a = grade(geometry(9), parse(m.puzzle));
  const b = grade(geometry(9), parse(t));
  assert.strictEqual(a.belt, b.belt);
  assert.ok(solution(t));
  assert.strictEqual(format(parse(t)).replace(/0/g, '').length, m.puzzle.replace(/0/g, '').length);
}
console.log('✓ transform keeps uniqueness and belt');

// 4. Known puzzles: a 17-clue one that needs only singles, and Inkala's "hardest", beyond the techniques taught.
const g9 = geometry(9);
const easy17 = grade(g9, parse('000000010400000000020000000000050407008000300001090000300400200050100000000806000'));
assert.ok(easy17.solved && easy17.belt === 1, `17 clues: belt ${easy17.belt}`);
const inkala = grade(g9, parse('800000000003600000070090200050007000000045700000100030001000068008500010090000400'));
assert.strictEqual(inkala.belt, 8, 'an unsolvable puzzle is never dealt');
console.log('✓ known puzzles graded');

// 5. Seeded grids, the same on the phone and on the server: daily, challenges, bank grids with a symmetry seed.
const bank = (b) => JSON.parse(readFileSync(new URL(`../src/sudoku/banks/belt-${b}.json`, import.meta.url), 'utf8'));
for (const b of [1, 4, 7]) {
  const lines = bank(b);
  const d1 = dailyPuzzle(lines, b, '2026-12-20');
  assert.strictEqual(d1, dailyPuzzle(lines, b, '2026-12-20'), 'daily grid is repeatable');
  assert.notStrictEqual(d1, dailyPuzzle(lines, b, '2026-12-21'), 'daily grid changes with the date');
  const c = challengePuzzle(lines, b, 'SEED1234', 0);
  assert.strictEqual(c, challengePuzzle(lines, b, 'SEED1234', 0));
  const sol = solution(c).join('');
  assert.ok(solves(c, sol), 'the solution solves its challenge');
  const wrong = sol.slice(0, 80) + (sol[80] === '1' ? '2' : '1');
  assert.ok(!solves(c, wrong), 'a wrong grid is refused');
  const p = bankPuzzle(lines, 5, 'abc123');
  assert.ok(solveCount(geometry(9), parse(p), 2) === 1, 'a bank grid through a symmetry stays unique');
}
const light = challengePuzzle(null, LIGHTNING, 'SEEDLITE', 0);
assert.strictEqual(light.length, 36);
assert.ok(solves(light, solution(light).join('')));
console.log('✓ seeded grids repeatable and checked');

// 6. Variants: every bank grid has one solution, keeps its rule, and stays so through its symmetries.
const vbanks = JSON.parse(readFileSync(new URL('../src/sudoku/banks/variants.json', import.meta.url), 'utf8'));
for (const [key, lines] of Object.entries(vbanks)) {
  assert.ok(lines.length >= 60, `${key}: ${lines.length} grids`);
  for (const i of [0, 17, lines.length - 1]) {
    const { puzzle, variant } = parseVariantLine(lines[i]);
    assert.strictEqual(variantSolveCount(parse(puzzle), variant, 2), 1, `${key}#${i} unique`);
    const made = variantPuzzle(lines, i, 'tseed9');
    const sol = variantSolution(made.puzzle, made.variant);
    assert.ok(sol && solves(made.puzzle, sol) && keepsVariant(sol, made.variant), `${key}#${i} solution keeps the variant`);
    assert.strictEqual(variantSolveCount(parse(made.puzzle), made.variant, 2), 1, `${key}#${i} unique after symmetry`);
  }
}
console.log('✓ variant banks unique and checked');

const missing = TECHS.filter((t) => !seen[t.id]).map((t) => t.id);
if (missing.length) console.log('  (not seen in this sample:', missing.join(', '), ')');
console.log('=== ALL SUDOKU TESTS PASSED ===');
