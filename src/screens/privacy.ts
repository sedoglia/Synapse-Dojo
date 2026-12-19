import { h } from '../dom';
import { t, type I18nKey } from '../i18n';
import { CONTACT } from '../config';
import { render, page } from '../ui';
import { VERIFIED_GAMES } from '../trials';

const SECTIONS = ['data', 'cookies', 'board', 'duels', 'openDuels', 'teams', 'rivals', 'sudoku', 'reminders', 'age', 'community', 'transfer', 'share', 'hosting', 'stats', 'medical'] as const;

/** The games whose duel results the server recomputes from the answers (src/trials.ts), by name. */
export const verifiedGameNames = () => VERIFIED_GAMES.map((id) => t(`ex.${id}.name` as I18nKey)).join(', ');

/** Privacy and legal text, shared by the in-app screen and the static privacy.html page. */
export function privacyContent(): HTMLElement[] {
  return [
    ...SECTIONS.map((s) =>
      h('section', { class: 'card legal' }, h('h3', {}, t(`privacy.${s}H` as I18nKey)), h('p', {}, t(`privacy.${s}` as I18nKey, { games: verifiedGameNames() }))),
    ),
    h(
      'section',
      { class: 'card legal' },
      h('h3', {}, t('license.title')),
      h(
        'p',
        {},
        t('license.polyformP'),
        ' ',
        h(
          'a',
          { href: './license', class: 'link-btn', style: 'text-decoration: underline;' },
          `👉 ${t('license.title')}`,
        ),
      ),
    ),
    h('section', { class: 'card legal' }, h('h3', {}, t('privacy.contactH')), h('p', {}, t('privacy.contact', { contact: CONTACT }))),
    h('p', { class: 'muted small center' }, t('privacy.updated')),
  ];
}

export function showPrivacy(onBack: () => void) {
  render(page(t('privacy.title'), onBack, ...privacyContent()));
}
