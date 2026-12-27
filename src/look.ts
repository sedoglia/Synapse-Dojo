/**
 * How the app looks: theme and text size, chosen by the player within the app. Older players and people with low vision
 * should not have to change their whole phone to be able to play. The choices on screen are in screens/look.ts.
 */
import { h } from './dom';
import { store, type TextSize, type Theme } from './storage';

/** The colour of the phone's own bars, the same as each theme's --bg in style.css. */
const BAR: Record<Exclude<Theme, 'auto'>, string> = { light: '#f4f5fb', sepia: '#f1e6d0', dark: '#11121a', contrast: '#ffffff' };

const darkPhone = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

/**
 * The text size set in Android's own settings (1 = normal). Chrome ignores it on web pages and only tells it, in recent
 * versions, through env(preferred-text-scale); where that is missing the answer is 1.
 */
function phoneTextScale(): number {
  if (!document.body || typeof getComputedStyle !== 'function') return 1;
  const probe = h('div', { style: 'position:absolute;visibility:hidden;width:calc(100px * env(preferred-text-scale, 1))' });
  document.body.append(probe);
  const w = parseFloat(getComputedStyle(probe).width);
  probe.remove();
  return w > 0 ? w / 100 : 1;
}

function sizeNow(): Exclude<TextSize, 'auto'> {
  const s = store.data.settings.textSize;
  if (s !== 'auto') return s;
  const scale = phoneTextScale();
  return scale >= 1.45 ? 'xlarge' : scale >= 1.12 ? 'large' : 'normal';
}

/**
 * How much black covers the page for the chosen brightness (style.css, --dim). The dark theme has little light to give
 * up before its texts fade, so there the same choice takes less away. scripts/early-theme.js does the same sum.
 */
const dimOf = (brightness: number, theme: string) => ((100 - brightness) / 100) * (theme === 'dark' ? 0.8 : 1);

/** The theme's bar colour under the same black as the page. */
const dimmed = (hex: string, dim: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - dim)).toString(16).padStart(2, '0')).join('')}`;

/** Puts the chosen theme, brightness and text size on the page (scripts/early-theme.js does it first, before the app is loaded). */
export function applyLook() {
  const root = document.documentElement;
  const chosen = store.data.settings.theme;
  const theme = chosen === 'auto' ? (darkPhone()?.matches ? 'dark' : 'light') : chosen;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-text', sizeNow());
  const dim = dimOf(store.data.settings.brightness, theme);
  root.style.setProperty('--dim', String(dim));
  if (dim > 0) root.setAttribute('data-dim', '');
  else root.removeAttribute('data-dim');
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', dimmed(BAR[theme], dim));
}

/** Android, whose bars a page can hide. Not every phone says «pointer: coarse», so it is known by its name. */
export const canFullscreen = () => !!document.fullscreenEnabled && /Android/i.test(navigator.userAgent);

/** The page in full screen is drawn over an open dialog: put back in its place, the dialog is on top again, as it was. */
function raiseDialogs() {
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.no-modal)')) {
    const { parentNode, nextSibling, scrollTop } = dialog;
    const focused = document.activeElement;
    dialog.remove(); // taken away rather than closed: closing would end what it is for
    dialog.removeAttribute('open');
    parentNode?.insertBefore(dialog, nextSibling);
    dialog.showModal();
    dialog.scrollTop = scrollTop;
    if (focused instanceof HTMLElement && dialog.contains(focused)) focused.focus({ preventScroll: true });
  }
}

/**
 * Hides the phone's bars, or shows them again, as chosen. The bar with Android's buttons has a colour of its own, which no
 * theme nor brightness of the app can change: next to a darkened page it dazzles. Only a tap can ask for the full screen.
 */
export function applyFullscreen() {
  const on = store.data.settings.fullscreen && canFullscreen();
  if (on === !!document.fullscreenElement) return;
  const done = on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(raiseDialogs) : store.data.settings.fullscreen ? undefined : document.exitFullscreen();
  done?.catch(() => {});
}

/** Follows the phone when it goes dark or light, or comes back from its settings with another text size. */
export function watchLook() {
  darkPhone()?.addEventListener?.('change', applyLook);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && applyLook());
  // A page always opens with the phone's bars: the first tap hides them. A little later, since asking uses up the tap,
  // which sharing or opening another page may need.
  const tapped = () => {
    if (store.data.settings.fullscreen && !document.fullscreenElement) setTimeout(applyFullscreen, 300);
  };
  document.addEventListener('click', tapped, true); // before a button that keeps the tap to itself
}

/** Whether this player chose a look of their own: only a yes, never which one, reaches the anonymous counts. */
export const ownLook = () => store.data.settings.theme !== 'auto' || store.data.settings.textSize !== 'auto' || store.data.settings.brightness < 100 || !!store.data.sudoku?.big;
