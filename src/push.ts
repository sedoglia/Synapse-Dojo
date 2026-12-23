/**
 * The optional reminders, for the daily challenge or the Synapse Sudoku Dojo (server/push.ts): off unless the person turns them on, at most one a
 * day, at the time and on the days they choose (an implementation intention, Gollwitzer 1999), switched off with a
 * tap. Only the browser's push address and these choices go to the server.
 */
import { store } from './storage';
import { newSudoku } from './sudoku/save';
import { boardAvailable } from './board';
import type { Reminder } from './sudoku/save';

const identity = () => store.data.board ?? store.data.duelGuest;

/** Web Push works here: a browser with push and notifications, on the real site (not inside a plain WebView). */
export const pushSupported = () =>
  boardAvailable() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && typeof Notification.requestPermission === 'function';

export const pushDenied = () => 'Notification' in window && Notification.permission === 'denied';

const toKey = (b64: string) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

export type ReminderError = 'unsupported' | 'denied' | 'not_configured' | 'offline' | 'server';

/**
 * Turns the reminders on (asking the browser's permission the first time) or saves new choices. `at` is a minute of
 * the person's own day; the server gets it in UTC with the time zone, so it is sent at the right local time.
 * With `tomorrow`, or when a new time has already gone by today, the first one goes tomorrow.
 */
export async function saveReminder(choice: Pick<Reminder, 'at' | 'days' | 'daily' | 'duels' | 'mind'>, tomorrow = false): Promise<Reminder> {
  if (!pushSupported()) throw new Error('unsupported' satisfies ReminderError);
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('denied' satisfies ReminderError);
  const got = await fetch('api/push').catch(() => null);
  if (!got) throw new Error('offline' satisfies ReminderError);
  if (got.status === 404) throw new Error('not_configured' satisfies ReminderError);
  if (!got.ok) throw new Error('server' satisfies ReminderError);
  const { key } = (await got.json()) as { key: string };
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { tz, zone } = clockHere();
  const old = store.data.sudoku?.reminder;
  const me = identity();
  const clock = new Date();
  const gone = old?.at !== choice.at && choice.at <= clock.getHours() * 60 + clock.getMinutes();
  const res = await fetch('api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(me ? { Authorization: `Bearer ${me.id}.${me.secret}` } : {}) },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      minute: (((choice.at - tz) % 1440) + 1440) % 1440,
      days: choice.days,
      tz,
      zone,
      lang: store.data.settings.lang,
      daily: choice.daily && choice.mind ? 'mind' : choice.daily,
      duels: choice.duels,
      ...(tomorrow || gone ? { tomorrow: true } : {}),
      ...(old ? { id: old.id, secret: old.secret } : {}),
    }),
  }).catch(() => null);
  if (!res?.ok) throw new Error(res ? 'server' : 'offline');
  const ids = (await res.json()) as { id: string; secret: string };
  const saved: Reminder = { ...choice, id: ids.id, secret: ids.secret, tz, zone };
  // Someone who never opened the Dojo can have a reminder too.
  (store.data.sudoku ??= newSudoku()).reminder = saved;
  store.save();
  return saved;
}

const clockHere = () => ({ tz: -new Date().getTimezoneOffset(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone });

/**
 * At start-up: a reminder saved with another clock (a journey, or before the server knew the zone's name) is saved
 * again, so it goes at the chosen time here. Never asks for the permission; a failure waits for the next start.
 */
export async function refreshReminder(): Promise<void> {
  const r = store.data.sudoku?.reminder;
  const here = clockHere();
  if (!r || (r.tz === here.tz && r.zone === here.zone) || !pushSupported() || Notification.permission !== 'granted') return;
  await saveReminder({ at: r.at, days: r.days, daily: r.daily, duels: r.duels, mind: r.mind }).catch(() => {});
}

/** Turns the reminders off: the server deletes the push address, the browser forgets it. */
export async function stopReminder(): Promise<void> {
  const r = store.data.sudoku?.reminder;
  if (r) {
    await fetch('api/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, secret: r.secret }) }).catch(() => null);
    if (store.data.sudoku) store.data.sudoku.reminder = null;
    store.save();
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
  } catch {
    /* nothing to unsubscribe */
  }
}
