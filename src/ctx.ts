import { Staircase, type StairOptions } from './adaptive';
import { gameRandom } from './dom';
import type { Answer } from './trials';

/** Below this accuracy no speed bonus is given. Under the lowest staircase target (70%), so a converged player can earn it. */
const BONUS_MIN_ACCURACY = 0.65;
/**
 * In exercises where the time limit is the difficulty, the speed bonus goes to sessions answered on average within this
 * share of the time allowed. A fixed benchmark in seconds would be met by every session (answers there take well under
 * a second), turning a reward for a fast day into a certainty; a reward that is not predicted is what keeps it
 * rewarding (Schultz 1998).
 */
const BONUS_WINDOW_SHARE = 0.65;
/**
 * Long puzzles (Tangram, Nonogram, Crack the code): a solve counts toward the next level only within this multiple of
 * the benchmark time, since a solve that took several times the benchmark says the level is above the player's own, as
 * a correct but slow answer does in Math sprint. In Tangram and Nonogram it is also the time limit in training, as in
 * timed tests such as the WAIS-IV Block Design, which allow a few times the typical solving time per item; Crack the
 * code is bounded by its attempts instead, so a slow crack still counts as solved. Generous on purpose, and the
 * staircase converges on its accuracy target whatever the criterion.
 */
const SLOW_SOLVE_FACTOR = 3;

/** Thrown into a running exercise when the player quits. */
export class Aborted extends Error {}

/**
 * `train` = adaptive gym session, `check` = fixed daily measurement, `practice` = short unscored tutorial,
 * `duel` = one side of a duel (src/duel.ts): the trials of the daily check at a fixed level, from a shared seed.
 */
export type Mode = 'train' | 'check' | 'practice' | 'duel';

/** One answer as the duel sees it: right or wrong, and its response time in ms (0 = none to count). */
export interface Trial {
  ok: boolean;
  rt: number;
  /** The answer given, in the games the server checks (see src/trials.ts); undefined in the others. */
  ans?: Answer;
}

export interface FeedbackOptions {
  /** Sound and streak only, no big ✓/✗ (for rapid, repeated taps such as Number trail). */
  subtle?: boolean;
  /** The right answer, shown next to ✗ after a mistake. */
  was?: string;
  /** Why it counts as a mistake, shown next to ✗ as is: for mistakes with no right answer to show (too slow, too early). */
  note?: string;
  /** Response time in ms (if measured independently by the exercise); 0 = no response time to count (e.g. a withheld no-go). */
  rt?: number;
  /** Custom sound effect style for correct answers: 'zen' for soft inhibition chimes. */
  sound?: 'ok' | 'zen' | 'none';
  /** The answer given (null: none in time), for the games whose duel results the server checks (src/trials.ts). */
  ans?: Answer;
}

/** Visual feedback the play view provides to exercises. */
export interface Effects {
  progress(fraction: number, label: string): void;
  combo(streak: number): void;
  toast(text: string, kind: 'up' | 'down' | 'hint'): void;
  answer(ok: boolean, streak: number, opts: FeedbackOptions): void;
}

/** Runtime handed to each exercise: a stage to draw in, cancellable waits, feedback and difficulty. */
export class Ctx {
  private ctrl = new AbortController();
  private streak = 0;
  bestStreak = 0;
  levelUps = 0;
  lastInputDuration = 0;
  /** Time limit of the last answer in ms, 0 if it had none (set by `timed`). */
  private lastInputLimit = 0;
  correctRts: number[] = [];
  /** For correct answers given under a time limit: the share of the limit they used (0–1). */
  private windowShares: number[] = [];
  totalAnswers = 0;
  correctAnswers = 0;
  /** First session of this exercise: no saved level yet, so the staircase may climb fast to find it. */
  fresh = false;
  /** Every answer in order, for a duel's result and its trial-by-trial reveal. */
  trials: Trial[] = [];
  /** The daily challenge: the same puzzle for everyone, built from `seed` at a fixed `level` (see src/daily.ts). */
  daily: { seed: string; level: number } | null = null;

  constructor(
    public stage: HTMLElement,
    public mode: Mode,
    /** Starting difficulty for adaptive exercises. */
    public level: number,
    /** Time multiplier (> 1 in relaxed mode) applied to response windows and stimulus pacing. */
    public pace: number,
    private fx: Effects,
  ) {}

  /** Short, fixed-difficulty version used by the daily check. */
  get quick() {
    return this.mode === 'check';
  }

  get practice() {
    return this.mode === 'practice';
  }

  get duel() {
    return this.mode === 'duel';
  }

  /** Played against the clock as in training: the gym and duels (whose level sets the time limits too). */
  get paced() {
    return this.mode === 'train' || this.mode === 'duel';
  }

  /**
   * The game's source of chance: seeded during a duel or a daily lock, so both players get the same trials (see
   * `gameRandom` in dom.ts). Exercises draw through it, or through `rand`, `pick` and `shuffle`, never `Math.random`.
   */
  random(): number {
    return gameRandom();
  }

  /**
   * The session's staircase: fast start only to find a level (first session) or to span the range (daily check).
   * In a duel it never moves: a fixed level keeps the trials identical however the answers go.
   */
  stair(trials: number, min: number, max: number, opts: StairOptions & { start?: number } = {}): Staircase {
    if (this.duel) return new Staircase(opts.start ?? this.level, min, max, { ...opts, fastStart: false, step: 0 });
    return new Staircase(opts.start ?? this.level, min, max, {
      fastStart: this.quick || this.fresh,
      reachIn: this.quick ? Math.floor(trials / 2) : undefined,
      ...opts,
    });
  }

  /** Picks the number of trials for the current mode. A duel is as short as the daily check: a rematch costs little. */
  count(train: number, check = train, practice = 3): number {
    return this.mode === 'practice' ? practice : this.mode === 'check' || this.mode === 'duel' ? check : train;
  }

  get aborted() {
    return this.ctrl.signal.aborted;
  }

  progress(fraction: number, label = '') {
    this.fx.progress(fraction, label);
  }

  /** Reports an answer: big ✓/✗, streak counter and sound. Returns `ok`. */
  feedback(ok: boolean, opts: FeedbackOptions = {}): boolean {
    this.totalAnswers++;
    this.trials.push({ ok, rt: Math.round(opts.rt ?? this.lastInputDuration), ...(opts.ans !== undefined ? { ans: opts.ans } : {}) });
    if (ok) {
      this.correctAnswers++;
      const rt = opts.rt ?? this.lastInputDuration;
      if (rt > 0) {
        this.correctRts.push(rt);
        if (this.lastInputLimit > 0) this.windowShares.push(Math.min(1, rt / this.lastInputLimit));
      }
    }
    this.streak = ok ? this.streak + 1 : 0;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.fx.answer(ok, this.streak, opts);
    this.fx.combo(this.streak);
    return ok;
  }

  /** Average response time in ms for correct answers during this session. */
  get avgCorrectRt(): number {
    return this.correctRts.length
      ? this.correctRts.reduce((a, b) => a + b, 0) / this.correctRts.length
      : 0;
  }

  /** Accuracy across evaluated trials (0 to 1). */
  get accuracy(): number {
    return this.totalAnswers ? this.correctAnswers / this.totalAnswers : 0;
  }

  /**
   * Calculates an additive speed efficiency bonus (0 to 10 points) on score for correct, swift responses.
   * Prerequisite: enough accuracy and at least enough correct trials (avoids rewarding impulsive guessing).
   * For single-trial puzzle sessions, 1 correct solve suffices; multi-trial tasks require >= 2.
   * Never in the daily check, whose scores must stay comparable between exercises.
   */
  timeBonus(benchmarkSecs = 2.5): number {
    const minCorrect = Math.min(2, Math.max(1, this.totalAnswers));
    if (this.quick || this.accuracy < BONUS_MIN_ACCURACY || this.correctRts.length < minCorrect) return 0;
    const avgSecs = (this.avgCorrectRt / 1000) / this.pace;
    const maxSecs = benchmarkSecs * 2;
    if (avgSecs >= maxSecs) return 0;
    const factor = Math.min(1, Math.max(0, (maxSecs - avgSecs) / (maxSecs - benchmarkSecs)));
    return Math.round(factor * 10);
  }

  /**
   * Returns a score incorporating the additive time bonus clamped between 0 and 100.
   */
  withTimeBonus(baseScore: number, benchmarkSecs = 2.5): { score: number; timeBonus: number } {
    const timeBonus = this.timeBonus(benchmarkSecs);
    return {
      score: Math.min(100, Math.max(0, Math.round(baseScore + timeBonus))),
      timeBonus,
    };
  }

  /**
   * Whether the session qualified for the XP speed bonus (+10 XP), for exercises that don't compute a time bonus of
   * their own: the ones played against a response window. Accurate enough, and answered well inside the window.
   * Never in the daily check or the practice round.
   */
  /**
   * Whether an untimed puzzle was solved fast enough to count toward the level (see `SLOW_SOLVE_FACTOR`). Training only:
   * the daily check keeps its own calibrated scale, and the practice round is not scored.
   */
  solvedInTime(secs: number, benchmarkSecs: number): boolean {
    return this.mode !== 'train' || secs / this.pace <= benchmarkSecs * SLOW_SOLVE_FACTOR;
  }

  /** Time limit in ms for a long puzzle in training (see `SLOW_SOLVE_FACTOR`); 0 = none (daily check, practice). */
  puzzleLimit(benchmarkSecs: number): number {
    return this.mode === 'train' ? benchmarkSecs * SLOW_SOLVE_FACTOR * this.pace * 1000 : 0;
  }

  get isSpeedBonus(): boolean {
    if (this.mode !== 'train' || this.accuracy < BONUS_MIN_ACCURACY || this.windowShares.length < 5) return false;
    const share = this.windowShares.reduce((a, b) => a + b, 0) / this.windowShares.length;
    return share <= BONUS_WINDOW_SHARE;
  }

  /**
   * Records an answer on a staircase and announces level changes. `opts.heard` is what the player is told
   * (e.g. a correct but too slow answer counts as a miss for difficulty, yet still sounds right). Returns it.
   */
  track(st: Staircase, ok: boolean, opts: FeedbackOptions & { heard?: boolean } = {}): boolean {
    const heard = opts.heard ?? ok;
    const before = st.int;
    st.record(ok);
    this.feedback(heard, opts);
    if (this.mode === 'train' && st.int > before) {
      this.levelUps++;
      this.fx.toast('⬆', 'up');
    } else if (this.mode === 'train' && st.int < before) {
      this.fx.toast('⬇', 'down');
    }
    return heard;
  }

  hint(text: string) {
    this.fx.toast(text, 'hint');
  }

  wait(ms: number): Promise<void> {
    return this.input<void>((done) => {
      const id = setTimeout(() => done(), ms);
      return () => clearTimeout(id);
    }, false);
  }

  /** Resolves after the next paint plus at least `ms`: tighter than setTimeout for brief stimuli. */
  frames(ms: number): Promise<void> {
    return this.input<void>((done) => {
      let start = 0;
      let id = 0;
      const tick = (now: number) => {
        if (!start) start = now;
        if (now - start >= ms - 4) return done();
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
      const fallback = setTimeout(() => done(), ms + 250); // rAF is paused in background tabs
      return () => {
        cancelAnimationFrame(id);
        clearTimeout(fallback);
      };
    }, false);
  }

  /** Waits for `setup` to call `done`, or for `ms` to pass (resolving with `onTimeout`). */
  timed<T>(ms: number, onTimeout: T, setup: (done: (value: T) => void) => void | (() => void)): Promise<T> {
    return this.input<T>((done) => {
      const id = setTimeout(() => done(onTimeout), ms);
      const cleanup = setup(done);
      return () => {
        clearTimeout(id);
        cleanup?.();
      };
    }, true, ms);
  }

  /**
   * Wraps a user interaction; `setup` returns a cleanup that runs on completion or abort.
   * `measure` records how long it took as the response time (off for plain pauses, so a wait never
   * overwrites the duration of the answer that preceded it).
   */
  input<T>(setup: (done: (value: T) => void) => void | (() => void), measure = true, limit = 0): Promise<T> {
    const start = performance.now();
    return new Promise<T>((resolve, reject) => {
      const signal = this.ctrl.signal;
      if (signal.aborted) return reject(new Aborted());
      let cleanup: void | (() => void);
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup?.();
        reject(new Aborted());
      };
      signal.addEventListener('abort', onAbort, { once: true });
      cleanup = setup((value) => {
        if (settled) return;
        settled = true;
        if (measure) {
          this.lastInputDuration = performance.now() - start;
          this.lastInputLimit = limit;
        }
        signal.removeEventListener('abort', onAbort);
        cleanup?.();
        resolve(value);
      });
      if (settled) cleanup?.();
    });
  }

  abort() {
    this.ctrl.abort();
  }
}
