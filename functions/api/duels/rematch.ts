import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';
import { countStat } from '../../../server/duelStats';
import { REMATCH_WAITING, markBlocked, neutralGame, rematchFrom, rematchesWaiting, rivalByName } from '../../../server/rematch';

/**
 * GET /api/duels/rematch?rival=<nickname code> — the game of a direct rematch with someone this player has a rivalry
 * with: always chosen here, on neutral ground (server/rematch.ts), and the same until the two duel again. The app then
 * creates the duel with POST /api/duels { kind: 'duel', games: [{ ex, level }], rival }.
 * 404 'not_found' without a rivalry (or one this player muted), 409 'rematch_pending' when one is already waiting for
 * that person, 409 'rematch_incoming' when that person has one open for this player (answer it instead: rematches never
 * cross), 429 'rematch_limit' with REMATCH_WAITING waiting in all.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const name = Number(new URL(request.url).searchParams.get('rival'));
  if (!Number.isInteger(name) || name < 0) return fail(400, 'bad_rival');
  const rival = await rivalByName(env, me.id, name);
  if (!rival || rival.mutedByMe) return fail(404, 'not_found');
  const waiting = await rematchesWaiting(env, me.id, rival.other);
  const refused = waiting.toTarget
    ? fail(409, 'rematch_pending')
    : (await rematchFrom(env, me.id, rival.other))
      ? fail(409, 'rematch_incoming')
      : waiting.total >= REMATCH_WAITING
        ? fail(429, 'rematch_limit')
        : null;
  // Asked for one when the app could not give it: whether the limits are too tight (server/duelStats.ts). Counted once
  // a day per player and rivalry, so that asking again and again costs no write.
  if (refused) {
    if (await markBlocked(env, me.id, rival.other)) await countStat(env.DB, 'direct', 'blocked').run();
    return refused;
  }
  const ex = await neutralGame(env, me.id, rival);
  return json({ ex });
};
