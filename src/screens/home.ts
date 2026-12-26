import { h, todayKey } from '../dom';
import { store } from '../storage';
import { num, t, tIn, deviceLang, LANGS, type Lang } from '../i18n';
import { ANDROID_PACKAGE } from '../config';
import { render, rankName, langPicker, setLang, tipLine } from '../ui';
import { currentPlan } from '../stats';
import { XP, playerLevel } from '../rewards';
import { playDailyCheck, playPlan } from './play';
import { byId, EXERCISES } from '../exercises';
import { showTraining } from './training';
import { showDaily, dailyDoneToday } from './daily';
import { dailyNumber, dailySquares } from '../daily';
import { showProgress } from './progress';
import { showSettings } from './settings';
import { showGuide } from './guide';
import { showBoard } from './board';
import { showBoardJoin } from './boardJoin';
import { homeChallenges } from './duels';
import { sudokuHomeCard } from './sudoku';
import { homeShown } from '../update';
import { inApp } from '../nav';
import { boardErrorText, BoardError, clearInvite, fetchBoard, fetchCommunity, joinGroup, previewGroup, socialAvailable } from '../board';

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

/** One of the brain training's ways in: what it is and, under it, where one stands or what waits there. */
function homeTile(icon: string, title: string, sub: string, onClick: () => void, bar: HTMLElement | null = null): HTMLElement {
  return h(
    'button',
    { class: 'home-tile', onClick },
    h('span', { class: 'home-tile-icon', 'aria-hidden': 'true' }, icon),
    h('b', {}, title),
    h('small', {}, sub),
    bar,
  );
}

/**
 * The way to the leaderboard, on a tile like the others. For who joined, it fills in when the server answers: seen at
 * every visit, it must inform rather than judge, so the rank is shown in the top half, otherwise how many points would
 * move the player up (a reachable next step, never "18th of 18"). For who did not, it leads to the page that explains
 * it and asks; who once answered "Don't ask again" does not see it.
 */
function boardTile(): HTMLElement | null {
  if (!socialAvailable()) return null;
  if (!store.data.board) {
    if (store.data.boardPrompt.never) return null;
    return homeTile('🏆', t('home.board'), t('home.boardSub'), () => showBoardJoin(showHome, () => showBoard(showHome)));
  }
  const tile = homeTile('🏆', t('home.board'), t('home.boardSub'), () => showBoard(showHome));
  const say = (text: string) => void (tile.querySelector('small')!.textContent = text);
  fetchBoard({ metric: 'days' })
    .then((res) => {
      const me = res.me;
      if (!me) return;
      if (me.rank <= Math.ceil(res.total / 2)) return say(t('home.boardRank', { rank: me.rank, n: res.total }));
      // The nearest player with more points: reaching their score means sharing their (higher) rank.
      const ahead = [...res.above].reverse().find((r) => r.value > me.value);
      if (!ahead) return;
      const gap = Math.round(ahead.value - me.value);
      say(gap === 1 ? t('home.boardGap1') : t('home.boardGap', { n: gap }));
    })
    .catch(() => {
      /* offline: what it is about stays */
    });
  return tile;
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

export function showHome() {
  const { name } = store.data;
  const streak = store.streak();
  const check = store.todayCheck();
  const plan = currentPlan();
  const planDone = plan.done.size;
  const planTitle = plan.round > 1 ? t('plan.titleN', { n: plan.round }) : t('plan.title');
  const week = store.daysThisWeek();
  // Before the first exercise of the day: what training now is worth (a streak about to grow is a goal within reach,
  // Kivetz et al. 2006; one about to lapse is something to protect, Kahneman & Tversky 1979).
  const trainedToday = store.activeDays().has(todayKey());
  const daily = dailyDoneToday();
  const level = playerLevel();
  const challenges = homeChallenges(showHome);
  const rate = rateCard();
  const streakText = streak === 0 ? t('home.streak0') : streak === 1 ? t('home.streak1') : t('home.streak', { n: streak });

  const planSub = plan.complete
    ? t('plan.againSub')
    : `${t('plan.sub', { n: plan.exercises.length })} · ${t('plan.progress', { done: planDone, n: plan.exercises.length })}`;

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

        h('h1', {}, name ? t('home.hello', { name }) : t('onboard.title')),
        // What the app is for, until the first exercise: afterwards the space goes to what to do today.
        store.data.runs.length ? null : h('p', { class: 'muted' }, t('home.how')),
        h('p', { class: 'home-state' }, `${streakText} · ${t('home.week', { n: Math.min(4, week) })}`),
        communityLine(),
      ),
      h(
        'main',
        { class: 'content menu' },
        langOfferCard(),
        inviteCard(),
        challenges.card,
        rate,
        // Three plain cards: the Synapse Sudoku Dojo as a path of its own, the challenges of both (open ones nobody
        // sees are never answered) and the brain training. One strong button each, amber for the sudoku and violet for
        // the training; the rest are quiet tiles that say where one stands. The next achievement is in Progress.
        sudokuHomeCard(showHome),
        challenges.box,
        h(
          'section',
          { class: 'home-box mind-home' },
          h('h2', {}, t('home.secMind')),
          h('p', { class: 'home-lead' }, planSub),
          trainedToday ? null : h('p', { class: 'home-lead today-hook' }, streak >= 1 ? t('home.keepStreak', { n: streak + 1 }) : t('reward.welcome', { xp: XP.welcome })),
          h('button', { class: 'btn home-train', onClick: playPlan }, plan.complete ? `${planTitle} ✓ · ${t('plan.again')}` : planTitle),
          // Every game, one by one: with a few of their icons, or nobody would guess what is behind the button.
          h(
            'button',
            { class: 'btn home-all', onClick: showTraining },
            h('span', {}, `${t('seo.all')} (${EXERCISES.length})`),
            h('span', { class: 'home-all-icons', 'aria-hidden': 'true' }, ...['tangram', 'memoria', 'reflex', 'flanker', 'span'].map((id) => h('span', {}, byId(id)!.icon))),
          ),
          h(
            'div',
            { class: 'home-tiles' },
            homeTile('🔓', t('daily.number', { n: dailyNumber() }), daily ? dailySquares(daily) : t('daily.play'), () => showDaily(showHome)),
            homeTile('📏', t('home.check'), check ? `✓ ${check.score} · ${rankName(check.score)}` : '10-15 min', playDailyCheck),
            homeTile(
              '📈',
              t('home.progress'),
              `${t('common.level')} ${level.level}`,
              () => showProgress('overview'),
              h('span', { class: 'home-tile-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${(100 * (store.data.xp - level.from)) / (level.to - level.from)}%` })),
            ),
            boardTile(),
          ),
        ),
        tipLine(),
      ),
    ),
  );
  homeShown();
}
