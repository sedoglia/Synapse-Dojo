import { ALL, DAY_CAP, fail, isoWeek, json, localDay, parseCounts, shiftDay, type Handler } from '../../server/board';

/**
 * GET /api/stats?date=YYYY-MM-DD (the player's local date)
 * How many people trained in the last 24 hours, for the home screen: others are training too (social proof), and
 * the owner sees every day how many people use the game.
 * `people` comes from the anonymous signals of the last 24 hours (see ping.ts), so it doesn't drop at midnight; since
 * players can turn those off, it is never less than the leaderboard players who trained today on that date (a day
 * that began less than 24 hours ago, so they are all inside the window). `players` and `activities` are the
 * leaderboard's own totals for the 7 days ending on that date, activities counted up to DAY_CAP a day as consistency
 * points are. Totals only, never a player, so the answer
 * is the same for everyone and comes from the edge cache.
 */
const CACHE_SECONDS = 300;
const HOUR = 3_600_000;
const WINDOW_HOURS = 24;

interface Entry {
  player_id: string;
  week: string;
  day_counts: string;
}

export const onRequestGet: Handler = async ({ request, env, waitUntil }) => {
  const url = new URL(request.url);
  const date = url.searchParams.get('date');
  const today = localDay(date);
  if (!today || !date) return fail(400, 'bad_date');

  const cache = caches.default;
  // Only the date in the key: other parameters added to the address must not skip the cache and reach the database.
  const cacheKey = new Request(`${url.origin}${url.pathname}?date=${date}`, { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  // The window is this ISO week up to today plus the end of the previous week (the days after today's weekday).
  const lastWeek = isoWeek(new Date(`${shiftDay(date, -7)}T00:00:00Z`));
  // The signals: the last 24 clock hours, this one included, the same for every time zone. A device signals at most
  // once every 24 hours, so it counts once.
  const hour = Math.floor(Date.now() / HOUR);
  const db = env.DB;
  const [pings, board] = await db.batch([
    db.prepare('SELECT COALESCE(SUM(n), 0) AS people FROM community_hours WHERE hour > ?').bind(hour - WINDOW_HOURS),
    db
      .prepare('SELECT player_id, week, day_counts FROM entries WHERE ex = ? AND days > 0 AND week IN (?, ?)')
      .bind(ALL, today.week, lastWeek),
  ]);

  // A player active on both sides of the week boundary has two rows: count them once.
  const active = new Set<string>();
  const activeToday = new Set<string>();
  let activities = 0;
  for (const row of board.results as unknown as Entry[]) {
    const counts = parseCounts(row.day_counts);
    const days = row.week === today.week ? counts.slice(0, today.day + 1) : counts.slice(today.day + 1);
    const done = days.reduce((sum, c) => sum + Math.min(c, DAY_CAP), 0);
    if (done > 0) active.add(row.player_id);
    if (row.week === today.week && counts[today.day] > 0) activeToday.add(row.player_id);
    activities += done;
  }

  const players = active.size;
  const people = Math.max((pings.results[0] as { people: number }).people, activeToday.size);
  const res = json({ date, people, players, activities }, 200, { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` });
  waitUntil(cache.put(cacheKey, res.clone()));
  return res;
};
