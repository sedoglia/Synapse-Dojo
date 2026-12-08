/**
 * Who meets whom in the open challenges, shared by the app (src/duel.ts) and the server (functions/api/duels/), so
 * that both always say the same. Plain functions, nothing imported: the Pages Functions use this file as it is.
 *
 * - Level: an open challenge is shown to people whose training level in that game is within one step of it; after
 *   8 hours without anyone, within two steps. An even match is what makes the result uncertain, the condition in
 *   which a reward engages the most (Fiorillo et al. 2003) and a challenge fits one's skill (Csikszentmihalyi 1990);
 *   never more than two steps, where the weaker player would lose almost surely and a loss reads as a verdict
 *   (Reeve & Deci 1996).
 * - The duel of the day: one game for everyone each day (UTC), so that the few people playing meet on the same
 *   game instead of scattering over forty. Never a word game, which would split people by language.
 */

/** How long a challenge waits within one level before it is shown two levels away too. */
export const WIDEN_AFTER_MS = 8 * 3_600_000;
/** Time the other player has to answer an open challenge, from the moment the challenger finished. */
export const ANSWER_MS = 24 * 3_600_000;

/** How many levels apart a challenge may be shown, once it has waited `waitedMs` since the challenger played. */
export const levelGap = (waitedMs: number) => (waitedMs >= WIDEN_AFTER_MS ? 2 : 1);

/** When the challenger played an open challenge that ends at `expires`. */
export const postedAt = (expires: number) => expires - ANSWER_MS;

/** Whether a challenge at `level`, ending at `expires`, suits someone whose level in that game is `mine`. */
export const suitsLevel = (level: number, mine: number, expires: number, now = Date.now()) =>
  Math.abs(level - mine) <= levelGap(now - postedAt(expires));

/**
 * The games of the duel of the day, in the order of the days: short games of trials, from areas that change from one
 * day to the next. Every one is in the online duels (DUEL_GAMES in src/duel.ts, METRIC in server/duels.ts).
 */
export const DAILY_DUEL_GAMES = [
  'flanker',
  'span',
  'rotate',
  'math',
  'glance',
  'switch',
  'digits',
  'matrix',
  'gonogo',
  'grid',
  'odd',
  'clash',
  'binding',
  'sorting',
  'dots',
  'msit',
];

/** The UTC day of a moment, "2026-12-08": the duel of the day changes at the same moment for everyone. */
export const utcDay = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);

/** The game of the duel of the day `day` ("2026-12-08"). */
export function dailyDuelGame(day: string): string {
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  return DAILY_DUEL_GAMES[((n % DAILY_DUEL_GAMES.length) + DAILY_DUEL_GAMES.length) % DAILY_DUEL_GAMES.length];
}
