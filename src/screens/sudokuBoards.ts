/**
 * The Synapse Sudoku Dojo's boards (docs/progetto-sudoku.md §7), all optional: the championship (weekly groups of 20 people
 * of every belt, a goal that takes anyone up, seasons of four weeks; src/sudoku/league.ts), the Arena (challenge points, never wins), today's board inside one's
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
import { fetchBeltCounts, fetchDaily, fetchLeague, hasIdentity, onlineAvailable, sendBelts, type DailyBoard, type LeagueView, type SeasonRow, type SeasonView } from '../sudoku/online';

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

const pts = (n: number) => t('sudoku.lg.pts', { n });

/** The week's goal as a bar, and the next thing within reach: the place just above, the lead, or the way up. */
function goalCard(lg: LeagueView): HTMLElement {
  const group = lg.group ?? [];
  const at = group.findIndex((m) => m.me);
  const mine = group[at]?.pts ?? 0;
  const top = lg.division >= DIVISION_ICON.length - 1;
  const done = mine >= lg.goal;
  const lines: string[] = [];
  const s = lg.season;
  // In the last stage of a season the promotion goes to the badge: the next season starts from Bronze.
  if (done && s) lines.push(`🎯 ${top ? t('sudoku.lg.goalTop') : s.stage === s.stages ? t('sudoku.lg.goalLast', { division: divisionName(lg.division + 1) }) : t('sudoku.lg.goalMet')}`);
  else if (group[at]?.up) lines.push(`⬆️ ${t('sudoku.lg.upNow')}`);
  // Equal points keep the order of arrival: one more is needed to pass.
  if (at > 0) lines.push(`🏃 ${t('sudoku.lg.next', { p: pts(group[at - 1].pts - mine + 1), k: at })}`);
  else if (at === 0 && group.length > 1) lines.push(`👑 ${t('sudoku.lg.lead')}`);
  const label = t('sudoku.lg.goal', { p: mine, g: lg.goal });
  return h(
    'section',
    { class: 'card sdk-goal' },
    h('b', {}, label),
    h(
      'div',
      { class: 'sdk-progress', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(lg.goal), 'aria-valuenow': String(Math.min(mine, lg.goal)) },
      h('div', { style: `width:${Math.min(100, Math.round((mine / lg.goal) * 100))}%` }),
    ),
    ...lines.map((l) => h('p', { class: 'small' }, l)),
  );
}

function seasonCard(s: SeasonView): HTMLElement {
  const row = (r: SeasonRow) =>
    h('li', { class: r.me ? 'me' : '' }, h('span', {}, `${r.rank}. ${DIVISION_ICON[r.division] ?? ''} ${r.me ? t('sudoku.ch.you') : nickname(r.name)}`), h('b', {}, pts(r.pts)));
  return h(
    'section',
    { class: 'card' },
    h('h3', {}, `🏆 ${t('sudoku.lg.season')}`),
    s.rank !== null ? h('p', {}, h('b', {}, t('sudoku.lg.seasonMine', { r: s.rank, p: pts(s.pts) }))) : null,
    h('p', { class: 'small muted' }, `${t('sudoku.lg.seasonSub', { b: s.best, m: s.stages, n: s.count })} ${t('sudoku.lg.seasonEnds', { time: timeTo(s.ends) })}`),
    h('ol', { class: 'sdk-league' }, ...s.top.map(row), ...(s.near.length ? [h('li', { class: 'gap' }, '…'), ...s.near.map(row)] : [])),
  );
}

async function league(body: HTMLElement, back: () => void) {
  try {
    const lg = await fetchLeague();
    const s = lg.season;
    const last = lg.last;
    const head = h(
      'section',
      { class: 'card intro sdk-league-head' },
      h('div', { class: 'intro-icon' }, DIVISION_ICON[lg.division] ?? '🥉'),
      h('h2', {}, t('sudoku.lg.head', { division: divisionName(lg.division) })),
      s ? h('p', {}, h('b', {}, t('sudoku.lg.stage', { n: s.n, k: s.stage, m: s.stages }))) : null,
      h('p', { class: 'small muted' }, t('sudoku.lg.ends', { time: timeTo(lg.ends) })),
      s?.stage === 1 ? h('p', { class: 'small' }, t('sudoku.lg.newSeason')) : null,
      last ? h('p', { class: 'small' }, [t('sudoku.lg.last', { r: last.rank, p: pts(last.pts) }), last.up ? `⬆️ ${t('sudoku.lg.lastUp', { division: divisionName(last.division + 1) })}` : ''].filter(Boolean).join(' ')) : null,
    );
    const parts: HTMLElement[] = [head];
    if (lg.group) {
      const rows = lg.group.map((m, i) =>
        h('li', { class: m.me ? 'me' : '' }, h('span', {}, `${i + 1}. ${m.me ? t('sudoku.ch.you') : nickname(m.name)}`), h('b', {}, m.up ? h('span', { class: 'sdk-up', role: 'img', 'aria-label': t('sudoku.lg.promote') }, '⬆️ ') : null, pts(m.pts))),
      );
      parts.push(goalCard(lg), h('ol', { class: 'sdk-league card' }, ...rows));
      if (lg.group.some((m) => m.up)) parts.push(h('p', { class: 'small muted center' }, `⬆️ ${t('sudoku.lg.promote')}`));
    } else parts.push(h('section', { class: 'card' }, h('p', {}, t('sudoku.lg.notYet')), h('button', { class: 'btn primary', onClick: back }, `▶ ${t('sudoku.lg.playNow')}`)));
    if (s?.count) parts.push(seasonCard(s));
    if (s?.badges.length)
      parts.push(
        h(
          'section',
          { class: 'card' },
          h('h3', {}, `🎖️ ${t('sudoku.lg.badges')}`),
          h('ul', { class: 'sdk-league' }, ...s.badges.map((b) => h('li', {}, h('span', {}, `${DIVISION_ICON[b.division] ?? ''} ${t('sudoku.lg.badge', { n: b.n, division: divisionName(b.division) })}`), h('b', {}, pts(b.pts))))),
        ),
      );
    parts.push(h('p', { class: 'small muted center' }, t('sudoku.lg.explain')));
    body.replaceChildren(...parts);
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
