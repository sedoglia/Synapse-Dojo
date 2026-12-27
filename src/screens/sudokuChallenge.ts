/**
 * The Sudoku challenges (docs/progetto-sudoku.md §8): the same grid for two people, never at the same time. A duel
 * with a friend through a link, an open challenge on the board of one's belt (answered by a ghost, someone's real
 * play on the same grid, if nobody takes it in 24 hours), the duel of the day on the daily sudoku, and two people on
 * the same phone. Who wins: solved, then time with penalties said before playing (+20 s a mistake, +60 s a hint).
 * Both get the same XP; the reveal replays both grids filling up in the real order, faster or slower as each played,
 * so the winner shows at the last cell (docs/basi-scientifiche.md §2.12).
 */
import { h, todayKey } from '../dom';
import { sfx, haptic } from '../audio';
import { store } from '../storage';
import { t } from '../i18n';
import { APP_NAME } from '../config';
import { homeTile, page, render } from '../ui';
import { clock } from '../daily';
import { XP, addXp, checkBadges } from '../rewards';
import { countSolved, countSudoku, nickname, boardErrorText, syncBoard } from '../board';
import { DUEL_HOURS, asDueler, duelLink, hideDuel, markSeen, shareText, type DuelInfo } from '../duel';
import { geometry, parse } from '../sudoku/grid';
import { chHub, chRow, waitingBox, withSide } from './challengeParts';
import { boardOffer, linkUnopened, withSend } from './linkSent';
import { newSudoku, type SudokuGameSave, type SudokuSave } from '../sudoku/save';
import { BELT_LIST, dealChallenge, dealFromBank, type Deal } from '../sudoku/bank';
import { LIGHTNING } from '../sudoku/deal';
import {
  BoardError,
  challengeUntil,
  createChallenge,
  SUDOKU_BOARD,
  currentChallenge,
  dropChallenge,
  finishChallenge,
  levelLabel,
  myChallenges,
  onlineAvailable,
  openChallenges,
  penalisedMs,
  previewChallenge,
  scoreOf,
  takeChallenge,
  type SudokuScore,
} from '../sudoku/online';
import { gridView, playSudoku, type SudokuResult } from './sudokuGame';
import { burstConfetti } from './play';

const sd = (): SudokuSave => (store.data.sudoku ??= newSudoku());

/** The same aids for both players, said before playing: mistakes shown at once (each costs 20 s), all candidates. */
const CHALLENGE_AIDS = { instantErrors: true, autoNotes: true, fillNotes: true, check: false, hints: 99 };

const errorText = (e: unknown) => boardErrorText(e);

function blankGame(deal: Deal, level: number): SudokuGameSave {
  const cells = deal.puzzle.length;
  return {
    kind: 'challenge',
    belt: level === LIGHTNING ? 0 : level,
    puzzle: deal.puzzle,
    solution: deal.solution,
    ref: deal.ref,
    values: deal.puzzle,
    notes: new Array(cells).fill(0),
    elim: [],
    manual: false,
    errors: 0,
    hints: 0,
    filled: false,
    secs: 0,
    ms: 0,
    seq: [],
  };
}

/** XP of a challenge grid: the same for whoever wins or loses, as a grid of that belt. */
function rewardGrid(game: SudokuGameSave, r: SudokuResult): number {
  const gained = addXp(XP.exercise + 5 * game.belt).gained;
  store.addRun({ ex: 'sudoku', date: todayKey(), score: Math.max(10, 100 - r.hints * 10 - Math.min(5, r.errors) * 5), detail: `⚔️ ${clock(r.secs)}` });
  store.bump('sudokuSolved');
  store.bump('sudokuDuels');
  checkBadges();
  // Like every other saved result: the anonymous "someone trained" signal and the leaderboard summary.
  syncBoard();
  return gained;
}

// ---------- the challenges' hub ----------

export function showChallenges(back: () => void) {
  const self = () => showChallenges(back);
  const title = `🔢 ${t('home.chSudoku')}`;
  const couchTile = () => homeTile('🛋️', t('duel.with.couch'), t('duel.with.couchSub'), () => pickLevel('couch', self));
  if (!onlineAvailable()) {
    return render(
      page(t('sudoku.ch.title'), back, chHub('sudoku', title, t('sudoku.ch.rules'), [], h('section', { class: 'home-box' }, h('p', { class: 'home-lead' }, t('sudoku.ch.offline')), h('div', { class: 'home-tiles' }, couchTile())))),
    );
  }
  const list = h('div', { class: 'ch-rows' }, h('p', { class: 'home-lead' }, '…'));
  const you = waitingBox();
  const going = currentChallenge();
  const board = openChallenges().catch(() => []);
  const mine = myChallenges().catch(() => [] as DuelInfo[]);
  // The challenge being played is on this device: on top at once, before the server answers.
  const goingRow = () => (going ? [withSide(chRow('▶️', t('sudoku.ch.resume'), levelLabel(going.level), () => resumeDuel(self), t('sudoku.resume')), '🗑️', t('sudoku.discard'), () => giveUp(self))] : []);
  you.fill(goingRow(), true);
  render(
    page(
      t('sudoku.ch.title'),
      back,
      chHub(
        'sudoku',
        title,
        t('sudoku.ch.rules'),
        [board, mine],
        you.box,
        h(
          'section',
          { class: 'home-box ch-new' },
          h('h2', {}, t('duel.new')),
          h('p', { class: 'home-lead' }, t('sudoku.ch.openSub')),
          h('button', { class: 'btn home-train ch-launch', onClick: () => pickLevel('open', self) }, `⚔️ ${t('duel.challenge')}`),
          h(
            'div',
            { class: 'home-tiles' },
            homeTile('🔗', t('duel.with.friend'), t('duel.with.friendSub', { h: DUEL_HOURS }), () => pickLevel('duel', self)),
            couchTile(),
            homeTile('🏟️', t('sudoku.lg.arena'), t('home.board'), () => void import('./sudokuBoards').then((m) => m.showBoards(self, 'arena'))),
          ),
        ),
        h('section', { class: 'home-box' }, h('h2', {}, t('sudoku.ch.mine')), list),
      ),
    ),
  );
  void Promise.all([board, mine]).then(([open, all]) => {
    // One this player never played has nothing to show: the one being played is at the top of the page.
    const played = (d: DuelInfo) => d.status === 'waiting' || d.status === 'done' || !!d.results[d.role === 'b' ? 'b' : 'a'];
    const local = (d: DuelInfo) => store.data.duels.find((x) => x.code === d.code);
    const shown = all.filter((d) => played(d) && !local(d)?.hidden);
    const toReveal = shown.filter((d) => d.status === 'done' && local(d)?.seen === false);
    const waiting = shown.filter((d) => d.status === 'waiting');
    const over = shown.filter((d) => d.status !== 'waiting' && !toReveal.includes(d)).slice(0, 12);
    you.fill(
      [
        ...goingRow(),
        ...toReveal.map((d) => challengeRow(d, self)),
        ...open.slice(0, SUDOKU_BOARD).map((c) =>
          chRow(
            c.games[0].level === LIGHTNING ? '⚡' : BELT_LIST[c.games[0].level].emoji,
            nickname(c.a),
            `${levelName(c.games[0].level)} · ${t('sudoku.ch.endsIn', { time: timeLeft(c.expires) })}`,
            () => void acceptLink(c.code, self),
            t('duel.accept'),
          ),
        ),
      ],
      !!going || toReveal.length > 0,
    );
    const rows = waiting.map((d) => challengeRow(d, self));
    if (!waiting.length && !over.length) rows.push(h('p', { class: 'home-lead' }, t('sudoku.ch.none')));
    if (over.length)
      rows.push(
        h(
          'details',
          { class: 'duel-over' },
          h('summary', {}, h('b', {}, t('duel.secOver', { n: over.length }))),
          h('div', { class: 'ch-rows' }, ...over.map((d) => withSide(challengeRow(d, self), '✕', t('duel.hide'), () => (hideDuel(d.code), self())))),
        ),
      );
    list.replaceChildren(...rows);
  });
}

/** A level's name without its emoji, where that is the line's icon already. */
const levelName = (level: number) => levelLabel(level).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');

function menu(icon: string, title: string, sub: string, onClick: () => void, cls = '') {
  return h(
    'button',
    { class: `menu-card ${cls}`, onClick },
    h('span', { class: 'menu-icon' }, icon),
    h('span', { class: 'menu-text' }, h('b', {}, title), sub ? h('small', {}, sub) : null),
    h('span', { class: 'chev' }, '›'),
  );
}

function timeLeft(until: number): string {
  const mins = Math.max(0, Math.round((until - Date.now()) / 60_000));
  return mins >= 60 ? t('sudoku.ch.hours', { n: Math.round(mins / 60) }) : t('sudoku.ch.minutes', { n: mins });
}

/** One of this player's challenges: the grid's belt, with whom, and where it stands; one tapped opens its page. */
function challengeRow(d: DuelInfo, back: () => void): HTMLElement {
  const me = d.role === 'b' ? 'b' : 'a';
  const other = me === 'a' ? d.b : d.a;
  const name = other === null ? '' : d.ghost ? t('duel.ghostName', { name: nickname(other) }) : nickname(other);
  const level = d.games[0].level;
  const icon = level === LIGHTNING ? '⚡' : BELT_LIST[level].emoji;
  const line = (sub: string, open: (() => void) | null) => chRow(icon, levelName(level), name ? `${name} · ${sub}` : sub, open);
  if (d.status === 'done') {
    const open = () => showSudokuReveal(d, back);
    if (store.data.duels.find((x) => x.code === d.code)?.seen === false) return chRow('🎁', name, `${levelName(level)} · ${t('duel.reveal')}`, open, t('duel.see'));
    const v = outcome(scoreOf(d, me), scoreOf(d, me === 'a' ? 'b' : 'a'));
    return line(v > 0 ? t('sudoku.ch.won') : v < 0 ? t('sudoku.ch.lost') : t('sudoku.ch.draw'), open);
  }
  if (d.status === 'waiting' && me === 'a') {
    const unsent = linkUnopened(d);
    const sub = d.b === null ? t(unsent ? 'duel.linkUnopened' : 'sudoku.ch.waiting', { time: timeLeft(d.expires) }) : t('sudoku.ch.playing');
    const row = line(sub, () => (d.kind === 'open' ? showPosted(back, undefined, 0, d.ghostReady !== false) : showSent(d.code, level, back)));
    return unsent ? withSend(row, () => shareInvite(d.code, level)) : row;
  }
  return line(d.status === 'waiting' ? t('sudoku.ch.playing') : t('sudoku.ch.expired'), null);
}

/** Who did better: solved, then the time with penalties (the same rule as the server's). */
export function outcome(a: SudokuScore | null, b: SudokuScore | null): number {
  const ok = (s: SudokuScore | null) => (s?.ok ? 1 : 0);
  if (ok(a) !== ok(b)) return ok(a) - ok(b);
  if (!ok(a)) return 0;
  return Math.sign(b!.ms - a!.ms);
}

// ---------- picking a level and playing ----------

/** Straight to posting an open challenge, from the Home. */
export const postOpen = (back: () => void) => pickLevel('open', back);

function pickLevel(kind: 'duel' | 'open' | 'couch', back: () => void) {
  const s = sd();
  const own = Math.max(1, s.belt);
  const levels = [LIGHTNING, ...BELT_LIST.filter((b) => b.id >= 1 && (kind !== 'open' || Math.abs(b.id - own) <= 1)).map((b) => b.id)];
  render(
    page(
      kind === 'couch' ? t('sudoku.ch.couch') : kind === 'open' ? t('sudoku.ch.open') : t('sudoku.ch.friend'),
      back,
      h('section', { class: 'card intro' }, h('p', {}, t('sudoku.ch.pickLevel'))),
      ...levels.map((l) =>
        menu(
          l === LIGHTNING ? '⚡' : BELT_LIST[l].emoji,
          levelLabel(l),
          l === LIGHTNING ? t('sudoku.ch.lightningSub') : l > s.belt ? `9×9 · ${t('sudoku.harder')}` : '9×9',
          () => (kind === 'couch' ? void couch(l, back) : void startOwn(kind, l, back)),
          l === own ? 'featured' : '',
        ),
      ),
    ),
  );
}

/** One challenge is kept at a time, and a started one cannot be taken again: another one is confirmed first. */
const okToReplace = () => !currentChallenge() || confirm(t('sudoku.replaceConfirm'));

/** The challenger posts a duel or an open challenge and plays it at once. */
async function startOwn(kind: 'duel' | 'open', level: number, back: () => void, rematch = false) {
  if (!okToReplace()) return;
  const box = h('div', { class: 'turnstile-box' });
  const error = h('p', { class: 'error small', role: 'alert' });
  render(page(t('sudoku.ch.title'), back, h('section', { class: 'card' }, h('p', { class: 'muted' }, t('sudoku.ch.preparing')), box, error)));
  let made: { code: string; seed: string };
  try {
    made = await asDueler(box, () => createChallenge(kind, level, rematch));
  } catch (e) {
    error.textContent = errorText(e);
    return;
  }
  const deal = await dealChallenge(level, made.seed);
  playDuel(made.code, level, blankGame(deal, level), back, kind);
}

/** Gives up the challenge being played, after asking; someone waiting for this answer gets it at once. */
function giveUp(back: () => void) {
  const d = sd().duel;
  if (!d) return back();
  if (!confirm(t('sudoku.discardConfirm'))) return;
  if (store.data.duels.find((x) => x.code === d.code)?.role === 'b') finishChallenge(d.code, null).catch(() => {});
  dropChallenge();
  back();
}

function resumeDuel(back: () => void) {
  const d = currentChallenge();
  if (!d) return back();
  const g = d.game;
  if (g.values === g.solution) {
    // Solved but never sent (no network, or the app closed right after the last digit): only the sending is left.
    const r = { secs: g.secs, hints: g.hints, errors: g.errors, filled: g.filled, ms: g.ms ?? g.secs * 1000, grid: g.values, seq: g.seq ?? [] };
    return void sendResult(d.code, d.level, g, r, back, null);
  }
  playDuel(d.code, d.level, d.game, back, null, d.until);
}

/** Plays a challenge's grid (kept in the save, so leaving and coming back finds it), then sends the result. */
function playDuel(code: string, level: number, game: SudokuGameSave, back: () => void, posted: 'duel' | 'open' | 'answer' | null, until = challengeUntil()) {
  const s = sd();
  s.duel = { code, level, game, until };
  store.save();
  countSudoku('started');
  playSudoku(game, {
    title: t('sudoku.ch.title'),
    note: `${levelLabel(level)} · ${t('sudoku.ch.penaltyNote')}`,
    aids: CHALLENGE_AIDS,
    penalties: true,
    onQuit: () => {
      // Leaving keeps the grid, if begun: the challenge waits in the Dojo until its time runs out.
      currentChallenge();
      back();
    },
    onDone: (r) => void sendResult(code, level, game, r, back, posted),
  });
}

async function sendResult(code: string, level: number, game: SudokuGameSave, r: SudokuResult, back: () => void, posted: 'duel' | 'open' | 'answer' | null) {
  const s = sd();
  // Paid and counted once, however many times the result has to be sent.
  let gained = s.duel?.gained;
  if (gained === undefined) {
    gained = rewardGrid(game, r);
    countSolved('m_challenge');
    if (s.duel) s.duel.gained = gained;
    store.save();
  }
  render(page(t('sudoku.ch.title'), back, h('section', { class: 'card' }, h('p', { class: 'muted' }, t('sudoku.ch.sending')))));
  let info: DuelInfo;
  try {
    info = await finishChallenge(code, r);
  } catch (e) {
    // Over for good (too late, deleted, or started with an identity no longer here): sending again can't help.
    if (e instanceof BoardError && ['expired', 'not_found', 'not_player', 'unknown_identity'].includes(e.code)) {
      s.duel = null;
      store.save();
      return render(page(t('sudoku.ch.title'), back, h('section', { class: 'card' }, h('p', { class: 'error' }, e.code === 'expired' ? errorText(e) : t('duel.gone')))));
    }
    return render(
      page(
        t('sudoku.ch.title'),
        back,
        h(
          'section',
          { class: 'card' },
          h('p', { class: 'error' }, errorText(e)),
          h('button', { class: 'btn primary', onClick: () => void sendResult(code, level, game, r, back, posted) }, t('sudoku.ch.retry')),
        ),
      ),
    );
  }
  s.duel = null;
  // The grid stays known here for the reveal (the server never sends the seed back).
  s.chPuzzles = Object.fromEntries([...Object.entries(s.chPuzzles), [code, game.puzzle]].slice(-30));
  store.save();
  if (info.status === 'done') return showSudokuReveal(info, back, gained);
  if (info.kind === 'open' || posted === 'open') return showPosted(back, r, gained);
  showSent(code, level, back, r, gained);
}

function shareInvite(code: string, level: number) {
  return `⚔️ ${APP_NAME} · ${t('sudoku.ch.shareTitle')}\n${levelLabel(level)}\n${t('sudoku.ch.shareInvite')}\n${duelLink(code)}`;
}

/** After playing a duel: the link to send, and nothing about the time to beat. */
function showSent(code: string, level: number, back: () => void, r?: SudokuResult, gained = 0) {
  const status = h('p', { class: 'small muted', role: 'status' });
  const share = h('button', { class: 'btn primary big' }, `📤 ${t('sudoku.ch.send')}`);
  share.addEventListener('click', async () => {
    const res = await shareText(shareInvite(code, level));
    status.textContent = res === 'copied' ? t('share.copied') : '';
  });
  render(
    page(
      t('sudoku.ch.title'),
      back,
      h(
        'section',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, '📨'),
        h('h2', {}, t('sudoku.ch.sentTitle')),
        r ? h('p', { class: 'daily-line' }, timeLine(r)) : null,
        gained ? h('div', { class: 'xp-gain' }, h('span', { class: 'xp-chip' }, `+${gained} XP`)) : null,
        h('p', {}, t('sudoku.ch.sentText')),
        share,
        status,
        // Always visible, to copy by hand where the phone can neither share nor copy.
        h('p', { class: 'duel-link' }, duelLink(code)),
        boardOffer(code, () => showPosted(back, r, 0, false)),
        h('button', { class: 'btn', onClick: back }, t('sudoku.backHub')),
      ),
    ),
  );
  if (r) sfx.ok();
}

/** After playing an open challenge: on the board of the belt now, a ghost answers it if nobody does in time. */
function showPosted(back: () => void, r?: SudokuResult, gained = 0, ghost = true) {
  render(
    page(
      t('sudoku.ch.title'),
      back,
      h(
        'section',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, '📋'),
        h('h2', {}, t('sudoku.ch.postedTitle')),
        r ? h('p', { class: 'daily-line' }, timeLine(r)) : null,
        gained ? h('div', { class: 'xp-gain' }, h('span', { class: 'xp-chip' }, `+${gained} XP`)) : null,
        h('p', {}, t(ghost ? 'sudoku.ch.postedText' : 'duel.postedPlain')),
        h('button', { class: 'btn primary', onClick: back }, t('sudoku.backHub')),
      ),
    ),
  );
  if (r) sfx.ok();
}

const timeLine = (r: Pick<SudokuResult, 'ms' | 'errors' | 'hints'>) =>
  `⏱️ ${clock(Math.round(r.ms / 1000))} · ❌ ${r.errors} · 💡 ${r.hints} → ${clock(Math.round(penalisedMs(r) / 1000))}`;

// ---------- a link received ----------

/** Opens a Sudoku challenge's link (from showDuelLink, or the board). */
export async function showSudokuDuelLink(info: DuelInfo, next: () => void) {
  if (info.role) {
    if (info.status === 'done') return showSudokuReveal(info, next);
    return showChallenges(next);
  }
  if (info.status === 'expired') return message(t('duel.expiredLink'), next);
  if (info.b !== null) return message(t('duel.taken'), next);
  const level = info.games[0].level;
  const box = h('div', { class: 'turnstile-box' });
  const error = h('p', { class: 'error small', role: 'alert' });
  const accept = h('button', { class: 'btn big primary' }, `⚔️ ${t('duel.accept')}`);
  render(
    page(
      t('sudoku.ch.title'),
      next,
      h(
        'section',
        { class: 'card intro duel-welcome' },
        h('div', { class: 'intro-icon' }, '🔢'),
        h('h2', {}, t('sudoku.ch.invite', { name: nickname(info.a) })),
        h('p', { class: 'duel-games-line' }, levelLabel(level)),
        h('ol', { class: 'how-steps' }, h('li', {}, t('sudoku.ch.rules')), h('li', {}, t('sudoku.ch.penaltyNote')), h('li', {}, t('duel.revealRule'))),
        accept,
        box,
        error,
        h('button', { class: 'btn ghost', onClick: next }, t('duel.decline')),
      ),
    ),
  );
  accept.addEventListener('click', async () => {
    if (!okToReplace()) return;
    accept.disabled = true;
    try {
      const seed = await asDueler(box, () => takeChallenge(info.code));
      const deal = await dealChallenge(level, seed);
      playDuel(info.code, level, blankGame(deal, level), next, 'answer', challengeUntil(info.expires));
    } catch (e) {
      error.textContent = errorText(e);
      accept.disabled = e instanceof BoardError && (e.code === 'taken' || e.code === 'expired');
    }
  });
}

async function acceptLink(code: string, back: () => void) {
  try {
    await showSudokuDuelLink(await previewChallenge(code), back);
  } catch (e) {
    message(errorText(e), back);
  }
}

function message(text: string, back: () => void) {
  render(page(t('sudoku.ch.title'), back, h('section', { class: 'card' }, h('p', {}, text), h('button', { class: 'btn primary', onClick: back }, t('sudoku.backHub')))));
}

// ---------- the reveal ----------

interface Side {
  name: string;
  score: SudokuScore | null;
}

/** An online challenge, revealed to one of its two players. */
export function showSudokuReveal(d: DuelInfo, back: () => void, gained = 0) {
  const me = d.role === 'b' ? 'b' : 'a';
  const other = me === 'a' ? d.b : d.a;
  markSeen(d.code);
  const level = d.games[0].level;
  void dealPuzzleFor(d).then((puzzle) =>
    reveal({
      title: t('sudoku.ch.title'),
      puzzle,
      mine: { name: t('sudoku.ch.you'), score: scoreOf(d, me) },
      theirs: { name: other === null ? '…' : d.ghost ? t('duel.ghostName', { name: nickname(other) }) : nickname(other), score: scoreOf(d, me === 'a' ? 'b' : 'a') },
      back,
      gained,
      again: () => void startOwn('duel', level, back, true),
      level,
    }),
  );
}

/**
 * The grid of a finished challenge, for its reveal: the seed never comes back from the server, so the reveal draws
 * the shape of the grid (the cells filled in order), on the givens kept from the game played on this phone if any.
 */
async function dealPuzzleFor(d: DuelInfo): Promise<string | null> {
  const s = sd();
  if (s.duel?.code === d.code) return s.duel.game.puzzle;
  return s.chPuzzles[d.code] ?? null;
}

/**
 * Both grids fill up side by side in the order each player really filled them, each at the pace of its own time
 * with penalties: the faster one finishes first, so the result shows at the last cell, built only on what happened.
 */
export function reveal(o: { title: string; puzzle: string | null; mine: Side; theirs: Side; back: () => void; gained?: number; again?: (() => void) | null; level: number }) {
  const n = o.level === LIGHTNING ? 6 : 9;
  const g = geometry(n);
  const givens = o.puzzle ? parse(o.puzzle) : new Array(g.cells).fill(0);
  const sides = [o.mine, o.theirs].map((side) => {
    const view = gridView(g);
    const seq = side.score?.seq ?? [];
    const last = Math.max(1, ...seq.map((x) => x[1]));
    // Each side's moves stretched to end at its time with penalties.
    const total = side.score?.ok ? side.score.ms : Infinity;
    const times = seq.map((x) => (x[1] / last) * (Number.isFinite(total) ? total : last * 100));
    const clockEl = h('p', { class: 'sdk-rv-clock' }, '0:00');
    return { side, view, seq, times, total, clockEl, values: [...givens], shown: 0 };
  });
  const finite = sides.map((s) => s.total).filter(Number.isFinite);
  const slowest = Math.max(1, ...finite, ...sides.map((s) => s.times.at(-1) ?? 0));
  const DURATION = 7000;
  const scale = DURATION / slowest;

  const result = h('div', { class: 'sdk-rv-result', hidden: true });
  const skip = h('button', { class: 'btn ghost small-btn' }, t('sudoku.ch.skip'));
  render(
    page(
      o.title,
      o.back,
      h(
        'section',
        { class: 'card sdk-reveal' },
        h('h2', {}, `⚔️ ${levelLabel(o.level)}`),
        h(
          'div',
          { class: 'sdk-rv-grids' },
          ...sides.map((s) => h('div', { class: 'sdk-rv-side' }, h('b', {}, s.side.name), s.view.el, s.clockEl)),
        ),
        skip,
        result,
      ),
    ),
  );
  const paintAll = () => {
    for (const s of sides) s.view.paint({ values: s.values, givens: givens.map((v) => v > 0), notes: new Array(g.cells).fill(0) });
  };
  paintAll();
  const start = performance.now();
  let done = false;
  const finishReveal = () => {
    if (done) return;
    done = true;
    for (const s of sides) {
      s.clockEl.textContent = s.side.score?.ok ? clock(Math.round(s.total / 1000)) : t('sudoku.ch.notSolved');
    }
    paintFilled();
    showResult();
  };
  const paintFilled = () => {
    for (const s of sides) {
      // Every cell each player filled, also the ones Skip did not leave the time to show.
      s.shown = s.seq.length;
      for (let k = 0; k < s.shown; k++) {
        const cell = s.seq[k][0];
        s.view.cells[cell].classList.add('rv-fill');
      }
    }
  };
  const frame = () => {
    if (done || !skip.isConnected) return;
    const el = (performance.now() - start) / scale;
    let moving = false;
    for (const s of sides) {
      while (s.shown < s.seq.length && s.times[s.shown] <= el) {
        s.view.cells[s.seq[s.shown][0]].classList.add('rv-fill');
        s.shown++;
        if (s.shown % 6 === 0) haptic('tap');
      }
      if (s.shown < s.seq.length) moving = true;
      s.clockEl.textContent = s.shown >= s.seq.length && s.side.score?.ok ? `✓ ${clock(Math.round(s.total / 1000))}` : clock(Math.round(Math.min(el, s.total) / 1000));
    }
    if (!moving || el > slowest) return finishReveal();
    requestAnimationFrame(frame);
  };
  skip.addEventListener('click', finishReveal);
  requestAnimationFrame(frame);

  function showResult() {
    skip.hidden = true;
    const v = outcome(o.mine.score, o.theirs.score);
    const line = (s: Side) => {
      const sc = s.score;
      if (!sc?.ok) return `${s.name}: ${t('sudoku.ch.notSolved')}`;
      return `${s.name}: ${clock(Math.round(sc.ms / 1000))} (❌ ${sc.e ?? 0} · 💡 ${sc.h ?? 0})`;
    };
    result.replaceChildren(
      ...([
      h('div', { class: 'intro-icon' }, v > 0 ? '🏆' : v < 0 ? '🤝' : '⚖️'),
      h('h2', {}, v > 0 ? t('sudoku.ch.wonTitle') : v < 0 ? t('sudoku.ch.lostTitle', { name: o.theirs.name }) : t('sudoku.ch.drawTitle')),
      h('p', { class: 'small' }, line(o.mine)),
      h('p', { class: 'small' }, line(o.theirs)),
      h('p', { class: 'small muted' }, t('sudoku.ch.sameXp')),
      o.gained ? h('div', { class: 'xp-gain' }, h('span', { class: 'xp-chip' }, `+${o.gained} XP`)) : null,
      o.again ? h('button', { class: 'btn primary big', onClick: o.again }, `🔁 ${t('sudoku.ch.rematch')}`) : null,
      h('button', { class: 'btn', onClick: o.back }, t('sudoku.backHub')),
      ] as (HTMLElement | null)[]).filter((x): x is HTMLElement => x !== null),
    );
    result.hidden = false;
    if (v > 0) {
      sfx.fanfare();
      setTimeout(() => burstConfetti(result), 150);
    } else sfx.ok();
  }
}

// ---------- on the couch ----------

/** Two people, one phone: the same grid one after the other, then the reveal. Nothing goes online. */
async function couch(level: number, back: () => void) {
  // Nothing to agree on with another phone: a grid of the whole bank not seen yet, away from the very easiest ones.
  const deal = level === LIGHTNING ? await dealChallenge(level, `couch-${Date.now()}-${Math.random()}`) : await dealFromBank(level, 0.15 + Math.random() * 0.85);
  const results: SudokuResult[] = [];
  const turn = (k: number) => {
    const intro = h(
      'section',
      { class: 'card intro' },
      h('div', { class: 'intro-icon' }, k === 0 ? '1️⃣' : '2️⃣'),
      h('h2', {}, t('sudoku.ch.couchTurn', { n: k + 1 })),
      h('p', {}, k === 0 ? t('sudoku.ch.couchFirst') : t('sudoku.ch.couchSecond')),
      h('p', { class: 'small muted' }, t('sudoku.ch.penaltyNote')),
      h(
        'button',
        {
          class: 'btn primary big',
          onClick: () => {
            const game = blankGame(deal, level);
            if (k === 0) countSudoku('started');
            playSudoku(game, {
              title: t('sudoku.ch.couchTurn', { n: k + 1 }),
              note: levelLabel(level),
              aids: CHALLENGE_AIDS,
              penalties: true,
              onQuit: back,
              onDone: (r) => {
                results.push(r);
                if (k === 0) return turn(1);
                const score = (x: SudokuResult): SudokuScore => ({ m: 'solve', ok: 1, n: 1, ms: penalisedMs(x), marks: [1], e: x.errors, h: x.hints, seq: x.seq });
                const gained = rewardGrid(game, r);
                countSolved('m_couch');
                reveal({
                  title: t('sudoku.ch.couch'),
                  puzzle: deal.puzzle,
                  mine: { name: t('sudoku.ch.player', { n: 1 }), score: score(results[0]) },
                  theirs: { name: t('sudoku.ch.player', { n: 2 }), score: score(results[1]) },
                  back,
                  gained,
                  again: () => void couch(level, back),
                  level,
                });
              },
            });
          },
        },
        `▶ ${t('sudoku.ch.couchGo')}`,
      ),
    );
    render(page(t('sudoku.ch.couch'), back, intro));
  };
  turn(0);
}

// ---------- the duel of the day ----------

/** The daily sudoku's duel: this player against someone of the same belt who solved the same grid today. */
export function dailyDuel(puzzle: string, belt: number, mine: SudokuResult, rival: { name: number; ms: number; hints: number; errors: number; seq: number[][] }, back: () => void) {
  reveal({
    title: t('sudoku.ch.dailyDuel'),
    puzzle,
    mine: { name: t('sudoku.ch.you'), score: { m: 'solve', ok: 1, n: 1, ms: penalisedMs(mine), marks: [1], e: mine.errors, h: mine.hints, seq: mine.seq } },
    theirs: { name: nickname(rival.name), score: { m: 'solve', ok: 1, n: 1, ms: rival.ms, marks: [1], e: rival.errors, h: rival.hints, seq: rival.seq } },
    back,
    again: null,
    level: belt === 0 ? LIGHTNING : belt,
  });
}
