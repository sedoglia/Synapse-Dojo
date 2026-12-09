import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, json, touch } from '../../../server/duels';
import { incomingRematches } from '../../../server/rematch';

/**
 * GET /api/duels/rematches — the direct rematches waiting for this player (server/rematch.ts), oldest first: who asks,
 * which game, until when. Read when the app opens the Home or the Challenges tab, never pushed as a notification.
 * Nothing from a rivalry this player muted.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const rematches = await incomingRematches(env, me);
  await touch(env, me);
  return json({ rematches });
};
