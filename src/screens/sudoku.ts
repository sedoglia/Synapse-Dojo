/**
 * The Synapse Sudoku Dojo: a section of its own, from the white belt (4×4 grids with every aid) to the dan (forcing chains).
 * Each belt teaches a family of techniques with a short lesson on a real grid, a guided try and practice grids, takes
 * one aid away and is earned with an exam (docs/progetto-sudoku.md).
 */
import { h, todayKey, secureRandom } from '../dom';
import { sfx } from '../audio';
import { store } from '../storage';
import { t } from '../i18n';
import { APP_NAME, SITE_URL } from '../config';
import { homeTile, page, render } from '../ui';
import { clock, dailyNumber } from '../daily';
import { XP, addXp, checkBadges } from '../rewards';
import { countSolved, countSudoku, syncBoard, type SudokuMetric } from '../board';
import { sudokuPath } from '../seoPages';
import { bit, digitsOf, geometry, parse, popcount } from '../sudoku/grid';
import { apply, makeState, nextStep, techBelt, type Step, type TechId } from '../sudoku/solver';
import { DAILY_DAYS, newSudoku, type GameKind, type SudokuGameSave, type SudokuSave } from '../sudoku/save';
import {
  BELT_LIST,
  EXAM_AFTER,
  aidsFor,
  cellsLeft,
  dealDaily,
  dealExam,
  dealFromBank,
  dealSmall,
  dealVariant,
  lessonBelt,
  lessonPuzzles,
  lessonTech,
  loadBelt,
  type Deal,
  type LessonId,
} from '../sudoku/bank';
import { lessonText } from '../sudoku/lessons';
import { loadLessons } from '../sudoku/lessonsLoad';
import { fillDigit, gridView, playSudoku, type SudokuResult } from './sudokuGame';
import { burstConfetti } from './play';
import { asDueler } from '../duel';
import { boardErrorText, nickname } from '../board';
import { WEEK_GOAL } from '../sudoku/league';
import { pushDenied, pushSupported, saveReminder, stopReminder } from '../push';
import { showSettings } from './settings';
import { festeToday, festeHomeChip, festeHungLine, festeSeason } from './sudokuFeste';
import { currentChallenge, hasIdentity, onlineAvailable, reportSolved, worth, sendBelts, fetchDaily, type DailyBoard } from '../sudoku/online';
import { bigDigitsToggle } from './look';

const sd = (): SudokuSave => (store.data.sudoku ??= newSudoku());
export const beltName = (b: number) => t(`sudoku.belt.${b}` as 'sudoku.belt.0');
/** A belt's name inside a sentence: lower case where the language writes it so ("la cintura verde"). */
const INLINE_LOWER = new Set(['en', 'it', 'es', 'pt', 'fr', 'id', 'vi']);
const beltInline = (b: number) => {
  const name = beltName(b);
  return INLINE_LOWER.has(store.data.settings.lang) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
};
const beltLabel = (b: number) => `${BELT_LIST[b].emoji} ${beltName(b)}`;

/** The daily sudoku's number: #1 on the day the Dojo opened. */
const FIRST_DAILY = dailyNumber('2026-12-19');
export const sudokuNumber = (date = todayKey()) => dailyNumber(date) - FIRST_DAILY + 1;

let exitTo: () => void = () => {};

/** Opens the Dojo; `onBack` leaves it. `start` jumps to the daily sudoku or to a lesson (from a link). */
export function showSudoku(onBack: () => void, start?: string, from?: 'push' | 'site') {
  exitTo = onBack;
  // The anonymous count of the Dojo (server/duelStats.ts): opened today, and from where when it came from outside.
  countSudoku('opened');
  if (from) countSudoku(from === 'push' ? 'from_push' : 'from_site');
  // The lessons of the language first (a small file, already there after the first visit): names and steps are read everywhere.
  void loadLessons(store.data.settings.lang).then(() => {
    if (start === 'daily') return showDailySudoku();
    if (start === 'resume') return resume();
    if (start === 'next') return nextAction().run();
    if (start && BELT_LIST.some((b) => b.lessons.includes(start as LessonId))) return void showLesson(start as LessonId, hub);
    hub();
  });
}

/**
 * The Dojo on the home screen: a card of its own, apart from the brain training, with the belt, how far it is and
 * the one thing to do now (the grid waiting, today's sudoku, or the next step of the path).
 */
export function sudokuHomeCard(onBack: () => void): HTMLElement {
  const s = store.data.sudoku;
  const open = (start?: string) => (e: Event) => {
    e.stopPropagation();
    showSudoku(onBack, start);
  };
  // The way into the Dojo says what it does, under its name.
  const head = () =>
    h(
      'button',
      { class: 'sdk-home-head', onClick: open() },
      h('span', { class: 'sdk-home-name' }, h('b', {}, t('sudoku.title')), h('small', {}, t('home.sdkOpen'))),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'),
    );
  if (!s || s.start === null) {
    return h(
      'section',
      { class: 'sdk-home', onClick: open() },
      head(),
      h('p', { class: 'sdk-home-line' }, t('sudoku.homeSub')),
      h('div', { class: 'sdk-home-actions' }, h('button', { class: 'btn sdk-home-main', onClick: open() }, t('home.sdkStart'))),
    );
  }
  const b = s.belt;
  const belt = BELT_LIST[b];
  const g = s.game && s.game.kind !== 'lesson' ? s.game : null;
  const daily = s.daily?.date === todayKey() ? s.daily : null;
  const doneLessons = belt.lessons.filter((l) => (s.lessons[l] ?? 0) >= 2).length;
  const progress =
    b < 7
      ? `${t('sudoku.progressLessons', { done: doneLessons, n: belt.lessons.length })} · ${t('sudoku.progressGrids', { done: Math.min(EXAM_AFTER, s.solved[b]), n: EXAM_AFTER })}`
      : t('sudoku.danLine', { n: s.solved[7] });
  const chip = festeHomeChip(s.dailyDays);
  const today = `${daily ? t('sudoku.dailyDone', { time: clock(daily.secs) }) : t('sudoku.dailyWaiting')}${chip ? ` · ${chip}` : ''}`;
  const main = g
    ? h('button', { class: 'btn sdk-home-main', onClick: open('resume') }, `${t('sudoku.resume')} · ${t('sudoku.resumeSub', { n: cellsLeft(g.values) })}`)
    : !daily
      ? h('button', { class: 'btn sdk-home-main', onClick: open('daily') }, t('sudoku.daily', { n: sudokuNumber() }))
      : h('button', { class: 'btn sdk-home-main', onClick: open('next') }, t('home.sdkNext'));
  return h(
    'section',
    { class: 'sdk-home', style: { '--belt': belt.color } as unknown as Record<string, string>, onClick: open() },
    head(),
    h('span', { class: 'sdk-home-belt' }, beltLabel(b)),
    h('div', { class: 'sdk-progress' }, h('div', { style: { width: `${Math.round(beltProgress() * 100)}%` } })),
    h('p', { class: 'sdk-home-line' }, `${progress} · ${today}`),
    h('div', { class: 'sdk-home-actions' }, main, g ? binButton(stopOf(g), onBack, 'btn sdk-home-bin') : null),
  );
}

// ---------- hub ----------

function hub() {
  const s = sd();
  if (s.start === null) return showStartChoice();
  const b = s.belt;
  const belt = BELT_LIST[b];
  const doneLessons = belt.lessons.filter((l) => (s.lessons[l] ?? 0) >= 2).length;
  const next = nextAction();
  const g = s.game && s.game.kind !== 'lesson' ? s.game : null;
  const daily = s.daily?.date === todayKey() ? s.daily : null;

  // One filled button at a time: what is in progress, then today's grid, then the next step of the belt.
  const busy = !!(g || s.exam || s.placement);
  const strong = busy ? null : daily ? 'belt' : 'today';
  const cta = (k: 'belt' | 'today') => `btn ${strong === k ? 'home-train' : 'home-all'}`;

  // Today's grid; during the holidays it carries the little tree it decorates.
  const fe = festeToday(s.dailyDays);
  const todayBox = h(
    'section',
    { class: 'home-box' },
    h(
      'div',
      { class: 'sdk-today' },
      fe ? fe.tree : h('div', { class: 'sdk-today-icon', 'aria-hidden': 'true' }, '📅'),
      h(
        'div',
        { class: 'sdk-today-text' },
        fe ? h('p', { class: 'sdk-today-feste' }, `🎄 ${t('sudoku.fe.title')}`) : null,
        h('h2', {}, t('sudoku.daily', { n: sudokuNumber() })),
        daily ? h('p', { class: 'home-lead' }, `✅ ${t('sudoku.dailyDone', { time: clock(daily.secs) })}`) : fe?.line ? null : h('p', { class: 'home-lead' }, t('sudoku.dailySub')),
        fe?.count ? h('p', { class: 'home-lead' }, fe.count) : null,
      ),
    ),
    fe?.line ? h('p', { class: 'home-lead' }, fe.line) : null,
    h('button', { class: cta('today'), onClick: () => showDailySudoku() }, daily ? t('sudoku.hub.result') : t('sudoku.hub.play')),
  );

  const beltBox = h(
    'section',
    { class: 'home-box' },
    h('h2', {}, beltLabel(b)),
    h(
      'p',
      { class: 'home-lead' },
      b < 7
        ? `${t('sudoku.progressLessons', { done: doneLessons, n: belt.lessons.length })} · ${t('sudoku.progressGrids', { done: Math.min(EXAM_AFTER, s.solved[b]), n: EXAM_AFTER })}`
        : t('sudoku.danLine', { n: s.solved[7] }),
    ),
    h('div', { class: 'sdk-progress' }, h('div', { style: { width: `${Math.round(beltProgress() * 100)}%` } })),
    h('button', { class: cta('belt'), onClick: next.run }, next.label),
    h('button', { class: 'home-row', onClick: showPath }, h('b', {}, t('sudoku.hub.belts')), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')),
  );

  /** What was left halfway, above everything else. */
  const menu = (icon: string, title: string, sub: string, onClick: () => void) =>
    h(
      'button',
      { class: 'menu-card featured', onClick },
      h('span', { class: 'menu-icon' }, icon),
      h('span', { class: 'menu-text' }, h('b', {}, title), h('small', {}, sub)),
      h('span', { class: 'chev' }, '›'),
    );

  /** Something in progress, with its bin. */
  const going = (what: Stop, card: HTMLElement) => h('div', { class: 'duel-row' }, card, binButton(what, hub));

  const playing = currentChallenge();
  render(
    page(
      t('sudoku.title'),
      exitTo,
      h(
        'div',
        { class: 'sdk-hub' },
        g ? going(stopOf(g), menu('▶️', t('sudoku.resume'), `${titleOf(g)} · ${t('sudoku.resumeSub', { n: cellsLeft(g.values) })}`, () => resume())) : null,
        s.exam ? going('exam', menu('📝', t('sudoku.examGoing', { n: s.exam.results.length + 1 }), beltLabel(s.exam.belt), () => void examNext())) : null,
        s.placement ? going('placement', menu('🎯', t('sudoku.placementGoing', { n: s.placement.length + 1 }), t('sudoku.startGoodSub'), () => void placementNext())) : null,
        // Three boxes like the Home's: today, the belt, and everything else to play.
        todayBox,
        beltBox,
        h(
          'section',
          { class: 'home-box' },
          h('h2', {}, t('sudoku.hub.more')),
          h(
            'div',
            { class: 'home-tiles' },
            homeTile('🎲', t('sudoku.free'), t('sudoku.hub.free'), showFree),
            homeTile('🧩', t('sudoku.vr.title'), t('sudoku.vrSub'), () => showVariants()),
            homeTile('⚔️', t('duel.title'), playing ? t('sudoku.ch.resume') : t('sudoku.hub.ch'), () => void import('./sudokuChallenge').then((m) => m.showChallenges(hub))),
            homeTile('🏆', t('sudoku.lg.title'), `${t('sudoku.lg.league')} · ${t('sudoku.lg.arena')} · ${t('sudoku.lg.today')}`, () => void import('./sudokuBoards').then((m) => m.showBoards(hub))),
          ),
        ),
        h(
          'div',
          { class: 'sdk-quiet' },
          h('button', { class: 'btn', onClick: showTechniques }, `📖 ${t('sudoku.techniques')}`),
          h('button', { class: 'btn', onClick: () => openSudokuReminders(hub) }, `🔔 ${t('sudoku.rm.title')}${s.reminder ? ` · ${hhmm(s.reminder.at)}` : ''}`),
          // The Dojo's options live in Settings with all the others, one tap away.
          h('button', { class: 'btn', onClick: () => showSettings('sudoku', hub) }, `⚙️ ${t('home.settings')}`),
        ),
        h('p', { class: 'center small muted' }, t('sudoku.honest')),
      ),
    ),
  );
}

/** How far the current belt is: lessons and grids count half each. */
function beltProgress(): number {
  const s = sd();
  const belt = BELT_LIST[s.belt];
  if (s.belt === 7) return 1;
  const lessons = belt.lessons.filter((l) => (s.lessons[l] ?? 0) >= 2).length / belt.lessons.length;
  return lessons * 0.5 + (Math.min(EXAM_AFTER, s.solved[s.belt]) / EXAM_AFTER) * 0.5;
}

/** The next thing to do on the path: a lesson, a grid, or the exam. */
function nextAction(): { label: string; run: () => void } {
  const s = sd();
  const b = s.belt;
  if (s.exam) return { label: `📝 ${t('sudoku.examGoing', { n: s.exam.results.length + 1 })}`, run: () => void examNext() };
  if (s.placement) return { label: `🎯 ${t('sudoku.placementGoing', { n: s.placement.length + 1 })}`, run: () => void placementNext() };
  const lesson = BELT_LIST[b].lessons.find((l) => (s.lessons[l] ?? 0) < 2);
  if (lesson) return { label: `▶ ${t('sudoku.nextLesson', { name: lessonText(store.data.settings.lang, lesson).name })}`, run: () => void showLesson(lesson, hub) };
  if (b === 7 || s.solved[b] < EXAM_AFTER) return { label: `▶ ${t('sudoku.playBelt')}`, run: () => void playBelt(b) };
  return { label: `📝 ${t('sudoku.examStart')}`, run: () => showExamIntro() };
}

// ---------- first visit ----------

const option = (icon: string, title: string, sub: string | null, onClick: () => void) =>
  h('button', { class: 'menu-card', onClick }, h('span', { class: 'menu-icon' }, icon), h('span', { class: 'menu-text' }, h('b', {}, title), sub ? h('small', {}, sub) : null), h('span', { class: 'chev' }, '›'));

/**
 * The first thing a newcomer meets is a grid, not a question about their level: one button deals an easy 9×9 with the
 * yellow belt's aids, and the level is chosen under its result (firstGridNext). Those who have never played, and those
 * who want to be placed at once, have their own way in below.
 */
function showStartChoice() {
  const choose = (start: 'new' | 'rules' | 'good') => {
    const s = sd();
    if (s.start === null) countSudoku('first');
    s.start = start;
    if (start === 'rules') {
      s.belt = 1;
      s.lessons.rules = 2;
    }
    store.save();
  };
  const play = h('button', { class: 'btn primary big' }, `▶ ${t('sudoku.play')}`);
  play.addEventListener('click', async () => {
    play.disabled = true;
    choose('rules');
    try {
      await playBelt(1);
    } catch {
      // The grids could not be loaded (offline on the very first visit): the Dojo, where everything can be tried again.
      hub();
    }
  });
  render(
    page(
      t('sudoku.title'),
      exitTo,
      h('div', { class: 'card intro' }, h('div', { class: 'intro-icon' }, '🔢'), h('h2', {}, t('sudoku.startTitle')), h('p', {}, t('sudoku.startLead')), play),
      option('⚪', t('sudoku.startNew'), t('sudoku.startNewSub'), () => (choose('new'), void showLesson('rules', hub))),
      option('🎯', t('sudoku.startGood'), t('sudoku.startGoodSub'), () => (choose('good'), placementIntro())),
    ),
  );
}

/** The very first grid of someone who started by playing: it is under its result that the level is chosen. */
const isFirstGrid = (game: SudokuGameSave) => game.kind === 'free' && sd().start === 'rules' && sd().solved.reduce((a, b) => a + b, 0) === 1;

/** Under the first grid, beside another one: today's sudoku or the placement test. The lessons wait in the Dojo. */
function firstGridNext(): HTMLElement {
  return h(
    'div',
    { class: 'sdk-first' },
    h('p', {}, t('sudoku.startNext')),
    sd().daily?.date === todayKey() ? null : option('📅', t('sudoku.hub.play'), t('sudoku.dailySub'), () => showDailySudoku()),
    option('🎯', t('sudoku.startGood'), t('sudoku.startGoodSub'), placementIntro),
  );
}

// ---------- games ----------

function newGame(kind: GameKind, belt: number, deal: Deal, extra: Partial<SudokuGameSave> = {}): SudokuGameSave {
  const aids = kind === 'exam' || kind === 'placement' ? aidsFor(Math.min(7, belt + 1)) : aidsFor(belt, sd().aidsAlways);
  const cells = deal.puzzle.length;
  return {
    kind,
    belt,
    puzzle: deal.puzzle,
    solution: deal.solution,
    ref: deal.ref,
    values: deal.puzzle,
    notes: new Array(cells).fill(0),
    elim: [],
    manual: !aids.autoNotes,
    errors: 0,
    hints: 0,
    filled: false,
    secs: 0,
    ...extra,
  };
}

/** Starting a new grid replaces the one in progress: asked first if it was started. */
function okToReplace(): boolean {
  const g = sd().game;
  if (!g || g.kind === 'lesson' || g.values === g.puzzle) return true;
  return confirm(t('sudoku.replaceConfirm'));
}

/** The grid in progress is about to go, deleted or replaced: a daily sudoku leaves the time spent on it. */
function noteDailySpent() {
  const s = sd();
  const g = s.game;
  if (g?.kind === 'daily' && g.date) s.dailySpent = { date: g.date, belt: g.belt, ms: Math.round(g.ms ?? g.secs * 1000) };
}

/** The daily sudoku from an empty grid, its clock from the time already spent on it, if it was given up before. */
function newDaily(date: string, deal: Deal): SudokuGameSave {
  const s = sd();
  const ms = s.dailySpent?.date === date && s.dailySpent.belt === s.belt ? s.dailySpent.ms : 0;
  return newGame('daily', s.belt, deal, { date, ms, secs: Math.floor(ms / 1000) });
}

/** What giving up the grid in progress means: in an exam or in the placement test, the whole test stops with it. */
type Stop = 'grid' | 'exam' | 'placement';
const stopOf = (g: SudokuGameSave): Stop => {
  const s = sd();
  return g.kind === 'exam' && s.exam ? 'exam' : g.kind === 'placement' && s.placement ? 'placement' : 'grid';
};
const stopLabel = (what: Stop) => t(what === 'exam' ? 'sudoku.examStop' : what === 'placement' ? 'sudoku.placementStop' : 'sudoku.discard');

/**
 * Gives up what is in progress, after asking, then shows `after`. Belt, lessons, solved grids and the bank's level are
 * never touched. An exam stops as a whole, or a grid gone wrong could be swapped for another one; the placement test
 * ends as with "stop here", because it is what gives the starting belt.
 */
function discard(what: Stop, after: () => void) {
  const s = sd();
  if (!confirm(t(what === 'exam' ? 'sudoku.examStopConfirm' : what === 'placement' ? 'sudoku.placementStopConfirm' : s.game?.kind === 'daily' ? 'sudoku.discardDailyConfirm' : 'sudoku.discardConfirm'))) return;
  if (what === 'placement') return placementEnd(undefined, 0, after);
  if (what === 'exam') s.exam = null;
  if (what === 'grid') noteDailySpent();
  if (what === 'grid' || s.game?.kind === 'exam') s.game = null;
  store.save();
  after();
}

/** The bin beside what is in progress, on the home screen and in the Dojo. */
const binButton = (what: Stop, after: () => void, cls = 'duel-hide') =>
  h('button', { class: cls, type: 'button', title: stopLabel(what), 'aria-label': stopLabel(what), onClick: (e: Event) => (e.stopPropagation(), discard(what, after)) }, '🗑️');

/** Aids in a variant, by level: the gentle level shows mistakes at once, the hard one allows a single hint. */
const variantAids = (level: number) => ({ instantErrors: level === 1, autoNotes: level === 1, fillNotes: true, check: level === 2, hints: 4 - level });

function aidsOf(game: SudokuGameSave) {
  if (game.kind === 'variant') return variantAids(game.vlevel ?? 1);
  return game.kind === 'exam' || game.kind === 'placement' ? aidsFor(Math.min(7, game.belt + 1)) : aidsFor(game.belt, sd().aidsAlways);
}

function titleOf(game: SudokuGameSave): string {
  if (game.kind === 'variant') return `${game.variant === 'x' ? t('sudoku.vr.x') : t('sudoku.vr.killer')} · ${t('sudoku.vr.level', { n: game.vlevel ?? 1 })}`;
  if (game.kind === 'daily') return t('sudoku.daily', { n: sudokuNumber(game.date) });
  if (game.kind === 'exam') return t('sudoku.exam');
  if (game.kind === 'placement') return t('sudoku.placement');
  return beltLabel(game.belt);
}

function noteOf(game: SudokuGameSave): string | undefined {
  const s = sd();
  if (game.kind === 'exam' && s.exam) return t('sudoku.examNote', { n: s.exam.results.length + 1 });
  if (game.kind === 'placement' && s.placement) return t('sudoku.placementNote', { n: s.placement.length + 1 });
  if (game.kind === 'lesson') return t('sudoku.firstGrid');
  if (game.tech) return t('sudoku.practiceNote', { name: lessonText(store.data.settings.lang, game.tech as TechId).name });
  if (game.belt > s.belt && game.kind === 'free') return t('sudoku.harder');
  return undefined;
}

/** What a finished grid counts as in the Dojo's anonymous numbers (server/duelStats.ts). */
const MODE: Record<GameKind, SudokuMetric> = {
  daily: 'm_daily',
  free: 'm_free',
  practice: 'm_learn',
  lesson: 'm_learn',
  exam: 'm_exam',
  placement: 'm_exam',
  variant: 'm_variant',
  challenge: 'm_challenge',
};

/** A belt reached (1 yellow … 7 black), counted once a day; the white belt is where everyone starts. */
const countBelt = (belt: number) => {
  if (belt >= 1 && belt <= 7) countSudoku(`belt${belt}` as SudokuMetric);
};

function launch(game: SudokuGameSave, back: () => void = hub) {
  countSudoku('started');
  if (game.kind !== 'lesson') {
    if (sd().game !== game) noteDailySpent();
    sd().game = game;
    store.save();
  }
  playSudoku(game, {
    title: titleOf(game),
    note: noteOf(game),
    aids: aidsOf(game),
    onQuit: back,
    // The lesson's little grid is never kept: leaving it is enough.
    discard: game.kind === 'lesson' ? undefined : { label: stopLabel(stopOf(game)), run: () => discard(stopOf(game), back) },
    onDone: (r) => finish(game, r),
  });
}

function resume() {
  const g = sd().game;
  if (g) launch(g);
  else hub();
}

/** A grid of a belt, near the player's point in its bank (harder after clean games, easier after hints). */
async function playBelt(belt: number, kind: GameKind = 'free', tech?: TechId) {
  if (!okToReplace()) return;
  const s = sd();
  const deal = belt === 0 ? dealSmall(s.solved[0] < 2 ? 4 : 6, s.solved[0] < 1) : await dealFromBank(belt, s.pos[belt], tech);
  launch(newGame(kind, belt, deal, tech ? { tech } : {}));
}

function finish(game: SudokuGameSave, r: SudokuResult) {
  const s = sd();
  if (game.kind !== 'lesson') s.game = null;
  countSolved(MODE[game.kind]);
  if (game.kind === 'variant') return finishVariant(game, r);
  const aids = aidsOf(game);
  const clean = r.hints === 0;
  // Effort, not talent: the same XP however long it took; hints beyond the belt's allowance halve it.
  let xp = XP.exercise + 5 * game.belt;
  if (r.hints > aids.hints) xp = Math.round(xp / 2);
  const gained = addXp(xp).gained;
  store.addRun({ ex: 'sudoku', date: todayKey(), score: Math.max(10, 100 - r.hints * 10 - Math.min(5, r.errors) * 5), detail: `${BELT_LIST[game.belt].emoji} ${clock(r.secs)}` });
  store.bump('sudokuSolved');
  s.solved[game.belt]++;
  // The next grid of the belt adapts to how this one went: clean and quick → further up the bank (harder), with
  // hints → back down. The level stays hidden: only the belt is ever shown (docs/progetto-sudoku.md §6).
  const quick = r.secs <= TARGET_SECS[game.belt];
  const step = clean && r.errors <= 1 ? (quick ? 0.08 : 0.04) : r.hints > aids.hints ? -0.08 : -0.04;
  s.pos[game.belt] = Math.min(1, Math.max(0, s.pos[game.belt] + step));
  if (game.tech) s.practice[game.tech] = (s.practice[game.tech] ?? 0) + 1;
  if (game.kind === 'daily' && game.date) {
    s.daily = { date: game.date, belt: game.belt, secs: r.secs, hints: r.hints, errors: r.errors };
    if (!s.dailyDays.includes(game.date)) s.dailyDays = [...s.dailyDays, game.date].slice(-DAILY_DAYS);
  }
  store.save();
  syncBoard();
  const badges = checkBadges();
  // The league and the daily board, when this device already plays online (never blocks the result).
  const report = reportSolved(game, r);
  // The first grid of a newcomer asks only how to go on: the championship comes from the next one.
  const first = isFirstGrid(game);
  const offer = first ? null : joinOffer(game, r);

  if (game.kind === 'exam' && s.exam) return examGridDone(clean, r, gained);
  if (game.kind === 'placement' && s.placement) return placementGridDone(r.hints <= 1, r, gained);
  if (game.kind === 'daily') return showDailySudoku(true, gained, { game, r, report });
  if (game.kind === 'lesson' && game.tech === 'rules') {
    s.lessons.rules = 2;
    store.save();
  }
  resultScreen({
    title: t('sudoku.solved'),
    r,
    gained,
    badges: badges.map((b) => b.icon).join(' '),
    again:
      game.kind === 'lesson'
        ? null
        : () => void (game.kind === 'practice' && game.belt > 0 && game.tech ? practiceGrid(game.belt, game.tech as TechId) : playBelt(game.belt, game.kind === 'practice' ? 'practice' : 'free', game.tech as TechId | undefined)),
    report,
    offer,
    extra: first ? firstGridNext() : null,
  });
}

/** The points a grid earned in the championship, and the way to the week's goal. */
const pointChips = (res: { pts: number; week?: number }) => [
  h('span', { class: 'xp-chip' }, `🏅 +${t('sudoku.lg.pts', { n: res.pts })}`),
  ...(res.week !== undefined ? [h('span', { class: 'xp-chip', 'aria-label': t('sudoku.lg.goal', { p: res.week, g: WEEK_GOAL }) }, `🎯 ${res.week}/${WEEK_GOAL}`)] : []),
];

/** Under a grid solved by someone with no identity online: its points, theirs if they join the championship now. */
function joinOffer(game: SudokuGameSave, r: SudokuResult): HTMLElement | null {
  const n = onlineAvailable() && !hasIdentity() ? worth(game, r) : 0;
  if (!n) return null;
  const human = h('div', { class: 'turnstile-box' });
  const error = h('p', { class: 'error small', role: 'alert' });
  const join = h('button', { class: 'btn' }, `🏆 ${t('sudoku.lg.join')}`);
  const box = h('div', { class: 'sdk-join' }, h('p', { class: 'small' }, t('sudoku.lg.offer', { p: t('sudoku.lg.pts', { n }) })), join, h('p', { class: 'small muted' }, t('sudoku.lg.joinSub')), human, error);
  join.addEventListener('click', async () => {
    join.disabled = true;
    error.textContent = '';
    try {
      await asDueler(human, async () => undefined);
    } catch (e) {
      error.textContent = boardErrorText(e);
      join.disabled = false;
      return;
    }
    void sendBelts();
    const res = await reportSolved(game, r);
    box.replaceChildren(
      ...(res && res.pts > 0 ? [h('div', { class: 'xp-gain' }, ...pointChips(res))] : []),
      h('button', { class: 'btn', onClick: () => void import('./sudokuBoards').then((m) => m.showBoards(hub)) }, `🏆 ${t('sudoku.lg.title')}`),
    );
  });
  return box;
}

/** A time that counts as quick at each belt, for the adaptive level inside the belt. */
const TARGET_SECS = [150, 360, 540, 720, 900, 1200, 1500, 1800];

function resultLine(r: SudokuResult) {
  return `⏱️ ${clock(r.secs)} · 💡 ${r.hints} · ❌ ${r.errors}`;
}

function resultScreen(o: {
  title: string;
  r: SudokuResult;
  gained: number;
  badges?: string;
  text?: string;
  again?: (() => void) | null;
  extra?: HTMLElement | null;
  icon?: string;
  quiet?: boolean;
  report?: Promise<{ pts: number; week?: number } | null>;
  offer?: HTMLElement | null;
}) {
  const gain = o.gained ? h('div', { class: 'xp-gain' }, h('span', { class: 'xp-chip' }, `+${o.gained} XP`), o.badges ? h('span', { class: 'xp-chip' }, o.badges) : null) : null;
  // The league points arrive with the server's answer: shown when there are some (online, at the belt or above).
  void o.report?.then((res) => {
    if (gain && res && res.pts > 0 && gain.isConnected) gain.append(...pointChips(res));
  });
  const card = h(
    'div',
    { class: 'card result' },
    h('div', { class: 'intro-icon' }, o.icon ?? '🏆'),
    h('h2', {}, o.title),
    h('p', { class: 'daily-line' }, resultLine(o.r)),
    o.text ? h('p', {}, o.text) : null,
    gain,
    o.extra ?? null,
    o.offer ?? null,
    o.again ? h('button', { class: 'btn primary big', onClick: o.again }, `▶ ${t('sudoku.again')}`) : null,
    h('button', { class: 'btn', onClick: hub }, t('sudoku.backHub')),
  );
  render(page(t('sudoku.title'), hub, card));
  // A grid solved is still a grid solved: a quiet sound, no fanfare, when the exam did not go through.
  if (o.quiet) return sfx.ok();
  sfx.fanfare();
  setTimeout(() => burstConfetti(card), 200);
}

// ---------- reminders ----------

/** The Dojo's own options, as Settings shows them: grids with every aid, and big digits. */
export function sudokuOptions(): HTMLElement[] {
  return [
    h(
      'label',
      { class: 'sdk-toggle small' },
      h('input', {
        type: 'checkbox',
        checked: store.data.sudoku?.aidsAlways ?? newSudoku().aidsAlways,
        onChange: (e: Event) => {
          sd().aidsAlways = (e.target as HTMLInputElement).checked;
          store.save();
        },
      }),
      h('span', {}, h('b', {}, t('sudoku.aidsAlways')), h('br'), h('small', { class: 'muted' }, t('sudoku.aidsAlwaysSub'))),
    ),
    bigDigitsToggle(),
  ];
}

/** The reminders' state in one line ("On · 19:00" or off), for Settings. */
export const sudokuReminderLine = () => {
  const r = store.data.sudoku?.reminder;
  return r ? t('sudoku.rm.on', { time: hhmm(r.at) }) : t('sudoku.rm.off');
};

/** Where the reminders screen goes back to: the Dojo, or Settings when opened from there. */
let rmBack: () => void = () => hub();

/** The reminders screen, opened from Settings. */
export function openSudokuReminders(onBack: () => void) {
  rmBack = onBack;
  showReminders();
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** The optional reminder: off by default, one a day at most, at a time and on days the person picks. */
function showReminders() {
  const s = sd();
  const r = s.reminder;
  const time = h('input', { type: 'time', class: 'input', value: hhmm(r?.at ?? 19 * 60), 'aria-label': t('sudoku.rm.time') }) as HTMLInputElement;
  const fmt = new Intl.DateTimeFormat(store.data.settings.lang, { weekday: 'short' });
  // 2024-01-01 was a Monday.
  const dayBoxes = Array.from({ length: 7 }, (_, d) => {
    const box = h('input', { type: 'checkbox', checked: !r || !!(r.days & (1 << d)) }) as HTMLInputElement;
    return { box, el: h('label', { class: 'sdk-day' }, box, h('span', {}, fmt.format(new Date(Date.UTC(2024, 0, 1 + d, 12))))) };
  });
  const daily = h('input', { type: 'checkbox', checked: r ? r.daily && !r.mind : true }) as HTMLInputElement;
  const mind = h('input', { type: 'checkbox', checked: !!r?.daily && !!r.mind }) as HTMLInputElement;
  // One reminder a day, about one thing: choosing the sudoku leaves the daily challenge, and the other way round.
  daily.addEventListener('change', () => void (daily.checked && (mind.checked = false)));
  mind.addEventListener('change', () => void (mind.checked && (daily.checked = false)));
  const duels = h('input', { type: 'checkbox', checked: r?.duels ?? true }) as HTMLInputElement;
  const status = h('p', { class: 'small', role: 'status' });
  const save = h('button', { class: 'btn primary big' }, r ? t('sudoku.rm.save') : `🔔 ${t('sudoku.rm.turnOn')}`);
  save.addEventListener('click', async () => {
    const [hh, mm] = time.value.split(':').map(Number);
    const days = dayBoxes.reduce((m, d, i) => (d.box.checked ? m | (1 << i) : m), 0);
    if (!days || (!daily.checked && !mind.checked && !duels.checked)) return void (status.textContent = t('sudoku.rm.pickSome'));
    save.disabled = true;
    status.textContent = '…';
    try {
      await saveReminder({ at: (hh || 0) * 60 + (mm || 0), days, daily: daily.checked || mind.checked, mind: mind.checked, duels: duels.checked });
      showReminders();
    } catch (e) {
      const code = e instanceof Error ? e.message : 'server';
      status.textContent = t(`sudoku.rm.err.${['denied', 'unsupported', 'not_configured', 'offline'].includes(code) ? code : 'server'}` as 'sudoku.rm.err.server');
      save.disabled = false;
    }
  });
  const off = r
    ? h('button', { class: 'btn ghost', onClick: async () => (await stopReminder(), showReminders()) }, t('sudoku.rm.turnOff'))
    : null;
  const supported = pushSupported();
  render(
    page(
      t('sudoku.rm.title'),
      rmBack,
      h('section', { class: 'card intro' }, h('div', { class: 'intro-icon' }, r ? '🔔' : '🔕'), h('p', {}, t('sudoku.rm.lead'))),
      supported
        ? h(
            'section',
            { class: 'card sdk-reminder' },
            h('label', { class: 'field' }, h('b', {}, t('sudoku.rm.time')), time),
            h('p', { class: 'small' }, h('b', {}, t('sudoku.rm.days'))),
            h('div', { class: 'sdk-days' }, ...dayBoxes.map((d) => d.el)),
            h('label', { class: 'sdk-toggle small' }, mind, h('span', {}, t('sudoku.rm.mind'))),
            h('label', { class: 'sdk-toggle small' }, daily, h('span', {}, t('sudoku.rm.daily'))),
            h('label', { class: 'sdk-toggle small' }, duels, h('span', {}, t('sudoku.rm.duels'))),
            save,
            status,
            off,
            pushDenied() ? h('p', { class: 'small muted' }, t('sudoku.rm.err.denied')) : null,
          )
        : h('section', { class: 'card' }, h('p', {}, t('sudoku.rm.err.unsupported'))),
      h('p', { class: 'small muted center' }, t('sudoku.rm.privacy')),
    ),
  );
}

// ---------- variants ----------

function showVariants() {
  const s = sd();
  const section = (kind: 'x' | 'killer', icon: string) => {
    const key = kind === 'x' ? 'x' : 'k';
    return h(
      'section',
      { class: 'card sdk-variant' },
      h('h2', {}, `${icon} ${kind === 'x' ? t('sudoku.vr.x') : t('sudoku.vr.killer')}`),
      h('p', { class: 'small' }, kind === 'x' ? t('sudoku.vr.xRules') : t('sudoku.vr.killerRules')),
      h(
        'div',
        { class: 'row left sdk-variant-levels' },
        ...[1, 2, 3].map((level) =>
          h(
            'button',
            { class: `btn ${level === 1 ? 'primary' : ''}`, onClick: () => void playVariant(kind, level) },
            `${'★'.repeat(level)} ${t('sudoku.vr.level', { n: level })}${s.variants[`${key}${level}`] ? ` · ✓ ${s.variants[`${key}${level}`]}` : ''}`,
          ),
        ),
      ),
    );
  };
  render(page(t('sudoku.vr.title'), hub, h('p', { class: 'small muted center' }, t('sudoku.vr.lead')), section('x', '✖️'), section('killer', '🔪')));
}

async function playVariant(kind: 'x' | 'killer', level: number) {
  if (!okToReplace()) return;
  const deal = await dealVariant(kind, level);
  const aids = variantAids(level);
  launch({ ...newGame('variant', 2 * level, deal, { variant: deal.variant, vlevel: level }), manual: !aids.autoNotes });
}

function finishVariant(game: SudokuGameSave, r: SudokuResult) {
  const s = sd();
  const level = game.vlevel ?? 1;
  const key = `${game.variant === 'x' ? 'x' : 'k'}${level}`;
  let xp = XP.exercise + 5 * (2 * level);
  if (r.hints > variantAids(level).hints) xp = Math.round(xp / 2);
  const gained = addXp(xp).gained;
  store.addRun({ ex: 'sudoku', date: todayKey(), score: Math.max(10, 100 - r.hints * 10 - Math.min(5, r.errors) * 5), detail: `${game.variant === 'x' ? '✖️' : '🔪'} ${clock(r.secs)}` });
  store.bump('sudokuSolved');
  store.bump('sudokuVariants');
  s.variants[key] = (s.variants[key] ?? 0) + 1;
  store.save();
  syncBoard();
  const badges = checkBadges();
  resultScreen({
    title: t('sudoku.solved'),
    r,
    gained,
    badges: badges.map((b) => b.icon).join(' '),
    again: () => void playVariant(game.variant === 'x' ? 'x' : 'killer', level),
    report: reportSolved(game, r),
    offer: joinOffer(game, r),
  });
}

// ---------- free play ----------

function showFree() {
  const s = sd();
  const rows = BELT_LIST.map((b) =>
    h(
      'button',
      { class: `menu-card ${b.id === s.belt ? 'featured' : ''}`, onClick: () => void playBelt(b.id) },
      h('span', { class: 'menu-icon' }, b.emoji),
      h('span', { class: 'menu-text' }, h('b', {}, beltName(b.id)), h('small', {}, b.id === 0 ? '4×4 · 6×6' : b.id > s.belt ? `9×9 · ${t('sudoku.harder')}` : '9×9')),
      h('span', { class: 'chev' }, '›'),
    ),
  );
  render(page(t('sudoku.free'), hub, h('p', { class: 'muted small' }, t('sudoku.freeLead')), ...rows));
}

// ---------- the path ----------

function showPath() {
  const s = sd();
  const lang = store.data.settings.lang;
  const blocks = BELT_LIST.map((b) => {
    const earned = s.earned[String(b.id)];
    const current = b.id === s.belt;
    const locked = b.id > s.belt;
    const lessons = b.lessons.map((l) => {
      const st = s.lessons[l] ?? 0;
      return h(
        'button',
        { class: `sdk-lesson ${st >= 2 ? 'done' : ''}`, disabled: locked, onClick: () => void showLesson(l, showPath) },
        h('span', {}, st >= 2 ? '✅' : st === 1 ? '👀' : locked ? '🔒' : '▶'),
        h('span', {}, lessonText(lang, l).name),
        (s.practice[lessonTech(l) ?? ''] ?? 0) > 0 ? h('small', { class: 'muted' }, `🧩 ${s.practice[lessonTech(l)!]}`) : null,
      );
    });
    const status = earned ? `✅ ${t('sudoku.earned')}` : current ? t('sudoku.current') : `🔒 ${t('sudoku.locked')}`;
    const examReady = current && b.id < 7 && b.lessons.every((l) => (s.lessons[l] ?? 0) >= 2) && s.solved[b.id] >= EXAM_AFTER;
    return h(
      'section',
      { class: `card sdk-path-belt ${current ? 'current' : ''} ${locked ? 'locked' : ''}`, style: { '--belt': b.color } as unknown as Record<string, string> },
      h('div', { class: 'sdk-belt-band', 'aria-hidden': 'true' }),
      h('h3', {}, `${beltLabel(b.id)} `, h('small', { class: 'muted' }, status)),
      ...lessons,
      current && b.id < 7
        ? h(
            'p',
            { class: 'small' },
            `🧩 ${t('sudoku.progressGrids', { done: Math.min(EXAM_AFTER, s.solved[b.id]), n: EXAM_AFTER })} `,
            h('button', { class: 'btn small-btn', onClick: () => void playBelt(b.id) }, t('sudoku.playBelt')),
          )
        : null,
      current && b.id < 7
        ? examReady
          ? h('button', { class: 'btn primary', onClick: showExamIntro }, `📝 ${t('sudoku.examStart')}`)
          : h('p', { class: 'small muted' }, `📝 ${t('sudoku.examLocked', { n: EXAM_AFTER })}`)
        : null,
    );
  });
  render(page(t('sudoku.path'), hub, h('p', { class: 'muted small' }, t('sudoku.pathLead')), ...blocks));
}

function showTechniques() {
  const s = sd();
  const lang = store.data.settings.lang;
  const blocks = BELT_LIST.map((b) =>
    h(
      'section',
      { class: 'card' },
      h('h3', {}, beltLabel(b.id)),
      ...b.lessons.map((l) =>
        h('button', { class: `sdk-lesson ${(s.lessons[l] ?? 0) >= 2 ? 'done' : ''}`, onClick: () => void showLesson(l, showTechniques) }, h('span', {}, (s.lessons[l] ?? 0) >= 2 ? '✅' : '📖'), h('span', {}, lessonText(lang, l).name)),
      ),
    ),
  );
  render(page(t('sudoku.techniques'), hub, h('p', { class: 'muted small' }, t('sudoku.techniquesLead')), ...blocks));
}

// ---------- lessons ----------

interface Example {
  values: number[];
  cand: number[];
  step: Step;
  puzzle: string;
}

/** Plays a puzzle by technique until the lesson's technique is the next step: the grid at that moment. */
function exampleIn(puzzle: string, tech: TechId): Example | null {
  const g = geometry(puzzle.length === 16 ? 4 : puzzle.length === 36 ? 6 : 9);
  const s = makeState(g, parse(puzzle));
  for (let guard = 0; guard < 400; guard++) {
    const st = nextStep(s);
    if (!st) return null;
    if (st.tech === tech) return { values: [...s.v], cand: [...s.c], step: st, puzzle };
    apply(s, st);
  }
  return null;
}

async function examples(id: LessonId, want: number): Promise<Example[]> {
  const tech = lessonTech(id)!;
  const out: Example[] = [];
  if (lessonBelt(id) === 0) {
    // Small grids, made from fixed seeds so that everyone sees the same lesson.
    const n = id === 'fullHouse' ? 4 : 6;
    for (let k = 0; out.length < want && k < 200; k++) {
      const p = dealSmall(n, id === 'fullHouse', `synapse-dojo/sudoku-lesson/${id}/${k}`).puzzle;
      const ex = exampleIn(p, tech);
      // A hidden single, not an obvious last cell.
      if (ex && (id !== 'hiddenSingle' || ex.step.units[0] >= 2 * n)) out.push(ex);
    }
    return out;
  }
  let pool = tech === 'hiddenSingle' ? (await loadBelt(1)).slice(0, 40).map((e) => e.puzzle) : await lessonPuzzles(tech);
  if (tech === 'nakedSingle') pool = (await loadBelt(1)).filter((e) => e.techs.includes('nakedSingle')).slice(0, 20).map((e) => e.puzzle);
  for (const p of pool) {
    if (out.length >= want) break;
    const ex = exampleIn(p, tech);
    if (ex) out.push(ex);
  }
  return out;
}

async function showLesson(id: LessonId, back: () => void) {
  const s = sd();
  const lang = store.data.settings.lang;
  const text = lessonText(lang, id);
  if (id === 'rules') return showRulesLesson(back);
  const exs = await examples(id, 2);
  if (!exs.length) return back();
  const ex = exs[0];
  const g = geometry(ex.puzzle.length === 16 ? 4 : ex.puzzle.length === 36 ? 6 : 9);
  const showNotes = id === 'candidates' || techBelt(lessonTech(id)!) >= 2;
  const view = gridView(g);
  let stage = 0;
  const stepsList = h('ol', { class: 'how-steps sdk-lesson-steps' });
  text.steps.forEach((st) => stepsList.append(h('li', {}, fillDigit(st, ex.step.digits))));
  const nextBtn = h('button', { class: 'btn primary big' });
  const paint = () => {
    view.paint({
      values: ex.values,
      givens: parse(ex.puzzle).map((v) => v > 0),
      notes: showNotes ? ex.cand : ex.values.map(() => 0),
      units: ex.step.units,
      pattern: stage >= 1 ? ex.step.cells : [],
      patternDigits: ex.step.digits,
      elim: stage >= 2 ? ex.step.elim : [],
      place: stage >= 2 ? ex.step.place : [],
    });
    [...stepsList.children].forEach((li, i) => li.classList.toggle('on', i <= stage));
    nextBtn.textContent = stage < 2 ? `${t('sudoku.next')} ›` : `✋ ${t('sudoku.tryIt')}`;
  };
  nextBtn.addEventListener('click', () => {
    if (stage < 2) {
      stage++;
      sfx.ok();
      paint();
      return;
    }
    s.lessons[id] = Math.max(1, s.lessons[id] ?? 0);
    store.save();
    guided(id, exs[1] ?? exs[0], back);
  });
  render(
    page(
      text.name,
      back,
      h('p', { class: 'muted small' }, `${beltLabel(lessonBelt(id))} · ${t('sudoku.lesson')}`),
      view.el,
      stepsList,
      h('p', { class: 'guide-example' }, `💡 ${fillDigit(text.tip, ex.step.digits)}`),
      nextBtn,
    ),
  );
  paint();
}

/** The guided try: on another grid, the player finds the cells of the same technique. */
function guided(id: LessonId, ex: Example, back: () => void) {
  const s = sd();
  const text = lessonText(store.data.settings.lang, id);
  const g = geometry(ex.puzzle.length === 16 ? 4 : ex.puzzle.length === 36 ? 6 : 9);
  const showNotes = id === 'candidates' || techBelt(lessonTech(id)!) >= 2;
  const placing = ex.step.place.length > 0;
  const targets = new Set(placing ? ex.step.place.map((p) => p.cell) : ex.step.elim.map((e) => e.cell));
  const digits = placing ? ex.step.place.map((p) => p.digit) : [...new Set(ex.step.elim.map((e) => e.digit))];
  const found = new Set<number>();
  let help = false;
  let done = false;
  const msg = h('p', { class: 'sdk-guided-msg', role: 'status' }, fillDigit(placing ? t('sudoku.guidedPlace') : t('sudoku.guidedElim'), digits));
  const after = h('div', { class: 'sdk-after', hidden: true });
  const view = gridView(g, (i) => {
    if (done) return;
    const other = placing && !targets.has(i) && alsoPlaces(g, ex, lessonTech(id)!, i);
    if (targets.has(i) || other) {
      found.add(i);
      sfx.ok();
      if (other || found.size === targets.size) {
        done = true;
        s.lessons[id] = 2;
        store.save();
        msg.textContent = `🎉 ${t('sudoku.guidedDone')}`;
        after.hidden = false;
      }
    } else {
      sfx.bad();
      help = true;
      msg.textContent = t('sudoku.guidedWrong');
    }
    paint();
  });
  const paint = () =>
    view.paint({
      values: ex.values,
      givens: parse(ex.puzzle).map((v) => v > 0),
      notes: showNotes ? ex.cand : ex.values.map(() => 0),
      units: help || done ? ex.step.units : [],
      pattern: help || done ? ex.step.cells : [],
      patternDigits: ex.step.digits,
      elim: done && !placing ? ex.step.elim : ex.step.elim.filter((e) => found.has(e.cell)),
      place: ex.step.place.filter((p) => found.has(p.cell) || done),
    });
  after.append(
    h('button', { class: 'btn primary big', onClick: () => void practice(id) }, `🧩 ${t('sudoku.practiceGrid')}`),
    h('button', { class: 'btn', onClick: back }, t('sudoku.backPath')),
  );
  render(page(text.name, back, h('p', { class: 'muted small' }, `✋ ${t('sudoku.tryIt')}`), view.el, msg, after));
  paint();
}

/**
 * Another cell where the same single technique places a digit right now: a right answer too, even if it is not the
 * one of the example.
 */
function alsoPlaces(g: ReturnType<typeof geometry>, ex: Example, tech: TechId, i: number): boolean {
  if (ex.values[i]) return false;
  const c = ex.cand;
  if (tech === 'nakedSingle') return popcount(c[i]) === 1;
  if (tech === 'fullHouse') return g.unitsOf[i].some((u) => g.units[u].filter((j) => !ex.values[j]).length === 1);
  if (tech === 'hiddenSingle')
    return g.unitsOf[i].some((u) => digitsOf(c[i]).some((d) => g.units[u].filter((j) => !ex.values[j] && c[j] & bit(d)).length === 1));
  return false;
}

/** A practice grid that needs the lesson's technique (small grids for the white belt). */
async function practice(id: LessonId) {
  const b = lessonBelt(id);
  if (b === 0) return playBelt(0, 'practice');
  return practiceGrid(b, lessonTech(id)!);
}

/** One more grid with a lesson's technique; `b` is the lesson's belt. */
async function practiceGrid(b: number, tech: TechId) {
  if (!okToReplace()) return;
  // The bank of the technique's belt, among the grids that use it.
  const deal = await dealFromBank(Math.max(1, techBelt(tech) === 0 ? 1 : techBelt(tech)), 0.2 + secureRandom() * 0.4, tech === 'hiddenSingle' ? undefined : tech);
  launch(newGame('practice', b, deal, { tech }));
}

/** The very first lesson: the rules on a 4×4 grid, then a first 4×4 grid to play with every aid. */
function showRulesLesson(back: () => void) {
  const s = sd();
  const text = lessonText(store.data.settings.lang, 'rules');
  const deal = dealSmall(4, true, 'synapse-dojo/sudoku-lesson/rules/0');
  const g = geometry(4);
  const values = parse(deal.puzzle);
  const view = gridView(g);
  let stage = 0;
  const unitsByStage = [[0], [4], [8]];
  const stepsList = h('ol', { class: 'how-steps sdk-lesson-steps' }, ...text.steps.map((st) => h('li', {}, st)));
  const nextBtn = h('button', { class: 'btn primary big' });
  const paint = () => {
    view.paint({ values, givens: values.map((v) => v > 0), notes: values.map(() => 0), units: unitsByStage[stage] });
    [...stepsList.children].forEach((li, i) => li.classList.toggle('on', i <= stage));
    nextBtn.textContent = stage < 2 ? `${t('sudoku.next')} ›` : `▶ ${t('sudoku.firstGrid')}`;
  };
  nextBtn.addEventListener('click', () => {
    if (stage < 2) {
      stage++;
      paint();
      return;
    }
    s.lessons.rules = Math.max(1, s.lessons.rules ?? 0);
    store.save();
    launch(newGame('lesson', 0, deal, { tech: 'rules' }), back);
  });
  render(page(text.name, back, view.el, stepsList, h('p', { class: 'guide-example' }, `💡 ${text.tip}`), nextBtn));
  paint();
}

// ---------- exams ----------

function showExamIntro() {
  const s = sd();
  const b = s.belt;
  render(
    page(
      t('sudoku.exam'),
      hub,
      h(
        'div',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, '📝'),
        h('h2', {}, `${t('sudoku.exam')} · ${beltLabel(b)}`),
        h('p', {}, t('sudoku.examLead')),
        h('p', { class: 'small muted' }, t('sudoku.examAids')),
        h(
          'button',
          {
            class: 'btn primary big',
            onClick: () => {
              if (!okToReplace()) return;
              s.exam = { belt: b, results: [] };
              store.save();
              void examNext();
            },
          },
          `▶ ${t('sudoku.examGo')}`,
        ),
      ),
    ),
  );
}

async function examNext() {
  const s = sd();
  if (!s.exam) return hub();
  if (s.game?.kind === 'exam') return launch(s.game);
  launch(newGame('exam', s.exam.belt, await dealExam(s.exam.belt)));
}

function examGridDone(clean: boolean, r: SudokuResult, gained: number) {
  const s = sd();
  const exam = s.exam!;
  exam.results.push(clean);
  const passes = exam.results.filter(Boolean).length;
  const fails = exam.results.length - passes;
  store.save();
  if (passes >= 2 || fails >= 2) {
    s.exam = null;
    if (passes >= 2) {
      s.earned[String(exam.belt)] = todayKey();
      s.belt = Math.min(7, exam.belt + 1);
      countBelt(s.belt);
      store.bump('sudokuBelts');
      store.save();
      void sendBelts();
      return resultScreen({ title: t('sudoku.examPassed', { belt: beltInline(s.belt) }), r, gained, text: t('sudoku.examPassedText') });
    }
    store.save();
    return resultScreen({ title: t('sudoku.examFailed'), r, gained, text: t('sudoku.examFailedText'), icon: '🌱', quiet: true });
  }
  resultScreen({
    title: t('sudoku.examGrid', { n: exam.results.length }),
    r,
    gained,
    text: clean ? t('sudoku.examClean') : t('sudoku.examHinted'),
    extra: h('button', { class: 'btn primary big', onClick: () => void examNext() }, `▶ ${t('sudoku.examContinue')}`),
  });
}

// ---------- placement test ----------

const PLACEMENT_BELTS = [1, 3, 4];

function placementIntro() {
  const s = sd();
  render(
    page(
      t('sudoku.placement'),
      hub,
      h(
        'div',
        { class: 'card intro' },
        h('div', { class: 'intro-icon' }, '🎯'),
        h('h2', {}, t('sudoku.placement')),
        h('p', {}, t('sudoku.placementLead')),
        h(
          'button',
          {
            class: 'btn primary big',
            onClick: () => {
              s.placement = [];
              store.save();
              void placementNext();
            },
          },
          `▶ ${t('sudoku.examGo')}`,
        ),
        h('button', { class: 'btn', onClick: () => placementEnd() }, t('sudoku.placementSkip')),
      ),
    ),
  );
}

async function placementNext() {
  const s = sd();
  if (!s.placement) return hub();
  if (s.game?.kind === 'placement') return launch(s.game);
  const b = PLACEMENT_BELTS[s.placement.length];
  if (b === undefined) return placementEnd();
  launch(newGame('placement', b, await dealFromBank(b, 0.6)));
}

function placementGridDone(ok: boolean, r: SudokuResult, gained: number) {
  const s = sd();
  s.placement!.push(ok);
  store.save();
  if (!ok || s.placement!.length >= PLACEMENT_BELTS.length) return placementEnd(r, gained);
  resultScreen({
    title: t('sudoku.examGrid', { n: s.placement!.length }),
    r,
    gained,
    extra: h(
      'div',
      { class: 'row' },
      h('button', { class: 'btn primary', onClick: () => void placementNext() }, `▶ ${t('sudoku.examContinue')}`),
      h('button', { class: 'btn', onClick: () => placementEnd() }, t('sudoku.placementStop')),
    ),
  });
}

/** Ends the placement test: the belt after the hardest grid solved (the lessons below stay open to review). */
function placementEnd(r?: SudokuResult, gained = 0, after: () => void = hub) {
  const s = sd();
  const solved = (s.placement ?? []).filter(Boolean).length;
  const belt = [1, 2, 4, 5][solved];
  s.placement = null;
  if (s.game?.kind === 'placement') s.game = null;
  if (belt > s.belt) countBelt(belt);
  s.belt = Math.max(s.belt, belt);
  for (let b = 0; b < belt; b++) s.earned[String(b)] ??= todayKey();
  s.lessons.rules = 2;
  store.save();
  void sendBelts();
  if (!r) return after();
  resultScreen({ title: t('sudoku.placementResult', { belt: beltInline(belt) }), r, gained, text: t('sudoku.placementText') });
}

// ---------- daily sudoku ----------

/** The daily sudoku, from the boards' empty "today" tab. */
export const openDailySudoku = () => showDailySudoku();

function showDailySudoku(fresh = false, gained = 0, played?: { game: SudokuGameSave; r: SudokuResult; report: Promise<{ pts: number; daily?: DailyBoard } | null> }) {
  const s = sd();
  // A grid just finished shows its own result, even when midnight passed while playing.
  const date = played?.game.date ?? todayKey();
  const done = s.daily?.date === date ? s.daily : null;
  const n = sudokuNumber(date);
  if (!done) {
    const g = s.game?.kind === 'daily' && s.game.date === date ? s.game : null;
    render(
      page(
        t('sudoku.daily', { n }),
        hub,
        h(
          'div',
          { class: 'card intro' },
          h('div', { class: 'intro-icon' }, '📅'),
          h('h2', {}, t('sudoku.daily', { n })),
          h('p', {}, t('sudoku.dailyLead')),
          h('p', { class: 'small muted' }, beltLabel(s.belt)),
          h(
            'button',
            {
              class: 'btn primary big',
              onClick: async () => {
                if (g) return launch(g);
                if (!okToReplace()) return;
                launch(newDaily(date, await dealDaily(s.belt, date)));
              },
            },
            g ? `▶ ${t('sudoku.resume')}` : `▶ ${t('sudoku.play')}`,
          ),
        ),
      ),
    );
    return;
  }
  const status = h('p', { class: 'muted small', role: 'status', hidden: true });
  const share = async () => {
    const text = `${APP_NAME} · ${t('sudoku.daily', { n })} ${BELT_LIST[done.belt].emoji}\n⏱️ ${clock(done.secs)} · 💡 ${done.hints} · ❌ ${done.errors}\n${SITE_URL}${sudokuPath(store.data.settings.lang)}`;
    try {
      if (navigator.share) return void (await navigator.share({ text }));
      await navigator.clipboard.writeText(text);
      status.textContent = t('settings.linkCopied');
      status.hidden = false;
    } catch {
      /* cancelled or unavailable */
    }
  };
  const streak = dailyStreak();
  const boardBox = h('div', { class: 'sdk-daily-board' });
  const card = h(
    'div',
    { class: 'card result daily-result' },
    h('div', { class: 'intro-icon' }, '✅'),
    h('h2', {}, t('sudoku.daily', { n })),
    h('p', { class: 'daily-line' }, `${BELT_LIST[done.belt].emoji} ⏱️ ${clock(done.secs)} · 💡 ${done.hints} · ❌ ${done.errors}`),
    streak > 1 ? h('p', {}, `🔥 ${t('sudoku.dailyStreak', { n: streak })}`) : null,
    ((line) => (line ? h('p', { class: 'fe-hung' }, line) : null))(festeHungLine(s.dailyDays)),
    gained ? h('div', { class: 'xp-gain' }, h('span', { class: 'xp-chip' }, `+${gained} XP`)) : null,
    played ? reminderAsk() : null,
    h('button', { class: 'btn primary big', onClick: share }, `📤 ${t('daily.share')}`),
    status,
    boardBox,
    h('p', { class: 'muted small' }, t('sudoku.dailyNext', { time: untilMidnight() })),
    h('button', { class: 'btn', onClick: hub }, t('sudoku.backHub')),
  );
  render(page(t('sudoku.daily', { n }), hub, card));
  void fillDailyBoard(boardBox, done.belt, date, played);
  if (fresh) {
    sfx.fanfare();
    setTimeout(() => burstConfetti(card), 200);
  }
}

/**
 * Under the daily result: where this time stands inside the belt (never a global ranking), the first three, and the
 * duel of the day with someone of the same belt who solved the same grid. Without an identity, an offer to join in.
 */
async function fillDailyBoard(box: HTMLElement, belt: number, date: string, played?: { game: SudokuGameSave; r: SudokuResult; report: Promise<{ pts: number; daily?: DailyBoard } | null> }) {
  if (!onlineAvailable()) return;
  if (!hasIdentity()) {
    if (!played) return;
    const human = h('div', { class: 'turnstile-box' });
    const join = h('button', { class: 'btn' }, `⚔️ ${t('sudoku.dailyCompare')}`);
    join.addEventListener('click', async () => {
      join.disabled = true;
      try {
        await asDueler(human, async () => undefined);
        const again = reportSolved(played.game, played.r);
        void fillDailyBoard(box, belt, date, { ...played, report: again });
      } catch {
        join.disabled = false;
      }
    });
    box.replaceChildren(h('p', { class: 'small muted' }, t('sudoku.dailyCompareSub')), join, human);
    return;
  }
  let board: DailyBoard | null | undefined = null;
  try {
    board = played ? (await played.report)?.daily : await fetchDaily(belt, date);
  } catch {
    board = null;
  }
  if (!box.isConnected) return;
  // The identity was forgotten by the server (a long pause): the offer to join in, which sends the time again.
  if (!board && played && !hasIdentity()) return fillDailyBoard(box, belt, date, played);
  if (!board) return;
  const row = (r: DailyBoard['top'][number]) =>
    h('li', { class: r.me ? 'me' : '' }, `${r.rank}. ${r.me ? t('sudoku.ch.you') : nickname(r.name)} · ${clock(Math.round(r.ms / 1000))}`);
  const parts: HTMLElement[] = [h('h3', {}, `🏅 ${t('sudoku.dailyBoard', { belt: beltLabel(belt) })}`)];
  if (board.faster !== null) parts.push(h('p', {}, t('sudoku.dailyFaster', { p: board.faster, n: board.count })));
  else parts.push(h('p', { class: 'small muted' }, t('sudoku.dailyFirst')));
  parts.push(h('ol', { class: 'sdk-board-list' }, ...board.top.map(row), ...(board.near.length ? [h('li', { class: 'gap' }, '…'), ...board.near.map(row)] : [])));
  const rival = board.rival;
  if (rival && played) {
    parts.push(
      h(
        'button',
        { class: 'btn primary', onClick: () => void import('./sudokuChallenge').then((m) => m.dailyDuel(played.game.puzzle, belt, played.r, rival, () => showDailySudoku())) },
        `⚔️ ${t('sudoku.dailyDuelWith', { name: nickname(rival.name) })}`,
      ),
    );
  }
  box.replaceChildren(...parts);
}

/**
 * Right after a daily sudoku is solved, the offer to turn on the reminder, while it is off and the browser can show
 * one; turned down twice, it is never shown again. During the holidays it speaks of tomorrow's ornament.
 */
function reminderAsk(): HTMLElement | null {
  const s = sd();
  if (s.reminder || s.rmAsk >= 2 || !pushSupported() || pushDenied()) return null;
  // Tomorrow is one of the holidays' 14 days (23/12 to 5/1): tomorrow's ornament.
  const tomorrow = festeSeason()?.days.includes(todayKey(new Date(Date.now() + 864e5)));
  const title = tomorrow ? t('sudoku.rmAsk.titleFe') : t('sudoku.rmAsk.title');
  countSudoku('rm_seen_sdk');
  const box: HTMLElement = h(
    'div',
    { class: 'sdk-rm-ask' },
    h('p', {}, h('b', {}, `🔔 ${title}`), h('br'), h('span', { class: 'small muted' }, t('sudoku.rmAsk.sub'))),
    h('button', { class: 'btn primary', onClick: () => openSudokuReminders(() => showDailySudoku()) }, t('sudoku.rm.turnOn')),
    h(
      'button',
      {
        class: 'btn ghost small',
        onClick: () => {
          s.rmAsk += 1;
          store.save();
          box.remove();
        },
      },
      t('sudoku.rmAsk.no'),
    ),
  );
  return box;
}

function dailyStreak(): number {
  const days = new Set(sd().dailyDays);
  let n = 0;
  const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(todayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function untilMidnight(): string {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
}
