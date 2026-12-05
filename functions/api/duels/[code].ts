import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, isDuelCode, json, loadDuel, normalizeDuelCode, status, view } from '../../../server/duels';

/**
 * GET /api/duels/:code — what the link shows before accepting: the challenger's nickname, the games, the deadline.
 * Anyone with the code may see this; the results stay hidden until both have played. A duel whose challenger
 * has not finished yet is not shown to anyone else.
 */
export const onRequestGet: Handler = async ({ request, env, params }) => {
  const code = normalizeDuelCode(params.code);
  if (!isDuelCode(code)) return fail(404, 'not_found');
  const found = await loadDuel(env, code);
  if (!found) return fail(404, 'not_found');
  const me = await authenticateDueler(request, env);
  const mine = !!me && found.players.some((p) => p.player_id === me.id);
  if (!mine && status(found.duel, found.players) === 'open') return fail(404, 'not_found');
  return json(view(found.duel, found.players, me?.id ?? null));
};
