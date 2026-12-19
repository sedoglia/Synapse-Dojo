/**
 * The belts of the Synapse Sudoku Dojo and their lessons, in order. Without imports, so that the build of the public pages
 * (scripts/build-seo-pages.mjs) can read it as it is.
 */
import type { TechId } from './solver';

export type LessonId = 'rules' | 'candidates' | 'scanning' | TechId;

export interface Belt {
  id: number;
  emoji: string;
  /** CSS colour of the belt. */
  color: string;
  lessons: LessonId[];
}

export const BELT_LIST: Belt[] = [
  { id: 0, emoji: '⚪', color: '#e9eef5', lessons: ['rules', 'fullHouse', 'hiddenSingle'] },
  { id: 1, emoji: '🟡', color: '#f5c518', lessons: ['scanning', 'nakedSingle', 'candidates'] },
  { id: 2, emoji: '🟠', color: '#f08c2a', lessons: ['pointing', 'claiming', 'nakedPair'] },
  { id: 3, emoji: '🟢', color: '#3fb26b', lessons: ['hiddenPair', 'nakedTriple', 'hiddenTriple'] },
  { id: 4, emoji: '🔵', color: '#3a7bd5', lessons: ['xWing', 'skyscraper', 'twoStringKite', 'xyWing', 'xyzWing'] },
  { id: 5, emoji: '🟤', color: '#8a5a3b', lessons: ['wWing', 'swordfish', 'simpleColoring', 'uniqueRectangle'] },
  { id: 6, emoji: '⚫', color: '#222831', lessons: ['finnedXWing', 'xChain', 'xyChain'] },
  { id: 7, emoji: '🥋', color: '#b3262e', lessons: ['forcingChain'] },
];
