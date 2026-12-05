import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, isDuelCode, json, loadDuel, normalizeDuelCode, status } from '../../../server/duels';
import { anyView, canSee, teamStatus } from '../../../server/teams';

/**
 * GET /api/duels/:code — what the link shows before accepting: the challenger's nickname, the games, the deadline.
 * Anyone with the code may see this; the results stay hidden until both have played. A duel whose challenger
 * has not finished yet is not shown to anyone else. A group challenge is shown only to the group's members.
 */
export const onRequestGet: Handler = async ({ request, env, params }) => {
  const code = normalizeDuelCode(params.code);
  if (!isDuelCode(code)) return fail(404, 'not_found');
  const found = await loadDuel(env, code);
  if (!found) return fail(404, 'not_found');
  const me = await authenticateDueler(request, env);
  const { duel, players } = found;
  const mine = !!me && players.some((p) => p.player_id === me.id);
  const st = duel.kind === 'team' ? teamStatus(duel, players) : status(duel, players);
  if ((!mine && st === 'open') || !(await canSee(env, duel, players, me))) return fail(404, 'not_found');
  return json(anyView(duel, players, me?.id ?? null));
};
