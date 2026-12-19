import { isoWeek, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';
import { GROUP_SIZE, PROMOTED, groupOf, weekEnds } from '../../../server/sudoku';

/**
 * GET /api/sudoku/league — this week's group of the player's belt league: up to 20 people of the same belt and
 * division, their points (nicknames only), the first PROMOTED go up a division next week, nobody goes down.
 * `group: null` if the player has not scored this week yet (a solved grid makes them join).
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const now = Date.now();
  const week = isoWeek(new Date(now));
  const found = await groupOf(env, week, me.id);
  const kept = await env.DB.prepare('SELECT division FROM sudoku_divisions WHERE player_id = ?').bind(me.id).first<{ division: number }>();
  return json({
    week,
    ends: weekEnds(now),
    size: GROUP_SIZE,
    promoted: PROMOTED,
    division: found?.division ?? kept?.division ?? 0,
    belt: found?.belt ?? null,
    group: found ? found.members.map((m) => ({ name: m.name_code, pts: m.pts, me: m.player_id === me.id })) : null,
  });
};
