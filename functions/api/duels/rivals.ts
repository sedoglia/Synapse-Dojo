import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, json, touch } from '../../../server/duels';
import { rivalriesOf } from '../../../server/duelPoints';

/**
 * GET /api/duels/rivals — this player's private rivalries: for each person they have finished at least two duels
 * with, the score of their last 10 duels and how many were close. Only the two players ever see a rivalry: this
 * answers the caller about their own, never about anyone else's.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const rivals = await rivalriesOf(env, me.id);
  await touch(env, me);
  return json({ rivals });
};
