/**
 * The Synapse Sudoku Dojo online: challenges (the duels' tables and API, game 'sudoku'), the championship, the daily
 * board of each belt and the roll of belts (functions/api/sudoku, server/sudoku.ts). Everything is optional and
 * goes with the duel identity: a leaderboard member, or a duel guest made after the human check.
 */
import { store } from '../storage';
import { BoardError } from '../board';
import { t } from '../i18n';
import { todayKey } from '../dom';
import { suitsLevel } from '../duelMatch';
import { BELT_LIST } from './belts';
import { LIGHTNING } from './deal';
import { POINTS_FIRST, gridPoints, variantPoints } from './league';
import {
  createDuel,
  failure,
  finishDuel,
  hideDuel,
  myDuels,
  onlineDuelsAvailable,
  previewDuel,
  startDuel,
  sudokuCall,
  sudokuOpen,
  type DuelInfo,
  type DuelScore,
  type OpenChallenge,
} from '../duel';
import type { SudokuGameSave, SudokuSave } from './save';
import type { SudokuResult } from '../screens/sudokuGame';

export const onlineAvailable = onlineDuelsAvailable;
/** This device already has an identity for the online parts (no human check needed). */
export const hasIdentity = () => !!(store.data.board ?? store.data.duelGuest);

/** One player's result in a Sudoku challenge, as the server keeps it (server/duels.ts parseResults). */
export interface SudokuScore {
  m: 'solve';
  ok: number;
  n: number;
  ms: number;
  marks: number[];
  e?: number;
  h?: number;
  seq?: number[][];
}

export interface DailyBoardRow {
  rank: number;
  name: number;
  ms: number;
  hints: number;
  errors: number;
  me: boolean;
}
export interface DailyBoard {
  count: number;
  top: DailyBoardRow[];
  near: DailyBoardRow[];
  rank: number | null;
  faster: number | null;
  rival?: { name: number; ms: number; hints: number; errors: number; seq: number[][] };
}

/** The penalties of a challenge and of the daily board: a mistake +20 s, a hint +60 s (server/sudoku.ts). */
export const ERROR_MS = 20_000;
export const HINT_MS = 60_000;
export const penalisedMs = (r: Pick<SudokuResult, 'ms' | 'errors' | 'hints'>) => Math.round(r.ms) + r.errors * ERROR_MS + r.hints * HINT_MS;

const body = (r: SudokuResult) => ({ grid: r.grid, raw: Math.round(r.ms), errors: r.errors, hints: r.hints, seq: r.seq });

/** The points of the championship a grid is worth (src/sudoku/league.ts), the first of the day; 0 if it does not count. */
export function worth(game: SudokuGameSave, r: SudokuResult, own = store.data.sudoku?.belt ?? 0): number {
  if (game.kind === 'variant') return variantPoints(game.vlevel ?? 1, own, r.hints) + POINTS_FIRST;
  if (game.kind !== 'daily' && !counts(game)) return 0;
  return gridPoints(game.belt, own, r.hints, game.puzzle.length === 16) + POINTS_FIRST;
}
/** Grids the server can rebuild from their ref: the banks' and the white belt's small ones, exams included. */
const counts = (game: SudokuGameSave) => ['free', 'practice', 'exam', 'placement'].includes(game.kind) && /^(b[1-7]:\d+|s[46]:[01]):[0-9a-z]+$/.test(game.ref);

/**
 * Sends a solved grid for the championship; for the daily sudoku, answers its board with the duel of the day. `week` is
 * the week's total. Quietly does nothing without an identity or offline: the game never waits on it.
 */
export async function reportSolved(game: SudokuGameSave, r: SudokuResult): Promise<{ pts: number; week?: number; daily?: DailyBoard } | null> {
  if (!onlineAvailable() || !hasIdentity()) return null;
  const own = store.data.sudoku?.belt ?? 0;
  let payload: Record<string, unknown> | null = null;
  if (game.kind === 'daily' && game.date) payload = { kind: 'daily', belt: own, dbelt: game.belt, date: game.date, ...body(r) };
  else if (counts(game)) payload = { kind: 'free', belt: own, ref: game.ref, ...body(r) };
  else if (game.kind === 'variant' && game.ref) payload = { kind: 'variant', belt: own, ref: game.ref, ...body(r) };
  if (!payload) return null;
  try {
    let res = await sudokuCall('POST', '/solved', payload);
    // A leaderboard identity the server no longer knows is dropped by the call: the duel guest, if any, tries once.
    if (res.status === 401 && hasIdentity()) res = await sudokuCall('POST', '/solved', payload);
    if (!res.ok) return null;
    return (await res.json()) as { pts: number; week?: number; daily?: DailyBoard };
  } catch {
    return null;
  }
}

export interface LeagueView {
  week: string;
  ends: number;
  size: number;
  /** Points of the week that take anyone up a division. */
  goal: number;
  division: number;
  /** `up`: goes up a division if the week ends like this. */
  group: { name: number; pts: number; up: boolean; me: boolean }[] | null;
  /** The player's week before this one, if they played it. */
  last: { rank: number; pts: number; up: boolean; division: number } | null;
  season: SeasonView | null;
}

export interface SeasonRow {
  rank: number;
  name: number;
  pts: number;
  division: number;
  me: boolean;
}
export interface SeasonView {
  n: number;
  stage: number;
  stages: number;
  /** How many of the stages count, each player's best. */
  best: number;
  ends: number;
  count: number;
  pts: number;
  rank: number | null;
  top: SeasonRow[];
  near: SeasonRow[];
  badges: { n: number; division: number; pts: number }[];
}

export async function fetchLeague(): Promise<LeagueView> {
  const res = await sudokuCall('GET', '/league');
  if (!res.ok) throw await failure(res);
  return (await res.json()) as LeagueView;
}

export async function fetchDaily(belt: number, date: string): Promise<DailyBoard> {
  const res = await sudokuCall('GET', `/daily?belt=${belt}&date=${date}`);
  if (!res.ok) throw await failure(res);
  return (await res.json()) as DailyBoard;
}

export async function fetchBeltCounts(): Promise<number[]> {
  const res = await sudokuCall('GET', '/belts');
  if (!res.ok) throw await failure(res);
  return ((await res.json()) as { counts: number[] }).counts;
}

/** Tells the roll of belts which belts this player holds (once per new belt). */
export async function sendBelts(): Promise<void> {
  const s = store.data.sudoku;
  if (!s || !onlineAvailable() || !hasIdentity()) return;
  const held = Object.keys(s.earned).length;
  if (held === 0 || held <= s.beltsSent) return;
  try {
    const res = await sudokuCall('POST', '/belts', { belts: s.earned });
    if (res.ok) {
      s.beltsSent = held;
      store.save();
    }
  } catch {
    /* next time */
  }
}

// ---------- challenges ----------

export const isSudokuDuel = (d: Pick<DuelInfo, 'games'>) => d.games[0]?.ex === 'sudoku';

export async function createChallenge(kind: 'duel' | 'open', level: number, rematch = false): Promise<{ code: string; seed: string }> {
  return createDuel(kind, [{ ex: 'sudoku', level }], undefined, rematch);
}

export async function takeChallenge(code: string): Promise<string> {
  return (await startDuel(code)).seed;
}

/** Sends a challenge's result; null gives it up (nothing solved: it loses to any grid solved). */
export async function finishChallenge(code: string, r: SudokuResult | null): Promise<DuelInfo> {
  const result = r ? { m: 'solve', ok: 1, n: 1, ms: penalisedMs(r), marks: [1], ...body(r) } : { m: 'solve', ok: 0, n: 0, ms: 0, marks: [] };
  return finishDuel(code, [result as unknown as DuelScore]);
}

export const previewChallenge = previewDuel;

export async function myChallenges(): Promise<DuelInfo[]> {
  return (await myDuels()).filter(isSudokuDuel);
}

/** A challenge's level as the player reads it: the lightning grid or a belt. */
export const levelLabel = (level: number) => (level === LIGHTNING ? `⚡ ${t('sudoku.ch.lightning')}` : `${BELT_LIST[level].emoji} ${t(`sudoku.belt.${level}` as 'sudoku.belt.0')}`);

/** The open challenges listed on the page of the Sudoku ones. */
export const SUDOKU_BOARD = 5;

/** The open challenges suited to this player: the lightning grids and those within one belt, two after 8 hours of waiting (src/duelMatch.ts). */
export async function openChallenges(): Promise<OpenChallenge[]> {
  const own = Math.max(1, store.data.sudoku?.belt ?? 0);
  return (await sudokuOpen()).filter((c) => c.games[0].level === LIGHTNING || suitsLevel(c.games[0].level, own, c.expires));
}

/** How long the server accepts a result (server/duels.ts): the challenger's hour and its grace, and two hours of play. */
const CHALLENGER_MS = 90 * 60_000;
const PLAY_MS = 2 * 3_600_000;
export const challengeUntil = (expires?: number, now = Date.now()) => (expires === undefined ? now + CHALLENGER_MS : Math.min(now + PLAY_MS, expires + 30 * 60_000));

/**
 * The challenge being played on this device, if there is really one to finish. A grid only looked at (the level chosen,
 * then back without a digit) was never begun, and one whose time ran out is refused by the server: both are forgotten,
 * instead of asking for ever to finish them. One accepted from someone else stays also untouched: they are waiting.
 */
export function currentChallenge(now = Date.now()): SudokuSave['duel'] {
  const s = store.data.sudoku;
  const d = s?.duel;
  if (!s || !d) return null;
  const entry = store.data.duels.find((x) => x.code === d.code);
  const answering = entry?.role === 'b';
  const g = d.game;
  const begun = g.values !== g.puzzle || g.errors > 0 || g.hints > 0;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  // A save from before 0.53.1 has no `until`: the day the challenge was added tells.
  const over = d.until !== undefined ? now >= d.until : !entry || entry.added < todayKey(yesterday);
  // Solved but not paid yet: its XP is still due, whatever the server answers.
  if ((g.values === g.solution && d.gained === undefined) || (!over && (begun || answering))) return d;
  dropChallenge();
  return null;
}

/** Forgets the challenge being played; one's own, which nobody else has seen, also leaves the list. */
export function dropChallenge() {
  const s = store.data.sudoku;
  if (!s?.duel) return;
  if (store.data.duels.find((x) => x.code === s.duel!.code)?.role === 'a') hideDuel(s.duel.code);
  s.duel = null;
  store.save();
}

export const scoreOf = (d: DuelInfo, side: 'a' | 'b') => (d.results[side]?.[0] as unknown as SudokuScore | undefined) ?? null;

export { BoardError };
