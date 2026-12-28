/**
 * The end of a session: what is new tomorrow and, once a day for a few days, the offer of a reminder for it. The
 * reminder is the optional one of server/push.ts: at most one a day, at the hour the person picks, never about a
 * streak to lose (docs/basi-scientifiche.md §2.12).
 */
import { h, todayKey } from '../dom';
import { store } from '../storage';
import { t } from '../i18n';
import { countSudoku } from '../board';
import { isMinor } from '../ageSignal';
import { newSudoku } from '../sudoku/save';
import { pushDenied, pushSupported, saveReminder } from '../push';

/** The offer stops after this many days shown, or two "No, thanks" (shared with the one after the daily sudoku). */
const ASK_DAYS = 5;

/** Tomorrow's open goal, so the session ends with a reason to come back. */
export const tomorrowLine = () => h('p', { class: 'tomorrow-hook' }, t('plan.tomorrow', { n: store.streak() + 1 }));

const pad = (n: number) => String(n).padStart(2, '0');

/** The hour to propose: this one, when the person has just shown to have time (to the half hour), or 19:00 at night. */
export function proposedTime(now = new Date()): string {
  const half = Math.round((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
  const at = half < 8 * 60 || half > 22 * 60 ? 19 * 60 : half;
  return `${pad(Math.floor(at / 60))}:${pad(at % 60)}`;
}

/** The offer of a reminder for tomorrow's daily challenge, or null when it is on, not possible, or was answered. */
export function remindAsk(): HTMLElement | null {
  const kept = store.data.sudoku;
  const today = todayKey();
  if (kept && (kept.reminder || kept.rmAsk >= 2 || kept.rmDays.length >= ASK_DAYS || kept.rmDays.includes(today))) return null;
  if (!pushSupported() || pushDenied() || isMinor()) return null;
  const s = (store.data.sudoku ??= newSudoku());
  s.rmDays.push(today);
  store.save();
  countSudoku('rm_seen');

  const time = h('input', { type: 'time', class: 'input', value: proposedTime(), 'aria-label': t('sudoku.rm.time') }) as HTMLInputElement;
  const status = h('p', { class: 'small', role: 'status', hidden: true });
  const say = (text: string) => {
    status.textContent = text;
    status.hidden = false;
  };
  const yes = h('button', { class: 'btn primary' }, t('sudoku.rm.turnOn')) as HTMLButtonElement;
  const no = h('button', { class: 'btn ghost small' }, t('sudoku.rmAsk.no'));
  const row = h('div', { class: 'rm-ask-row' }, time, yes);
  yes.addEventListener('click', async () => {
    const at = time.value || proposedTime();
    const [hh, mm] = at.split(':').map(Number);
    yes.disabled = true;
    countSudoku('rm_tap');
    try {
      await saveReminder({ at: hh * 60 + mm, days: 127, daily: true, mind: true, duels: true }, true);
      countSudoku('rm_yes');
      row.remove();
      no.remove();
      say(`✅ ${t('sudoku.rm.on', { time: at })}`);
    } catch (e) {
      const code = e instanceof Error ? e.message : 'server';
      if (code === 'denied') countSudoku('rm_denied');
      else if (code === 'offline') countSudoku('rm_err_offline');
      else if (code === 'server' || code === 'not_configured') countSudoku('rm_err_server');
      // Any other error comes from the browser: no push service, or a subscription it refused.
      else countSudoku('rm_err_push');
      say(t(`sudoku.rm.err.${['denied', 'unsupported', 'not_configured', 'offline'].includes(code) ? code : 'server'}` as 'sudoku.rm.err.server'));
      yes.disabled = false;
    }
  });
  const box: HTMLElement = h(
    'div',
    { class: 'sdk-rm-ask' },
    h('p', {}, h('b', {}, `🔔 ${t('sudoku.rmAsk.mind')}`), h('br'), h('span', { class: 'small muted' }, t('sudoku.rmAsk.sub'))),
    row,
    status,
    no,
  );
  no.addEventListener('click', () => {
    // Read again: an import may have replaced the save meanwhile.
    (store.data.sudoku ??= newSudoku()).rmAsk += 1;
    store.save();
    countSudoku('rm_no');
    box.remove();
  });
  return box;
}
