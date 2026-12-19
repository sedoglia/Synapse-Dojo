// When the app sends its anonymous "someone trained" signal (src/board.ts, functions/api/ping.ts). Kept apart from
// board.ts so the rule can be simulated in Node (scripts/test-community.mjs).

/** Days between two signals from the same device: each one counts in the 24-hour total once. */
export const COMMUNITY_EVERY_DAYS = 1;
/** The same in milliseconds: the server sums the last 24 clock hours, so the signals must be at least that far apart. */
export const COMMUNITY_EVERY_MS = COMMUNITY_EVERY_DAYS * 24 * 3_600_000;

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
