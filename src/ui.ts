import { h } from './dom';
import { t, LANGS, loadLang, meta, type Lang, type I18nKey } from './i18n';
import { store } from './storage';
import { applyLook } from './look';
import { setBack, inApp } from './nav';
import { SOCIAL, TIP_URL } from './config';

/** Reflects language and accessibility settings on the document. */
export function applySettings() {
  const root = document.documentElement;
  root.lang = store.data.settings.lang;
  root.dir = meta().rtl ? 'rtl' : 'ltr';
  applyLook();
}

/** Switches language (downloading its texts if needed), saves the choice and applies it. */
export async function setLang(lang: unknown) {
  store.data.settings.lang = await loadLang(lang);
  store.save();
  applySettings();
}

/** Language menu; `onChange` redraws the current screen once the new texts are ready. */
export function langSelect(onChange: (lang: Lang) => void, cls = 'input'): HTMLSelectElement {
  const current = store.data.settings.lang;
  const select = h(
    'select',
    {
      class: cls,
      'aria-label': t('settings.lang'),
      onChange: async () => {
        await setLang(select.value);
        onChange(store.data.settings.lang);
      },
    },
    ...(Object.keys(LANGS) as Lang[]).map((l) => h('option', { value: l, selected: l === current, lang: l }, LANGS[l].name)),
  );
  return select;
}

/** Compact language menu for the top of a screen. */
export const langPicker = (onChange: (lang: Lang) => void) =>
  h('label', { class: 'lang-picker' }, h('span', { 'aria-hidden': 'true' }, '🌐'), langSelect(onChange, ''));

const app = () => document.getElementById('app')!;

/** What the phone's Back button does on each view: the same as the view's own ← (see nav.ts). */
const backActions = new WeakMap<HTMLElement, () => void>();

/** Gives a view built without `page` (the exercise screen) its Back action. */
export function onBack(view: HTMLElement, action: () => void): HTMLElement {
  backActions.set(view, action);
  return view;
}

export function render(view: HTMLElement) {
  app().replaceChildren(view);
  setBack(backActions.get(view) ?? null);
  window.scrollTo(0, 0);
}

/** Standard page: a top bar with a back button and a title, then content. */
/** "Instagram · TikTok · YouTube": the official profiles, opened outside the game. */
export function socialLinks(): HTMLElement {
  const links: (HTMLElement | string)[] = [];
  SOCIAL.forEach((s, i) => {
    if (i) links.push(' · ');
    links.push(h('a', { class: 'link-btn', href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.name));
  });
  return h('p', { class: 'center small social-links' }, ...links);
}

/**
 * "Synapse Dojo is free, with no ads. Buy me a coffee": a quiet line linking the tip page, nothing given in return.
 * Hidden in the Android app (and the installed PWA), where Google Play does not allow external payment links.
 */
export function tipLine(): HTMLElement | null {
  if (inApp()) return null;
  return h(
    'p',
    { class: 'center small muted tip-line' },
    `${t('support.text')} `,
    h('a', { class: 'link-btn', href: TIP_URL, target: '_blank', rel: 'noopener noreferrer' }, t('support.link')),
  );
}

export function page(title: string, back: (() => void) | null, ...content: (HTMLElement | null)[]): HTMLElement {
  const view = h(
    'div',
    { class: 'page' },
    h(
      'header',
      { class: 'topbar' },
      back ? h('button', { class: 'icon-btn', 'aria-label': t('common.back'), onClick: back }, '←') : h('span'),
      h('h1', {}, title),
      h('span'),
    ),
    h('main', { class: 'content' }, ...content),
  );
  return back ? onBack(view, back) : view;
}

export function rankIndex(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score < 300) return 0;
  if (score < 500) return 1;
  if (score < 700) return 2;
  if (score < 850) return 3;
  return 4;
}

export const rankName = (score: number) => t(`rank.${rankIndex(score)}`);

/** Tiny line chart of a series (e.g. an exercise's level over time). */
export function sparkline(values: number[], w = 220, hgt = 48): HTMLElement {
  const box = h('div', { class: 'spark' });
  if (values.length < 2) return box;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 8) + 4, hgt - 4 - ((v - min) / span) * (hgt - 8)]);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
  const dot = document.createElementNS(ns, 'circle');
  const [lx, ly] = pts[pts.length - 1];
  dot.setAttribute('cx', String(lx));
  dot.setAttribute('cy', String(ly));
  dot.setAttribute('r', '3.5');
  svg.append(line, dot);
  box.append(svg);
  return box;
}

/** XP bar for the player level. */
export function xpBar(level: number, xp: number, from: number, to: number): HTMLElement {
  const pct = Math.round(((xp - from) / (to - from)) * 100);
  return h(
    'div',
    { class: 'xp' },
    h('span', { class: 'xp-level' }, t('level.player', { n: level })),
    h('div', { class: 'xp-bar' }, h('div', { style: { width: `${pct}%` } })),
    h('span', { class: 'xp-num' }, `${xp - from}/${to - from} XP`),
  );
}

/** Animates a number counting up inside `el`. */
export function countUp(el: HTMLElement, to: number, ms = 900) {
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / ms);
    el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // rAF pauses in background tabs; make sure the final value always lands.
  setTimeout(() => (el.textContent = String(to)), ms + 100);
}

/**
 * "How to play": the exercise's rules as a numbered list, one step per line of the text.
 * Short numbered steps are easier to follow and remember than a paragraph (segmenting principle, Mayer 2009),
 * which matters most for older players and for the first session of a game.
 */
export function howBox(how: I18nKey): HTMLElement {
  const steps = t(how)
    .split('\n')
    .filter((s) => s.trim());
  return h(
    'section',
    { class: 'how-box' },
    h('h3', {}, `📋 ${t('intro.how')}`),
    h('ol', { class: 'how-steps' }, ...steps.map((s) => h('li', {}, s))),
  );
}

/** One of the ways in, on a small tile (Home and Sudoku Dojo): what it is and, under it, where one stands or what waits there. */
export function homeTile(icon: string, title: string, sub: string, onClick: () => void, bar: HTMLElement | null = null): HTMLElement {
  return h(
    'button',
    { class: 'home-tile', onClick },
    h('span', { class: 'home-tile-icon', 'aria-hidden': 'true' }, icon),
    h('b', {}, title),
    h('small', {}, sub),
    bar,
  );
}
