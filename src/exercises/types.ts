import type { Ctx } from '../ctx';
import type { I18nKey } from '../i18n';

export type Domain = 'speed' | 'attention' | 'executive' | 'wm' | 'memory' | 'spatial' | 'reasoning' | 'language' | 'coordination';

export const DOMAINS: Domain[] = ['speed', 'attention', 'executive', 'wm', 'memory', 'spatial', 'reasoning', 'language', 'coordination'];

export interface ExerciseResult {
  score: number; // 0–100
  detail: string; // human-readable raw result
  level?: number; // starting level for the next session (adaptive exercises)
  timeBonus?: number; // optional time bonus points added to score (0–10)
  speedBonus?: boolean; // explicitly mark speed bonus (e.g. in real-time games)
  /** Crack the code: how the last lock went, for the daily challenge's result and shared line. */
  attempts?: { used: number; max: number; solved: boolean; secs: number; code: string; guesses?: string[] };
}

export interface Exercise {
  id: string;
  icon: string;
  domain: Domain;
  name: I18nKey;
  desc: I18nKey;
  why: I18nKey;
  /** Step-by-step rules, one step per line ("
"), shown as a numbered list on the intro card and in the guide. */
  how: I18nKey;
  /** One-line worked example shown under the illustration (also used as a hint during practice). */
  example: I18nKey;
  /** Set to false for exercises that don't need a guided practice round. */
  practice?: boolean;
  /** Rough duration in minutes as a range (estimated from trials and timings, not timed), shown in the guide. */
  minutes: [number, number];
  /** Difficulty range for adaptive exercises; `start` is the level for new players. */
  levels?: { min: number; max: number; start: number };
  /** Human-readable meaning of a level ("83 ms", "2-back"). */
  levelLabel?(level: number): string;
  run(ctx: Ctx): Promise<ExerciseResult>;
}
