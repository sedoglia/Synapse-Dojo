// The server's own count of a duel game: it rebuilds the trials from the duel's seed (src/trials.ts, the very code the
// games draw them with) and recomputes the result from the answers, instead of trusting the score a phone sends.
import { attemptsFor, codeLengthFor, expectedAnswers, gameSeed, generatePuzzle, seededStream, type Answer } from '../src/trials';

/** Answers faster than this are anticipations, not reactions: they never count as right (as in src/duel.ts). */
const ANTICIPATION_MS = 150;
/** No answer window in these games is anywhere near a minute. */
const MAX_RT = 60_000;

export interface Checked {
  m: 'trials' | 'lock';
  ok: number;
  n: number;
  of?: number;
  ms: number;
  marks: number[];
  /** Recomputed here from the answers. */
  v: 1;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

const isAnswer = (v: unknown): v is Answer =>
  v === null || (typeof v === 'string' && v.length <= 12) || (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 1e6);

/**
 * A game of trials played to the end: one answer per trial, each with its time. A right answer counts if it was a
 * reaction (not faster than 150 ms); holding back in Go/No-Go is a right answer with no time.
 */
function trials(ex: string, expected: Answer[], ans: unknown, rts: unknown): Checked | null {
  if (!Array.isArray(ans) || !Array.isArray(rts) || ans.length !== expected.length || rts.length !== expected.length) return null;
  if (!ans.every(isAnswer) || !rts.every((t) => Number.isInteger(t) && t >= 0 && t <= MAX_RT)) return null;
  const marks: number[] = [];
  const times: number[] = [];
  for (let i = 0; i < expected.length; i++) {
    const responded = ans[i] !== null && !(ex === 'gonogo' && ans[i] === 0);
    const rt = rts[i] as number;
    const right = ans[i] === expected[i] && (!responded || rt >= ANTICIPATION_MS);
    marks.push(right ? 1 : 0);
    if (right && responded) times.push(rt);
  }
  const ok = marks.reduce((a, b) => a + b, 0);
  return { m: 'trials', ok, n: marks.length, ms: median(times), marks, v: 1 };
}

/**
 * Crack the code: the codes tried, in order. Every one before the last is wrong (the lock would have opened), and a
 * lock that stayed shut used all its attempts. The time is the phone's (bounded by the duel's own clock).
 */
function lock(level: number, seed: string, ans: unknown, ms: number): Checked | null {
  const max = attemptsFor(level);
  const len = codeLengthFor(level);
  if (!Array.isArray(ans) || ans.length < 1 || ans.length > max || !ans.every((g) => typeof g === 'string' && g.length === len && /^\d+$/.test(g))) return null;
  const code = generatePuzzle(level, seededStream(seed)).solution.join('');
  const guesses = ans as string[];
  const solved = guesses[guesses.length - 1] === code;
  if (guesses.slice(0, -1).includes(code) || (!solved && guesses.length !== max)) return null;
  const marks = guesses.map((g) => (g === code ? 1 : 0));
  return { m: 'lock', ok: solved ? 1 : 0, n: guesses.length, of: max, ms, marks, v: 1 };
}

/**
 * The result of game `index` of a duel, recomputed from the answers sent; null if they can't be this game's.
 * `ms` is the time the phone measured, already checked by the caller.
 */
export function recompute(ex: string, level: number, index: number, seed: string, ans: unknown, rts: unknown, ms: number): Checked | null {
  const s = gameSeed(seed, index, ex);
  if (ex === 'crackTheCode') return lock(level, s, ans, ms);
  const expected = expectedAnswers(ex, level, s);
  return expected ? trials(ex, expected, ans, rts) : null;
}
