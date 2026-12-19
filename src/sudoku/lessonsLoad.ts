// Loads a language's lessons (src/sudoku/lessons/<lang>.json) when the Synapse Sudoku Dojo opens: each language is its own
// small file, fetched only by the people who read it.
import { lessonsLoaded, registerLessons, type LessonFile } from './lessons';

const files = import.meta.glob<{ default: LessonFile }>('./lessons/*.json');

export async function loadLessons(lang: string): Promise<void> {
  if (lessonsLoaded(lang)) return;
  const load = files[`./lessons/${lang}.json`];
  if (!load) return;
  try {
    registerLessons(lang, (await load()).default);
  } catch {
    /* offline and not cached: the English lessons stay */
  }
}
