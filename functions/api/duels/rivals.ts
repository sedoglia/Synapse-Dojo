import { readBody, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';
import { rivalriesOf } from '../../../server/duelPoints';
import { countStat } from '../../../server/duelStats';
import { muteRivalry, rivalByName } from '../../../server/rematch';

/**
 * GET /api/duels/rivals — this player's private rivalries: for each person they have finished at least two duels
 * with, the score of their last 10 duels and how many were close. Only the two players ever see a rivalry: this
 * answers the caller about their own, never about anyone else's.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const rivals = await rivalriesOf(env, me.id);
  return json({ rivals });
};

/**
 * POST /api/duels/rivals { rival: <nickname code>, mute: true } — this player mutes their rivalry with someone: they no
 * longer see it and receive no direct rematch from that person. The other player is never told: they still see the
 * rivalry, and their rematches simply expire.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const body = await readBody(request);
  if (!body || body.mute !== true || !Number.isInteger(body.rival)) return fail(400, 'bad_body');
  const rival = await rivalByName(env, me.id, body.rival as number);
  if (!rival) return fail(404, 'not_found');
  // Already muted: nothing to write, however often it is asked. Otherwise only the number of rivalries muted each day
  // (server/duelStats.ts), once per rivalry.
  if (!rival.mutedByMe) {
    await muteRivalry(env, me.id, rival.other);
    await countStat(env.DB, 'rivalry', 'muted').run();
  }
  return json({ ok: true });
};
