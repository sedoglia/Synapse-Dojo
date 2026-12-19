import { ARENA_ROW, DUELS_ROW } from '../../server/duelPoints';
import { AGE_BANDS, ALL, authenticate, fail, isExId, isMember, json, parseCounts, readableWeek, DAY_CAP, type Handler, type Player } from '../../server/board';

/**
 * GET /api/board?metric=days|improvement|best|duels&ex=<id>&band=<age band>&pace=relaxed&group=<id>&week=YYYY-Www
 * Returns the top 3, the total and, for a signed-in player, their rank with the 5 players just above and below:
 * people see a race they can win, not a list of 100 names.
 * days (consistency): points for training days and activities (see consistencyPoints), overall only.
 * improvement: change of level, overall or per exercise. best: best level this week on one exercise;
 * relaxed-pace players are ranked apart. duels: challenge points (server/duelPoints.ts), how many challenges and
 * with how many people, never wins; overall only. group: only that group's members (the caller must be one of them).
 *
 * `rank` is shared by equal values (two players with 40 points are both #3), as in sport, and whoever sent
 * results first shouldn't look ahead. `pos` is the place in the list: ties are broken by who reached the value
 * first (each value has its own time, which changes only when the value does).
 */
const METRICS = {
  days: { col: 'points', at: 'points_at' },
  improvement: { col: 'improvement', at: 'improvement_at' },
  best: { col: 'best', at: 'best_at' },
  duels: { col: 'points', at: 'points_at' },
  // The Synapse Sudoku Dojo's Arena: challenge points of the Sudoku challenges alone (server/duelPoints.ts).
  arena: { col: 'points', at: 'points_at' },
} as const;
const TOP = 3;
const NEAR = 5;
const CACHE_SECONDS = 60;

interface Row {
  player_id: string;
  name_code: number;
  age_band: string | null;
  value: number;
  reached: number;
  days: number;
  day_counts: string;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export const onRequestGet: Handler = async ({ request, env, waitUntil }) => {
  const url = new URL(request.url);
  const q = url.searchParams;
  const metric = q.get('metric') ?? 'days';
  if (!Object.hasOwn(METRICS, metric)) return fail(400, 'bad_metric');
  const { col, at } = METRICS[metric as keyof typeof METRICS];
  const asked = q.get('ex') ?? ALL;
  if (!isExId(asked) || ((metric === 'days' || metric === 'duels' || metric === 'arena') && asked !== ALL) || (metric === 'best' && asked === ALL)) return fail(400, 'bad_ex');
  // The challenge points have their own row per player and week.
  const ex = metric === 'duels' ? DUELS_ROW : metric === 'arena' ? ARENA_ROW : asked;
  const band = q.get('band');
  if (band !== null && !AGE_BANDS.includes(band)) return fail(400, 'bad_age_band');
  const week = readableWeek(q.get('week'));
  if (!week) return fail(400, 'bad_week');
  const group = q.get('group');
  if (group !== null && !/^[0-9a-f-]{36}$/.test(group)) return fail(400, 'bad_group');

  let player: Player | null = null;
  if (request.headers.has('Authorization')) {
    player = await authenticate(request, env);
    if (!player) return fail(401, 'unauthorized');
  }
  const db = env.DB;
  if (group && !(player && (await isMember(db, group, player.id)))) return fail(403, 'not_member');

  // The public part is the same for everyone: serve it from the edge cache. The key holds only the parameters read
  // above, in a fixed order, so that adding random ones to the address can't skip the cache and reach the database.
  const pace = metric === 'best' && q.get('pace') === 'relaxed' ? 'relaxed' : null;
  const canonical = new URLSearchParams({ metric, ex: asked, week });
  if (band) canonical.set('band', band);
  if (pace) canonical.set('pace', pace);
  const cache = caches.default;
  const cacheKey = new Request(`${url.origin}${url.pathname}?${canonical}`, { method: 'GET' });
  if (!player) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const filters = ['e.week = ?', 'e.ex = ?'];
  const args: (string | number)[] = [week, ex];
  if (band) {
    filters.push('p.age_band = ?');
    args.push(band);
  }
  if (metric === 'best') {
    filters.push('e.relaxed = ?');
    args.push(pace ? 1 : 0);
  }
  if (group) {
    filters.push('e.player_id IN (SELECT player_id FROM group_members WHERE group_id = ?)');
    args.push(group);
  }
  const where = filters.join(' AND ');
  // Counting reads only the index of `entries`; players are joined only to filter by age band. (Their rows go
  // together: deletePlayer and the nightly cleanUp delete a player's entries with the player.)
  const counted = `FROM entries e ${band ? 'JOIN players p ON p.id = e.player_id ' : ''}WHERE ${where}`;
  const select = `SELECT e.player_id, p.name_code, p.age_band, e.${col} AS value, e.${at} AS reached, e.days, e.day_counts
    FROM entries e JOIN players p ON p.id = e.player_id WHERE ${where}`;
  const n = (r: D1Result) => (r.results[0] as { n: number }).n;

  const [total, top, own] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS n ${counted}`).bind(...args),
    db.prepare(`${select} ORDER BY e.${col} DESC, e.${at} ASC LIMIT ${TOP}`).bind(...args),
    ...(player ? [db.prepare(`${select} AND e.player_id = ?`).bind(...args, player.id)] : []),
  ]);
  const topRows = top.results as unknown as Row[];
  const placed: { row: Row; pos: number }[] = topRows.map((row, i) => ({ row, pos: i + 1 }));
  let upRows: Row[] = [];
  let downRows: Row[] = [];
  let tiedAhead = 0;

  const mine = own?.results[0] as Row | undefined;
  if (mine) {
    // Ahead in the list = higher value, or the same value reached earlier.
    const ahead = `(e.${col} > ? OR (e.${col} = ? AND e.${at} < ?))`;
    const behind = `(e.${col} < ? OR (e.${col} = ? AND e.${at} > ?))`;
    const key = [mine.value, mine.value, mine.reached];
    const [ties, up, down] = await db.batch([
      // Those with a higher value are counted below, with the ranks; here only the ties who got there first.
      db.prepare(`SELECT COUNT(*) AS n ${counted} AND e.${col} = ? AND e.${at} < ?`).bind(...args, mine.value, mine.reached),
      db.prepare(`${select} AND ${ahead} ORDER BY e.${col} ASC, e.${at} DESC LIMIT ${NEAR}`).bind(...args, ...key),
      db.prepare(`${select} AND ${behind} ORDER BY e.${col} DESC, e.${at} ASC LIMIT ${NEAR}`).bind(...args, ...key),
    ]);
    tiedAhead = n(ties);
    upRows = up.results as unknown as Row[];
    downRows = down.results as unknown as Row[];
  }

  // Shared rank: 1 + the players with a strictly higher value. One query counts, per value, every player from the
  // lowest value shown upwards (index rows only), instead of one count over the board per value shown.
  const shown = [...topRows, ...(mine ? [mine, ...upRows, ...downRows] : [])].map((r) => r.value);
  const perValue = shown.length
    ? ((
        await db
          .prepare(`SELECT e.${col} AS value, COUNT(*) AS n ${counted} AND e.${col} >= ? GROUP BY e.${col} ORDER BY e.${col} DESC`)
          .bind(...args, Math.min(...shown))
          .all<{ value: number; n: number }>()
      ).results)
    : [];
  const rankOf = new Map<number, number>();
  let higher = 0;
  for (const { value, n: count } of perValue) {
    rankOf.set(value, higher + 1);
    higher += count;
  }

  let me: { row: Row; pos: number } | null = null;
  let above: { row: Row; pos: number }[] = [];
  let below: { row: Row; pos: number }[] = [];
  if (mine) {
    // Place in the list: everyone with a higher value, plus the ties who reached it first.
    const pos = rankOf.get(mine.value)! + tiedAhead;
    me = { row: mine, pos };
    above = upRows.map((row, i) => ({ row, pos: pos - 1 - i })).reverse();
    below = downRows.map((row, i) => ({ row, pos: pos + 1 + i }));
    placed.push(me, ...above, ...below);
  }
  const out = ({ row, pos }: { row: Row; pos: number }) => ({
    rank: rankOf.get(row.value)!,
    pos,
    nameCode: row.name_code,
    ageBand: row.age_band,
    value: round1(row.value),
    // Consistency also shows what the points are made of: training days and activities (those that earn points).
    ...(metric === 'days' ? { days: row.days, activities: parseCounts(row.day_counts).reduce((a, c) => a + Math.min(c, DAY_CAP), 0) } : {}),
    ...(row.player_id === player?.id ? { me: true } : {}),
  });

  const result = {
    week,
    total: n(total),
    top: placed.slice(0, topRows.length).map(out),
    me: me && out(me),
    above: above.map(out),
    below: below.map(out),
  };
  if (player) return json(result);
  const res = json(result, 200, { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` });
  waitUntil(cache.put(cacheKey, res.clone()));
  return res;
};
