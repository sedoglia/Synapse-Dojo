/**
 * The optional reminders of the Synapse Sudoku Dojo (server/push.ts): off unless the person turns them on, at most one a
 * day, at the time and on the days they choose (an implementation intention, Gollwitzer 1999), switched off with a
 * tap. Only the browser's push address and these choices go to the server.
 */
import { store } from './storage';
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
 */
export async function saveReminder(choice: Omit<Reminder, 'id' | 'secret'>): Promise<Reminder> {
  if (!pushSupported()) throw new Error('unsupported' satisfies ReminderError);
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('denied' satisfies ReminderError);
  let key: string;
  try {
    const res = await fetch('api/push');
    if (res.status === 404) throw new Error('not_configured' satisfies ReminderError);
    if (!res.ok) throw new Error('server' satisfies ReminderError);
    key = ((await res.json()) as { key: string }).key;
  } catch (e) {
    throw e instanceof Error && e.message === 'not_configured' ? e : new Error('offline' satisfies ReminderError);
  }
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const tz = -new Date().getTimezoneOffset();
  const old = store.data.sudoku?.reminder;
  const me = identity();
  const res = await fetch('api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(me ? { Authorization: `Bearer ${me.id}.${me.secret}` } : {}) },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      minute: (((choice.at - tz) % 1440) + 1440) % 1440,
      days: choice.days,
      tz,
      lang: store.data.settings.lang,
      daily: choice.daily,
      duels: choice.duels,
      ...(old ? { id: old.id, secret: old.secret } : {}),
    }),
  }).catch(() => null);
  if (!res?.ok) throw new Error(res ? 'server' : 'offline');
  const ids = (await res.json()) as { id: string; secret: string };
  const saved: Reminder = { ...choice, id: ids.id, secret: ids.secret };
  if (store.data.sudoku) store.data.sudoku.reminder = saved;
  store.save();
  return saved;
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
