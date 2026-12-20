/**
 * Holiday Sudoku: from 24 December to 6 January, each daily sudoku solved hangs that day's ornament on a little tree
 * in the Dojo. It reads only the days already saved by the daily sudoku (SudokuSave.dailyDays): no new data, no server.
 * The card shows a few days before (what is coming) and a week after (the tree as it ended).
 */
import { h, todayKey } from '../dom';
import { t } from '../i18n';

/** One ornament per day of the holidays, 24/12 → 6/1; the star on top is for the full tree. */
const ORNAMENTS = ['🔴', '🎁', '🔔', '🟡', '❄️', '🍬', '🔵', '🧦', '🟣', '🕯️', '🟢', '🦌', '🟠', '🍪'];
export const FESTE_TOTAL = ORNAMENTS.length;

type Phase = 'soon' | 'on' | 'over';

/** The holiday days around `today` (24/12 of this season → 6/1), and where today falls; null outside the season. */
export function festeSeason(today = todayKey()): { days: string[]; phase: Phase; index: number } | null {
  const [y, m, d] = today.split('-').map(Number);
  // The season runs from 20/12 (announced) to 13/1 (the tree stays up a week); its 24/12 is in December's year.
  const md = m * 100 + d;
  const start = md >= 1220 ? y : md <= 113 ? y - 1 : null;
  if (start === null) return null;
  const days: string[] = [];
  const c = new Date(start, 11, 24, 12);
  for (let i = 0; i < FESTE_TOTAL; i++) {
    days.push(todayKey(c));
    c.setDate(c.getDate() + 1);
  }
  const index = days.indexOf(today);
  const phase: Phase = index >= 0 ? 'on' : today < days[0] ? 'soon' : 'over';
  return { days, phase, index };
}

/** How many ornaments hang, given the days the daily sudoku was solved. */
export function festeCount(dailyDays: string[], today = todayKey()): number {
  const s = festeSeason(today);
  if (!s) return 0;
  const done = new Set(dailyDays);
  return s.days.filter((d) => done.has(d)).length;
}

/** The line for the Home card during the holidays ("🎄 3/14"), or null. */
export function festeHomeChip(dailyDays: string[]): string | null {
  const s = festeSeason();
  if (!s || s.phase !== 'on') return null;
  return `🎄 ${festeCount(dailyDays)}/${FESTE_TOTAL}`;
}

/** Under the daily result, the ornament just hung (only on a holiday day). */
export function festeHungLine(dailyDays: string[]): string | null {
  const s = festeSeason();
  if (!s || s.phase !== 'on') return null;
  const n = festeCount(dailyDays);
  return n >= FESTE_TOTAL ? t('sudoku.fe.full') : t('sudoku.fe.hung', { n, total: FESTE_TOTAL });
}

/** The tree card at the top of the Dojo; null outside the season. `playDaily` opens the daily sudoku. */
export function festeCard(dailyDays: string[], playDaily: () => void): HTMLElement | null {
  const s = festeSeason();
  if (!s) return null;
  const done = new Set(dailyDays);
  const count = s.days.filter((d) => done.has(d)).length;
  const full = count >= FESTE_TOTAL;
  // The tree: rows of 1, 2, 3, 4 and 4 places, top to bottom, filled in the order of the days.
  const rows = [1, 2, 3, 4, 4];
  let k = 0;
  const tree = h(
    'div',
    { class: 'fe-tree', role: 'img', 'aria-label': t('sudoku.fe.count', { n: count, total: FESTE_TOTAL }) },
    h('div', { class: `fe-star${full ? ' lit' : ''}`, 'aria-hidden': 'true' }, '⭐'),
    ...rows.map((n) =>
      h(
        'div',
        { class: 'fe-row', 'aria-hidden': 'true' },
        ...Array.from({ length: n }, () => {
          const i = k++;
          const day = s.days[i];
          const hung = done.has(day);
          const today = s.phase === 'on' && i === s.index;
          const cls = hung ? 'fe-slot hung' : today ? 'fe-slot today' : day < todayKey() ? 'fe-slot missed' : 'fe-slot';
          return h('span', { class: cls }, hung ? ORNAMENTS[i] : '');
        }),
      ),
    ),
    h('div', { class: 'fe-trunk', 'aria-hidden': 'true' }),
  );
  const todayDone = s.phase === 'on' && done.has(s.days[s.index]);
  const line =
    s.phase === 'soon'
      ? t('sudoku.fe.soon')
      : s.phase === 'over'
        ? t('sudoku.fe.over', { n: count, total: FESTE_TOTAL })
        : full
          ? t('sudoku.fe.full')
          : todayDone
            ? t('sudoku.fe.doneToday')
            : t('sudoku.fe.sub');
  return h(
    'section',
    { class: 'card fe-card' },
    h('h2', {}, `🎄 ${t('sudoku.fe.title')}`),
    tree,
    s.phase !== 'soon' ? h('p', { class: 'fe-count' }, t('sudoku.fe.count', { n: count, total: FESTE_TOTAL })) : null,
    h('p', { class: 'small' }, line),
    s.phase === 'on' && !todayDone ? h('button', { class: 'btn primary big', onClick: playDaily }, `🎁 ${t('sudoku.fe.today')}`) : null,
  );
}
