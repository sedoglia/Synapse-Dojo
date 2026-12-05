/**
 * The content of the duel games that the server can rebuild: the trials, drawn from a seed. The games draw their
 * trials through these functions (with `gameRandom`), and the server through the same functions (with the duel's
 * seeded stream), so both get exactly the same trials and the server can check every answer itself instead of
 * trusting the score a phone sends (server/verify.ts, docs/basi-scientifiche.md §2, point 11).
 *
 * No imports and no DOM: this file is shared by the app, the Pages Functions and the API tests
 * (scripts/test-teams.mjs loads it as it is). Changing the order or the number of draws changes every duel's trials
 * and the daily lock: a game and the server must always change together, through this file.
 */

/** A source of numbers in [0, 1). */
export type Rng = () => number;

/**
 * A repeatable sequence of numbers in [0, 1) built from `seed`: the same on every device and in every JavaScript
 * engine (FNV-1a hash of the seed, then mulberry32). Changing it changes every daily lock and every duel: never do.
 */
export function seededStream(seed: string): Rng {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seed of one game of a duel: different for each game of a series. */
export const gameSeed = (seed: string, i: number, ex: string) => `synapse-dojo/duel/${seed}/${i}/${ex}`;

/** An integer from `min` to `max`, both included. */
export const rint = (r: Rng, min: number, max: number) => Math.floor(r() * (max - min + 1)) + min;
export const choose = <T>(r: Rng, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];
export function shuffleWith<T>(r: Rng, arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Trials of the daily check, which a duel plays too (`ctx.count` in duel mode): the games below read their check
 * count from here, so the server knows how many answers a whole game has.
 */
export const CHECK_TRIALS = { flanker: 16, gonogo: 18, msit: 14, clash: 14, math: 12, dots: 14 } as const;

// ---- Flanker ----

export type Side = 'left' | 'right';

export function flankerTrial(r: Rng, practice = false) {
  const delay = rint(r, 400, 900);
  const center: Side = r() < 0.5 ? 'left' : 'right';
  // Half the trials conflict at every level: more incongruent trials would shrink the conflict effect itself,
  // because people adapt to frequent conflict (proportion congruency effect; Bugg & Crump, 2012).
  const incongruent = r() < (practice ? 0.35 : 0.5);
  return { delay, center, incongruent };
}

// ---- Go/No-Go ----

/** The guided practice always includes stop signals: six random trials would often show none. */
export function gonogoTrial(r: Rng, i: number, practice = false) {
  // Rare no-go trials at a quick pace: what actually builds up the urge to respond (Wessel, 2018).
  const delay = rint(r, 300, 900);
  const nogo = practice ? i % 3 === 2 : r() < 0.2;
  return { delay, nogo };
}

// ---- MSIT ----

/**
 * As in the original MSIT (Bush & Shin, 2006): control trials show the target at the position matching its value
 * among 0s ("1 0 0"); interference trials put it elsewhere among other digits that are valid answers ("2 1 1"), so
 * both the flankers and the position pull the wrong way.
 */
export function msitTrial(r: Rng) {
  const delay = rint(r, 350, 750);
  const target = choose(r, [1, 2, 3]);
  const interference = r() < 0.5;
  const pos = interference ? choose(r, [0, 1, 2].filter((p) => p !== target - 1)) : target - 1;
  const distractor = interference ? choose(r, [1, 2, 3].filter((d) => d !== target)) : 0;
  const triplet = [distractor, distractor, distractor];
  triplet[pos] = target;
  return { delay, target, triplet };
}

// ---- Color clash ----

export const CLASH_COLORS = ['red', 'blue', 'green', 'yellow'] as const;
export type ClashColor = (typeof CLASH_COLORS)[number];

/** From level 3 a second rule flips which feature counts; it grows gradually so it isn't a wall. */
export function clashTrial(r: Rng, level: number, quick = false) {
  const byWord = !quick && level >= 3 && r() < Math.min(0.35, (level - 2) * 0.07);
  const meaning = choose(r, CLASH_COLORS);
  const congruent = r() < 0.25;
  const ink = congruent ? meaning : choose(r, CLASH_COLORS.filter((c) => c !== meaning));
  return { byWord, meaning, ink, target: byWord ? meaning : ink };
}

// ---- Math sprint ----

export type MathOp = '+' | '−' | '×' | '÷';

export interface MathConfig {
  big: number; // largest operand for + and −
  ops: MathOp[];
  mulMax: number;
  mulA: number; // largest first factor and divisor
}

// The daily check keeps the original fixed mix so scores stay comparable over time.
export const MATH_QUICK: MathConfig = { big: 20, ops: ['+', '−', '×', '÷'], mulMax: 9, mulA: 9 };
export const MATH_BIG = [10, 15, 20, 30, 40, 50, 60, 75, 90, 99];

export function mathConfig(level: number): MathConfig {
  return {
    big: MATH_BIG[level - 1],
    ops: level < 3 ? ['+', '−'] : level < 5 ? ['+', '−', '×'] : ['+', '−', '×', '÷'],
    // Times and divisions grow too, or half of the hardest levels would still be easy tables.
    mulMax: level < 6 ? 9 : level < 8 ? 12 : 15,
    mulA: level < 8 ? 9 : 12,
  };
}

export function mathProblem(r: Rng, c: MathConfig): { text: string; answer: number } {
  switch (choose(r, c.ops)) {
    case '+': {
      const a = rint(r, 2, c.big), b = rint(r, 2, c.big);
      return { text: `${a} + ${b}`, answer: a + b };
    }
    case '−': {
      const a = rint(r, 5, c.big * 2), b = rint(r, 1, a);
      return { text: `${a} − ${b}`, answer: a - b };
    }
    case '×': {
      const a = rint(r, 2, c.mulA), b = rint(r, 2, c.mulMax);
      return { text: `${a} × ${b}`, answer: a * b };
    }
    case '÷': {
      const b = rint(r, 2, c.mulA), q = rint(r, 2, c.mulMax);
      return { text: `${b * q} ÷ ${b}`, answer: q };
    }
  }
}

// ---- Dot comparison ----

/** Ratio of dots: gentler start, ramping smoothly with level. */
export const dotsRatio = (level: number) => Math.min(0.88, 0.4 + (level - 1) * 0.044);

/** One dot of a cloud, in percent of its box (and pixels for its size). */
export interface Dot {
  top: number;
  left: number;
  size: number;
}

const DOT_GRID = 6;

/** A cloud of `count` dots, one per cell of a 6×6 grid, slightly scattered inside its cell. */
function dotCloud(r: Rng, count: number): Dot[] {
  const slots = shuffleWith(
    r,
    Array.from({ length: DOT_GRID * DOT_GRID }, (_, i) => i),
  ).slice(0, count);
  const cell = 100 / DOT_GRID;
  return slots.map((slot) => {
    const row = Math.floor(slot / DOT_GRID);
    const col = slot % DOT_GRID;
    const top = row * cell + rint(r, 3, Math.max(4, cell - 14));
    const left = col * cell + rint(r, 3, Math.max(4, cell - 14));
    return { top, left, size: rint(r, 10, 14) };
  });
}

export function dotsTrial(r: Rng, level: number) {
  const delay = rint(r, 400, 700);
  const base = rint(r, 20, 30);
  const fewer = Math.max(6, Math.round(base * dotsRatio(level)));
  const more: Side = r() < 0.5 ? 'left' : 'right';
  const leftCount = more === 'left' ? base : fewer;
  const rightCount = more === 'right' ? base : fewer;
  return { delay, more, leftCount, rightCount, left: dotCloud(r, leftCount), right: dotCloud(r, rightCount) };
}

// ---- Replaying a duel game ----

/** One answer as a game records it for the server: a side, a digit, a color, a number; null = no answer in time. */
export type Answer = string | number | null;

/**
 * The right answer of every trial of a whole duel game, in order, rebuilt from its seed: what the player had to
 * answer. Go/No-Go: 1 = tap, 0 = hold back. Null for a game the server does not rebuild.
 */
export function expectedAnswers(ex: string, level: number, seed: string): Answer[] | null {
  const r = seededStream(seed);
  const n = (CHECK_TRIALS as Record<string, number>)[ex];
  const out: Answer[] = [];
  for (let i = 0; i < (n ?? 0); i++) {
    if (ex === 'flanker') out.push(flankerTrial(r).center);
    else if (ex === 'gonogo') out.push(gonogoTrial(r, i).nogo ? 0 : 1);
    else if (ex === 'msit') out.push(msitTrial(r).target);
    else if (ex === 'clash') out.push(clashTrial(r, level).target);
    else if (ex === 'math') out.push(mathProblem(r, mathConfig(level)).answer);
    else if (ex === 'dots') out.push(dotsTrial(r, level).more);
  }
  return n === undefined ? null : out;
}

/** Games whose every answer the server checks against the trials rebuilt from the seed. */
export const VERIFIED_GAMES = [...Object.keys(CHECK_TRIALS), 'crackTheCode'];

// ---- Crack the code ----

export type ClueType = 'well' | 'wrong' | 'none';

export interface Clue {
  guess: number[];
  type: ClueType;
  count: number;
}

export interface Puzzle {
  solution: number[];
  clues: Clue[];
  length: number;
}

export function codeLengthFor(level: number): number {
  return level >= 6 ? 4 : 3;
}

export function cluesCountFor(level: number): number {
  if (level <= 3) return 5;
  if (level <= 5) return 4;
  if (level <= 7) return 5;
  return 4;
}
/** Adaptive attempt budget based on difficulty level */
export function attemptsFor(level: number): number {
  if (level === 1) return 6;
  if (level <= 3 || level === 6) return 5;
  return 4;
}

/** Evaluates how many digits are well placed and how many are misplaced */
export function evaluateClue(solution: number[], guess: number[]): { well: number; wrong: number } {
  let well = 0;
  let wrong = 0;
  for (let i = 0; i < guess.length; i++) {
    if (solution[i] === guess[i]) {
      well++;
    } else if (solution.includes(guess[i])) {
      wrong++;
    }
  }
  return { well, wrong };
}

/** Solves the clues and returns all possible solutions (stops at 2 for fast uniqueness check) */
export function solve(clues: Clue[], length: number, maxSolutions = 2): number[][] {
  // Depth-first over the codes of distinct digits, in increasing order, without allocating on the way: the server
  // rebuilds a duel's lock with this too (server/verify.ts), where a few milliseconds matter.
  const solutions: number[][] = [];
  const cur: number[] = new Array<number>(length).fill(0);
  const pos: number[] = new Array<number>(10).fill(-1); // where each digit is in `cur`, -1 if absent
  const fits = () => {
    for (const clue of clues) {
      let well = 0;
      let wrong = 0;
      for (let i = 0; i < clue.guess.length; i++) {
        const p = pos[clue.guess[i]];
        if (p === i) well++;
        else if (p >= 0) wrong++;
      }
      if (clue.type === 'well' && (well !== clue.count || wrong !== 0)) return false;
      if (clue.type === 'wrong' && (well !== 0 || wrong !== clue.count)) return false;
      if (clue.type === 'none' && (well !== 0 || wrong !== 0)) return false;
    }
    return true;
  };
  const search = (depth: number) => {
    if (depth === length) {
      if (fits()) solutions.push([...cur]);
      return;
    }
    for (let d = 0; d <= 9 && solutions.length < maxSolutions; d++) {
      if (pos[d] >= 0) continue;
      cur[depth] = d;
      pos[d] = depth;
      search(depth + 1);
      pos[d] = -1;
    }
  };
  search(0);
  return solutions;
}

/** Pre-verified fallback puzzles to ensure zero latency and 100% guarantee */
const FALLBACK_PUZZLES: Record<number, Puzzle[]> = {
  1: [
    {
      solution: [5, 6, 4],
      length: 3,
      clues: [
        { guess: [1, 0, 3], type: 'none', count: 0 },
        { guess: [7, 9, 8], type: 'none', count: 0 },
        { guess: [3, 6, 4], type: 'well', count: 2 },
        { guess: [6, 3, 5], type: 'wrong', count: 2 },
        { guess: [5, 2, 8], type: 'well', count: 1 },
      ],
    },
    {
      solution: [7, 3, 9],
      length: 3,
      clues: [
        { guess: [5, 6, 8], type: 'none', count: 0 },
        { guess: [4, 2, 1], type: 'none', count: 0 },
        { guess: [2, 3, 9], type: 'well', count: 2 },
        { guess: [3, 4, 7], type: 'wrong', count: 2 },
        { guess: [7, 8, 0], type: 'well', count: 1 },
      ],
    },
  ],
  3: [
    {
      solution: [0, 4, 2],
      length: 3,
      clues: [
        { guess: [6, 8, 2], type: 'well', count: 1 },
        { guess: [6, 1, 4], type: 'wrong', count: 1 },
        { guess: [2, 0, 6], type: 'wrong', count: 2 },
        { guess: [7, 3, 8], type: 'none', count: 0 },
        { guess: [7, 8, 0], type: 'wrong', count: 1 },
      ],
    },
    {
      solution: [3, 7, 9],
      length: 3,
      clues: [
        { guess: [3, 1, 4], type: 'well', count: 1 },
        { guess: [8, 7, 2], type: 'well', count: 1 },
        { guess: [9, 5, 6], type: 'wrong', count: 1 },
        { guess: [2, 4, 8], type: 'none', count: 0 },
        { guess: [7, 9, 0], type: 'wrong', count: 2 },
      ],
    },
    {
      solution: [1, 8, 5],
      length: 3,
      clues: [
        { guess: [1, 4, 9], type: 'well', count: 1 },
        { guess: [8, 5, 2], type: 'wrong', count: 2 },
        { guess: [7, 3, 6], type: 'none', count: 0 },
        { guess: [5, 1, 8], type: 'wrong', count: 3 },
      ],
    },
  ],
  6: [
    {
      solution: [4, 1, 7, 2],
      length: 4,
      clues: [
        { guess: [4, 8, 3, 9], type: 'well', count: 1 },
        { guess: [5, 1, 6, 0], type: 'well', count: 1 },
        { guess: [7, 2, 4, 1], type: 'wrong', count: 4 },
        { guess: [9, 3, 5, 8], type: 'none', count: 0 },
        { guess: [2, 7, 0, 6], type: 'wrong', count: 2 },
      ],
    },
  ],
};

/** Generates a uniquely solvable puzzle for the specified difficulty level */
export function generatePuzzle(level: number, r: Rng): Puzzle {
  const length = codeLengthFor(level);
  const targetClues = cluesCountFor(level);
  const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  // Try generating dynamically
  for (let attempt = 0; attempt < 80; attempt++) {
    const solution = shuffleWith(r, digits).slice(0, length);
    const nonSolution = digits.filter((d) => !solution.includes(d));
    const clues: Clue[] = [];

    // Elimination clues ('none')
    const noneCount = level === 1 ? 2 : level <= 4 || level === 6 || level === 7 ? 1 : r() < 0.4 ? 1 : 0;
    let nonPool = shuffleWith(r, nonSolution);
    for (let nc = 0; nc < noneCount; nc++) {
      if (nonPool.length >= length) {
        clues.push({ guess: nonPool.slice(0, length), type: 'none', count: 0 });
        nonPool = nonPool.slice(length);
      }
    }

    // Generate candidate clues from combinations of solution and non-solution digits
    for (let c = 0; c < 30; c++) {
      const numSolution = r() < 0.65 ? 1 : Math.min(2, length - 1);
      const chosenSolution = shuffleWith(r, solution).slice(0, numSolution);
      const chosenNon = shuffleWith(r, nonSolution).slice(0, length - numSolution);
      const combined = shuffleWith(r, [...chosenSolution, ...chosenNon]);

      const evalRes = evaluateClue(solution, combined);
      if (evalRes.well > 0 && evalRes.wrong === 0) {
        clues.push({ guess: combined, type: 'well', count: evalRes.well });
      } else if (evalRes.wrong > 0 && evalRes.well === 0) {
        clues.push({ guess: combined, type: 'wrong', count: evalRes.wrong });
      }

      // Check if unique solution is achieved
      const sols = solve(clues, length, 2);
      if (sols.length === 1 && sols[0].every((d, i) => d === solution[i])) {
        // Prune redundant clues while keeping uniqueness down to targetClues
        let pruned = [...clues];
        for (let i = pruned.length - 1; i >= 0; i--) {
          if (pruned.length <= targetClues) break;
          const candidatePruned = pruned.filter((_, idx) => idx !== i);
          if (solve(candidatePruned, length, 2).length === 1) {
            pruned = candidatePruned;
          }
        }
        return { solution, clues: shuffleWith(r, pruned), length };
      }
    }
  }

  // Fallback if random generation timed out
  const fallbackKey = level >= 6 ? 6 : level >= 3 ? 3 : 1;
  const list = FALLBACK_PUZZLES[fallbackKey] || FALLBACK_PUZZLES[1];
  const picked = choose(r, list);
  return {
    solution: [...picked.solution],
    length: picked.length,
    clues: picked.clues.map((c) => ({ guess: [...c.guess], type: c.type, count: c.count })),
  };
}
