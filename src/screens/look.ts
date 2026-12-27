/** The choices of theme, brightness and text size: in the Settings, and in a dialog over the sudoku. */
import { h } from '../dom';
import { MIN_BRIGHTNESS, store, type TextSize, type Theme } from '../storage';
import { t, type I18nKey } from '../i18n';
import { newSudoku } from '../sudoku/save';
import { countSudoku } from '../board';
import { applyFullscreen, applyLook, canFullscreen } from '../look';

const THEMES: readonly Theme[] = ['auto', 'light', 'sepia', 'dark', 'contrast'];
const SIZES: readonly TextSize[] = ['auto', 'normal', 'large', 'xlarge'];

function choice<T extends Theme | TextSize>(name: string, title: string, options: readonly T[], value: T, set: (o: T) => void): HTMLElement {
  return h(
    'fieldset',
    { class: 'look-group' },
    h('legend', {}, title),
    h(
      'div',
      { class: 'look-options' },
      ...options.map((o) =>
        h(
          'label',
          { class: 'look-option' },
          h('input', {
            type: 'radio',
            name,
            value: o,
            checked: value === o,
            onChange: () => {
              set(o);
              store.save();
              applyLook();
              countSudoku('look_set');
            },
          }),
          name === 'look-theme' ? h('span', { class: `look-swatch look-${o}`, 'aria-hidden': 'true' }, o === 'auto' ? '' : '5') : null,
          h('span', {}, t(`look.${o}` as I18nKey)),
        ),
      ),
    ),
  );
}

/** The light of the whole app, darker as the slider moves. */
function brightness(): HTMLElement {
  const shown = h('span', { 'aria-hidden': 'true' });
  const show = () => (shown.textContent = `${store.data.settings.brightness}%`);
  show();
  return h(
    'label',
    { class: 'look-group look-bright' },
    h('span', { class: 'look-bright-head' }, h('b', {}, t('look.brightness')), shown),
    h(
      'span',
      { class: 'look-bright-row' },
      h('span', { 'aria-hidden': 'true' }, '🌙'),
      h('input', {
        type: 'range',
        name: 'look-brightness',
        min: MIN_BRIGHTNESS,
        max: 100,
        step: 5,
        value: store.data.settings.brightness,
        'aria-label': t('look.brightness'),
        onInput: (e: Event) => {
          store.data.settings.brightness = Number((e.target as HTMLInputElement).value);
          show();
          applyLook();
        },
        onChange: () => store.save(),
      }),
      h('span', { 'aria-hidden': 'true' }, '☀️'),
    ),
    h('small', { class: 'muted' }, t('look.brightnessSub')),
  );
}

/** The phone's own bars hidden, on the phones that allow it. */
function fullscreen(): HTMLElement {
  return h(
    'label',
    { class: 'look-group sdk-toggle look-full' },
    h('input', {
      type: 'checkbox',
      name: 'look-fullscreen',
      checked: store.data.settings.fullscreen,
      onChange: (e: Event) => {
        store.data.settings.fullscreen = (e.target as HTMLInputElement).checked;
        store.save();
        applyFullscreen();
      },
    }),
    h('span', {}, h('b', {}, t('look.fullscreen')), h('br'), h('small', { class: 'muted' }, t('look.fullscreenSub'))),
  );
}

/** Theme, brightness and text size, applied as soon as they are chosen. */
export function lookChoices(): HTMLElement[] {
  const s = store.data.settings;
  return [
    choice('look-theme', t('look.theme'), THEMES, s.theme, (o) => (store.data.settings.theme = o)),
    brightness(),
    ...(canFullscreen() ? [fullscreen()] : []),
    choice('look-text', t('look.textSize'), SIZES, s.textSize, (o) => (store.data.settings.textSize = o)),
  ];
}

/** «Big digits» of the sudoku; `changed` redraws the grid on screen. */
export function bigDigitsToggle(changed: () => void = () => {}): HTMLElement {
  return h(
    'label',
    { class: 'sdk-toggle small' },
    h('input', {
      type: 'checkbox',
      checked: !!store.data.sudoku?.big,
      onChange: (e: Event) => {
        (store.data.sudoku ??= newSudoku()).big = (e.target as HTMLInputElement).checked;
        store.save();
        countSudoku('look_set');
        changed();
      },
    }),
    h('span', {}, h('b', {}, t('sudoku.bigDigits')), h('br'), h('small', { class: 'muted' }, t('sudoku.bigDigitsSub'))),
  );
}

/** The «Appearance» dialog over the sudoku, which changes behind it while choosing, or over the welcome (without the digits). */
export function showLookDialog(changed?: () => void) {
  countSudoku('look_open');
  const close = () => {
    dialog.close?.();
    dialog.remove();
  };
  const dialog = h(
    'dialog',
    { class: 'share-dialog look-dialog', 'aria-label': t('look.title'), onClose: () => dialog.remove() },
    h('div', { class: 'share-head' }, h('b', {}, `Aa ${t('look.title')}`), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('share.close'), onClick: close }, '✕')),
    ...lookChoices(),
    changed ? bigDigitsToggle(changed) : null,
  ) as HTMLDialogElement;
  document.body.append(dialog);
  if (dialog.showModal) dialog.showModal();
  else {
    dialog.classList.add('no-modal');
    dialog.setAttribute('open', '');
  }
}
