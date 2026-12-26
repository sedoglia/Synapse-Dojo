/**
 * What the Synapse Sudoku Dojo keeps in the save: the belt, the lessons done, the game in progress (always saved, so a grid
 * left half done is waiting on the home screen: the pull of an interrupted task, Ovsiankina 1928) and the daily
 * sudoku. Kept apart from the exercises: a sudoku is not one of the 40 games and has no level of its own.
 */

export type GameKind = 'free' | 'daily' | 'practice' | 'exam' | 'placement' | 'lesson' | 'variant' | 'challenge';

export interface SudokuGameSave {
  kind: GameKind;
  belt: number;
  puzzle: string;
  solution: string;
  /** Where the puzzle came from ("b3:41" bank and index, "daily:2026-12-19", …): avoids dealing it again soon. */
  ref: string;
  /** The technique practised (practice and lesson games). */
  tech?: string;
  /** The day of a daily sudoku. */
  date?: string;
  /** Digits now in the grid, givens included. */
  values: string;
  /** Notes written by hand, one mask per cell. */
  notes: number[];
  /** Candidates struck out (cell × 16 + digit) on top of the automatic ones. */
  elim: number[];
  /** Notes are written by hand (false: the game shows every candidate). */
  manual: boolean;
  errors: number;
  hints: number;
  /** The candidates were filled in automatically at least once. */
  filled: boolean;
  secs: number;
  /** Time on the clock in ms (counted only while the page is visible), for the challenges and the daily board. */
  ms?: number;
  /** Cells in the order they were filled with the right digit, and when (tenths of a second): the reveal's replay. */
  seq?: number[][];
  /** Colours painted on cells by the player (0 none, 1-6), an aid for experts. */
  colors?: number[];
  /** A variant: "x" (Diagonal) or the Killer's cages ("k" + encodeCages). */
  variant?: string;
  /** The level of a variant grid (1-3). */
  vlevel?: number;
}

export interface SudokuDaily {
  date: string;
  belt: number;
  secs: number;
  hints: number;
  errors: number;
}

export interface SudokuSave {
  /** How the player chose to start; null until chosen. */
  start: 'new' | 'rules' | 'good' | null;
  /** The belt being worked on: 0 white … 6 black, 7 dan. */
  belt: number;
  /** Date each belt was earned. */
  earned: Record<string, string>;
  /** Lesson → 1 watched, 2 guided try done. */
  lessons: Record<string, number>;
  /** Lesson → practice grids solved with it. */
  practice: Record<string, number>;
  /** Grids solved, per belt. */
  solved: number[];
  /** Where in each belt's bank (0 easiest … 1 hardest) the next grid is taken from. */
  pos: number[];
  /** The exam in progress: the grids played so far, solved without hints or not. */
  exam: { belt: number; results: boolean[] } | null;
  /** The placement test in progress: grids solved so far. */
  placement: boolean[] | null;
  game: SudokuGameSave | null;
  daily: SudokuDaily | null;
  /** Time already spent on a daily sudoku given up: played again, its clock starts from there (its time is on a board). */
  dailySpent: { date: string; belt: number; ms: number } | null;
  /** Days the daily sudoku was solved, newest last (a streak of its own). */
  dailyDays: string[];
  /** All aids on at every belt (accessibility): grids then count for XP, not for exams. */
  aidsAlways: boolean;
  /** Big digits on the grid (accessibility). */
  big: boolean;
  /** The offer to choose theme and sizes, over the first grid, was already shown. */
  lookOffered: boolean;
  /** Variant grids solved: "x1", "k2"… → count. */
  variants: Record<string, number>;
  /** Belts already sent to the roll of belts (the server's counts). */
  beltsSent: number;
  /** A challenge being played: its code and grid, kept apart from the game in progress. */
  duel: { code: string; level: number; game: SudokuGameSave; /** XP already given for this grid, once solved. */ gained?: number; /** When the server stops accepting its result (ms). */ until?: number } | null;
  /** The grids of the last challenges played here, by code: the reveal draws them. */
  chPuzzles: Record<string, string>;
  /** The optional reminders, if turned on: the server's id and secret for this browser, and the choices made. */
  reminder: Reminder | null;
  /** How many times the offer to turn on the reminder, under a result, was turned down (it stops at 2). */
  rmAsk: number;
  /** The days the offer after a game was shown (screens/remind.ts): at most once a day, and it stops after a few. */
  rmDays: string[];
}

export interface Reminder {
  id: string;
  secret: string;
  /** Minute of the person's own day (0-1439). */
  at: number;
  /** Bit 0 Monday … bit 6 Sunday. */
  days: number;
  daily: boolean;
  /** The daily reminder is about the daily challenge, not about today's sudoku. */
  mind?: boolean;
  duels: boolean;
  /** The clock it was last saved with (minutes from UTC, and the zone's name): another one, and it is saved again. */
  tz?: number;
  zone?: string;
}

export const BELTS = 8;
/** Days of the daily sudoku kept for the streak: ten years, about 50 KB. */
export const DAILY_DAYS = 3650;

export function newSudoku(): SudokuSave {
  return {
    start: null,
    belt: 0,
    earned: {},
    lessons: {},
    practice: {},
    solved: new Array(BELTS).fill(0),
    pos: new Array(BELTS).fill(0),
    exam: null,
    placement: null,
    game: null,
    daily: null,
    dailySpent: null,
    dailyDays: [],
    aidsAlways: false,
    big: false,
    lookOffered: false,
    variants: {},
    beltsSent: 0,
    duel: null,
    chPuzzles: {},
    reminder: null,
    rmAsk: 0,
    rmDays: [],
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const int = (v: unknown, lo: number, hi: number, dflt: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : dflt);
const grid = (v: unknown): v is string => typeof v === 'string' && /^[0-9]+$/.test(v) && [16, 36, 81].includes(v.length);
const counts = (v: unknown, max: number): Record<string, number> =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, n]) => k.length <= 30 && Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max)) as Record<string, number> : {};
const numArr = (v: unknown, len: number, lo: number, hi: number) =>
  Array.from({ length: len }, (_, i) => (Array.isArray(v) && typeof v[i] === 'number' && v[i] >= lo && v[i] <= hi ? (v[i] as number) : 0));

function cleanGame(v: unknown): SudokuGameSave | null {
  if (!isObj(v)) return null;
  const kinds: GameKind[] = ['free', 'daily', 'practice', 'exam', 'placement', 'lesson', 'variant', 'challenge'];
  if (!kinds.includes(v.kind as GameKind) || !grid(v.puzzle) || !grid(v.solution) || !grid(v.values)) return null;
  const cells = (v.puzzle as string).length;
  if ((v.solution as string).length !== cells || (v.values as string).length !== cells) return null;
  return {
    kind: v.kind as GameKind,
    belt: int(v.belt, 0, BELTS - 1, 0),
    puzzle: v.puzzle as string,
    solution: v.solution as string,
    ref: typeof v.ref === 'string' ? v.ref.slice(0, 40) : '',
    ...(typeof v.tech === 'string' ? { tech: v.tech.slice(0, 30) } : {}),
    ...(isDate(v.date) ? { date: v.date } : {}),
    values: v.values as string,
    notes: numArr(v.notes, cells, 0, 511),
    elim: Array.isArray(v.elim) ? v.elim.filter((x) => Number.isInteger(x) && x >= 0 && x < cells * 16).slice(0, 800) : [],
    manual: v.manual === true,
    errors: int(v.errors, 0, 999, 0),
    hints: int(v.hints, 0, 999, 0),
    filled: v.filled === true,
    secs: int(v.secs, 0, 360000, 0),
    ms: int(v.ms, 0, 360_000_000, int(v.secs, 0, 360000, 0) * 1000),
    seq: Array.isArray(v.seq)
      ? v.seq.filter((x): x is number[] => Array.isArray(x) && x.length === 2 && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < cells && Number.isInteger(x[1]) && x[1] >= 0).slice(0, cells)
      : [],
    colors: numArr(v.colors, cells, 0, 6),
    ...(typeof v.variant === 'string' && v.variant.length <= 300 ? { variant: v.variant } : {}),
    ...(Number.isInteger(v.vlevel) ? { vlevel: int(v.vlevel, 1, 3, 1) } : {}),
  };
}

export function cleanSudoku(v: unknown): SudokuSave | null {
  if (!isObj(v)) return null;
  const base = newSudoku();
  const daily = isObj(v.daily) && isDate(v.daily.date) ? v.daily : null;
  return {
    start: v.start === 'new' || v.start === 'rules' || v.start === 'good' ? v.start : null,
    belt: int(v.belt, 0, BELTS - 1, 0),
    earned: isObj(v.earned) ? (Object.fromEntries(Object.entries(v.earned).filter(([k, d]) => /^[0-7]$/.test(k) && isDate(d))) as Record<string, string>) : {},
    lessons: counts(v.lessons, 2),
    practice: counts(v.practice, 9999),
    solved: numArr(v.solved, BELTS, 0, 1e6),
    pos: numArr(v.pos, BELTS, 0, 1),
    exam: isObj(v.exam) && Array.isArray(v.exam.results) ? { belt: int(v.exam.belt, 0, BELTS - 1, 0), results: v.exam.results.slice(0, 3).map((x) => x === true) } : null,
    placement: Array.isArray(v.placement) ? v.placement.slice(0, 3).map((x) => x === true) : null,
    game: cleanGame(v.game),
    daily: daily
      ? { date: daily.date as string, belt: int(daily.belt, 0, BELTS - 1, 0), secs: int(daily.secs, 0, 360000, 0), hints: int(daily.hints, 0, 999, 0), errors: int(daily.errors, 0, 999, 0) }
      : null,
    dailySpent:
      isObj(v.dailySpent) && isDate(v.dailySpent.date)
        ? { date: v.dailySpent.date, belt: int(v.dailySpent.belt, 0, BELTS - 1, 0), ms: int(Math.round(Number(v.dailySpent.ms)), 0, 360_000_000, 0) }
        : null,
    dailyDays: Array.isArray(v.dailyDays) ? v.dailyDays.filter(isDate).slice(-DAILY_DAYS) : [],
    aidsAlways: v.aidsAlways === true || base.aidsAlways,
    big: v.big === true,
    lookOffered: v.lookOffered === true,
    variants: counts(v.variants, 1e6),
    beltsSent: int(v.beltsSent, 0, 8, 0),
    rmAsk: int(v.rmAsk, 0, 9, 0),
    rmDays: Array.isArray(v.rmDays) ? v.rmDays.filter(isDate).slice(-10) : [],
    duel:
      isObj(v.duel) && typeof v.duel.code === 'string' && /^[A-Z0-9]{8}$/.test(v.duel.code) && cleanGame(v.duel.game)
        ? { code: v.duel.code, level: int(v.duel.level, 1, 8, 1), game: cleanGame(v.duel.game)!, ...(Number.isInteger(v.duel.gained) ? { gained: int(v.duel.gained, 0, 1000, 0) } : {}), ...(Number.isFinite(v.duel.until) ? { until: Number(v.duel.until) } : {}) }
        : null,
    chPuzzles: isObj(v.chPuzzles)
      ? (Object.fromEntries(Object.entries(v.chPuzzles).filter(([k, p]) => /^[A-Z0-9]{8}$/.test(k) && grid(p)).slice(-30)) as Record<string, string>)
      : {},
    reminder:
      isObj(v.reminder) && typeof v.reminder.id === 'string' && typeof v.reminder.secret === 'string'
        ? {
            id: v.reminder.id.slice(0, 40),
            secret: v.reminder.secret.slice(0, 100),
            at: int(v.reminder.at, 0, 1439, 19 * 60),
            days: int(v.reminder.days, 1, 127, 127),
            daily: v.reminder.daily !== false,
            duels: v.reminder.duels !== false,
            ...(v.reminder.mind === true ? { mind: true } : {}),
            ...(Number.isInteger(v.reminder.tz) ? { tz: int(v.reminder.tz, -840, 840, 0) } : {}),
            ...(typeof v.reminder.zone === 'string' ? { zone: v.reminder.zone.slice(0, 64) } : {}),
          }
        : null,
  };
}
