// Results of the verified duel games for the API tests (scripts/test-open-duels.mjs, scripts/test-teams.mjs): real
// answers to the trials rebuilt from a duel's seed, as a phone would send them, so the server's recomputation
// (server/verify.ts) gets the result the test expects. Node loads src/trials.ts as it is (it has no imports).
import { CLASH_COLORS, attemptsFor, expectedAnswers, gameSeed, generatePuzzle, seededStream } from '../src/trials.ts';

/** A wrong answer to a trial whose right answer is `right`. */
function wrong(ex, right) {
  if (ex === 'flanker' || ex === 'dots') return right === 'left' ? 'right' : 'left';
  if (ex === 'gonogo') return right ? 0 : 1;
  if (ex === 'msit') return (right % 3) + 1;
  if (ex === 'clash') return CLASH_COLORS.find((c) => c !== right);
  if (ex === 'math') return right + 1;
  throw new Error(`not a verified game of trials: ${ex}`);
}

/**
 * Game `index` of a duel played with `ok` right answers (the first ones), every answer in `rt` ms: the result a
 * phone sends, with the score the server will recompute. Go/No-Go: a right "hold back" has no time.
 */
export function answers(ex, level, seed, ok, { index = 0, rt = 600 } = {}) {
  const expected = expectedAnswers(ex, level, gameSeed(seed, index, ex));
  const ans = expected.map((right, i) => (i < ok ? right : wrong(ex, right)));
  const rts = ans.map((a) => (ex === 'gonogo' && a === 0 ? 0 : rt));
  const marks = expected.map((_, i) => (i < ok ? 1 : 0));
  const timed = ans.some((a, i) => i < ok && !(ex === 'gonogo' && a === 0));
  return { m: 'trials', ok, n: expected.length, ms: timed ? rt : 0, marks, ans, rts };
}

/** Crack the code: the lock of game `index`, opened at attempt `at` (or never, with every attempt used). */
export function lockAnswers(level, seed, at, { index = 0, ms = 60_000 } = {}) {
  const puzzle = generatePuzzle(level, seededStream(gameSeed(seed, index, 'crackTheCode')));
  const code = puzzle.solution.join('');
  const max = attemptsFor(level);
  const other = (k) => {
    let g = code;
    for (let d = k; g === code; d++) g = code.slice(0, -1) + String((Number(code.at(-1)) + 1 + d) % 10);
    return g;
  };
  const tries = at ? [...Array.from({ length: at - 1 }, (_, k) => other(k)), code] : Array.from({ length: max }, (_, k) => other(k));
  return { m: 'lock', ok: at ? 1 : 0, n: tries.length, of: max, ms, marks: tries.map((g) => (g === code ? 1 : 0)), ans: tries };
}
