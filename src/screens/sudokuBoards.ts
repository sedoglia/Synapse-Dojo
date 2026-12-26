/**
 * The Synapse Sudoku Dojo's boards (docs/progetto-sudoku.md §7), all optional: the weekly league of one's belt (groups of
 * 20, the first 5 go up, nobody goes down), the Arena (challenge points, never wins), today's board inside one's
 * belt, and the roll of belts (counts, not a ranking). A small group of peers is a race one can win (Garcia & Tor
 * 2009); a ranking that tells most people they are losing is what the project avoids (docs/basi-scientifiche.md §2).
 */
import { h, todayKey } from '../dom';
import { store } from '../storage';
import { t } from '../i18n';
import { page, render } from '../ui';
import { clock } from '../daily';
import { fetchBoard, nickname, boardErrorText, type BoardRow } from '../board';
import { asDueler } from '../duel';
import { showBoardJoin } from './boardJoin';
import { newSudoku, type SudokuSave } from '../sudoku/save';
import { BELT_LIST } from '../sudoku/bank';
import { fetchBeltCounts, fetchDaily, fetchLeague, hasIdentity, onlineAvailable, sendBelts, type DailyBoard } from '../sudoku/online';

const sd = (): SudokuSave => (store.data.sudoku ??= newSudoku());
const beltName = (b: number) => t(`sudoku.belt.${b}` as 'sudoku.belt.0');
const beltLabel = (b: number) => `${BELT_LIST[b].emoji} ${beltName(b)}`;
const DIVISION_ICON = ['🥉', '🥈', '🥇', '💎'];
const divisionName = (d: number) => t(`sudoku.lg.division.${d}` as 'sudoku.lg.division.0');

type Tab = 'league' | 'arena' | 'today' | 'roll';

export function showBoards(back: () => void, tab: Tab = 'league') {
  const body = h('div', { class: 'sdk-boards-body' }, h('p', { class: 'muted small' }, '…'));
  const tabs = h(
    'div',
    { class: 'seg', role: 'tablist' },
    ...(['league', 'arena', 'today', 'roll'] as Tab[]).map((k) =>
      h('button', { class: k === tab ? 'on' : '', role: 'tab', 'aria-selected': String(k === tab), onClick: () => showBoards(back, k) }, t(`sudoku.lg.${k}` as 'sudoku.lg.league')),
    ),
  );
  render(page(t('sudoku.lg.title'), back, tabs, body));
  if (!onlineAvailable()) return body.replaceChildren(h('p', { class: 'muted' }, t('sudoku.ch.offline')));
  if (tab === 'roll') return void roll(body);
  // The Arena belongs to the weekly leaderboard: it asks for that identity itself, not for a duel guest first.
  if (tab === 'arena') return void arena(body, back);
  if (!hasIdentity()) return joinFirst(body, () => showBoards(back, tab));
  if (tab === 'league') void league(body, back);
  else void today(body);
}

/** Leagues, the Arena and today's board need the duel identity: made once, after the human check. */
function joinFirst(body: HTMLElement, again: () => void) {
  const box = h('div', { class: 'turnstile-box' });
  const error = h('p', { class: 'error small', role: 'alert' });
  const join = h('button', { class: 'btn primary' }, `🏆 ${t('sudoku.lg.join')}`);
  join.addEventListener('click', async () => {
    join.disabled = true;
    try {
      await asDueler(box, async () => undefined);
      void sendBelts();
      again();
    } catch (e) {
      error.textContent = boardErrorText(e);
      join.disabled = false;
    }
  });
  body.replaceChildren(h('section', { class: 'card intro' }, h('p', {}, t('sudoku.lg.joinSub')), join, box, error));
}

function timeTo(until: number): string {
  const hours = Math.max(0, Math.round((until - Date.now()) / 3_600_000));
  return hours >= 48 ? t('sudoku.lg.days', { n: Math.round(hours / 24) }) : t('sudoku.ch.hours', { n: hours });
}

async function league(body: HTMLElement, back: () => void) {
  try {
    const lg = await fetchLeague();
    const head = h(
      'section',
      { class: 'card intro sdk-league-head' },
      h('div', { class: 'intro-icon' }, DIVISION_ICON[lg.division] ?? '🥉'),
      h('h2', {}, t('sudoku.lg.head', { division: divisionName(lg.division), belt: beltLabel(lg.belt ?? sd().belt) })),
      h('p', { class: 'small muted' }, t('sudoku.lg.ends', { time: timeTo(lg.ends) })),
    );
    if (!lg.group) {
      body.replaceChildren(
        head,
        h('section', { class: 'card' }, h('p', {}, t('sudoku.lg.notYet')), h('button', { class: 'btn primary', onClick: back }, `▶ ${t('sudoku.lg.playNow')}`)),
        h('p', { class: 'small muted center' }, t('sudoku.lg.explain')),
      );
      return;
    }
    const rows: HTMLElement[] = [];
    lg.group.forEach((m, i) => {
      if (i === lg.promoted && lg.division < 3) rows.push(h('li', { class: 'sdk-promote-line' }, `⬆️ ${t('sudoku.lg.promote')}`));
      rows.push(h('li', { class: m.me ? 'me' : '' }, h('span', {}, `${i + 1}. ${m.me ? t('sudoku.ch.you') : nickname(m.name)}`), h('b', {}, t('sudoku.lg.pts', { n: m.pts }))));
    });
    body.replaceChildren(head, h('ol', { class: 'sdk-league card' }, ...rows), h('p', { class: 'small muted center' }, t('sudoku.lg.explain')));
  } catch (e) {
    body.replaceChildren(h('p', { class: 'error' }, boardErrorText(e)));
  }
}

async function arena(body: HTMLElement, back: () => void) {
  const here = () => showBoards(back, 'arena');
  // The points come from challenges: the way to play one is always on the page.
  const play = (cls = '') => h('button', { class: `btn ${cls}`, onClick: () => void import('./sudokuChallenge').then((m) => m.showChallenges(here)) }, `⚔️ ${t('sudoku.ch.title')}`);
  if (!store.data.board) {
    body.replaceChildren(
      h(
        'section',
        { class: 'card' },
        h('p', {}, t('board.explain.arena')),
        h('p', { class: 'small muted' }, t('sudoku.lg.arenaMembers')),
        h('div', { class: 'row left' }, h('button', { class: 'btn primary', onClick: () => showBoardJoin(here, here) }, `🏆 ${t('settings.boardJoin')}`), play()),
      ),
    );
    return;
  }
  try {
    const res = await fetchBoard({ metric: 'arena' });
    const row = (r: BoardRow) => h('li', { class: r.me ? 'me' : '' }, h('span', {}, `${r.rank}. ${r.me ? t('sudoku.ch.you') : nickname(r.nameCode)}`), h('b', {}, t('sudoku.lg.pts', { n: r.value })));
    const list = [...res.top, ...(res.me && !res.top.some((r) => r.me) ? [...res.above, res.me, ...res.below] : [])];
    body.replaceChildren(
      h('section', { class: 'card' }, h('p', { class: 'small' }, t('board.explain.arena')), h('div', { class: 'row left' }, play('primary'))),
      list.length ? h('ol', { class: 'sdk-league card' }, ...list.map(row)) : h('p', { class: 'muted' }, t('sudoku.lg.arenaEmpty')),
    );
  } catch (e) {
    body.replaceChildren(h('p', { class: 'error' }, boardErrorText(e)));
  }
}

async function today(body: HTMLElement) {
  const belt = sd().belt;
  try {
    const b: DailyBoard = await fetchDaily(belt, todayKey());
    const row = (r: DailyBoard['top'][number]) =>
      h('li', { class: r.me ? 'me' : '' }, h('span', {}, `${r.rank}. ${r.me ? t('sudoku.ch.you') : nickname(r.name)}`), h('b', {}, clock(Math.round(r.ms / 1000))));
    body.replaceChildren(
      h('section', { class: 'card' }, h('h3', {}, `🏅 ${t('sudoku.dailyBoard', { belt: beltLabel(belt) })}`), h('p', { class: 'small muted' }, t('sudoku.lg.todayExplain'))),
      b.count
        ? h('ol', { class: 'sdk-league card' }, ...b.top.map(row), ...(b.near.length ? [h('li', { class: 'gap' }, '…'), ...b.near.map(row)] : []))
        : sd().daily?.date === todayKey()
          ? h('p', { class: 'muted' }, t('sudoku.dailyFirst'))
          : // Nobody yet, this player included: the grid of the day, not "you are among the first".
            h(
              'section',
              { class: 'card' },
              h('p', {}, t('sudoku.dailySub')),
              h('button', { class: 'btn primary', onClick: () => void import('./sudoku').then((m) => m.openDailySudoku()) }, `▶ ${t('sudoku.play')}`),
            ),
      ...(b.faster !== null ? [h('p', { class: 'center' }, t('sudoku.dailyFaster', { p: b.faster, n: b.count }))] : []),
    );
  } catch (e) {
    body.replaceChildren(h('p', { class: 'error' }, boardErrorText(e)));
  }
}

async function roll(body: HTMLElement) {
  const s = sd();
  try {
    const counts = await fetchBeltCounts();
    // A row of the server counts the exam passed at a belt: holding the next belt.
    const rows = BELT_LIST.filter((b) => b.id >= 1).map((b) => {
      const earned = s.earned[String(b.id - 1)];
      return h(
        'li',
        { class: s.belt >= b.id ? 'me' : '' },
        h('span', {}, beltLabel(b.id)),
        h('b', {}, t('sudoku.lg.rollRow', { n: counts[b.id - 1] ?? 0 })),
        earned ? h('small', { class: 'muted' }, ` · ${t('sudoku.lg.rollMine', { date: earned })}`) : null,
      );
    });
    body.replaceChildren(h('p', { class: 'small muted center' }, t('sudoku.lg.rollExplain')), h('ol', { class: 'sdk-league sdk-roll card' }, ...rows));
  } catch (e) {
    body.replaceChildren(h('p', { class: 'error' }, boardErrorText(e)));
  }
}
