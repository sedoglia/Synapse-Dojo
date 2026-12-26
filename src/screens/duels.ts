/**
 * The "Challenges" tab and everything a duel goes through: picking the games and the level, playing, the link to
 * share, the page a link opens, the reveal and the rematch; plus the couch challenge on one phone. The engine (seed,
 * scores, server) is in src/duel.ts.
 */
import { h, secureRandom } from '../dom';
import { sfx } from '../audio';
import { store } from '../storage';
import { t } from '../i18n';
import { render, page, howBox } from '../ui';
import { boardOffer, linkUnopened, withSend } from './linkSent';
import { DOMAINS, byId, type Exercise } from '../exercises';
import { exampleCard } from '../examples';
import { XP, addXp, checkBadges } from '../rewards';
import { isMinor } from '../ageSignal';
import { BoardError, boardErrorText, nickname } from '../board';
import { clock } from '../daily';
import {
  DUEL_HOURS,
  couchGames,
  createDuel,
  duelScore,
  duelXpDue,
  asDueler,
  finishDuel,
  gameSeed,
  inviteText,
  duelLink,
  levelChoices,
  hideDuel,
  markSeen,
  metricOf,
  duelLang,
  openAvailable,
  openBoard,
  openLeft,
  ownLevel,
  knowsGame,
  ghostGames,
  dailyDuelEx,
  dailyDuelDone,
  duelTitle,
  joinDaily,
  type DailyMatch,
  myDuels,
  onlineDuelsAvailable,
  onlineGames,
  previewDuel,
  resultText,
  ruleText,
  seriesGames,
  shareText,
  square,
  startDuel,
  tally,
  compareScores,
  unseenCount,
  type DuelGame,
  type DuelInfo,
  type DuelKind,
  type DuelScore,
  type OpenChallenge,
  type Rival,
  type TeamMember,
  type TeamSetup,
  LIVE_GAMES,
  MAX_SEATS,
  TEAM_ICON,
  groupChallenges,
  teamInviteText,
  teamResultText,
  teamScore,
  fetchRivals,
  rivalsShown,
  RIVALS_SHOWN,
  type Rivalry,
  rematchGame,
  incomingRematches,
  muteRival,
  fromHome,
  type IncomingRematch,
} from '../duel';
import { LANGS, isLang } from '../i18n';
import { currentChallenge, levelLabel, openChallenges } from '../sudoku/online';
import { burstConfetti, levelText, practiceDone, runExercise, whyBox, playPractice } from './play';
import { showHome } from './home';

type Kind = DuelKind;
type Where = 'online' | 'couch';

/** "5 h 12 min" until a moment (ms). */
function timeLeft(until: number): string {
  const mins = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
}

const exOf = (g: DuelGame) => byId(g.ex);
const icons = (games: DuelGame[]) => games.map((g) => exOf(g)?.icon ?? '🧩').join(' ');
const names = (games: DuelGame[]) => games.map((g) => { const ex = exOf(g); return ex ? t(ex.name) : g.ex; }).join(' · ');

/** One result as the two players see it: "18/20 · 640 ms", "🔓 3/6 · 1:12", "84/100 · 1:30". */
function scoreText(s: DuelScore): string {
  if (s.n === 0 && !s.ok) return t('duel.gaveUp'); // a game given up: no answers at all
  if (s.m === 'lock') return `${s.ok ? '🔓' : '🔒'} ${s.n}/${s.of ?? s.n} · ${clock(s.ms / 1000)}`;
  if (s.m === 'score') return `${s.ok}/100 · ${clock(s.ms / 1000)}`;
  if (s.m === 'solve') return `${s.ok}/${s.n} · ${clock(s.ms / 1000)}`;
  return s.ok && s.ms ? `${s.ok}/${s.n} · ${s.ms} ms` : `${s.ok}/${s.n}`;
}

function errorLine(): HTMLElement {
  return h('p', { class: 'small board-error', role: 'alert' });
}

// ---- The tab ----

/** The "Challenges" tab: the two ways to challenge, then this device's online duels. */
export function showDuels(onBack: () => void = showHome) {
  const back = () => onBack();
  // Redrawn once the list has said which challenges were taken meanwhile (openLeft).
  const openLeftLine = h('small', {}, t('duel.openSub', { n: openLeft() }));
  const list = h('div', { class: 'duel-list' }, h('p', { class: 'muted small' }, '…'));
  const board = h('section', { class: 'card duel-board', hidden: true });
  const rivals = h('section', { class: 'card duel-rivals', hidden: true });
  const online = onlineDuelsAvailable();
  render(
    page(
      t('duel.title'),
      back,
      h(
        'section',
        { class: 'card duel-hero' },
        // Only the brain training's games here: the Sudoku challenges are all on a page of their own, in the Dojo.
        h('h2', { class: 'duel-kind ch-games' }, `🧠 ${t('home.secMind')}`),
        h('p', { class: 'muted' }, t('duel.note')),
        online
          ? h(
              'button',
              { class: 'menu-card featured', onClick: () => pickKind('online', () => showDuels(onBack)) },
              h('span', { class: 'menu-icon' }, '🔗'),
              h('span', { class: 'menu-text' }, h('b', {}, t('sudoku.ch.friend')), h('small', {}, t('duel.challengeSub', { h: DUEL_HOURS }))),
              h('span', { class: 'chev' }, '›'),
            )
          : null,
        online
          ? h(
              'button',
              { class: 'menu-card', onClick: () => pickTeamGame({ home: () => showDuels(onBack) }, () => showDuels(onBack)) },
              h('span', { class: 'menu-icon' }, '👥'),
              h('span', { class: 'menu-text' }, h('b', {}, t('duel.team')), h('small', {}, t('duel.teamSub'))),
              h('span', { class: 'chev' }, '›'),
            )
          : null,
        h(
          'button',
          { class: 'menu-card', onClick: () => pickKind('couch', () => showDuels(onBack)) },
          h('span', { class: 'menu-icon' }, '🛋️'),
          h('span', { class: 'menu-text' }, h('b', {}, t('duel.couch')), h('small', {}, t('duel.couchSub'))),
          h('span', { class: 'chev' }, '›'),
        ),
        openAvailable() ? dailyDuelCard(() => showDuels(onBack)) : null,
        openAvailable()
          ? h(
              'button',
              { class: 'menu-card', onClick: () => pickOpenGame(() => showDuels(onBack)) },
              h('span', { class: 'menu-icon' }, '🌍'),
              h('span', { class: 'menu-text' }, h('b', {}, t('duel.open')), openLeftLine),
              h('span', { class: 'chev' }, '›'),
            )
          : null,
        isMinor() ? h('p', { class: 'muted small' }, t('duel.minorNote')) : null,
      ),
      board,
      rivals,
      online ? h('section', { class: 'card' }, h('h3', {}, t('duel.mine')), list) : null,
    ),
  );
  if (!online) return;
  // The board shows up only when there is at least one challenge suited to this player.
  openBoard()
    .then((open) => {
      if (open.length) board.replaceChildren(h('h3', {}, t('duel.board')), h('p', { class: 'muted small' }, t('duel.boardSub')), ...open.map((c) => boardRow(c, () => showDuels(onBack))));
      board.hidden = !open.length;
    })
    .catch(() => {
      /* offline or server busy: no board this time */
    });
  // The private rivalries, only when there is one (two duels finished with the same person).
  fetchRivals()
    .then((found) => {
      if (found.length) rivals.replaceChildren(...rivalsSection(found, () => showDuels(onBack)));
      rivals.hidden = !found.length;
    })
    .catch(() => {
      /* offline or server busy: no rivalries this time */
    });
  // Direct rematches waiting for this player go to «Your turn»; without them (offline, or none) the list is as before.
  Promise.all([myDuels(), incomingRematches().catch(() => [] as IncomingRematch[])])
    .then(([duels, incoming]) => {
      openLeftLine.textContent = t('duel.openSub', { n: openLeft() });
      renderMine(list, duels, () => showDuels(onBack), incoming);
    })
    .catch((e: unknown) => list.replaceChildren(h('p', { class: 'small board-error' }, duelErrorText(e))));
}

// ---- Private rivalries ----

/** «4 – 3», always from this player's side. */
const rivalScore = (r: Rivalry) => `${r.mine} – ${r.theirs}`;

/**
 * What a rivalry says besides the score: how many duels it counts, the draws, and how many were decided by one right
 * answer or less, so a run of defeats reads as close games when it was (information, not a verdict: Reeve & Deci 1996).
 */
const rivalDetail = (r: Rivalry) =>
  [t('duel.rivalry.counted', { n: r.n }), r.draws ? t('duel.rivalry.draws', { n: r.draws }) : '', r.close ? t('duel.rivalry.close', { n: r.close }) : '']
    .filter(Boolean)
    .join(' · ');

/** Whether this player leads, trails or is level: a quiet colour on the score, so the list reads at a glance. */
const rivalTrend = (r: Rivalry) => (r.mine > r.theirs ? 'ahead' : r.mine < r.theirs ? 'behind' : 'level');

/**
 * One rivalry as a compact line, name and score, that opens on a tap to show the detail, the direct rematch (or, while
 * one is waiting, a note that it was sent) and the mute. Only one is open at a time; one with a rematch to answer is
 * open from the start and marked, so it is not missed.
 */
function rivalRow(r: Rivalry, back: () => void): HTMLElement {
  return h(
    'li',
    {},
    h(
      'details',
      { class: 'duel-rival', name: 'rival', open: !!r.incoming },
      h(
        'summary',
        { class: 'board-row' },
        h('span', { class: 'board-rank', 'aria-hidden': 'true' }, r.incoming ? '🔔' : '⚔️'),
        h('span', { class: 'board-name' }, nickname(r.name)),
        h('b', { class: `rival-score ${rivalTrend(r)}` }, rivalScore(r)),
      ),
      h(
        'div',
        { class: 'rival-body' },
        h('small', { class: 'muted' }, rivalDetail(r)),
        h(
          'span',
          { class: 'rival-actions' },
          r.incoming
            ? h('button', { class: 'btn small-btn primary', onClick: () => void showDuelLink(r.incoming!, back) }, `⚔️ ${t('duel.rivalAnswer')}`)
            : r.pending
              ? h('small', { class: 'muted' }, `⏳ ${t('duel.rivalPending')}`)
              : h('button', { class: 'btn small-btn primary', onClick: () => directRematch(r.name, back) }, `🎲 ${t('duel.rivalRematch')}`),
          h('button', { class: 'btn small-btn ghost', onClick: () => muteRivalry(r.name, back) }, `🔕 ${t('duel.rivalMute')}`),
        ),
      ),
    ),
  );
}

/**
 * The rivalries in the Challenges tab, most recent first, with a line on who sees them. The first few are listed and
 * «Show all» brings the rest (the server sends up to 20); those with a rematch to answer always come first.
 */
function rivalsSection(list: Rivalry[], back: () => void): HTMLElement[] {
  const sorted = [...list.filter((r) => r.incoming), ...list.filter((r) => !r.incoming)];
  const rows = h('ol', { class: 'board-list rival-list' }, ...sorted.slice(0, RIVALS_SHOWN).map((r) => rivalRow(r, back)));
  const more =
    sorted.length > RIVALS_SHOWN
      ? h(
          'button',
          {
            class: 'btn small-btn ghost rival-more',
            onClick: (e: Event) => {
              rows.append(...sorted.slice(RIVALS_SHOWN).map((r) => rivalRow(r, back)));
              (e.currentTarget as HTMLElement).remove();
            },
          },
          t('duel.rivalsMore', { n: sorted.length }),
        )
      : null;
  return [h('h3', {}, t('duel.rivals')), rows, ...(more ? [more] : []), h('p', { class: 'muted small' }, t('duel.rivalsNote'))];
}

/** Mutes a rivalry after asking: it disappears here, and the other player is never told. */
function muteRivalry(name: number, back: () => void) {
  if (!confirm(t('duel.rivalMuteConfirm', { name: nickname(name) }))) return;
  muteRival(name)
    .then(back)
    .catch((e: unknown) => alert(duelErrorText(e)));
}

/**
 * A direct rematch with a rival: the server picks the game on neutral ground, the challenger plays it at their own
 * level, and the other player finds it in their app, with no link to send.
 */
function directRematch(name: number, back: () => void) {
  render(page(t('duel.kind.duel'), back, h('section', { class: 'card' }, h('p', { class: 'muted' }, '…'))));
  rematchGame(name)
    .then((id) => {
      const ex = byId(id);
      if (!ex) throw new BoardError('server');
      return launch('duel', [{ ex: ex.id, level: levelChoices(ex)[1] }], back, undefined, true, name);
    })
    .catch((e: unknown) => message(duelErrorText(e), back));
}

/**
 * The rivalry under a duel's result, above the rematch: the score of the two players' last duels, and the direct
 * rematch on another game (offered the same way after a win and after a defeat, never «get even»).
 */
function rivalryCard(r: Rivalry, name: string, back: () => void): HTMLElement {
  return h(
    'div',
    { class: 'duel-rivalry' },
    h('p', {}, `⚔️ ${t('duel.rivalry.title', { name })}`),
    h('p', { class: 'duel-score' }, rivalScore(r)),
    h('p', { class: 'muted small' }, rivalDetail(r)),
    r.incoming
      ? h('button', { class: 'btn small-btn', onClick: () => void showDuelLink(r.incoming!, back) }, `⚔️ ${t('duel.rivalAnswer')}`)
      : r.pending
        ? h('p', { class: 'muted small' }, `⏳ ${t('duel.rivalPending')}`)
        : h('button', { class: 'btn small-btn', onClick: () => directRematch(r.name, back) }, `🎲 ${t('duel.rivalRematch')}`),
  );
}

// ---- The list of one's challenges ----

/** Finished challenges shown before «Show the others». */
const OVER_SHOWN = 5;
/** An expired challenge that one played and nobody answered stays a day, for the rematch, then leaves the list. */
const EXPIRED_KEPT = 24 * 3_600_000;
/** Whether «Finished» is open and showing everything: kept while the list is redrawn after hiding a challenge. */
let overOpen = false;
let overAll = false;

/** This device's side has played its part (in a team match, this person's seat). */
function playedMine(d: DuelInfo): boolean {
  if (d.teams) return !!d.role && !!d.teams[d.role].find((m) => m.me)?.done;
  return !!d.results[d.role === 'b' ? 'b' : 'a'];
}

/**
 * Challenges the list leaves out, on this device only (the server keeps them until its usual deletion): hidden by
 * their owner, never played on this side (nothing to show), or expired unanswered more than a day ago.
 */
function leftOut(d: DuelInfo, now: number): boolean {
  if (store.data.duels.find((x) => x.code === d.code)?.hidden) return true;
  const over = d.status === 'expired' || (d.status === 'open' && !d.teams);
  return over && (!playedMine(d) || (d.status === 'expired' && now > d.expires + EXPIRED_KEPT));
}

/** Where a challenge goes: something to do now, waiting for the others, or finished. */
function sectionOf(d: DuelInfo): 'todo' | 'waiting' | 'over' {
  const local = store.data.duels.find((x) => x.code === d.code);
  if (d.status === 'done' && local && !local.seen) return 'todo'; // a result to reveal
  if (d.teams && d.status === 'waiting' && !d.role) return 'todo'; // a group challenge with seats to take
  return d.status === 'done' || d.status === 'expired' ? 'over' : 'waiting';
}

/** Won, lost and drawn among the finished challenges. */
function record(over: DuelInfo[]) {
  const r = { w: 0, l: 0, d: 0 };
  for (const d of over) {
    if (d.status !== 'done') continue;
    let v = 0;
    if (d.teams) v = teamOutcome(d)?.v ?? 0;
    else {
      const me = d.role === 'b' ? 'b' : 'a';
      const mine = d.results[me];
      const theirs = d.results[me === 'a' ? 'b' : 'a'];
      if (!mine || !theirs) continue;
      const { mine: w, theirs: l } = tally(mine, theirs);
      v = w - l;
    }
    if (v > 0) r.w++;
    else if (v < 0) r.l++;
    else r.d++;
  }
  return r;
}

/**
 * One's challenges in three parts: «Your turn» first (with the direct rematches waiting for this player), then
 * «Waiting», then «Finished», closed, with a summary.
 */
function renderMine(list: HTMLElement, duels: DuelInfo[], back: () => void, incoming: IncomingRematch[] = []) {
  const redraw = () => renderMine(list, duels, back, incoming);
  const now = Date.now();
  // The Sudoku challenges live in the Dojo's own section.
  const shown = duels.filter((d) => !leftOut(d, now) && d.games[0]?.ex !== 'sudoku');
  if (!shown.length && !incoming.length) return list.replaceChildren(h('p', { class: 'muted small' }, t('duel.none')));
  const part = (s: 'todo' | 'waiting' | 'over') => shown.filter((d) => sectionOf(d) === s);
  const todo = part('todo');
  const waiting = part('waiting');
  const over = part('over');
  const items: HTMLElement[] = [];
  if (todo.length || incoming.length)
    items.push(h('h4', { class: 'duel-sec' }, t('duel.secTodo')), ...incoming.map((r) => rematchRow(r, back)), ...todo.map((d) => duelRow(d, back)));
  if (waiting.length) items.push(h('h4', { class: 'duel-sec' }, t('duel.secWaiting')), ...waiting.map((d) => duelRow(d, back)));
  if (over.length) {
    const r = record(over);
    const visible = overAll ? over : over.slice(0, OVER_SHOWN);
    const more = over.length - visible.length;
    const details = h(
      'details',
      { class: 'duel-over', open: overOpen },
      h('summary', {}, h('b', {}, t('duel.secOver', { n: over.length })), r.w + r.l + r.d ? h('small', { class: 'muted' }, t('duel.record', r)) : null),
      ...visible.map((d) =>
        h(
          'div',
          { class: 'duel-row' },
          duelRow(d, back),
          h('button', { class: 'duel-hide', type: 'button', title: t('duel.hide'), 'aria-label': t('duel.hide'), onClick: () => (hideDuel(d.code), redraw()) }, '✕'),
        ),
      ),
      more > 0 ? h('button', { class: 'btn ghost small', onClick: () => ((overAll = true), redraw()) }, t('duel.showMore', { n: more })) : null,
    );
    details.addEventListener('toggle', () => (overOpen = details.open));
    items.push(details);
  }
  list.replaceChildren(...items);
}

/** A duel in the list: games, opponent and where it stands. */
function duelRow(d: DuelInfo, back: () => void): HTMLElement {
  if (d.teams) return teamRow(d, back);
  const local = store.data.duels.find((x) => x.code === d.code);
  const me = d.role === 'b' ? 'b' : 'a';
  const other = me === 'a' ? d.b : d.a;
  // A direct rematch nobody has started yet: the one it was sent to.
  const otherOrTarget = other ?? (d.direct && me === 'a' ? (d.to ?? null) : null);
  const otherName = otherOrTarget === null ? '…' : d.ghost ? t('duel.ghostName', { name: nickname(otherOrTarget) }) : nickname(otherOrTarget);
  const mine = d.results[me];
  const theirs = d.results[me === 'a' ? 'b' : 'a'];
  let sub: string;
  let cls = '';
  let open: () => void = () => {};
  if (d.status === 'done' && mine && theirs) {
    const { mine: w, theirs: l } = tally(mine, theirs);
    if (local && !local.seen) {
      sub = `🎁 ${t('duel.reveal')}`;
      cls = 'featured';
    } else sub = w > l ? t('duel.won', { s: `${w}-${l}` }) : w < l ? t('duel.lost', { s: `${w}-${l}` }) : t('duel.draw', { s: `${w}-${l}` });
    open = () => showReveal(d, back);
  } else if (d.status === 'waiting' && me === 'a' && d.kind === 'open') {
    sub = d.b === null ? t('duel.onBoard', { time: timeLeft(d.expires) }) : t('duel.inProgress');
    open = () => showPosted(d.games, mine ?? null, back, d.code, d.ghostReady !== false);
  } else if (d.status === 'waiting' && me === 'a' && d.direct) {
    sub = d.b === null ? t('duel.waiting', { time: timeLeft(d.expires) }) : t('duel.inProgress');
    open = () => showRematchSent(d.to ?? null, d.games, mine ?? null, back);
  } else if (d.status === 'waiting' && me === 'a') {
    sub = t(linkUnopened(d) ? 'duel.linkUnopened' : 'duel.waiting', { time: timeLeft(d.expires) });
    open = () => showSent(d.kind, d.games, d.code, mine ?? null, back);
  } else if (d.status === 'waiting') {
    sub = t('duel.inProgress');
  } else {
    sub = t('duel.expired');
  }
  const row = h(
    'button',
    { class: `menu-card ${cls}`, onClick: open },
    d.games.length > 1
      ? h('span', { class: 'menu-icon duel-icons' }, ...d.games.map((g) => h('span', {}, exOf(g)?.icon ?? '🧩')))
      : h('span', { class: 'menu-icon' }, icons(d.games)),
    h(
      'span',
      { class: 'menu-text' },
      h('b', {}, `${duelTitle(d.kind, d.code)} · ${otherName}`),
      h('small', {}, sub),
    ),
    h('span', { class: 'chev' }, '›'),
  );
  return linkUnopened(d) ? withSend(row, () => inviteText(d.kind, d.games, d.code)) : row;
}

/** A direct rematch waiting for this player: who asks, the game the app chose, until when. Opens the usual page. */
function rematchRow(r: IncomingRematch, back: () => void): HTMLElement {
  return h(
    'button',
    { class: 'menu-card featured', onClick: () => void showDuelLink(r.code, back) },
    h('span', { class: 'menu-icon' }, icons(r.games)),
    h(
      'span',
      { class: 'menu-text' },
      h('b', {}, t('duel.rematchFrom', { name: nickname(r.a) })),
      h('small', {}, t('duel.rematchFromSub', { game: names(r.games), time: timeLeft(r.expires) })),
    ),
    h('span', { class: 'chev' }, '›'),
  );
}

// ---- Setting up a challenge ----

/** Duel (one game) or series (three games, best of three). */
function pickKind(where: Where, back: () => void) {
  const option = (kind: Kind, icon: string) =>
    h(
      'button',
      { class: 'menu-card', onClick: () => (kind === 'duel' ? pickGame(where, back) : pickSeries(where, back)) },
      h('span', { class: 'menu-icon' }, icon),
      h('span', { class: 'menu-text' }, h('b', {}, t(`duel.kind.${kind}`)), h('small', {}, t(kind === 'duel' ? 'duel.kindDuelSub' : 'duel.kindSeriesSub'))),
      h('span', { class: 'chev' }, '›'),
    );
  render(page(where === 'couch' ? t('duel.couch') : t('sudoku.ch.friend'), back, option('duel', '🎯'), option('series', '🏅')));
}

const pool = (where: Where) => (where === 'couch' ? couchGames() : onlineGames());

function pickGame(where: Where, back: () => void) {
  const games = pool(where);
  const choose = (ex: Exercise) => pickLevel(where, 'duel', [ex], () => pickGame(where, back));
  render(
    page(
      t('duel.pickGame'),
      () => pickKind(where, back),
      h(
        'button',
        { class: 'btn primary', onClick: () => choose(games[Math.floor(secureRandom() * games.length)]) },
        `🎲 ${t('duel.surprise')}`,
      ),
      h(
        'div',
        { class: 'ex-grid' },
        ...games.map((ex) =>
          h('button', { class: 'ex-card', onClick: () => choose(ex) }, h('span', { class: 'ex-icon' }, ex.icon), h('b', {}, t(ex.name))),
        ),
      ),
    ),
  );
}

// ---- Open challenges ----

/**
 * An open challenge: a game (or "surprise me") at the player's own training level, played at once; then it waits on
 * the board for someone within one level (two after 8 hours). A few a day. The games marked 👻 have a ghost ready
 * at this level: a challenge there is always answered, by someone's real play if nobody takes it in time, so
 * "surprise me" draws among those first (a challenge left with no answer at all is the one ending to avoid).
 */
function pickOpenGame(back: () => void) {
  if (!openLeft()) return message(t('duel.openNone'), back);
  const games = onlineGames();
  const choose = (ex: Exercise) => launch('open', [{ ex: ex.id, level: ownLevel(ex) }], () => pickOpenGame(back));
  const draw = (ghosts: Set<string>) => {
    const played = games.filter(knowsGame);
    const tiers = [played.filter((ex) => ghosts.has(ex.id)), games.filter((ex) => ghosts.has(ex.id)), played, games];
    const pool = tiers.find((x) => x.length) ?? games;
    choose(pool[Math.floor(secureRandom() * pool.length)]);
  };
  let ghosts = new Set<string>();
  const grid = h('div', { class: 'ex-grid' });
  const legend = h('p', { class: 'muted small', hidden: true }, t('duel.ghostLegend'));
  const fill = () =>
    grid.replaceChildren(
      ...games.map((ex) =>
        h(
          'button',
          { class: 'ex-card', onClick: () => choose(ex) },
          h('span', { class: 'ex-icon' }, ex.icon),
          h('b', {}, ghosts.has(ex.id) ? `${t(ex.name)} 👻` : t(ex.name)),
        ),
      ),
    );
  fill();
  render(
    page(
      t('duel.open'),
      back,
      h('p', { class: 'muted small' }, t('duel.openHow', { h: DUEL_HOURS })),
      h('button', { class: 'btn primary', onClick: () => draw(ghosts) }, `🎲 ${t('duel.surprise')}`),
      legend,
      grid,
    ),
  );
  ghostGames()
    .then((found) => {
      ghosts = found;
      legend.hidden = !found.size;
      fill();
    })
    .catch(() => {
      /* offline or server busy: no marks, "surprise me" draws among the games played */
    });
}

/**
 * A challenge on the board: game, level, who posted it and when it ends; a level other than one's own is said in
 * words, never as a rank. Opening it shows the usual accept page.
 */
function boardRow(c: OpenChallenge, back: () => void): HTMLElement {
  const g = c.games[0];
  const ex = exOf(g);
  const own = ex ? ownLevel(ex) : g.level;
  return h(
    'button',
    { class: 'menu-card', onClick: () => void showDuelLink(c.code, back) },
    h('span', { class: 'menu-icon' }, ex?.icon ?? '🧩'),
    h(
      'span',
      { class: 'menu-text' },
      h('b', {}, ex ? t(ex.name) : g.ex),
      ex?.levels
        ? h(
            'small',
            {},
            `${t('common.level')}: ${levelText(ex, g.level)}${g.level > own ? ` · ${t('duel.harderForYou')}` : g.level < own ? ` · ${t('duel.easierForYou')}` : ''}`,
          )
        : null,
      h('small', {}, `${nickname(c.a)} · ⏳ ${t('duel.endsIn', { time: timeLeft(c.expires) })}`),
    ),
    h('span', { class: 'chev' }, '›'),
  );
}

// ---- The duel of the day ----

/** The Challenges tab's entry for the duel of the day: today's game, or that it has been played. */
function dailyDuelCard(back: () => void): HTMLElement | null {
  const ex = dailyDuelEx();
  if (!ex) return null;
  const done = dailyDuelDone();
  return h(
    'button',
    { class: `menu-card ${done ? 'done' : ''}`, onClick: () => (done ? message(t('duel.dailyDone'), back) : showDailyDuel(back)) },
    h('span', { class: 'menu-icon' }, done ? '✅' : '📅'),
    h(
      'span',
      { class: 'menu-text' },
      h('b', {}, t('duel.daily')),
      h('small', {}, done ? t('duel.dailyDoneSub') : t('duel.dailySub', { game: `${ex.icon} ${t(ex.name)}` })),
    ),
    h('span', { class: 'chev' }, '›'),
  );
}

/**
 * The duel of the day: one game for everyone today. The server finds someone of this player's level who has already
 * played it and is waiting (the player answers them on the same trials), or posts this player's challenge, which waits
 * for the next one of a similar level (and a ghost if nobody comes in 24 hours). The training level does not change.
 */
export function showDailyDuel(back: () => void) {
  const ex = dailyDuelEx();
  if (!ex) return back();
  if (dailyDuelDone()) return message(t('duel.dailyDone'), back);
  const box = h('div', { class: 'turnstile-box' });
  const error = errorLine();
  const go = h('button', { class: 'btn big primary' }, `⚔️ ${t('duel.dailyFind')}`);
  render(
    page(
      t('duel.daily'),
      back,
      h(
        'section',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, ex.icon),
        h('h2', {}, t(ex.name)),
        ex.levels ? h('p', { class: 'muted' }, `${t('common.level')}: ${levelText(ex, ownLevel(ex))}`) : null,
        h('p', {}, t('duel.dailyHow', { h: DUEL_HOURS })),
        h('p', { class: 'muted small' }, `⚔️ ${ruleText(ex.id)}`),
        go,
        box,
        error,
      ),
    ),
  );
  go.addEventListener('click', async () => {
    go.disabled = true;
    error.textContent = '';
    let match: DailyMatch;
    try {
      match = await asDueler(box, () => joinDaily());
    } catch (e) {
      error.textContent = duelErrorText(e);
      go.disabled = e instanceof BoardError && e.code === 'daily_done';
      return;
    }
    const done = () => showDuels(back);
    if (match.role === 'b') {
      const name = nickname(match.a ?? 0);
      const rivals = match.rival.map((marks) => (marks ? { name, marks } : null));
      const { scores, complete } = await playGames(match.games, match.seed, t('duel.dailyFound', { name }), rivals, true);
      let after: DuelInfo;
      try {
        after = await finishDuel(match.code, complete ? scores : givenUp(match.games, scores));
      } catch (e) {
        return complete ? showFailure(e, done) : done();
      }
      return after.status === 'done' ? showReveal(after, done) : done();
    }
    const { scores, complete } = await playGames(match.games, match.seed, null, [], true);
    // Quitting before the end sends nothing: the challenge is never shown to anyone and the server drops it.
    if (!complete) return done();
    try {
      await finishDuel(match.code, scores);
    } catch (e) {
      return showFailure(e, done);
    }
    showPosted(match.games, scores, done, match.code);
  });
}

// ---- On the Home ----

/** Challenges set aside with «Not now» on the Home, until the app is closed. */
const notNow = new Set<string>();

/** One line of a Home card: a name and, only when there is something to say, a short status. */
export function homeRow(title: string, status: string, onClick: () => void, cls = ''): HTMLElement {
  return h(
    'button',
    { class: `home-row ${cls}`, onClick },
    h('b', {}, title),
    h('small', { hidden: !status }, status),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'),
  );
}

/** Every challenge this player can answer now: the brain games and the Sudoku taken in turn, each oldest first. */
async function waitingChallenges(): Promise<OpenChallenge[]> {
  const [games, sudoku] = await Promise.all([openBoard(Infinity), openChallenges()]);
  // First the kind this player plays: the Sudoku for those who have started the Dojo.
  const [first, second] = (store.data.sudoku?.start ?? null) !== null ? [sudoku, games] : [games, sudoku];
  const all: OpenChallenge[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) all.push(...first.slice(i, i + 1), ...second.slice(i, i + 1));
  return all.filter((c) => !notNow.has(c.code));
}

/** What an open challenge is played on: "🎯 Flanker", "🔢 Sudoku challenge · 🟡 Yellow belt". */
const gameOf = (c: OpenChallenge) =>
  c.games[0].ex === 'sudoku' ? `🔢 ${t('sudoku.ch.shareTitle')} · ${levelLabel(c.games[0].level)}` : `${icons(c.games)} ${names(c.games)}`;

/** Opens a challenge from the Home: accepting it says so, for the anonymous daily counts. */
const openFromHome = (code: string, back: () => void) => (fromHome.add(code), void showDuelLink(code, back));

/**
 * The challenges on the Home, Sudoku and brain games together. `card`, at the very top: someone waiting for an
 * answer (a direct rematch first, it is for this player only), who, which game, until when, and Accept; shown only
 * when the app is opened, never as a notification, and only while such a challenge exists. `box`, always there: a
 * button to post one of each kind and the way to all of that kind, the Sudoku in the Dojo's amber and the other games in
 * the brain training's violet. The next one waiting of each kind has a line of its own; a Sudoku challenge to finish or
 * a result to reveal is told where it leads.
 */
export function homeChallenges(back: () => void): { card: HTMLElement | null; box: HTMLElement } {
  const online = openAvailable();
  // The way to all the challenges of a kind, with what is waiting there. Its kind is told by the colour and by the button
  // above it, and in words to a screen reader; without the buttons (offline duels only) it is written.
  const every = (kind: string, alone: string, status: string, open: () => void) => {
    const row = homeRow(online ? t('home.chAll') : alone, status, open);
    if (online) row.querySelector('b')?.replaceChildren(h('span', { class: 'sr-only' }, `${kind}: `), t('home.chAll'));
    return row;
  };
  const sudoku = every(t('home.chSudoku'), t('sudoku.ch.title'), currentChallenge() ? t('sudoku.ch.resume') : '', () => void import('./sudokuChallenge').then((m) => m.showChallenges(back)));
  const games = every(t('home.secMind'), t('home.secMind'), '', () => showDuels(back));
  // What the two buttons under it do.
  const lead = h('p', { class: 'home-lead', hidden: !online }, t('home.chLead'));
  const waiting = { sudoku: h('div', { hidden: true }), games: h('div', { hidden: true }) };
  /** One kind of challenge, apart from the other and in its colour: what it is, who waits, a new one, all of them. */
  const side = (cls: string, icon: string, title: string, sub: string, next: HTMLElement, launch: () => void, all: HTMLElement) =>
    h(
      'section',
      { class: `home-side ${cls}` },
      h('span', { class: 'home-side-icon', 'aria-hidden': 'true' }, icon),
      h('h3', {}, title),
      h('p', { class: 'home-side-sub' }, sub),
      next,
      online ? h('button', { class: 'btn home-launch', 'aria-label': `${title}: ${t('duel.challenge')}`, onClick: launch }, t('duel.challenge')) : null,
      all,
    );
  const save = store.data.sudoku;
  const box = h(
    'section',
    { class: 'home-box challenge-home' },
    h('h2', {}, t('duel.title')),
    lead,
    h(
      'div',
      { class: 'home-sides' },
      side(
        'ch-sudoku',
        '🔢',
        t('home.chSudoku'),
        save && save.start !== null ? levelLabel(Math.max(1, save.belt)) : '6×6 · 9×9',
        waiting.sudoku,
        () => void import('./sudokuChallenge').then((m) => m.postOpen(back)),
        sudoku,
      ),
      side('ch-games', '🧠', t('home.secMind'), `${DOMAINS.length} ${t('guide.statSkills')}`, waiting.games, () => pickOpenGame(back), games),
    ),
  );
  if (!online) return { card: null, box };

  // Results waiting to be revealed, each on the line that leads to them.
  if (store.data.duels.some((d) => !d.seen)) {
    myDuels()
      .then((list) => {
        const reveal = (row: HTMLElement, n: number) => {
          const status = row.querySelector('small');
          if (!n || !status) return;
          status.textContent = `🎁 ${t('duel.toReveal', { n })}`;
          status.hidden = false;
          row.classList.add('news');
        };
        reveal(sudoku, unseenCount(list, true));
        reveal(games, unseenCount(list));
      })
      .catch(() => {
        /* offline: no status */
      });
  }

  const card = h('section', { class: 'card board-prompt', hidden: true });
  const fill = (title: string, text: string, code: string) => {
    card.replaceChildren(
      h('h3', {}, title),
      h('p', { class: 'small' }, text),
      h(
        'div',
        { class: 'row left' },
        h('button', { class: 'btn primary', onClick: () => openFromHome(code, back) }, t('duel.accept')),
        h('button', { class: 'btn ghost', onClick: () => (notNow.add(code), card.remove()) }, t('duel.decline')),
      ),
    );
    card.hidden = false;
  };
  Promise.all([incomingRematches().catch(() => [] as IncomingRematch[]), waitingChallenges().catch(() => [] as OpenChallenge[])]).then(([mine, open]) => {
    const r = mine.find((x) => !notNow.has(x.code));
    const c = r ? undefined : open.shift();
    if (r) fill(`🎲 ${t('duel.rematchFrom', { name: nickname(r.a) })}`, t('duel.rematchFromSub', { game: `${icons(r.games)} ${names(r.games)}`, time: timeLeft(r.expires) }), r.code);
    if (c) fill(`⚔️ ${t('duel.waitingTitle', { name: nickname(c.a) })}`, t('duel.waitingText', { game: gameOf(c), time: timeLeft(c.expires) }), c.code);
    // The next one waiting of each kind, on a line in its colour.
    for (const kind of ['sudoku', 'games'] as const) {
      const x = open.find((o) => (o.games[0].ex === 'sudoku') === (kind === 'sudoku'));
      if (!x) continue;
      const what = kind === 'sudoku' ? levelLabel(x.games[0].level) : `${icons(x.games)} ${names(x.games)}`;
      waiting[kind].replaceWith(homeRow(t('duel.waitingTitle', { name: nickname(x.a) }), what, () => openFromHome(x.code, back), `waiting ch-${kind}`));
    }
  });
  return { card, box };
}

/** After playing an open challenge: it is on the board now; a ghost answers it if nobody does in time. */
function showPosted(games: DuelGame[], mine: DuelScore[] | null, back: () => void, code?: string, ghost = true) {
  sfx.fanfare();
  render(
    page(
      duelTitle('open', code),
      back,
      h(
        'section',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, '📌'),
        h('h2', {}, t('duel.postedTitle')),
        mine ? h('div', { class: 'duel-mine' }, ...games.map((g, i) => h('p', {}, `${exOf(g)?.icon ?? ''} ${mine[i] ? scoreText(mine[i]) : ''}`))) : null,
        h('p', {}, ghost ? t('duel.posted', { h: DUEL_HOURS }) : t('duel.postedPlain')),
        h('button', { class: 'btn', onClick: back }, t('duel.title')),
      ),
    ),
  );
}

/** Three games from three different areas; the challenger can draw again. */
function pickSeries(where: Where, back: () => void) {
  const games = seriesGames(pool(where));
  render(
    page(
      t('duel.kind.series'),
      () => pickKind(where, back),
      h(
        'section',
        { class: 'card' },
        h('p', { class: 'muted small' }, t('duel.kindSeriesSub')),
        h(
          'div',
          { class: 'duel-games' },
          ...games.map((ex) => h('div', { class: 'duel-game' }, h('span', { class: 'ex-icon' }, ex.icon), h('b', {}, t(ex.name)))),
        ),
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'btn', onClick: () => pickSeries(where, back) }, `🎲 ${t('duel.otherGames')}`),
          h('button', { class: 'btn primary', onClick: () => pickLevel(where, 'series', games, () => pickSeries(where, back)) }, t('common.next')),
        ),
      ),
    ),
  );
}

/** The challenger picks the level: their own, or one step easier or harder (so a grandparent and a grandchild can play on even terms). */
function pickLevel(where: Where, kind: Kind, exs: Exercise[], back: () => void, team?: TeamSetup) {
  const pickAt = (delta: number) => {
    const games = exs.map((ex) => ({ ex: ex.id, level: levelChoices(ex)[delta + 1] }));
    if (where === 'couch') return couch(kind, games, back);
    return launch(kind, games, back, team);
  };
  const option = (delta: number, label: string) =>
    h(
      'button',
      { class: `btn ${delta === 0 ? 'primary' : ''}`, onClick: () => pickAt(delta) },
      h('b', {}, label),
      h('small', { class: 'duel-level' }, exs.map((ex) => levelText(ex, levelChoices(ex)[delta + 1])).join(' · ')),
    );
  const differs = (delta: number) => exs.some((ex) => levelChoices(ex)[delta + 1] !== levelChoices(ex)[1]);
  render(
    page(
      t('duel.level'),
      back,
      h(
        'section',
        { class: 'card' },
        h('p', {}, `${exs.map((e) => e.icon).join(' ')} ${exs.map((e) => t(e.name)).join(' · ')}`),
        h('p', { class: 'muted small' }, team ? t('duel.teamRules') : t('duel.rules')),
        h(
          'div',
          { class: 'duel-levels' },
          // At the bottom or top of a game's range, "easier" or "harder" would be the same as "my level": not shown.
          differs(-1) ? option(-1, t('duel.levelEasier')) : null,
          option(0, t('duel.levelMine')),
          differs(1) ? option(1, t('duel.levelHarder')) : null,
        ),
      ),
    ),
  );
}

// ---- Playing ----

/** Before each game of a duel: its rules, who wins, and an optional practice round (not seeded, not counted). */
function duelIntro(ex: Exercise, game: DuelGame, step: string, who: string | null, rival: Rival | null, warmup = false): Promise<'start' | null> {
  // A game this player has never played: a practice round first. Against someone, a new task goes worse than alone
  // (social facilitation: Zajonc 1965; Bond & Titus 1983), so the duel starts once the game is no longer new.
  const mustPractise = warmup && ex.practice !== false && !knowsGame(ex);
  return new Promise((resolve) => {
    const practise = async () => {
      const run = await runExercise(ex, 'practice', ex.levels?.start ?? 1);
      if (!run || !(await practiceDone(ex))) return resolve(null);
      if (!store.data.practiced.includes(ex.id)) {
        store.data.practiced.push(ex.id);
        store.save();
      }
      resolve('start');
    };
    render(
      page(
        step,
        () => resolve(null),
        h(
          'div',
          { class: 'card intro' },
          who ? h('p', { class: 'duel-turn' }, who) : null,
          h('div', { class: 'intro-icon' }, ex.icon),
          h('h2', {}, t(ex.name)),
          h('p', { class: 'duel-rule' }, `⚔️ ${ruleText(ex.id)}`),
          ex.levels ? h('div', { class: 'muted' }, `${t('common.level')}: ${levelText(ex, game.level)}`) : null,
          rival ? h('p', { class: 'muted small' }, `👤 ${t('duel.liveNote', { name: rival.name })}`) : null,
          mustPractise ? h('p', { class: 'duel-turn' }, `🎓 ${t('duel.warmup')}`) : null,
          howBox(ex.how),
          exampleCard(ex.id, t(ex.example)),
          h(
            'div',
            { class: 'row' },
            mustPractise ? null : h('button', { class: 'btn big primary', onClick: () => resolve('start') }, t('common.start')),
            ex.practice !== false
              ? h('button', { class: `btn big ${mustPractise ? 'primary' : 'ghost'}`, onClick: practise }, `🎓 ${t('intro.practice')}`)
              : null,
          ),
          whyBox(ex),
        ),
      ),
    );
  });
}

/**
 * Plays the games of a duel in order, each from its own seed, at its fixed level. `complete` is false if the player
 * quit: a duel has one attempt, so quitting gives up what is left (`scores` holds the games finished before).
 */
async function playGames(
  games: DuelGame[],
  seed: string,
  who: string | null,
  rivals: (Rival | null)[] = [],
  /** Online: a game never played needs a practice round first (duelIntro). */
  warmup = false,
): Promise<{ scores: DuelScore[]; complete: boolean }> {
  const scores: DuelScore[] = [];
  for (let i = 0; i < games.length; i++) {
    const ex = exOf(games[i]);
    if (!ex) return { scores, complete: false };
    const step = games.length > 1 ? t('duel.step', { i: i + 1, n: games.length }) : t('duel.kind.duel');
    const rival = rivals[i] ?? null;
    if (!(await duelIntro(ex, games[i], step, who, rival, warmup))) return { scores, complete: false };
    const run = await runExercise(ex, 'duel', games[i].level, null, gameSeed(seed, i, ex.id), rival);
    if (!run) return { scores, complete: false };
    scores.push(duelScore(ex, run.ctx, run.res, run.ms));
    // Effort, not talent: the same XP whether the duel is won or lost, once per game a day.
    if (duelXpDue(ex.id)) addXp(XP.exercise);
  }
  return { scores, complete: true };
}

/** How each game is won, once per rule: the games that share a rule are listed together by their icons. */
function rules(games: DuelGame[]): string[] {
  const byRule = new Map<string, string>();
  for (const g of games) byRule.set(ruleText(g.ex), (byRule.get(ruleText(g.ex)) ?? '') + (exOf(g)?.icon ?? ''));
  return [...byRule].map(([rule, icons]) => `${icons} ${rule}`);
}

/** Achievements just earned, every one of them (a duel's own are not offered for sharing like the training ones). */
function newBadges(): HTMLElement[] {
  const fresh = checkBadges();
  if (!fresh.length) return [];
  return [
    h(
      'div',
      { class: 'new-badges' },
      h('b', {}, `🏅 ${t('result.newBadge')}`),
      ...fresh.map((b) => h('div', { class: 'badge-pill' }, h('span', {}, b.icon), h('span', {}, t(b.name)))),
    ),
  ];
}

/** A result for every game, given up: for the games left when someone quits a duel they had accepted. */
const givenUp = (games: DuelGame[], done: DuelScore[]): DuelScore[] =>
  games.map((g, i) => {
    const m = metricOf(g.ex);
    return done[i] ?? (m === 'lock' ? { m, ok: 0, n: 0, of: 1, ms: 0, marks: [] } : { m, ok: 0, n: 0, ms: 0, marks: [] });
  });

/**
 * Online: the challenger gets a code and a seed from the server, plays first, then shares the link. A team match
 * (`team`) is the same, with the challenger in the first seat of team 🔵; a group challenge needs no link at all.
 */
async function launch(kind: Kind, games: DuelGame[], back: () => void, team?: TeamSetup, rematch = false, rival?: number) {
  const box = h('div', { class: 'turnstile-box' });
  const error = errorLine();
  const go = h('button', { class: 'btn big primary' }, `▶ ${t('duel.play')}`);
  render(
    page(
      team ? t('duel.teamVs', { n: team.seats }) : t(`duel.kind.${kind}`),
      back,
      h(
        'section',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, icons(games)),
        h('h2', {}, names(games)),
        h('p', {}, team ? t('duel.teamRules') : t('duel.rules')),
        ...rules(games).map((r) => h('p', { class: 'muted small' }, r)),
        rival !== undefined ? h('p', { class: 'small' }, `🎲 ${t('duel.rematchNeutral')}`) : null,
        h(
          'p',
          { class: 'muted small' },
          team
            ? t(team.group ? 'duel.groupPlayFirst' : 'duel.teamPlayFirst', { h: DUEL_HOURS })
            : rival !== undefined
              ? t('duel.rematchPlayFirst', { name: nickname(rival), h: DUEL_HOURS })
              : kind === 'open'
                ? t('duel.openPlayFirst', { h: DUEL_HOURS })
                : t('duel.playFirst', { h: DUEL_HOURS }),
        ),
        go,
        box,
        error,
      ),
    ),
  );
  go.addEventListener('click', async () => {
    go.disabled = true;
    error.textContent = '';
    let created: { code: string; seed: string };
    try {
      created = await asDueler(box, () => createDuel(kind, games, team, rematch, rival));
    } catch (e) {
      error.textContent = duelErrorText(e);
      go.disabled = false;
      return;
    }
    const { scores, complete } = await playGames(games, created.seed, null, [], true);
    // The challenger who quits sends nothing: the duel is never shown to anyone and the server drops it.
    if (!complete) {
      store.data.duels = store.data.duels.filter((d) => d.code !== created.code);
      store.save();
      return team?.home ? team.home() : showDuels();
    }
    try {
      await finishDuel(created.code, scores);
    } catch (e) {
      return showFailure(e, () => showDuels());
    }
    if (kind === 'open') showPosted(games, scores, () => showDuels());
    else if (rival !== undefined) showRematchSent(rival, games, scores, () => showDuels());
    else if (team) showTeamSent(team, games, created.code, scores, team.home ?? (() => showDuels()));
    else showSent(kind, games, created.code, scores, () => showDuels());
  });
}

/** What went wrong: a missing duel in the duels' own words, the rest as the leaderboard says it. */
const duelErrorText = (e: unknown) => (e instanceof BoardError && e.code === 'not_found' ? t('duel.gone') : boardErrorText(e));

function showFailure(e: unknown, back: () => void) {
  render(page(t('duel.title'), back, h('section', { class: 'card' }, h('p', { class: 'board-error' }, duelErrorText(e)), h('button', { class: 'btn', onClick: back }, t('common.menu')))));
}

/** After playing first: the result is saved, now the link goes to whoever is challenged. */
function showSent(kind: Kind, games: DuelGame[], code: string, mine: DuelScore[] | null, back: () => void) {
  const status = h('p', { class: 'muted small', role: 'status' });
  const share = async () => {
    if ((await shareText(inviteText(kind, games, code))) === 'copied') status.textContent = t('settings.linkCopied');
  };
  sfx.fanfare();
  render(
    page(
      t(`duel.kind.${kind}`),
      back,
      h(
        'section',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, '📨'),
        h('h2', {}, t('duel.sentTitle')),
        mine
          ? h(
              'div',
              { class: 'duel-mine' },
              ...games.map((g, i) => h('p', {}, `${exOf(g)?.icon ?? ''} ${mine[i] ? scoreText(mine[i]) : ''}`)),
            )
          : null,
        h('p', {}, t('duel.sent', { h: DUEL_HOURS })),
        h('button', { class: 'btn big primary', onClick: share }, `📤 ${t('duel.shareLink')}`),
        status,
        // Always visible, to copy by hand where the phone can neither share nor copy (some WebViews and browsers).
        h('p', { class: 'duel-link' }, duelLink(code)),
        // The board holds challenges of one game.
        kind === 'duel' ? boardOffer(code, () => showPosted(games, mine, back, code, false)) : null,
        h('button', { class: 'btn', onClick: back }, t('duel.title')),
      ),
    ),
  );
}

/** After playing a direct rematch first: nothing to share, the other player will find it in their app. */
function showRematchSent(to: number | null, games: DuelGame[], mine: DuelScore[] | null, back: () => void) {
  sfx.fanfare();
  render(
    page(
      t('duel.kind.duel'),
      back,
      h(
        'section',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, '🎲'),
        h('h2', {}, t('duel.rematchSentTitle')),
        mine ? h('div', { class: 'duel-mine' }, ...games.map((g, i) => h('p', {}, `${exOf(g)?.icon ?? ''} ${mine[i] ? scoreText(mine[i]) : ''}`))) : null,
        h('p', {}, t('duel.rematchSent', { name: to === null ? '…' : nickname(to), h: DUEL_HOURS })),
        h('button', { class: 'btn', onClick: back }, t('duel.title')),
      ),
    ),
  );
}

// ---- A link was opened ----

/**
 * `?duel=CODE` (from /d/CODE): who challenges, which games, until when, and Accept. Someone who never played starts
 * at once, without choosing a name: `next` is where they go afterwards (the first screen, where a newcomer picks one).
 */
export async function showDuelLink(code: string, next: () => void) {
  render(page(t('duel.title'), next, h('section', { class: 'card' }, h('p', { class: 'muted' }, '…'))));
  let info: DuelInfo;
  try {
    info = await previewDuel(code);
  } catch (e) {
    const gone = e instanceof BoardError && e.code === 'not_found';
    return message(gone ? t('duel.gone') : duelErrorText(e), next);
  }
  // A Sudoku challenge opens in the Dojo, with its own grid and reveal.
  if (info.games[0]?.ex === 'sudoku') return void import('./sudokuChallenge').then((m) => m.showSudokuDuelLink(info, next));
  // A minor in the Android app does not duel online, but can still play the game alone.
  if (!onlineDuelsAvailable()) {
    const ex = exOf(info.games[0]);
    return message(t('duel.minor'), next, ex ? h('button', { class: 'btn primary', onClick: () => playPractice(ex, next) }, `${ex.icon} ${t('duel.playAlone')}`) : null);
  }
  if (info.teams) return showTeamLink(info, next);
  if (info.role) {
    if (info.status === 'done') return showReveal(info, next);
    return showDuels(next);
  }
  if (info.status === 'expired') return message(t('duel.expiredLink'), next, rematchButton(info, next));
  // Word games are played only in the challenger's language.
  if (info.lang && info.lang !== duelLang()) {
    const lang = isLang(info.lang) ? LANGS[info.lang].name : info.lang;
    return message(t('duel.otherLang', { lang }), next);
  }
  if (info.b !== null) return message(t('duel.taken'), next, rematchButton(info, next));

  const box = h('div', { class: 'turnstile-box' });
  const error = errorLine();
  const accept = h('button', { class: 'btn big primary' }, `⚔️ ${t('duel.accept')}`);
  render(
    page(
      t(`duel.kind.${info.kind}`),
      next,
      h(
        'section',
        { class: 'card intro duel-welcome' },
        h('div', { class: 'intro-icon' }, icons(info.games)),
        h('h2', {}, t('duel.invite', { name: nickname(info.a) })),
        h('p', { class: 'duel-games-line' }, names(info.games)),
        h('p', { class: 'muted small' }, `⏳ ${t('duel.endsIn', { time: timeLeft(info.expires) })}`),
        h(
          'ol',
          { class: 'how-steps' },
          h('li', {}, t('duel.rules')),
          ...rules(info.games).map((r) => h('li', {}, r)),
          h('li', {}, t('duel.revealRule')),
        ),
        accept,
        box,
        error,
        h('button', { class: 'btn ghost', onClick: next }, t('duel.decline')),
      ),
    ),
  );
  accept.addEventListener('click', async () => {
    accept.disabled = true;
    error.textContent = '';
    let seed: string;
    let rivals: (Rival | null)[];
    try {
      const started = await asDueler(box, () => startDuel(code));
      seed = started.seed;
      rivals = started.rival.map((marks) => (marks ? { name: nickname(info.a), marks } : null));
    } catch (e) {
      error.textContent = duelErrorText(e);
      // Taken by someone else or expired: there is nothing left to accept.
      accept.disabled = e instanceof BoardError && (e.code === 'taken' || e.code === 'expired');
      return;
    }
    const { scores, complete } = await playGames(info.games, seed, null, rivals, true);
    let after: DuelInfo;
    try {
      // Quitting after accepting gives up the games left: one attempt each.
      after = await finishDuel(code, complete ? scores : givenUp(info.games, scores));
    } catch (e) {
      // A give-up that does not reach the server (no network) simply lets the duel expire.
      return complete ? showFailure(e, next) : showDuels(next);
    }
    if (after.status === 'done') showReveal(after, next);
    else showDuels(next);
  });
}

function message(text: string, back: () => void, extra: HTMLElement | null = null) {
  render(
    page(
      t('duel.title'),
      back,
      h('section', { class: 'card result' }, h('div', { class: 'intro-icon' }, '⚔️'), h('p', {}, text), extra, h('button', { class: 'btn', onClick: back }, t('common.menu'))),
    ),
  );
}

/** A new duel on the same games and levels: the one who asks plays first and sends the new link. */
function rematchButton(info: Pick<DuelInfo, 'kind' | 'games' | 'seats' | 'group'>, back: () => void): HTMLElement | null {
  if (!onlineDuelsAvailable()) return null;
  const again = rematchOf(info);
  return again ? h('button', { class: 'btn primary', onClick: () => again(back) }, `🔁 ${t('duel.rematch')}`) : null;
}

/**
 * A new duel on the same games and levels. After an open challenge there is no one to send a link to: the rematch is
 * a new open challenge on the same game, if there are any left today, at the player's own level.
 */
function rematchOf(info: Pick<DuelInfo, 'kind' | 'games' | 'seats' | 'group'>): ((back: () => void) => void) | null {
  if (info.kind === 'team') return (back) => launch('team', info.games, back, { seats: info.seats ?? 2, ...(info.group ? { group: info.group } : {}) }, true);
  if (info.kind !== 'open') return (back) => launch(info.kind, info.games, back, undefined, true);
  const ex = exOf(info.games[0]);
  if (!ex || !openAvailable() || !openLeft()) return null;
  return (back) => launch('open', [{ ex: ex.id, level: levelChoices(ex)[1] }], back, undefined, true);
}

// ---- The reveal ----

interface Side {
  name: string;
  scores: DuelScore[];
}

/**
 * The result does not appear all at once: game by game, two bars fill trial by trial and the winner shows at the end.
 * The wait is built with rhythm only; every mark is a real answer (no fake near misses). `me` is the left side's
 * point of view (null on the couch, where both are on the same phone).
 */
function reveal(opts: {
  title: string;
  kind: Kind;
  games: DuelGame[];
  left: Side;
  right: Side;
  personal: boolean;
  levelNote: string | null;
  back: () => void;
  rematch: (() => void) | null;
  share: (() => string) | null;
  /** Said before the reveal: the other side is a ghost, never a person playing now. */
  intro?: string;
  /** The private rivalry with the other player, shown under the result once it is known. */
  rivalry?: Promise<HTMLElement | null>;
}) {
  const { games, left, right } = opts;
  const { mine, theirs, per } = tally(left.scores, right.scores);
  const score = h('div', { class: 'duel-score' }, '0 - 0');
  const stage = h('div', { class: 'duel-reveal' });
  const end = h('div', { class: 'duel-end' });
  let skipped = false;
  const skip = h('button', { class: 'btn ghost', onClick: () => (skipped = true) }, t('duel.skip'));
  const card = h(
    'section',
    { class: 'card result' },
    opts.intro ? h('p', { class: 'duel-ghost-note' }, `👻 ${opts.intro}`) : null,
    h('div', { class: 'duel-names' }, h('b', {}, left.name), score, h('b', {}, right.name)),
    stage,
    skip,
    end,
  );
  render(page(opts.title, opts.back, card));
  const wait = (ms: number) => (skipped ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));

  const bar = (s: DuelScore) => {
    const cells = s.marks.map(() => h('span', { class: 'mark' }));
    return { el: h('div', { class: 'duel-bar' }, ...cells), cells };
  };

  void (async () => {
    let l = 0;
    let r = 0;
    for (let i = 0; i < games.length; i++) {
      const ex = exOf(games[i]);
      const a = left.scores[i];
      const b = right.scores[i];
      if (!a || !b) continue;
      const ba = bar(a);
      const bb = bar(b);
      const va = h('small', { class: 'muted' });
      const vb = h('small', { class: 'muted' });
      const verdict = h('div', { class: 'duel-verdict' });
      stage.append(
        h(
          'div',
          { class: 'duel-round' },
          h('div', { class: 'duel-round-title' }, `${ex?.icon ?? ''} ${ex ? t(ex.name) : games[i].ex}`),
          h('div', { class: 'duel-side' }, ba.el, va),
          h('div', { class: 'duel-side' }, bb.el, vb),
          verdict,
        ),
      );
      const steps = Math.max(a.marks.length, b.marks.length);
      // About two seconds a game, whatever its length.
      const pace = Math.max(40, Math.min(160, 2000 / Math.max(1, steps)));
      for (let k = 0; k < steps; k++) {
        if (k < a.marks.length) ba.cells[k].classList.add(a.marks[k] ? 'ok' : 'bad');
        if (k < b.marks.length) bb.cells[k].classList.add(b.marks[k] ? 'ok' : 'bad');
        if (!skipped && k % 2 === 0) sfx.tick();
        await wait(pace);
      }
      va.textContent = `${left.name} · ${scoreText(a)}`;
      vb.textContent = `${right.name} · ${scoreText(b)}`;
      await wait(500);
      const v = compareScores(a, b);
      if (v > 0) l++;
      else if (v < 0) r++;
      score.textContent = `${l} - ${r}`;
      verdict.textContent = `${square(v)} ${v > 0 ? (opts.personal ? t('duel.gameMine') : t('duel.gameWinner', { name: left.name })) : v < 0 ? t('duel.gameWinner', { name: right.name }) : t('duel.gameDraw')}`;
      if (!skipped) (v > 0 ? sfx.ok(3) : v < 0 ? sfx.bad() : sfx.tick());
      await wait(900);
    }
    skip.remove();
    const s = `${mine}-${theirs}`;
    const headline = mine > theirs ? (opts.personal ? t('duel.youWin', { s }) : t('duel.winner', { name: left.name, s })) : mine < theirs ? t('duel.winner', { name: right.name, s }) : t('duel.drawFinal', { s });
    // A loss that informs rather than judges (Vallerand et al. 1986; Reeve & Deci 1996): how close it was, and at
    // which level, never "you are worse".
    const notes: string[] = [];
    if (opts.personal && mine < theirs) {
      const close = per
        .map((v, i) => ({ v, a: left.scores[i], b: right.scores[i] }))
        .filter((x) => x.v < 0 && x.a && x.b && (x.a.m === 'trials' || x.a.m === 'solve') && x.a.n > 0); // not for a game given up
      const gap = Math.min(...close.map((x) => x.b.ok - x.a.ok));
      if (close.length && gap > 0) notes.push(t('duel.missed', { n: gap }));
      else if (close.length && gap === 0) notes.push(t('duel.timeDecided'));
    }
    if (opts.levelNote) notes.push(opts.levelNote);
    if (verified([...left.scores, ...right.scores])) notes.push(`🛡️ ${t('duel.verified')}`);
    const status = h('p', { class: 'muted small', role: 'status' });
    const rivalBox = h('div', {});
    void opts.rivalry?.then((el) => el && rivalBox.replaceChildren(el));
    end.append(
      h('h2', {}, headline),
      h('p', { class: 'daily-squares big' }, per.map(square).join('')),
      ...notes.map((n) => h('p', { class: 'muted small' }, n)),
      rivalBox,
      // Achievements for taking part (a first duel, a rematch, a newcomer brought along), never for winning.
      ...newBadges(),
      h('p', { class: 'muted small' }, t('duel.note')),
      h(
        'div',
        { class: 'row' },
        opts.rematch ? h('button', { class: 'btn primary', onClick: opts.rematch }, `🔁 ${t('duel.rematch')}`) : null,
        opts.share
          ? h(
              'button',
              {
                class: 'btn',
                onClick: async () => {
                  const text = opts.share!();
                  const how = await shareText(text);
                  if (how === 'copied') status.textContent = t('settings.linkCopied');
                  // Nothing to share with and no clipboard: the text itself, to select and copy.
                  if (how === 'failed') status.replaceChildren(h('span', { class: 'duel-link duel-share-text' }, text));
                },
              },
              `📤 ${t('duel.share')}`,
            )
          : null,
        h('button', { class: 'btn', onClick: opts.back }, t('common.menu')),
      ),
      status,
    );
    if (opts.personal ? mine > theirs : mine !== theirs) {
      sfx.fanfare();
      burstConfetti(card);
    }
  })();
}

/** "Your training level is 6, this duel was at 7": when the levels differ, a loss says something true and useful. */
function levelNote(games: DuelGame[]): string | null {
  for (const g of games) {
    const ex = exOf(g);
    if (!ex?.levels) continue;
    const own = levelChoices(ex)[1];
    if (own !== g.level) return t('duel.levelInfo', { own: levelText(ex, own), level: levelText(ex, g.level) });
  }
  return null;
}

/** An online duel's result, from this device's side. */
function showReveal(d: DuelInfo, back: () => void) {
  const me = d.role === 'b' ? 'b' : 'a';
  const mine = d.results[me] ?? [];
  const theirs = d.results[me === 'a' ? 'b' : 'a'] ?? [];
  const other = me === 'a' ? d.b : d.a;
  const name = other === null ? '…' : nickname(other);
  const again = rematchOf(d);
  markSeen(d.code);
  reveal({
    title: duelTitle(d.kind, d.code),
    kind: d.kind,
    games: d.games,
    left: { name: t('duel.you'), scores: mine },
    right: { name: d.ghost ? t('duel.ghostName', { name }) : name, scores: theirs },
    personal: true,
    levelNote: levelNote(d.games),
    back,
    rematch: again ? () => again(back) : null,
    intro: d.ghost ? t('duel.ghostIntro', { name }) : undefined,
    // A duel with a person (never a ghost) may have made or moved a rivalry: the server has just counted it.
    rivalry:
      !d.ghost && other !== null && rivalsShown()
        ? fetchRivals()
            .then((list) => {
              const r = list.find((x) => x.name === other);
              return r ? rivalryCard(r, name, back) : null;
            })
            .catch(() => null)
        : undefined,
    share: () => {
      const { mine: w, theirs: l, per } = tally(mine, theirs);
      return resultText(d.kind, d.games, per, w, l);
    },
  });
}

// ---- On the couch ----

/**
 * The couch challenge: same phone, no server, so it works offline and for everyone, minors included. Player 1 plays,
 * passes the phone, player 2 plays the same trials (same seed, same level), then the reveal.
 */
async function couch(kind: Kind, games: DuelGame[], back: () => void) {
  const seed = Array.from({ length: 4 }, () => Math.floor(secureRandom() * 0x100000000).toString(36)).join('');
  const p1 = t('duel.player1');
  const p2 = t('duel.player2');
  const first = await playGames(games, seed, t('duel.turn', { name: p1 }));
  if (!first.complete) return back();
  const ready = await new Promise<boolean>((resolve) =>
    render(
      page(
        t('duel.couch'),
        () => resolve(false),
        h(
          'section',
          { class: 'card result' },
          h('div', { class: 'intro-icon' }, '📱➡️'),
          h('h2', {}, t('duel.passPhone', { name: p2 })),
          h('p', { class: 'muted' }, games.some((g) => LIVE_GAMES.includes(g.ex)) ? t('duel.passSubLive', { name: p1 }) : t('duel.passSub')),
          h('button', { class: 'btn big primary', onClick: () => resolve(true) }, t('duel.ready')),
        ),
      ),
    ),
  );
  if (!ready) return back();
  // The second player sees the first one live in the fast games, as online.
  const rivals = games.map((g, i) => (LIVE_GAMES.includes(g.ex) && first.scores[i] ? { name: p1, marks: first.scores[i].marks } : null));
  const second = await playGames(games, seed, t('duel.turn', { name: p2 }), rivals);
  if (!second.complete) return back();
  store.bump('couchDuels');
  reveal({
    title: t('duel.couch'),
    kind,
    games,
    left: { name: p1, scores: first.scores },
    right: { name: p2, scores: second.scores },
    personal: false,
    levelNote: null,
    back,
    rematch: () => couch(kind, games, back),
    share: null,
  });
}

/** Every result was recomputed by the server from the answers (src/trials.ts), not taken from a phone. */
const verified = (scores: (DuelScore | undefined)[]) => scores.length > 0 && scores.every((s) => s?.v === 1);

// ---- Teams and group challenges ----

/** A private group of the leaderboard, for a group challenge: its id, name and size. */
interface GroupRef {
  id: string;
  name: string;
  members: number;
}

const teamName = (team: 'a' | 'b') => `${TEAM_ICON[team]} ${t(team === 'a' ? 'duel.teamBlue' : 'duel.teamOrange')}`;
const memberName = (m: TeamMember) => (m.me ? t('duel.you') : nickname(m.name));
const playedCount = (d: DuelInfo) => (d.teams ? [...d.teams.a, ...d.teams.b].filter((m) => m.done).length : 0);

/** The team match from this device's team: 1 if it won, -1 if it lost, 0 for a draw (one game). */
function teamOutcome(d: DuelInfo): { mine: DuelScore; theirs: DuelScore; v: number } | null {
  if (!d.teams || !d.role) return null;
  const mine = teamScore(d.teams[d.role], d.games[0]);
  const theirs = teamScore(d.teams[d.role === 'a' ? 'b' : 'a'], d.games[0]);
  return { mine, theirs, v: compareScores(mine, theirs) };
}

/**
 * A team match: a game first (or "surprise me"), then the size of the teams, then the level. In a group, teams can
 * be as small as one person each, and never larger than half the group.
 */
function pickTeamGame(setup: { group?: GroupRef; home: () => void }, back: () => void) {
  const games = onlineGames();
  const choose = (ex: Exercise) => pickSeats(ex, setup, () => pickTeamGame(setup, back));
  render(
    page(
      setup.group ? t('duel.groupNew') : t('duel.team'),
      back,
      h('p', { class: 'muted small' }, setup.group ? t('duel.groupHow', { group: setup.group.name, h: DUEL_HOURS }) : t('duel.teamHow', { h: DUEL_HOURS })),
      h('button', { class: 'btn primary', onClick: () => choose(games[Math.floor(secureRandom() * games.length)]) }, `🎲 ${t('duel.surprise')}`),
      h(
        'div',
        { class: 'ex-grid' },
        ...games.map((ex) => h('button', { class: 'ex-card', onClick: () => choose(ex) }, h('span', { class: 'ex-icon' }, ex.icon), h('b', {}, t(ex.name)))),
      ),
    ),
  );
}

function pickSeats(ex: Exercise, setup: { group?: GroupRef; home: () => void }, back: () => void) {
  const min = setup.group ? 1 : 2;
  const max = setup.group ? Math.max(1, Math.min(MAX_SEATS, Math.floor(setup.group.members / 2))) : MAX_SEATS;
  const sizes = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  render(
    page(
      t('duel.teamSize'),
      back,
      h(
        'section',
        { class: 'card' },
        h('p', {}, `${ex.icon} ${t(ex.name)}`),
        h('p', { class: 'muted small' }, t('duel.teamSizeSub')),
        h(
          'div',
          { class: 'duel-levels' },
          ...sizes.map((n) =>
            h(
              'button',
              { class: `btn ${n === Math.min(2, max) ? 'primary' : ''}`, onClick: () => pickLevel('online', 'team', [ex], back, { seats: n, home: setup.home, ...(setup.group ? { group: setup.group.id } : {}) }) },
              h('b', {}, t('duel.teamVs', { n })),
            ),
          ),
        ),
      ),
    ),
  );
}

/** After playing first for team 🔵: the link goes to everyone, each picks a team. A group challenge is already in the group. */
function showTeamSent(team: TeamSetup, games: DuelGame[], code: string, mine: DuelScore[] | null, back: () => void) {
  const status = h('p', { class: 'muted small', role: 'status' });
  const share = async () => {
    if ((await shareText(teamInviteText(team.seats, games, code))) === 'copied') status.textContent = t('settings.linkCopied');
  };
  sfx.fanfare();
  render(
    page(
      t('duel.teamVs', { n: team.seats }),
      back,
      h(
        'section',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, team.group ? '👥' : '📨'),
        h('h2', {}, t('duel.sentTitle')),
        mine ? h('div', { class: 'duel-mine' }, ...games.map((g, i) => h('p', {}, `${exOf(g)?.icon ?? ''} ${mine[i] ? scoreText(mine[i]) : ''}`))) : null,
        h('p', {}, team.group ? t('duel.groupSent', { h: DUEL_HOURS }) : t('duel.teamSent', { h: DUEL_HOURS })),
        // A group challenge is already on the group's page; its link only opens it for the group's members.
        h('button', { class: `btn ${team.group ? '' : 'big primary'}`, onClick: share }, `📤 ${t('duel.shareLink')}`),
        status,
        team.group ? null : h('p', { class: 'duel-link' }, duelLink(code)),
        h('button', { class: 'btn', onClick: back }, t('common.menu')),
      ),
    ),
  );
}

/** The two teams as they stand: who sits where and who has played (never anyone's result before the end). */
function teamColumns(d: DuelInfo, pick: ((team: 'a' | 'b') => HTMLElement | null) | null = null): HTMLElement {
  const column = (team: 'a' | 'b') => {
    const members = d.teams?.[team] ?? [];
    const free = Math.max(0, (d.seats ?? 0) - members.length);
    return h(
      'div',
      { class: `duel-team team-${team}` },
      h('b', {}, teamName(team)),
      h(
        'ul',
        { class: 'duel-team-list' },
        ...members.map((m) => h('li', {}, `${m.done ? '✓' : '⏳'} ${memberName(m)}`)),
        ...Array.from({ length: free }, () => h('li', { class: 'muted' }, `○ ${t('duel.teamFree')}`)),
      ),
      pick ? pick(team) : null,
    );
  };
  return h('div', { class: 'duel-teams' }, column('a'), column('b'));
}

/** A team match's link (or a group challenge opened from its group): the teams, the rules, and a seat to take. */
function showTeamLink(info: DuelInfo, next: () => void) {
  if (info.role) return info.status === 'done' ? showTeamReveal(info, next) : showTeamStatus(info, next);
  if (info.status === 'done') return message(t('duel.teamOver'), next, rematchButton(info, next));
  if (info.status === 'expired') return message(t('duel.expiredLink'), next, rematchButton(info, next));
  if (info.lang && info.lang !== duelLang()) {
    const lang = isLang(info.lang) ? LANGS[info.lang].name : info.lang;
    return message(t('duel.otherLang', { lang }), next);
  }
  const box = h('div', { class: 'turnstile-box' });
  const error = errorLine();
  const buttons: HTMLButtonElement[] = [];
  const join = async (team: 'a' | 'b') => {
    buttons.forEach((b) => (b.disabled = true));
    error.textContent = '';
    let seed: string;
    try {
      seed = (await asDueler(box, () => startDuel(info.code, team))).seed;
    } catch (e) {
      error.textContent = duelErrorText(e);
      // Too late, or that team filled up meanwhile: the other team may still have a seat.
      buttons.forEach((b) => (b.disabled = e instanceof BoardError && e.code === 'expired'));
      return;
    }
    const { scores, complete } = await playGames(info.games, seed, t('duel.teamTurn', { team: teamName(team) }), [], true);
    let after: DuelInfo;
    try {
      after = await finishDuel(info.code, complete ? scores : givenUp(info.games, scores));
    } catch (e) {
      return complete ? showFailure(e, next) : showDuels(next);
    }
    if (after.status === 'done') showTeamReveal(after, next);
    else showTeamStatus(after, next);
  };
  const seatButton = (team: 'a' | 'b') => {
    if ((info.teams?.[team].length ?? 0) >= (info.seats ?? 0)) return h('small', { class: 'muted' }, t('duel.teamFullShort'));
    const b = h('button', { class: `btn ${team === 'a' ? 'primary' : ''}`, onClick: () => void join(team) }, t('duel.joinTeam', { team: TEAM_ICON[team] }));
    buttons.push(b);
    return b;
  };
  render(
    page(
      t('duel.teamVs', { n: info.seats ?? 0 }),
      next,
      h(
        'section',
        { class: 'card intro duel-welcome' },
        h('div', { class: 'intro-icon' }, icons(info.games)),
        h('h2', {}, info.group ? t('duel.groupInvite', { name: nickname(info.a) }) : t('duel.teamInvite', { name: nickname(info.a) })),
        h('p', { class: 'duel-games-line' }, names(info.games)),
        h('p', { class: 'muted small' }, `⏳ ${t('duel.endsIn', { time: timeLeft(info.expires) })}`),
        teamColumns(info, seatButton),
        box,
        error,
        h(
          'ol',
          { class: 'how-steps' },
          h('li', {}, t('duel.teamRules')),
          ...rules(info.games).map((r) => h('li', {}, r)),
          h('li', {}, t('duel.teamRevealRule')),
        ),
        h('button', { class: 'btn ghost', onClick: next }, t('duel.decline')),
      ),
    ),
  );
}

/** A team match still being played: who has played on each team, and the link to send to whoever is missing. */
function showTeamStatus(d: DuelInfo, back: () => void) {
  const status = h('p', { class: 'muted small', role: 'status' });
  const share = async () => {
    if ((await shareText(teamInviteText(d.seats ?? 0, d.games, d.code))) === 'copied') status.textContent = t('settings.linkCopied');
  };
  const mine = d.role ? d.teams?.[d.role].find((m) => m.me)?.results : undefined;
  render(
    page(
      t('duel.teamVs', { n: d.seats ?? 0 }),
      back,
      h(
        'section',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, icons(d.games)),
        h('h2', {}, names(d.games)),
        mine ? h('div', { class: 'duel-mine' }, ...d.games.map((g, i) => h('p', {}, `${exOf(g)?.icon ?? ''} ${mine[i] ? scoreText(mine[i]) : ''}`))) : null,
        teamColumns(d),
        h('p', { class: 'muted small' }, d.status === 'expired' ? t('duel.expired') : t('duel.teamWaiting', { n: playedCount(d), total: 2 * (d.seats ?? 0), time: timeLeft(d.expires) })),
        d.status === 'waiting' ? h('button', { class: 'btn primary', onClick: share }, `📤 ${t('duel.shareLink')}`) : null,
        status,
        h('button', { class: 'btn', onClick: back }, t('duel.title')),
      ),
    ),
  );
}

/** A team match in a list: game, size, group or link, and where it stands from this device's team. */
function teamRow(d: DuelInfo, back: () => void, inGroup = false): HTMLElement {
  const local = store.data.duels.find((x) => x.code === d.code);
  const outcome = teamOutcome(d);
  let sub: string;
  let cls = '';
  let open: () => void;
  if (d.status === 'done' && outcome) {
    if (local && !local.seen) {
      sub = `🎁 ${t('duel.reveal')}`;
      cls = 'featured';
    } else sub = outcome.v > 0 ? t('duel.teamWon') : outcome.v < 0 ? t('duel.teamLost') : t('duel.teamDraw');
    open = () => showTeamReveal(d, back);
  } else if (d.status === 'waiting' && !d.role) {
    // A group challenge this member has not played yet: open seats to take.
    sub = `⚔️ ${t('duel.teamOpenSeats', { time: timeLeft(d.expires) })}`;
    cls = 'featured';
    open = () => showTeamLink(d, back);
  } else if (d.status === 'waiting') {
    sub = linkUnopened(d) ? t('duel.linkUnopened', { time: timeLeft(d.expires) }) : t('duel.teamWaiting', { n: playedCount(d), total: 2 * (d.seats ?? 0), time: timeLeft(d.expires) });
    open = () => showTeamStatus(d, back);
  } else if (d.status === 'done') {
    sub = t('duel.teamOver');
    open = () => showTeamStatus(d, back);
  } else {
    sub = t('duel.expired');
    open = () => showTeamStatus(d, back);
  }
  const where = d.group && !inGroup ? ` · ${t('duel.groupTag')}` : '';
  const row = h(
    'button',
    { class: `menu-card ${cls}`, onClick: open },
    h('span', { class: 'menu-icon' }, icons(d.games)),
    h('span', { class: 'menu-text' }, h('b', {}, `${t('duel.teamVs', { n: d.seats ?? 0 })} · ${names(d.games)}${where}`), h('small', {}, sub)),
    h('span', { class: 'chev' }, '›'),
  );
  return linkUnopened(d) ? withSend(row, () => teamInviteText(d.seats ?? 0, d.games, d.code)) : row;
}

/**
 * The end of a team match. The results come out one person at a time, alternating between the teams, while each
 * team's total grows; the winning team shows at the end. Every line is a real result (no fake near misses).
 */
function showTeamReveal(d: DuelInfo, back: () => void) {
  const outcome = teamOutcome(d);
  if (!d.teams || !d.role || !outcome) return showTeamStatus(d, back);
  markSeen(d.code);
  const me = d.role;
  const other = me === 'a' ? 'b' : 'a';
  const game = d.games[0];
  const ex = exOf(game);
  const totals = { a: h('b', {}, '0'), b: h('b', {}, '0') };
  const lists = { a: h('ul', { class: 'duel-team-list' }), b: h('ul', { class: 'duel-team-list' }) };
  const stage = h(
    'div',
    { class: 'duel-teams' },
    ...(['a', 'b'] as const).map((team) => h('div', { class: `duel-team team-${team}` }, h('b', {}, teamName(team)), lists[team], h('p', { class: 'duel-team-total' }, '✓ ', totals[team]))),
  );
  const end = h('div', { class: 'duel-end' });
  let skipped = false;
  const skip = h('button', { class: 'btn ghost', onClick: () => (skipped = true) }, t('duel.skip'));
  const card = h(
    'section',
    { class: 'card result' },
    h('div', { class: 'duel-round-title' }, `${ex?.icon ?? ''} ${ex ? t(ex.name) : game.ex} · ${t('duel.teamVs', { n: d.seats ?? 0 })}`),
    stage,
    skip,
    end,
  );
  render(page(t('duel.teamVs', { n: d.seats ?? 0 }), back, card));
  const wait = (ms: number) => (skipped ? Promise.resolve() : new Promise<void>((r) => setTimeout(r, ms)));

  void (async () => {
    const shown = { a: [] as TeamMember[], b: [] as TeamMember[] };
    const longest = Math.max(d.teams!.a.length, d.teams!.b.length, d.seats ?? 0);
    for (let k = 0; k < longest; k++) {
      for (const team of ['a', 'b'] as const) {
        const m = d.teams![team][k];
        if (!m && k >= (d.seats ?? 0)) continue;
        const s = m?.results?.[0];
        lists[team].append(h('li', { class: m?.me ? 'me' : '' }, m ? `${memberName(m)} · ${s ? scoreText(s) : t('duel.teamNotPlayed')}` : `○ ${t('duel.teamEmpty')}`));
        if (m) shown[team].push(m);
        totals[team].textContent = String(teamScore(shown[team], game).ok);
        if (!skipped) sfx.tick();
        await wait(700);
      }
    }
    skip.remove();
    const v = outcome.v;
    const notes: string[] = [];
    // A loss that informs rather than judges: how many right answers the team was short of.
    if (v < 0 && outcome.theirs.ok > outcome.mine.ok && outcome.mine.m !== 'lock') notes.push(t('duel.teamMissed', { n: outcome.theirs.ok - outcome.mine.ok }));
    else if (v !== 0 && outcome.theirs.ok === outcome.mine.ok) notes.push(t('duel.timeDecided'));
    const note = levelNote(d.games);
    if (note) notes.push(note);
    const all = [...d.teams!.a, ...d.teams!.b].map((m) => m.results?.[0]).filter((s): s is DuelScore => !!s);
    if (verified(all)) notes.push(`🛡️ ${t('duel.verified')}`);
    const status = h('p', { class: 'muted small', role: 'status' });
    const again = rematchOf(d);
    end.append(
      h('h2', {}, v > 0 ? t('duel.teamYouWin') : v < 0 ? t('duel.teamWinner', { team: teamName(other) }) : t('duel.teamDrawFinal')),
      h('p', { class: 'daily-squares big' }, square(v)),
      ...notes.map((n) => h('p', { class: 'muted small' }, n)),
      ...newBadges(),
      h('p', { class: 'muted small' }, t('duel.teamNote')),
      h(
        'div',
        { class: 'row' },
        again ? h('button', { class: 'btn primary', onClick: () => again(back) }, `🔁 ${t('duel.rematch')}`) : null,
        h(
          'button',
          {
            class: 'btn',
            onClick: async () => {
              const text = teamResultText(d.seats ?? 0, d.games, v);
              const how = await shareText(text);
              if (how === 'copied') status.textContent = t('settings.linkCopied');
              if (how === 'failed') status.replaceChildren(h('span', { class: 'duel-link duel-share-text' }, text));
            },
          },
          `📤 ${t('duel.share')}`,
        ),
        h('button', { class: 'btn', onClick: back }, t('common.menu')),
      ),
      status,
    );
    if (v > 0) {
      sfx.fanfare();
      burstConfetti(card);
    }
  })();
}

/**
 * The group challenges of a private group, for its page in Groups: the ones open to take a seat in, those still
 * being played and those just over, and a button to post a new one. Not shown where online duels are not available.
 */
export function groupChallengesBox(group: GroupRef, back: () => void): HTMLElement | null {
  if (!onlineDuelsAvailable()) return null;
  const list = h('div', { class: 'duel-list' }, h('p', { class: 'muted small' }, '…'));
  groupChallenges(group.id)
    .then((items) => {
      list.replaceChildren(...(items.length ? items.map((d) => teamRow(d, back, true)) : [h('p', { class: 'muted small' }, t('duel.groupNone'))]));
    })
    .catch((e: unknown) => list.replaceChildren(h('p', { class: 'small board-error' }, duelErrorText(e))));
  return h(
    'details',
    { class: 'group-challenges', open: true },
    h('summary', {}, `⚔️ ${t('duel.groupTitle')}`),
    list,
    h('button', { class: 'btn small-btn', onClick: () => pickTeamGame({ group, home: back }, back) }, `➕ ${t('duel.groupNew')}`),
  );
}
