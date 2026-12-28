// When the app sends its anonymous "someone trained" signal (src/board.ts, functions/api/ping.ts). Kept apart from
// board.ts so the rule can be simulated in Node (scripts/test-community.mjs).

/** Days between two signals from the same device: each one counts in the 24-hour total once. */
export const COMMUNITY_EVERY_DAYS = 1;
/** The same in milliseconds: the server sums the last 24 clock hours, so the signals must be at least that far apart. */
export const COMMUNITY_EVERY_MS = COMMUNITY_EVERY_DAYS * 24 * 3_600_000;

/**
 * Whether the people who start come back: a device's first day of training is counted, and so is the first day it
 * trains again 7 to 13 days later, once. The days are UTC, like the server's, so each return is matched with the
 * very day its device was counted as new (server/duelStats.ts, kind 'return').
 */
export const RETURN_FROM = 7;
export const RETURN_TO = 13;
/** Kept on the device: its first day and where it started, or `old` (it began before the count, or its week is over). */
export type ReturnMark = { first: string; where: 'app' | 'web' } | { old: true };

/**
 * What a day of training adds to that count: the metric to send, if any, and the mark to keep once it has arrived.
 * `days` is how many days of training the device knows: more than one without a mark means it is not new (it began
 * before this count, with it turned off, or with the progress of another device).
 */
export function returnStep(mark: ReturnMark | null, days: number, today: string, where: 'app' | 'web'): { send: string | null; keep: ReturnMark | null } {
  if (!mark) return days === 1 ? { send: `new_${where}`, keep: { first: today, where } } : { send: null, keep: { old: true } };
  if ('old' in mark) return { send: null, keep: null };
  const after = daysBetween(mark.first, today);
  if (after >= RETURN_FROM && after <= RETURN_TO) return { send: `back_${mark.where}_${after}`, keep: { old: true } };
  return { send: null, keep: after > RETURN_TO ? { old: true } : null };
}

/** Kept on the device: the week it was first used ('' if before this count), and the last week counted for each action. */
export interface ActiveMark {
  first: string;
  open?: string;
  play?: string;
}

/** The Monday (UTC) of the week of `now`, as "YYYY-MM-DD": the server's days are UTC too. */
export function weekOf(now: number): string {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * The devices in use each week: what opening the app (`open`) or training (`play`) adds to the count, if this device
 * hasn't been counted for it this week. New in the first week it was used, back in the later ones.
 */
export function activeStep(mark: ActiveMark, action: 'open' | 'play', week: string, where: 'app' | 'web'): string | null {
  if (mark[action] === week) return null;
  return `${action}_${where}_${mark.first === week ? 'new' : 'back'}`;
}

const daysBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000;

/**
 * Whether a signal is due, from the last one sent (`lastDay`, the local date, and `lastAt`, the time; both null if
 * none), today's local date and the time now. A last signal in the future (the clock was set back) doesn't hold
 * the next one back.
 */
export function communityDue(lastDay: string | null, lastAt: number | null, today: string, now: number): boolean {
  if (lastAt) return lastAt > now || now - lastAt >= COMMUNITY_EVERY_MS;
  // Signals sent before the time was kept (before 0.41.0): only their day is known, so 2 calendar days apart, which
  // are always at least 24 hours.
  if (lastDay) return lastDay > today || daysBetween(lastDay, today) >= 2;
  return true;
}
