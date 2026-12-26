import { h, todayKey } from '../dom';
import { store } from '../storage';
import { num, t, tIn, deviceLang, LANGS, type Lang } from '../i18n';
import { ANDROID_PACKAGE, APP_NAME } from '../config';
import { render, rankName, xpBar, langPicker, setLang, tipLine } from '../ui';
import { currentPlan } from '../stats';
import { playerLevel, nextBadge, XP } from '../rewards';
import { playDailyCheck, playPlan } from './play';
import { showTraining } from './training';
import { showDaily, dailyDoneToday } from './daily';
import { dailyNumber, dailySquares } from '../daily';
import { showProgress } from './progress';
import { showSettings } from './settings';
import { showGuide } from './guide';
import { showBoard } from './board';
import { showBoardJoin } from './boardJoin';
import { homeChallenges, homeTile } from './duels';
import { sudokuHomeCard } from './sudoku';
import { homeShown } from '../update';
import { inApp } from '../nav';
import { boardErrorText, BoardError, clearInvite, fetchBoard, fetchCommunity, joinGroup, previewGroup, socialAvailable } from '../board';

/** The suggestion to join appears from the very first visit and comes back a week after "Not now". */
const PROMPT_SNOOZE_DAYS = 7;

function snoozeDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + PROMPT_SNOOZE_DAYS);
  return todayKey(d);
}

/**
 * A gentle, dismissible reminder that the leaderboard exists, for players who never joined: it says plainly that
 * it is optional, and "Don't ask again" really means never.
 */
function promptCard(): HTMLElement | null {
  const p = store.data.boardPrompt;
  if (store.data.board || store.data.boardInvite || !socialAvailable() || p.never) return null;
  if (p.snoozed && p.snoozed > todayKey()) return null;
  const hide = (prompt: typeof p) => {
    store.data.boardPrompt = prompt;
    store.save();
    showHome();
  };
  return h(
    'section',
    { class: 'card board-prompt' },
    h('h3', {}, `🏆 ${t('prompt.title')}`),
    h('p', { class: 'small' }, t('prompt.text')),
    h(
      'div',
      { class: 'row left' },
      h('button', { class: 'btn small-btn primary', onClick: () => showBoardJoin(showHome, () => showBoard(showHome)) }, t('prompt.join')),
      h('button', { class: 'btn small-btn', onClick: () => hide({ snoozed: snoozeDate() }) }, t('prompt.later')),
      h('button', { class: 'btn small-btn ghost', onClick: () => hide({ never: true }) }, t('prompt.never')),
    ),
  );
}

/** Asked only of regulars: 3 days with some training and 5 finished exercises. */
const RATE_DAYS = 3;
const RATE_RUNS = 5;
/** "Not now" brings it back after two weeks, at most twice; then it stops on its own. */
const RATE_SNOOZE_DAYS = 14;
const RATE_MAX_SNOOZES = 2;

/** A date as a number (20261217), so it fits in the counters the save data already validates. */
const dayNumber = (d = new Date()) => Number(todayKey(d).replaceAll('-', ''));

/**
 * In the Android app, a regular player is asked once whether they would rate it on Google Play: the store's rating
 * is what tells new people the app is worth installing. Never during an exercise, never in the browser (there is no
 * store page to open), never again after rating it or "Don't ask again". It asks for a review, not for five stars,
 * and offers nothing in return, as Google Play's rules require.
 */
function rateCard(): HTMLElement | null {
  const c = store.data.counters;
  if (!inApp() || !/Android/i.test(navigator.userAgent)) return null;
  if (c.rateDone || c.rateNever || (c.rateSnoozed ?? 0) > RATE_MAX_SNOOZES) return null;
  if ((c.rateUntil ?? 0) > dayNumber()) return null;
  if (store.activeDays().size < RATE_DAYS || store.data.runs.length < RATE_RUNS) return null;
  const answer = (counter: string, value = 1) => {
    c[counter] = value;
    store.save();
  };
  const later = () => {
    const d = new Date();
    d.setDate(d.getDate() + RATE_SNOOZE_DAYS);
    answer('rateUntil', dayNumber(d));
    store.bump('rateSnoozed');
    store.save();
    showHome();
  };
  return h(
    'section',
    { class: 'card board-prompt rate-prompt' },
    h('h3', {}, `⭐ ${t('rate.title')}`),
    h('p', { class: 'small' }, t('rate.text')),
    h(
      'div',
      { class: 'row left' },
      // A real link, so the phone opens the store app; the card is gone when the player comes back.
      h('a', { class: 'btn primary', href: `market://details?id=${ANDROID_PACKAGE}`, onClick: () => (answer('rateDone'), setTimeout(showHome, 500)) }, t('settings.rate')),
      h('button', { class: 'btn', onClick: later }, t('prompt.later')),
      h('button', { class: 'btn ghost', onClick: () => (answer('rateNever'), showHome()) }, t('prompt.never')),
    ),
  );
}

/**
 * Players who first came when their language wasn't available started in English, the fallback, and stayed there.
 * When the device's language is now supported, ask once, in that language with the English underneath, and with
 * buttons that are just the two language names so either reader can answer. Never shown to someone who picked a
 * language other than English, and the answer is remembered for this device language.
 */
function langOfferCard(): HTMLElement | null {
  const offer = deviceLang();
  const current = store.data.settings.lang;
  if (offer === 'en' || current !== 'en' || store.data.langOffer === offer) return null;
  const answer = async (lang: Lang) => {
    store.data.langOffer = offer;
    if (lang !== current) await setLang(lang);
    else store.save();
    showHome();
  };
  const own = h('p', { lang: offer, dir: 'rtl' in LANGS[offer] ? 'rtl' : 'ltr' }, '…');
  // Offline, the language can't be downloaded: then only the English line stays.
  void tIn(offer, 'langOffer.text').then((text) => (text === t('langOffer.text') ? own.remove() : (own.textContent = text)));
  return h(
    'section',
    { class: 'card lang-offer' },
    h('h3', {}, `🌐 ${LANGS[offer].name}`),
    own,
    h('p', { class: 'small muted' }, t('langOffer.text')),
    h(
      'div',
      { class: 'row left' },
      h('button', { class: 'btn primary', lang: offer, onClick: () => answer(offer) }, LANGS[offer].name),
      h('button', { class: 'btn', lang: current, onClick: () => answer(current) }, LANGS[current].name),
    ),
  );
}

/** A group invite link was opened: say which group it is and offer to join (through the opt-in if needed). */
function inviteCard(): HTMLElement | null {
  const code = store.data.boardInvite;
  if (!code || !socialAvailable()) return null;
  const title = h('h3', {}, `👥 ${t('invite.title', { name: '…' })}`);
  const text = h('p', { class: 'small' }, store.data.board ? t('invite.textMember') : t('invite.text'));
  const error = h('p', { class: 'small board-error', role: 'alert' });
  const join = h('button', { class: 'btn primary', disabled: true }, t('invite.join'));
  const card = h(
    'section',
    { class: 'card board-prompt' },
    title,
    text,
    h('div', { class: 'row left' }, join, h('button', { class: 'btn ghost', onClick: () => (clearInvite(), showHome()) }, t('invite.dismiss'))),
    error,
  );
  const enter = async () => {
    const g = await joinGroup(code);
    clearInvite();
    showBoard(showHome, g.id);
  };
  previewGroup(code)
    .then(({ name, members }) => {
      title.textContent = `👥 ${t('invite.title', { name })}`;
      const size = members === 1 ? t('groups.members1') : t('groups.members', { n: members });
      if (!store.data.board) text.textContent = `${size} · ${t('invite.text')}`;
      join.disabled = false;
      join.addEventListener('click', async () => {
        if (!store.data.board) return showBoardJoin(showHome, enter, h('h3', {}, title.textContent));
        join.disabled = true;
        try {
          await enter();
        } catch (e) {
          error.textContent = boardErrorText(e);
          join.disabled = false;
        }
      });
    })
    .catch((e: unknown) => {
      // A code that no longer exists is simply forgotten; offline, the invite waits for the next visit.
      if (e instanceof BoardError && e.code === 'not_found') {
        clearInvite();
        card.remove();
      } else error.textContent = boardErrorText(e);
    });
  return card;
}

/**
 * Leaderboard shortcut, only for players who joined; the line fills in when the server answers.
 * It is seen at every visit, so it must inform rather than judge: the rank is shown in the top half,
 * otherwise how many points would move the player up (a reachable next step, never "18th of 18").
 */
function boardCard(): HTMLElement | null {
  if (!store.data.board || !socialAvailable()) return null;
  const sub = h('small', {}, t('home.boardSub'));
  fetchBoard({ metric: 'days' })
    .then((res) => {
      const me = res.me;
      if (!me) return;
      if (me.rank <= Math.ceil(res.total / 2)) {
        sub.textContent = t('home.boardRank', { rank: me.rank, n: res.total });
        return;
      }
      // The nearest player with more points: reaching their score means sharing their (higher) rank.
      const ahead = [...res.above].reverse().find((r) => r.value > me.value);
      if (!ahead) return;
      const gap = Math.round(ahead.value - me.value);
      sub.textContent = gap === 1 ? t('home.boardGap1') : t('home.boardGap', { n: gap });
    })
    .catch(() => {
      /* offline: keep the generic line */
    });
  return menuCard('🏆', t('home.board'), sub, () => showBoard(showHome));
}

/**
 * "This week N people trained": a descriptive norm about the behaviour the game asks for (training, not visits),
 * shown to everyone, members of the board or not (Goldstein, Cialdini & Griskevicius 2008). The number counts
 * everyone who trained and did not turn the anonymous count off in Settings.
 * Also on the welcome screen, for people who haven't started yet. Stays empty until the server answers; while the
 * number is too small to encourage anyone, a sentence without it says that people train here every week.
 */
export function communityLine(): HTMLElement {
  const line = h('p', { class: 'community', 'aria-live': 'polite' });
  fetchCommunity()
    .then((res) => {
      if (!res) return;
      const text = res.people === null ? t('home.communityJoin') : t('home.community', { n: num(res.people, 0) });
      line.textContent = `👥 ${text}`;
    })
    .catch(() => {
      /* offline: no line */
    });
  return line;
}

/** The heading inside a Home box: an icon and the section's name. */
const boxHead = (icon: string, title: string) =>
  h('div', { class: 'home-box-head' }, h('span', { class: 'home-box-icon', 'aria-hidden': 'true' }, icon), h('h2', {}, title));

function menuCard(icon: string, title: string, sub: string | HTMLElement, onClick: () => void, cls = '') {
  return h(
    'button',
    { class: `menu-card ${cls}`, onClick },
    h('span', { class: 'menu-icon' }, icon),
    h('span', { class: 'menu-text' }, h('b', {}, title), typeof sub === 'string' ? h('small', {}, sub) : sub),
    h('span', { class: 'chev' }, '›'),
  );
}

export function showHome() {
  const { name } = store.data;
  const streak = store.streak();
  const check = store.todayCheck();
  const plan = currentPlan();
  const planDone = plan.done.size;
  const planTitle = plan.round > 1 ? t('plan.titleN', { n: plan.round }) : t('plan.title');
  const week = store.daysThisWeek();
  const lvl = playerLevel();
  const goal = nextBadge();
  // Before the first exercise of the day: what training now is worth (a streak about to grow is a goal within reach,
  // Kivetz et al. 2006; one about to lapse is something to protect, Kahneman & Tversky 1979).
  const trainedToday = store.activeDays().has(todayKey());
  const daily = dailyDoneToday();
  const challenges = homeChallenges(showHome);
  const board = boardCard();
  const rate = rateCard();
  const streakText = streak === 0 ? t('home.streak0') : streak === 1 ? t('home.streak1') : t('home.streak', { n: streak });

  const planSub = h(
    'small',
    { class: 'plan-sub' },
    h(
      'span',
      {},
      plan.complete
        ? t('plan.againSub')
        : `${t('plan.sub', { n: plan.exercises.length })} · ${t('plan.progress', { done: planDone, n: plan.exercises.length })}`,
    ),
    h(
      'span',
      { class: 'plan-icons' },
      ...plan.exercises.map((e) => h('span', { class: plan.done.has(e.id) ? 'done' : '', title: t(e.name) }, e.icon)),
    ),
  );

  render(
    h(
      'div',
      { class: 'page home' },
      h(
        'header',
        { class: 'hero' },
        h(
          'div',
          { class: 'hero-topbar' },
          langPicker(showHome),
          h(
            'div',
            { class: 'hero-actions' },
            h('button', { class: 'icon-btn guide-btn', 'aria-label': t('guide.title'), title: t('guide.title'), onClick: () => showGuide(showHome) }, '📖'),
            h('button', { class: 'icon-btn settings-btn', 'aria-label': t('home.settings'), title: t('home.settings'), onClick: showSettings }, '⚙'),
          ),
        ),

        h('div', { class: 'logo' }, h('img', { src: './icon.svg', alt: '' }), h('span', {}, APP_NAME)),
        h('h1', {}, name ? t('home.hello', { name }) : t('onboard.title')),
        // What the app is for, until the first exercise: afterwards the space goes to what to do today.
        store.data.runs.length ? null : h('p', { class: 'muted' }, t('home.how')),
        communityLine(),
      ),
      h(
        'main',
        { class: 'content menu' },
        langOfferCard(),
        inviteCard(),
        challenges.card,
        rate,
        // The Synapse Sudoku Dojo on top as a path of its own, then the challenges of both, the brain training in a box of
        // its own and the rest (the leaderboard, the next goal) plain.
        sudokuHomeCard(showHome),
        // Playing with others, right under the Dojo and with a colour of its own: open challenges nobody sees are
        // never answered.
        challenges.box,
        // Below the challenges, so it doesn't push them off the first screen. One request at a time: the leaderboard
        // suggestion waits while the rating one is on screen.
        rate ? null : promptCard(),
        // The brain training as a path of its own, like the Dojo above it: its streak, weekly goal and level (earned
        // only here, the Dojo has belts) head the box, then what to play.
        h(
          'section',
          { class: 'home-box mind-home' },
          boxHead('🧠', t('home.secMind')),
          h(
            'div',
            { class: 'mind-home-stats' },
            h(
              'div',
              { class: 'hero-chips' },
              h('div', { class: `streak ${streak ? 'on' : ''}` }, `🔥 ${streakText}`),
              h('div', { class: `streak ${week >= 4 ? 'on' : ''}` }, `🎯 ${t('home.week', { n: Math.min(4, week) })}`),
            ),
            trainedToday
              ? null
              : h(
                  'div',
                  { class: 'today-hook' },
                  streak >= 1 ? h('span', {}, t('home.keepStreak', { n: streak + 1 })) : null,
                  h('span', {}, t('reward.welcome', { xp: XP.welcome })),
                ),
            xpBar(lvl.level, store.data.xp, lvl.from, lvl.to),
          ),
        menuCard(
          plan.complete ? '✅' : '🏋️',
          plan.complete ? `${planTitle} ✓ · ${t('plan.again')}` : planTitle,
          planSub,
          playPlan,
          plan.complete ? 'done' : 'featured',
        ),
        h(
          'div',
          { class: 'home-tiles' },
          homeTile(daily ? '✅' : '🔓', t('daily.number', { n: dailyNumber() }), daily ? dailySquares(daily) : '', () => showDaily(showHome), daily ? 'done' : ''),
          homeTile('🥋', t('home.training'), '', showTraining),
          homeTile(check ? '✅' : '📏', t('home.check'), check ? `${check.score} · ${rankName(check.score)}` : '⏱️ 10-15 min', playDailyCheck, check ? 'done' : ''),
          homeTile('📈', t('home.progress'), '', () => showProgress('overview')),
        ),
        ),
        // The parts shared by both paths, plain: only the two paths (amber, violet) and the challenges (red) have a box.
        board,
        goal
          ? h(
              'button',
              { class: 'next-goal', onClick: () => showProgress('badges') },
              h('span', { class: 'goal-icon' }, goal.icon),
              h(
                'span',
                { class: 'menu-text' },
                h('small', {}, t('home.next')),
                h('b', {}, t(goal.name)),
                h('small', { class: 'muted' }, t(goal.desc)),
              ),
              h('div', { class: 'goal-bar' }, h('div', { style: { width: `${Math.round(goal.progress() * 100)}%` } })),
            )
          : null,
        tipLine(),
      ),
    ),
  );
  homeShown();
}
