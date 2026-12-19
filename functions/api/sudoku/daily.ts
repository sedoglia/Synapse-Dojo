import { type Env, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';

interface Row {
  player_id: string;
  name_code: number;
  ms: number;
  hints: number;
  errors: number;
}

/**
 * Today's board of a belt, as one player sees it: how many solved it, the first three, and where the player stands
 * with a neighbour on each side. The comparison is only inside the belt and only on one grid that is gone tomorrow
 * (docs/basi-scientifiche.md §2.12): «faster than 72% of your belt», never a global ranking.
 * With `rival`, someone else of the belt who solved the same grid, with their moves, for the duel of the day.
 */
export async function dailyBoard(env: Env, day: string, belt: number, me: string | null, rival = false) {
  const { results } = await env.DB.prepare('SELECT player_id, name_code, ms, hints, errors FROM sudoku_daily WHERE day = ? AND belt = ? ORDER BY ms, created LIMIT 2000')
    .bind(day, belt)
    .all<Row>();
  const show = (r: Row, i: number) => ({ rank: i + 1, name: r.name_code, ms: r.ms, hints: r.hints, errors: r.errors, me: r.player_id === me });
  const at = me ? results.findIndex((r) => r.player_id === me) : -1;
  const out: Record<string, unknown> = {
    count: results.length,
    top: results.slice(0, 3).map(show),
    near: at > 2 ? results.slice(Math.max(3, at - 1), at + 2).map((r, k) => show(r, Math.max(3, at - 1) + k)) : [],
    rank: at >= 0 ? at + 1 : null,
    // Share of the others this player was faster than (ties count as half).
    faster: at >= 0 && results.length > 1 ? Math.round(((results.length - 1 - at) / (results.length - 1)) * 100) : null,
  };
  if (rival && at >= 0 && results.length > 1) {
    // Someone near in time makes the closest duel: one of the three nearest, at random.
    const pool = [at - 1, at + 1, at - 2, at + 2].filter((i) => i >= 0 && i < results.length).slice(0, 3);
    const pick = results[pool[Math.floor(Math.random() * pool.length)]];
    const full = await env.DB.prepare('SELECT seq FROM sudoku_daily WHERE day = ? AND belt = ? AND player_id = ?')
      .bind(day, belt, pick.player_id)
      .first<{ seq: string }>();
    out.rival = { name: pick.name_code, ms: pick.ms, hints: pick.hints, errors: pick.errors, seq: JSON.parse(full?.seq ?? '[]') };
  }
  return out;
}

/** GET /api/sudoku/daily?belt=3&date=2026-12-20 — the day's board of a belt (with an identity, where one stands). */
export const onRequestGet: Handler = async ({ request, env }) => {
  const q = new URL(request.url).searchParams;
  const belt = Number(q.get('belt'));
  const date = q.get('date') ?? '';
  if (!Number.isInteger(belt) || belt < 0 || belt > 7 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, 'bad_query');
  const me = request.headers.has('Authorization') ? await authenticateDueler(request, env) : null;
  return json(await dailyBoard(env, date, belt, me?.id ?? null));
};
