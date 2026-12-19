import { readBody, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';

/**
 * The roll of belts: how many people hold each belt of the Dojo. Not a ranking: only counts are shown, so earning a
 * belt is a lasting milestone shared with others, never a place to lose.
 * POST /api/sudoku/belts { belts: { "1": "2026-12-19", … } } — the belts this player holds, with the day earned.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const body = await readBody(request);
  const belts = body?.belts;
  if (!belts || typeof belts !== 'object') return fail(400, 'bad_body');
  const rows = Object.entries(belts as Record<string, unknown>)
    .filter(([b, d]) => /^[0-7]$/.test(b) && typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .slice(0, 8);
  if (!rows.length) return fail(400, 'bad_body');
  await env.DB.batch(rows.map(([b, d]) => env.DB.prepare('INSERT OR IGNORE INTO sudoku_belts (player_id, belt, earned) VALUES (?, ?, ?)').bind(me.id, Number(b), d)));
  return json({ ok: true });
};

/** GET /api/sudoku/belts — how many people hold each belt (the same for everyone: cached at the edge for an hour). */
export const onRequestGet: Handler = async ({ request, env }) => {
  const cache = caches.default;
  const key = new Request(new URL('/api/sudoku/belts', request.url).toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const { results } = await env.DB.prepare('SELECT belt, COUNT(*) AS n FROM sudoku_belts GROUP BY belt').all<{ belt: number; n: number }>();
  const counts = Array.from({ length: 8 }, (_, b) => results.find((r) => r.belt === b)?.n ?? 0);
  const res = json({ counts }, 200, { 'Cache-Control': 'public, max-age=3600' });
  await cache.put(key, res.clone());
  return res;
};
