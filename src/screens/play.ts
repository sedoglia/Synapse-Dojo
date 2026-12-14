import { h, todayKey, pick, seededStream, useGameStream } from '../dom';
import { Ctx, Aborted, type Mode } from '../ctx';
import type { Rival } from '../duel';
import { sfx } from '../audio';
import { store, NEURO_SCALE } from '../storage';
import { t } from '../i18n';
import { render, page, onBack, countUp, rankName, sparkline, xpBar, howBox } from '../ui';
import { dailyCheckBattery, byId, type Exercise, type ExerciseResult } from '../exercises';
import { nextPlan, markPlanDone } from '../stats';
import { exampleCard } from '../examples';
import { XP, addXp, playerLevel, checkBadges, streakMultiplier, rollSurprise, type Badge } from '../rewards';
import { shareOffer } from '../share';
import { syncBoard, countFunnel } from '../board';
import { DETRAIN_DAYS } from '../adaptive';
import { showHome } from './home';
import { showTraining } from './training';

const pace = () => (store.data.settings.relaxed ? 1.4 : 1);
export const levelText = (ex: Exercise, level: number) => ex.levelLabel?.(Math.round(level)) ?? String(Math.round(level));

export function whyBox(ex: Exercise): HTMLElement {
  return h('details', { class: 'why' }, h('summary', {}, `🔬 ${t('common.why')}`), h('p', {}, t(ex.why)));
}

/** Starting level: the saved one, a step lower after a long break (skills fade without practice). */
function startLevel(ex: Exercise): number {
  if (!ex.levels) return 1;
  const { min, max } = ex.levels;
  const saved = Math.min(max, Math.max(min, store.level(ex.id, ex.levels.start)));
  const last = store.lastPlayed(ex.id);
  if (!last) return saved;
  const days = (Date.now() - new Date(last).getTime()) / 86_400_000;
  return days > DETRAIN_DAYS ? Math.max(ex.levels.min, saved - 1) : saved;
}

type IntroChoice = 'start' | 'practice' | null;

export function burstConfetti(container: HTMLElement) {
  const colors = ['#f59e0b', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6', '#ef4444'];
  const n = 28;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-particle';
    const angle = (i / n) * 2 * Math.PI + (Math.random() - 0.5) * 0.4;
    const distance = 70 + Math.random() * 110;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 40;
    const color = colors[i % colors.length];
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    p.style.backgroundColor = color;
    p.style.left = '50%';
    p.style.top = '30%';
    frag.append(p);
  }
  container.style.position = 'relative';
  container.append(frag);
  setTimeout(() => {
    container.querySelectorAll('.confetti-particle').forEach((el) => el.remove());
  }, 1200);
}

/**
 * Intro card with an illustrated example. First-timers are steered to a guided practice round.
 * `fromPage`: opened from the game's page on the site, which has just explained the game: the buttons come first,
 * right under the name, with Start as the main one, so the first tap needs no scrolling; the explanation stays below.
 */
export function intro(ex: Exercise, step: string | null, fromPage = false): Promise<IntroChoice> {
  return new Promise((resolve) => {
    const level = ex.levels && store.hasLevel(ex.id) ? store.level(ex.id, ex.levels.start) : null;
    const canPractice = ex.practice !== false;
    const firstTime = !fromPage && canPractice && !store.data.practiced.includes(ex.id);
    const startBtn = h('button', { class: `btn big ${firstTime ? '' : 'primary'}`, onClick: () => resolve('start') }, t('common.start'));
    const practiceBtn = canPractice
      ? h('button', { class: `btn big ${firstTime ? 'primary' : 'ghost'}`, onClick: () => resolve('practice') }, `🎓 ${t('intro.practice')}`)
      : null;
    const buttons = h('div', { class: 'row' }, ...(firstTime ? [practiceBtn, startBtn] : [startBtn, practiceBtn]));
    render(
      page(
        step ?? t(ex.name),
        () => resolve(null),
        h(
          'div',
          { class: 'card intro' },
          h('div', { class: 'intro-icon' }, ex.icon),
          h('h2', {}, t(ex.name)),
          h('span', { class: `chip domain-${ex.domain}` }, t(`domain.${ex.domain}`)),
          fromPage ? buttons : null,
          h('p', {}, t(ex.desc)),
          howBox(ex.how),
          exampleCard(ex.id, t(ex.example)),
          level !== null ? h('div', { class: 'muted' }, `${t('common.level')}: ${levelText(ex, level)}`) : null,
          ex.levels ? h('p', { class: 'tip' }, `💡 ${t('intro.tip')}`) : null,
          firstTime ? h('p', { class: 'muted small' }, t('intro.practiceFirst')) : null,
          fromPage ? null : buttons,
          whyBox(ex),
        ),
      ),
    );
  });
}

/**
 * Runs a single exercise in the play view. Returns null if the player quit. `daily` is set for the daily challenge,
 * `seed` for a duel: the game then draws its trials from it (see `gameRandom` in dom.ts), so both players get the same.
 * `rival` in the fast games of a duel, for whoever plays second: after each answer, how many the first player had
 * right at that same point (a live ghost, see LIVE_GAMES in duel.ts).
 */
export async function runExercise(
  ex: Exercise,
  mode: Mode,
  level: number,
  daily: Ctx['daily'] = null,
  seed: string | null = null,
  rival: Rival | null = null,
): Promise<{ res: ExerciseResult; ctx: Ctx; ms: number } | null> {
  const bar = h('div', { class: 'progress-fill' });
  const label = h('span', { class: 'progress-label' });
  const combo = h('span', { class: 'combo' });
  const toasts = h('div', { class: 'toasts' });
  const stage = h('div', { class: `stage stage-${ex.id}` });
  const rivalLine = rival ? h('div', { class: 'rival-line' }) : null;
  const showRival = (done: number) => {
    if (!rival || !rivalLine) return;
    const n = rival.marks.slice(0, done).reduce((a, b) => a + b, 0);
    rivalLine.textContent = `👤 ${t('duel.live', { name: rival.name, n })}`;
  };
  showRival(0);

  const toast = (text: string, kind: 'up' | 'down' | 'hint') => {
    if (kind === 'hint') toasts.replaceChildren();
    const el = h('div', { class: `toast ${kind}` }, kind === 'up' ? `⬆ ${t('common.level')}` : kind === 'down' ? `⬇ ${t('common.level')}` : text);
    toasts.append(el);
    if (kind === 'up') sfx.levelUp();
    setTimeout(() => el.remove(), kind === 'hint' ? 3200 : 1400);
  };

  // A duel is played at the same pace by both: the relaxed pace would give one of them more time.
  const ctx = new Ctx(stage, mode, level, mode === 'duel' ? 1 : pace(), {
    progress: (fraction, text) => {
      bar.style.width = `${Math.round(fraction * 100)}%`;
      label.textContent = text;
    },
    combo: (n) => {
      combo.textContent = n >= 3 ? `🔥 ×${n}` : '';
      combo.classList.toggle('on', n >= 3);
      if (n >= 3) {
        combo.classList.remove('bump');
        void combo.offsetWidth;
        combo.classList.add('bump');
      }
    },
    toast,
    answer: (ok, streak, opts) => {
      showRival(ctx.trials.length);
      if (ok) {
        if (opts.sound === 'zen') sfx.zen(streak);
        else if (opts.sound !== 'none') sfx.ok(streak);
      } else {
        sfx.bad();
        if (mode === 'practice') toast(t(ex.example), 'hint');
      }
      if (opts.subtle) return;
      // Big ✓/✗ in the middle plus a coloured glow around the screen: impossible to miss.
      verdict.className = `verdict ${ok ? 'ok' : 'bad'}`;
      verdict.replaceChildren(
        h('span', { class: 'verdict-icon' }, ok ? '✓' : '✗'),
        h('span', { class: 'verdict-text' }, ok ? t('fb.right') : t('fb.wrong')),
      );
      if (!ok && opts.was) verdict.append(h('span', { class: 'verdict-was' }, t('fb.was', { v: opts.was })));
      if (opts.note) verdict.append(h('span', { class: 'verdict-was' }, opts.note));
      void verdict.offsetWidth; // restart the animation
      verdict.classList.add('show');
      clearTimeout(hideVerdict); // also hides it when animations are reduced
      hideVerdict = setTimeout(() => verdict.classList.remove('show'), ok ? 600 : 1200);
      playView.classList.remove('glow-ok', 'glow-bad');
      void playView.offsetWidth;
      playView.classList.add(ok ? 'glow-ok' : 'glow-bad');
    },
  });
  ctx.fresh = mode === 'train' && !store.hasLevel(ex.id);
  ctx.daily = daily;
  const verdict = h('div', { class: 'verdict' });
  let hideVerdict: ReturnType<typeof setTimeout> | undefined;

  // Quitting takes a second tap within a few seconds, so a stray touch on ✕ does not throw away the round.
  // A tap rather than a dialog: a dialog would stop the clock and spoil the timed trial under way.
  let quitArmed: ReturnType<typeof setTimeout> | undefined;
  const quitBtn = h('button', { class: 'icon-btn quit-btn', 'aria-label': t('common.quit'), onClick: () => askQuit() }, '✕');
  const askQuit = () => {
    if (ctx.aborted) return;
    if (quitArmed) {
      clearTimeout(quitArmed);
      ctx.abort();
      return;
    }
    quitBtn.classList.add('armed');
    quitBtn.setAttribute('aria-label', t('play.quitAgain'));
    toast(t('play.quitAgain'), 'hint');
    quitArmed = setTimeout(() => {
      quitArmed = undefined;
      quitBtn.classList.remove('armed');
      quitBtn.setAttribute('aria-label', t('common.quit'));
    }, 3000);
  };

  const playView = h(
    'div',
    { class: `play ${mode === 'practice' ? 'practice' : ''}` },
    h(
      'header',
      { class: 'play-bar' },
      quitBtn,
      mode === 'practice' ? h('span', { class: 'practice-tag' }, `🎓 ${t('practice.tag')}`) : null,
      h('div', { class: 'progress' }, bar),
      combo,
      label,
    ),
    rivalLine,
    toasts,
    verdict,
    stage,
  );
  // The phone's Back quits at once: a second Back with no tap in between could close the whole app (see nav.ts).
  render(onBack(playView, () => ctx.abort()));

  let restore = () => {};
  try {
    for (const n of ['3', '2', '1']) {
      stage.replaceChildren(h('div', { class: 'countdown' }, n));
      sfx.tick();
      await ctx.wait(600);
    }
    stage.replaceChildren();
    sfx.go();
    restore = useGameStream(seed ? seededStream(seed) : null);
    const started = performance.now();
    const res = await ex.run(ctx);
    return { res, ctx, ms: performance.now() - started };
  } catch (e) {
    if (e instanceof Aborted) return null;
    throw e;
  } finally {
    restore(); // from here on, chance is secure again
    clearTimeout(quitArmed);
    ctx.abort(); // releases any listener an exercise might still hold
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
}

/** "Practice done" interstitial; resolves true to start the real round. */
export function practiceDone(ex: Exercise): Promise<boolean> {
  return new Promise((resolve) => {
    sfx.fanfare();
    render(
      page(
        t(ex.name),
        () => resolve(false),
        h(
          'div',
          { class: 'card result' },
          h('div', { class: 'intro-icon' }, '🎓'),
          h('h2', {}, t('practice.done')),
          h('p', { class: 'muted' }, t('practice.doneSub')),
          h('button', { class: 'btn primary big', onClick: () => resolve(true) }, t('common.start')),
        ),
      ),
    );
  });
}

function badgeList(badges: Badge[]): HTMLElement | null {
  if (!badges.length) return null;
  return (
    shareOffer(badges) ??
    h(
      'div',
      { class: 'new-badges' },
      h('b', {}, `🏅 ${t('result.newBadge')}`),
      ...badges.map((b) => h('div', { class: 'badge-pill' }, h('span', {}, b.icon), h('span', {}, t(b.name)))),
    )
  );
}

/** Extra XP shown as separate chips, so each reward is noticed on its own. */
interface XpExtras {
  streak?: { mult: number; xp: number };
  welcome?: number;
}

function xpLine(gained: number, levelUp: boolean, extras: XpExtras = {}): HTMLElement {
  const p = playerLevel();
  return h(
    'div',
    { class: 'xp-gain' },
    h('span', { class: 'xp-chip' }, `+${gained} XP`),
    extras.streak && extras.streak.xp > 0
      ? h('span', { class: 'xp-chip extra' }, t('reward.streak', { m: extras.streak.mult.toFixed(1), xp: extras.streak.xp }))
      : null,
    extras.welcome ? h('span', { class: 'xp-chip extra' }, t('reward.welcome', { xp: extras.welcome })) : null,
    levelUp ? h('b', { class: 'level-up' }, `🎉 ${t('level.up', { n: p.level })}`) : null,
    xpBar(p.level, store.data.xp, p.from, p.to),
  );
}

/** The surprise bonus card: deliberately bigger and shinier than the routine rewards around it. */
function surpriseCard(xp: number): HTMLElement {
  return h(
    'div',
    { class: 'surprise-card' },
    h('span', { class: 'surprise-icon' }, '✨🧠✨'),
    h('b', {}, t('reward.surprise')),
    h('span', {}, t('reward.surpriseSub', { xp })),
  );
}

type After = 'retry' | 'next' | 'menu' | 'quit';

/**
 * Intro → (optional practice) → exercise → saved result. `step` is set inside the daily plan. `fromPage`: the first
 * round of a visit from the game's page on the site, whose start and end are counted anonymously (countFunnel).
 */
async function practiceRound(ex: Exercise, step: { i: number; n: number } | null, fromPage = false): Promise<After> {
  const choice = await intro(ex, step ? t('plan.step', step) : null, fromPage);
  if (!choice) return 'quit';
  if (fromPage) countFunnel('started');

  if (!store.data.practiced.includes(ex.id)) {
    store.data.practiced.push(ex.id);
    store.save();
  }
  if (choice === 'practice') {
    const practice = await runExercise(ex, 'practice', ex.levels?.start ?? 1);
    if (!practice) return 'quit';
    addXp(XP.practice);
    if (!(await practiceDone(ex))) return 'quit';
  }

  const before = startLevel(ex);
  const run = await runExercise(ex, 'train', before);
  if (!run) return 'quit';
  const { res, ctx } = run;
  // Checked before the run is saved: the first exercise of the day earns a welcome-back bonus.
  const firstToday = !store.activeDays().has(todayKey());

  const prevBest = store.best(ex.id);
  const score = Math.round(res.score);
  store.addRun({ ex: ex.id, date: todayKey(), score, detail: res.detail });
  if (res.level !== undefined) store.setLevel(ex.id, res.level);
  syncBoard();
  if (fromPage) countFunnel('done');
  store.data.bestStreak = Math.max(store.data.bestStreak, ctx.bestStreak);
  store.bump('levelUps', ctx.levelUps);
  const isBest = prevBest === null || score > prevBest;
  const speedBonusEarned = res.speedBonus ?? (res.timeBonus !== undefined ? res.timeBonus >= 3 : ctx.isSpeedBonus);
  if (speedBonusEarned) {
    store.bump('speedBonuses');
  }
  if (new Date().getHours() < 9) {
    store.bump('earlyBird');
  }
  // Level-ups are capped so one lucky session can't outweigh steady daily practice.
  const baseXp =
    XP.exercise +
    (isBest && prevBest !== null ? XP.best : 0) +
    Math.min(ctx.levelUps, 4) * XP.levelUp +
    (speedBonusEarned ? XP.speed : 0);
  const mult = streakMultiplier();
  const streakXp = Math.round(baseXp * (mult - 1));
  const welcomeXp = firstToday ? XP.welcome : 0;
  const surprise = rollSurprise();
  if (surprise) store.bump('surprises');
  const xp = addXp(baseXp + streakXp + welcomeXp + surprise);
  const badges = checkBadges();
  if (isBest || badges.length) {
    sfx.fanfare();
  } else if (speedBonusEarned || surprise) {
    sfx.coins();
  }
  if (surprise) setTimeout(() => sfx.sparkle(), 450);
  // Goal gradient (Hull 1932; Kivetz et al. 2006): a near miss on the record is a reason to try once more.
  const gap = prevBest !== null && !isBest ? prevBest - score : 0;

  const history = (store.data.history[ex.id] ?? []).map((p) => p.level);
  const first = history[0];
  const now = history[history.length - 1];
  const change = res.level === undefined ? 0 : Math.round(res.level) - Math.round(before);
  const message = change > 0 ? t('result.msgUp') : change < 0 ? t('result.msgDown') : t('result.msgSame');

  const num = h('div', { class: 'big-score' }, '0');
  return new Promise<After>((resolve) => {
    const resultCard = h(
      'div',
      { class: 'card result' },
      h('div', { class: 'intro-icon' }, ex.icon),
      h('h2', {}, t(ex.name)),
      num,
      h('div', { class: 'muted' }, `/ 100 · ${res.detail}${res.timeBonus ? ` · ⚡ ${t('result.timeBonus', { n: res.timeBonus })}` : ''}`),
      ctx.bestStreak >= 3 ? h('div', { class: 'muted' }, `🔥 ${t('result.combo', { n: ctx.bestStreak })}`) : null,
      speedBonusEarned ? h('div', { class: 'badge-speed' }, `⚡ ${t('result.speedBonus')}`) : null,
      isBest
        ? h('div', { class: 'badge-best' }, `🏆 ${t('common.newBest')}`)
        : gap > 0 && gap <= 5
          ? h('div', { class: 'near-best' }, `🎯 ${t('result.nearBest', { n: gap })} (${t('common.best')}: ${prevBest})`)
          : h('div', { class: 'muted' }, `${t('common.best')}: ${prevBest}`),
      ex.levels && res.level !== undefined
        ? h(
            'div',
            { class: 'level-box' },
            h(
              'div',
              { class: `level-change ${change > 0 ? 'up' : change < 0 ? 'down' : ''}` },
              change === 0
                ? `${t('common.level')}: ${levelText(ex, res.level)}`
                : t('common.levelChange', { from: levelText(ex, before), to: levelText(ex, res.level) }),
            ),
            h('p', { class: 'muted small' }, message),
            history.length >= 2
              ? h(
                  'div',
                  { class: 'history' },
                  h('small', { class: 'muted' }, t('result.history')),
                  sparkline(history.slice(-20)),
                  now !== first
                    ? h('small', { class: 'muted' }, t('result.sinceFirst', { pct: `${now > first ? '+' : ''}${Math.round(((now - first) / Math.max(1, first)) * 100)}%` }))
                    : null,
                )
              : null,
          )
        : null,
      surprise ? surpriseCard(surprise) : null,
      xpLine(xp.gained, xp.levelUp, { streak: { mult, xp: streakXp }, welcome: welcomeXp }),
      badgeList(badges),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'btn', onClick: () => resolve('menu') }, t('common.menu')),
        step
          ? h('button', { class: 'btn primary', onClick: () => resolve('next') }, t('common.next'))
          : h('button', { class: 'btn primary', onClick: () => resolve('retry') }, t('common.retry')),
      ),
    );
    render(page(t('result.title'), () => resolve('menu'), resultCard));
    countUp(num, score);
    if (isBest || badges.length || score >= 85) {
      setTimeout(() => burstConfetti(resultCard), 200);
    }
  });
}

/** `fromPage`: opened from the game's page on the site (see practiceRound); only its first round counts as such. */
export async function playPractice(ex: Exercise, onDone: () => void = showTraining, fromPage = false) {
  let after = await practiceRound(ex, null, fromPage);
  while (after === 'retry') after = await practiceRound(ex, null);
  onDone();
}

const CHEERS = ['🎉', '💪', '🌟', '🚀', '🧠'];

/** Plays the current workout; if it's already complete, starts another one with different exercises. */
export async function playPlan() {
  const plan = nextPlan();
  const n = plan.exercises.length;
  for (let i = 0; i < n; i++) {
    const ex = plan.exercises[i];
    if (plan.done.has(ex.id)) continue;
    const after = await practiceRound(ex, { i: i + 1, n });
    if (after === 'quit') return showHome();
    markPlanDone(ex.id); // the result is saved once the round ends, even if the player then goes to the menu
    if (after === 'menu') return showHome();
  }

  store.bump('plans');
  if (new Date().getHours() < 9) {
    store.bump('earlyBird');
  }
  const xp = addXp(XP.plan);
  const badges = checkBadges();
  const reward = xpLine(xp.gained, xp.levelUp);
  sfx.fanfare();
  render(
    page(
      plan.round > 1 ? t('plan.titleN', { n: plan.round }) : t('plan.title'),
      showHome,
      h(
        'div',
        { class: 'card result' },
        h('div', { class: 'intro-icon' }, pick(CHEERS)),
        h('h2', {}, t('plan.done')),
        h('p', { class: 'muted' }, t('plan.doneSub')),
        reward,
        // Zeigarnik / loss aversion: name tomorrow's open goal so the session ends with a reason to come back.
        h('p', { class: 'tomorrow-hook' }, t('plan.tomorrow', { n: store.streak() + 1 })),
        badgeList(badges),
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'btn', onClick: showHome }, t('common.menu')),
          h('button', { class: 'btn primary', onClick: playPlan }, `🏋️ ${t('plan.again')}`),
        ),
      ),
    ),
  );
}

export async function playDailyCheck() {
  const done = store.todayCheck();
  if (done) return showCheckResult(done.score, true, null);

  const battery = dailyCheckBattery();
  const parts: Record<string, number> = {};
  for (let i = 0; i < battery.length; i++) {
    const ex = battery[i];
    const choice = await intro(ex, t('common.step', { i: i + 1, n: battery.length }));
    if (!choice) return showHome();
    if (choice === 'practice') {
      if (!(await runExercise(ex, 'practice', ex.levels?.start ?? 1))) return showHome();
      if (!(await practiceDone(ex))) return showHome();
    }
    const run = await runExercise(ex, 'check', ex.levels?.start ?? 1);
    if (!run) return showHome();
    parts[ex.id] = Math.round(run.res.score);
  }

  const values = Object.values(parts);
  const score = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10);
  store.addCheck({ date: todayKey(), score, parts, v: NEURO_SCALE });
  if (new Date().getHours() < 9) {
    store.bump('earlyBird');
  }
  syncBoard();
  const xp = addXp(XP.check);
  sfx.fanfare();
  showCheckResult(score, false, xpLine(xp.gained, xp.levelUp), badgeList(checkBadges()));
}

function showCheckResult(score: number, alreadyDone: boolean, reward: HTMLElement | null, badges: HTMLElement | null = null) {
  // Results from before the scale was recalibrated can't be compared with today's.
  const checks = store.data.checks.filter((c) => c.v === NEURO_SCALE);
  const prev = checks.length >= 2 ? checks[checks.length - 2] : null;
  const rescaled = checks.length < store.data.checks.length;
  const todays = store.todayCheck();
  const num = h('div', { class: 'big-score neuro' }, '0');

  let note: string;
  if (alreadyDone) note = t('check.doneToday');
  else if (!prev) note = rescaled ? t('check.rescaled') : t('check.first');
  else {
    const d = score - prev.score;
    note = t('check.delta', { d: d >= 0 ? `+${d}` : `${d}` });
  }

  render(
    page(
      t('check.title'),
      showHome,
      h(
        'div',
        { class: 'card result' },
        h('div', { class: 'ring' }, num, h('div', { class: 'ring-max' }, '/ 1000')),
        h('div', { class: 'rank' }, rankName(score)),
        h('p', { class: 'muted' }, note),
        todays
          ? h(
              'div',
              { class: 'parts' },
              ...Object.entries(todays.parts).map(([id, partScore]) => {
                const ex = byId(id);
                const icon = ex?.icon ?? '🧩';
                const domainLabel = ex ? t(`domain.${ex.domain}`) : id;
                const exName = ex ? t(ex.name) : id;
                return h(
                  'div',
                  { class: 'part', title: exName },
                  h('span', { class: 'part-label' }, `${icon} ${domainLabel}`),
                  h('div', { class: 'part-bar' }, h('div', { style: { width: `${partScore}%` } })),
                  h('b', {}, String(partScore)),
                );
              }),
            )
          : null,
        reward,
        badges,
        h('button', { class: 'btn primary', onClick: showHome }, t('common.menu')),
      ),
    ),
  );
  countUp(num, score, 1400);
}
