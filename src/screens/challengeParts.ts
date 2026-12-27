/**
 * What the two pages of challenges (brain training and Sudoku) are made of, so they work the same way, each in its
 * colour: who or what waits for this player, a new challenge, this player's challenges.
 */
import { h } from '../dom';
import { t } from '../i18n';

/** One challenge on a line: the whole line is the button; `act` is what a tap does, in words, where there is something to do. */
export function chRow(icon: HTMLElement | string, title: string, sub: string, onClick: (() => void) | null, act = ''): HTMLElement {
  return h(
    onClick ? 'button' : 'div',
    { class: 'ch-one', ...(onClick ? { onClick } : {}) },
    typeof icon === 'string' ? h('span', { class: 'ch-icon', 'aria-hidden': 'true' }, icon) : icon,
    h('span', { class: 'ch-text' }, h('b', {}, title), h('small', {}, sub)),
    act ? h('span', { class: 'ch-act' }, act) : onClick ? h('span', { class: 'chev', 'aria-hidden': 'true' }, '›') : null,
  );
}

/** A line with a small button at its end (hide it, delete it). */
export const withSide = (row: HTMLElement, icon: string, label: string, onClick: () => void): HTMLElement =>
  h('div', { class: 'duel-row' }, row, h('button', { class: 'duel-hide', type: 'button', title: label, 'aria-label': label, onClick }, icon));

/** The box at the top, for what waits for this player: `fill` shows it, or hides it when there is nothing. */
export function waitingBox(): { box: HTMLElement; fill: (rows: HTMLElement[], turn: boolean) => void } {
  const box = h('section', { class: 'home-box ch-you', hidden: true });
  return {
    box,
    fill(rows, turn) {
      box.replaceChildren(h('h2', {}, t(turn ? 'duel.secTodo' : 'duel.waitingYou')), h('div', { class: 'ch-rows' }, ...rows));
      box.hidden = !rows.length;
    },
  };
}

/**
 * The page's boxes. What waits for this player goes on top, but only the server knows it: the boxes show once it has
 * answered, or after half a second, so that they do not move under a finger.
 */
export function chHub(kind: 'sudoku' | 'games', title: string, lead: string, answers: Promise<unknown>[], ...boxes: (HTMLElement | null)[]): HTMLElement {
  const hub = h(
    'div',
    { class: `ch-hub ch-${kind}${answers.length ? ' loading' : ''}` },
    h('div', {}, h('h2', { class: `duel-kind ch-${kind}` }, title), h('p', { class: 'home-lead' }, lead)),
    ...boxes,
  );
  const show = () => hub.classList.remove('loading');
  if (answers.length) {
    void Promise.allSettled(answers).then(show);
    setTimeout(show, 500);
  }
  return hub;
}
