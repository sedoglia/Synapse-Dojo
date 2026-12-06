import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, isDuelCode, json, loadDuels, normalizeDuelCode, touch } from '../../../server/duels';
import { anyView } from '../../../server/teams';

/**
 * GET /api/duels/mine?codes=A,B,… — the duels and team matches this player took part in, among the codes the device remembers.
 * Duels the server has deleted, or where the player is not one of the two, are simply left out. Read in two queries,
 * however many codes there are.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const codes = (new URL(request.url).searchParams.get('codes') ?? '').split(',').map(normalizeDuelCode).filter(isDuelCode).slice(0, 50);
  const duels = [];
  for (const found of await loadDuels(env, [...new Set(codes)])) {
    if (found.players.some((p) => p.player_id === me.id)) duels.push(anyView(found.duel, found.players, me.id));
  }
  await touch(env, me);
  return json({ duels });
};
