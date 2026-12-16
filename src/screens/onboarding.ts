import { h } from '../dom';
import { store } from '../storage';
import { t, type I18nKey } from '../i18n';
import { APP_NAME, GITHUB_REPO } from '../config';
import { render, langPicker, socialLinks } from '../ui';
import { byId, DOMAINS } from '../exercises';
import { communityLine, showHome } from './home';
import { showPrivacy } from './privacy';
import { showGuide } from './guide';
import { showLicense } from './license';
import { playPractice } from './play';
import { showTraining } from './training';
import { showTransferImportDialog } from '../transfer';
import { gamesPath } from '../seoPages';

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

export function showOnboarding() {
  const playFirst = () => {
    const ex = byId(FIRST_GAME);
    if (ex) void playPractice(ex, showAfterGame, 'welcome');
    else showTraining();
  };

  render(
    h(
      'div',
      { class: 'page onboard' },
      // Top Navigation Bar
      h(
        'header',
        { class: 'onboard-topbar' },
        langPicker(showOnboarding),
        h(
          'button',
          {
            class: 'btn subtle small',
            type: 'button',
            onClick: () => showGuide(showOnboarding),
          },
          t('landing.guideBtn'),
        ),
      ),

      // Main Hero Presentation
      h(
        'header',
        { class: 'hero onboard-hero' },
        h(
          'div',
          { class: 'logo' },
          h('img', { class: 'onboard-logo-img', src: './icon.svg', alt: 'Synapse Dojo Logo' }),
          h('span', {}, APP_NAME),
        ),
        h('h1', { class: 'landing-title' }, t('landing.heroTitle')),
        // Right under the title: in most languages the texts below would push it off a phone's first screen.
        h(
          'div',
          { class: 'start-input-group landing-start' },
          h('button', { class: 'btn primary big', type: 'button', onClick: playFirst }, `🚀 ${t('seo.play')}`),
          h('button', { class: 'btn ghost', type: 'button', onClick: showTraining }, t('seo.all')),
        ),
        h('p', { class: 'landing-sub' }, t('landing.heroSub')),
        h(
          'div',
          { class: 'trust-chips' },
          h('span', { class: 'trust-chip' }, `✨ ${t('landing.badgeFree')}`),
          h('span', { class: 'trust-chip' }, `🔒 ${t('landing.badgePrivacy')}`),
        ),
        communityLine(),
      ),

      h(
        'main',
        { class: 'content onboard-content' },
        h(
          'div',
          { class: 'center small' },
          h('span', { class: 'muted' }, `${t('transfer.onboardPrompt')} `),
          h(
            'button',
            {
              class: 'link-btn',
              type: 'button',
              onClick: () => showTransferImportDialog('', showHome),
            },
            `📥 ${t('transfer.onboardBtn')}`,
          ),
        ),

        // How it works / 3 Pillars
        h(
          'section',
          { class: 'landing-section' },
          h('h2', { class: 'landing-section-title' }, t('landing.howItWorks')),
          h(
            'div',
            { class: 'pillars-grid' },
            h(
              'div',
              { class: 'card pillar-card' },
              h('div', { class: 'pillar-icon' }, '🏋️'),
              h('h3', {}, t('landing.pillar1Title')),
              h('p', { class: 'muted small' }, t('landing.pillar1Desc')),
            ),
            h(
              'div',
              { class: 'card pillar-card' },
              h('div', { class: 'pillar-icon' }, '📏'),
              h('h3', {}, t('landing.pillar2Title')),
              h('p', { class: 'muted small' }, t('landing.pillar2Desc')),
            ),
            h(
              'div',
              { class: 'card pillar-card' },
              h('div', { class: 'pillar-icon' }, '🥋'),
              h('h3', {}, t('landing.pillar3Title')),
              h('p', { class: 'muted small' }, t('landing.pillar3Desc')),
            ),
            h(
              'div',
              { class: 'card pillar-card' },
              h('div', { class: 'pillar-icon' }, '🏆'),
              h('h3', {}, t('landing.pillar4Title')),
              h('p', { class: 'muted small' }, t('landing.pillar4Desc')),
            ),
          ),
        ),

        // 8 Cognitive Domains
        h(
          'section',
          { class: 'landing-section' },
          h('h2', { class: 'landing-section-title' }, t('landing.domainsTitle')),
          h(
            'div',
            { class: 'domains-grid' },
            ...DOMAINS.map((domain) =>
              h(
                'div',
                { class: `domain-pill chip domain-${domain}` },
                t(`domain.${domain}` as I18nKey),
              ),
            ),
          ),
        ),

        // Guide CTA Card
        h(
          'section',
          { class: 'card guide-cta-card' },
          h('h3', {}, t('landing.guideCtaTitle')),
          h('p', { class: 'muted small' }, t('landing.guideCtaDesc')),
          h(
            'button',
            {
              class: 'btn secondary',
              type: 'button',
              onClick: () => showGuide(showOnboarding),
            },
            t('landing.guideCtaBtn'),
          ),
        ),

        // Footer links
        h(
          'footer',
          { class: 'landing-footer center small' },
          h(
            'p',
            {},
            pageLink('./privacy', t('privacy.title'), () => showPrivacy(showOnboarding)),
            h('span', {}, ' · '),
            pageLink('./guide', t('guide.title'), () => showGuide(showOnboarding)),
            h('span', {}, ' · '),
            pageLink('./license', t('license.title'), () => showLicense(showOnboarding)),
            h('span', {}, ' · '),
            h('a', { class: 'link-btn', href: gamesPath(store.data.settings.lang) }, t('seo.all')),
            h('span', {}, ' · '),
            h(
              'a',
              {
                class: 'link-btn',
                href: GITHUB_REPO,
                target: '_blank',
                rel: 'noopener noreferrer',
              },
              'GitHub',
            ),
          ),
          socialLinks(),
          h('p', { class: 'muted' }, t('landing.footerTagline')),
        ),
      ),
    ),
  );
}
