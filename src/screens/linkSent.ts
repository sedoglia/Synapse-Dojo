import { boardErrorText } from '../board';
import { asDueler, postDuel, shareText, type DuelInfo } from '../duel';
import { h } from '../dom';
import { t } from '../i18n';

/** After playing a link challenge first: the way out for whoever has nobody to send it to, the board. */
export function boardOffer(code: string, posted: () => void): HTMLElement {
  const box = h('div', { class: 'turnstile-box' });
  const error = h('p', { class: 'board-error', role: 'alert' });
  const go = h('button', { class: 'btn' }, `📌 ${t('duel.toBoard')}`);
  go.addEventListener('click', async () => {
    go.disabled = true;
    error.textContent = '';
    try {
      await asDueler(box, () => postDuel(code));
    } catch (e) {
      error.textContent = boardErrorText(e);
      go.disabled = false;
      return;
    }
    posted();
  });
  return h('div', { class: 'to-board' }, h('p', {}, t('duel.toBoardAsk')), go, box, error);
}

/** This player's link challenge whose link nobody has opened yet: most likely it was never sent. */
export const linkUnopened = (d: DuelInfo) => d.status === 'waiting' && d.opened === false && !d.direct && !d.group && d.kind !== 'open';

/** Its row in the list, with the button to send the link right under it. */
export function withSend(row: HTMLElement, text: () => string): HTMLElement {
  const label = t('duel.shareLink');
  const send = h('button', { class: 'btn ch-send' }, label);
  send.addEventListener('click', async () => {
    const how = await shareText(text());
    // Neither sharing nor copying here: the row opens the page with the link to copy by hand.
    if (how === 'failed') return row.click();
    send.textContent = how === 'copied' ? t('settings.linkCopied') : label;
  });
  return h('div', { class: 'duel-unsent' }, row, send);
}
