import { h } from '../dom';
import { store } from '../storage';
import { t } from '../i18n';
import { APP_NAME, GITHUB_REPO } from '../config';
import { render, homeTile, langPicker, socialLinks } from '../ui';
import { byId } from '../exercises';
import { allGamesButton, communityLine, showHome } from './home';
import { sudokuHomeCard } from './sudoku';
import { showDaily } from './daily';
import { showDuels } from './duels';
import { showBoard } from './board';
import { showBoardJoin } from './boardJoin';
import { showLookDialog } from './look';
import { showPrivacy } from './privacy';
import { showGuide } from './guide';
import { showLicense } from './license';
import { playDailyCheck, playPractice } from './play';
import { showTraining } from './training';
import { showTransferImportDialog } from '../transfer';
import { gamesPath, sudokuPath } from '../seoPages';
import { dailyNumber } from '../daily';
import { socialAvailable } from '../board';

/**
 * Footer link to a standalone page: a real <a href> that crawlers can follow and that opens in a new tab with
 * Ctrl/Cmd/middle click, while a plain click keeps the in-app screen.
 */
function pageLink(href: string, label: string, open: () => void) {
  return h(
    'a',
    {
      class: 'link-btn',
      href,
      onClick: (e: MouseEvent) => {
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        open();
      },
    },
    label,
  );
}

/** The game a newcomer starts with: one tap when the screen turns green, nothing to read or to work out first. */
const FIRST_GAME = 'reaction';

const hasPlayed = () => store.data.runs.length > 0 || store.data.checks.length > 0;

/** The screen the app opens on: the welcome until a first exercise is finished, then home, with or without a name. */
export function showStart() {
  if (store.data.name || hasPlayed()) showHome();
  else showOnboarding();
}

/** Where a newcomer lands after a first game: the name is asked only now, once, and can be left out. */
export function showAfterGame() {
  if (!store.data.name && hasPlayed() && !store.data.counters.nameAsked) showAskName();
  else showStart();
}

function showAskName() {
  store.bump('nameAsked');
  store.save();
  const input = h('input', {
    id: 'ask-name',
    class: 'input',
    placeholder: t('onboard.placeholder'),
    maxlength: 24,
    autocomplete: 'nickname',
  });
  const submit = (e: Event) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return input.focus();
    store.data.name = name;
    store.save();
    showHome();
  };
  render(
    h(
      'div',
      { class: 'page onboard' },
      h(
        'main',
        { class: 'content onboard-content' },
        h(
          'form',
          { class: 'card landing-start-card', onSubmit: submit },
          h('h2', {}, h('label', { for: 'ask-name' }, t('onboard.ask'))),
          h('p', { class: 'muted small' }, t('landing.startCardDesc')),
          h(
            'div',
            { class: 'start-input-group' },
            input,
            h('button', { class: 'btn primary big', type: 'submit' }, t('onboard.go')),
            h('button', { class: 'btn ghost', type: 'button', onClick: showHome }, t('prompt.later')),
          ),
        ),
      ),
    ),
  );
}

/**
 * The first page of who never played, often from a search engine: the Home's own cards, so that what comes after the first
 * game looks the same. The two ways in, the Sudoku in amber and the brain training in violet, fit on a phone's first screen.
 */
export function showOnboarding() {
  const playFirst = () => {
    const ex = byId(FIRST_GAME);
    if (ex) void playPractice(ex, showAfterGame, 'welcome');
    else showTraining();
  };
  const row = (label: string, open: () => void) =>
    h('button', { class: 'home-row', type: 'button', onClick: open }, h('b', {}, label), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));

  render(
    h(
      'div',
      { class: 'page home welcome' },
      h(
        'header',
        { class: 'hero' },
        h(
          'div',
          { class: 'hero-topbar' },
          langPicker(showOnboarding),
          h(
            'div',
            { class: 'hero-actions' },
            h('button', { class: 'icon-btn sdk-look', type: 'button', 'aria-label': t('look.title'), title: t('look.title'), onClick: () => showLookDialog() }, 'Aa'),
            h('button', { class: 'icon-btn guide-btn', type: 'button', 'aria-label': t('guide.title'), title: t('guide.title'), onClick: () => showGuide(showOnboarding) }, '📖'),
          ),
        ),
        h('div', { class: 'logo' }, h('img', { src: './icon.svg', alt: '' }), h('span', {}, APP_NAME)),
        h('h1', {}, t('landing.heroTitle')),
        h('p', { class: 'muted' }, t('landing.heroSub')),
        communityLine(),
      ),
      h(
        'main',
        { class: 'content menu' },
        sudokuHomeCard(showAfterGame),
        h(
          'section',
          { class: 'home-box mind-home' },
          h('h2', {}, t('home.secMind')),
          h('p', { class: 'home-lead' }, t('landing.mindLead')),
          h('button', { class: 'btn home-train', type: 'button', onClick: playFirst }, t('seo.play')),
          allGamesButton(),
        ),
        h(
          'section',
          { class: 'home-box' },
          h('h2', {}, t('landing.more')),
          h(
            'div',
            { class: 'home-tiles' },
            homeTile('🔓', t('daily.number', { n: dailyNumber() }), t('daily.play'), () => showDaily(showAfterGame)),
            homeTile('⚔️', t('duel.title'), t('challenge.pageTitle'), () => showDuels(showAfterGame)),
            homeTile('📏', t('home.check'), '10-15 min', playDailyCheck),
            socialAvailable() ? homeTile('🏆', t('home.board'), t('home.boardSub'), () => showBoardJoin(showStart, () => showBoard(showStart))) : null,
          ),
          h(
            'div',
            {},
            row(t('guide.title'), () => showGuide(showOnboarding)),
            row(t('transfer.onboardBtn'), () => showTransferImportDialog('', showHome)),
          ),
        ),
        h(
          'footer',
          { class: 'landing-footer center small' },
          h(
            'p',
            {},
            pageLink('./privacy', t('privacy.title'), () => showPrivacy(showOnboarding)),
            ' · ',
            pageLink('./guide', t('guide.title'), () => showGuide(showOnboarding)),
            ' · ',
            pageLink('./license', t('license.title'), () => showLicense(showOnboarding)),
            ' · ',
            // The standalone pages, which crawlers reach from here.
            h('a', { class: 'link-btn', href: sudokuPath(store.data.settings.lang) }, t('home.chSudoku')),
            ' · ',
            h('a', { class: 'link-btn', href: gamesPath(store.data.settings.lang) }, t('seo.all')),
            ' · ',
            h('a', { class: 'link-btn', href: GITHUB_REPO, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub'),
          ),
          socialLinks(),
          h('p', { class: 'muted' }, t('landing.footerTagline')),
        ),
      ),
    ),
  );
}
