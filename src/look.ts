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

/** Puts the chosen theme and text size on the page (scripts/early-theme.js does it first, before the app is loaded). */
export function applyLook() {
  const root = document.documentElement;
  const chosen = store.data.settings.theme;
  const theme = chosen === 'auto' ? (darkPhone()?.matches ? 'dark' : 'light') : chosen;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-text', sizeNow());
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', BAR[theme]);
}

/** Follows the phone when it goes dark or light, or comes back from its settings with another text size. */
export function watchLook() {
  darkPhone()?.addEventListener?.('change', applyLook);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && applyLook());
}

/** Whether this player chose a look of their own: only a yes, never which one, reaches the anonymous counts. */
export const ownLook = () => store.data.settings.theme !== 'auto' || store.data.settings.textSize !== 'auto' || !!store.data.sudoku?.big;
