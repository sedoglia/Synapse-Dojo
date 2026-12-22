/**
 * The belts of the Synapse Sudoku Dojo and where each grid comes from: the 9×9 banks made by scripts/sudoku-generate.mjs
 * (loaded only when needed), and small grids made on the phone for the white belt. Every grid dealt is a bank grid
 * seen through a random symmetry (src/sudoku/grid.ts transform), so the same puzzle rarely looks the same twice.
 */
import { seededStream } from '../trials';
import { secureRandom, todayKey } from '../dom';
import { getRecentHistory, saveRecentHistory } from '../storage';
import { format, geometry, parse, solution } from './grid';
import { smallPuzzle } from './generator';
import { BANK_VERSION, bankPuzzle, challengePuzzle, dailyPuzzle, variantCode, variantPuzzle, variantSolution } from './deal';
import type { VariantKind } from './variants';
import { TECHS, type TechId } from './solver';
import { BELT_LIST, type LessonId } from './belts';

export { BELT_LIST, type Belt, type LessonId } from './belts';

export { BANK_VERSION };

/** Grids to solve at a belt before its exam opens. */
export const EXAM_AFTER = 3;

/** The technique a lesson shows on the grid (null: the rules, shown on a small grid to play). */
export function lessonTech(id: LessonId): TechId | null {
  if (id === 'rules') return null;
  if (id === 'candidates' || id === 'scanning') return 'hiddenSingle';
  return id;
}

export const lessonBelt = (id: LessonId) => BELT_LIST.find((b) => b.lessons.includes(id))!.id;

/**
 * Aids by belt: each belt takes one away (scaffolding that fades, Wood, Bruner & Ross 1976; aids that help a beginner
 * get in the way of an expert, Kalyuga et al. 2003). `hints` is how many hints a grid takes at full XP.
 */
export interface Aids {
  instantErrors: boolean;
  autoNotes: boolean;
  /** "Fill in candidates" offered (counted). */
  fillNotes: boolean;
  /** "Check" button offered (orange belt). */
  check: boolean;
  hints: number;
}

export function aidsFor(belt: number, always = false): Aids {
  if (always || belt === 0) return { instantErrors: true, autoNotes: true, fillNotes: true, check: true, hints: 99 };
  if (belt === 1) return { instantErrors: true, autoNotes: true, fillNotes: true, check: true, hints: 5 };
  if (belt === 2) return { instantErrors: false, autoNotes: false, fillNotes: true, check: true, hints: 3 };
  if (belt === 3) return { instantErrors: false, autoNotes: false, fillNotes: true, check: false, hints: 3 };
  if (belt === 4) return { instantErrors: false, autoNotes: false, fillNotes: true, check: false, hints: 2 };
  return { instantErrors: false, autoNotes: false, fillNotes: true, check: false, hints: 1 };
}

// ---------- banks ----------

export interface Entry {
  puzzle: string;
  score: number;
  techs: TechId[];
}

const loaders = import.meta.glob<{ default: string[] }>('./banks/belt-*.json');
const cache = new Map<number, Entry[]>();
const rawCache = new Map<number, string[]>();

/** The raw lines of a belt's bank, as the server has them too (src/sudoku/deal.ts). */
export async function beltLines(belt: number): Promise<string[]> {
  const b = Math.min(7, Math.max(1, belt));
  const hit = rawCache.get(b);
  if (hit) return hit;
  const raw = (await loaders[`./banks/belt-${b}.json`]()).default;
  rawCache.set(b, raw);
  return raw;
}

export async function loadBelt(belt: number): Promise<Entry[]> {
  const b = Math.min(7, Math.max(1, belt));
  const hit = cache.get(b);
  if (hit) return hit;
  const raw = await beltLines(b);
  const list = raw.map((line) => {
    const [puzzle, score, techs] = line.split('|');
    return { puzzle, score: Number(score), techs: techs ? techs.split('.').map((i) => TECHS[Number(i)].id) : [] };
  });
  cache.set(b, list);
  return list;
}

let lessonCache: Record<string, string[]> | null = null;
export async function lessonPuzzles(tech: TechId): Promise<string[]> {
  lessonCache ??= (await import('./banks/lessons.json')).default as Record<string, string[]>;
  return lessonCache[tech] ?? [];
}

export interface Deal {
  puzzle: string;
  solution: string;
  ref: string;
}

const RECENT = 'synapse_sudoku_recent_grids';

const withSolution = (puzzle: string, ref: string): Deal => ({ puzzle, solution: format(solution(puzzle)!), ref });
const newSeed = () => Math.floor(secureRandom() * 2 ** 32).toString(36);

/** A small grid of the white belt: 4×4 for the first ones, then 6×6. */
export function dealSmall(n: 4 | 6, easy: boolean, seed?: string): Deal {
  const rng = seed ? seededStream(seed) : () => secureRandom();
  const m = smallPuzzle(n, rng, easy);
  return { puzzle: m.puzzle, solution: m.solution, ref: `s${n}` };
}

/**
 * A grid of a belt near a point of its bank (0 easiest … 1 hardest), skipping the ones seen recently. With `tech`,
 * only grids that use it: some techniques have few, and once all are recent the one seen longest ago comes back (with
 * another symmetry, so it does not look the same).
 */
export async function dealFromBank(belt: number, pos: number, tech?: TechId): Promise<Deal> {
  const list = await loadBelt(belt);
  const seen = getRecentHistory(RECENT); // oldest first
  const recent = new Set(seen);
  const ok = (i: number) => !recent.has(`b${belt}:${i}`) && (!tech || list[i].techs.includes(tech));
  const target = Math.round(Math.min(1, Math.max(0, pos)) * (list.length - 1));
  let best = -1;
  for (let d = 0; d < list.length && best < 0; d++) {
    // Look around the target, a little randomly so that two grids in a row are not neighbours.
    const jitter = Math.floor(secureRandom() * 5) - 2;
    for (const i of [target + d + jitter, target - d + jitter]) if (i >= 0 && i < list.length && ok(i)) best = i;
  }
  // The jitter can step over the last few that fit.
  if (best < 0) best = list.findIndex((_, i) => ok(i));
  if (best < 0 && tech) best = Number(seen.find((k) => k.startsWith(`b${belt}:`) && list[Number(k.split(':')[1])]?.techs.includes(tech))?.split(':')[1] ?? -1);
  if (best < 0) best = Math.floor(secureRandom() * list.length);
  saveRecentHistory(RECENT, `b${belt}:${best}`, 120);
  // The symmetry comes from a seed kept in the ref, so the server can rebuild the very same grid (leagues).
  const tseed = newSeed();
  return withSolution(bankPuzzle(await beltLines(belt), best, tseed), `b${belt}:${best}:${tseed}`);
}

/** Today's grid for a belt: the same on every device (bank, index and symmetry all come from the date). */
export async function dealDaily(belt: number, date = todayKey()): Promise<Deal> {
  return withSolution(dailyPuzzle(belt ? await beltLines(belt) : null, belt, date), `daily:${date}`);
}

/** The grid of a challenge, from its seed: the same on both phones and on the server. */
export async function dealChallenge(level: number, seed: string, index = 0): Promise<Deal> {
  const lines = level >= 1 && level <= 7 ? await beltLines(level) : null;
  return withSolution(challengePuzzle(lines, level, seed, index), `c${level}`);
}

/** Grids of an exam or of the placement test: from the harder half of the belt, where its own techniques are needed. */
export async function dealExam(belt: number): Promise<Deal> {
  if (belt === 0) return dealSmall(6, false);
  return dealFromBank(belt, 0.55 + secureRandom() * 0.35);
}

let variantCache: Record<string, string[]> | null = null;
async function variantLines(key: string): Promise<string[]> {
  variantCache ??= (await import('./banks/variants.json')).default as Record<string, string[]>;
  return variantCache[key] ?? [];
}

/** A grid of a variant and level (1-3), avoiding the ones seen recently; the ref lets the server rebuild it. */
export async function dealVariant(kind: VariantKind, level: number): Promise<Deal & { variant: string }> {
  const key = `${kind === 'x' ? 'x' : 'k'}${level}`;
  const lines = await variantLines(key);
  const recent = new Set(getRecentHistory(RECENT));
  let i = Math.floor(secureRandom() * lines.length);
  for (let k = 0; k < lines.length && recent.has(`v${key}:${i}`); k++) i = (i + 1) % lines.length;
  saveRecentHistory(RECENT, `v${key}:${i}`, 120);
  const tseed = newSeed();
  const made = variantPuzzle(lines, i, tseed)!;
  return { puzzle: made.puzzle, solution: variantSolution(made.puzzle, made.variant)!, ref: `v${key}:${i}:${tseed}`, variant: variantCode(made.variant) };
}

export const cellsLeft = (values: string) => [...values].filter((c) => c === '0').length;

/** The digits of a grid as numbers (re-exported for the screens). */
export { parse, geometry };
