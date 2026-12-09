import { type Handler } from '../../../server/board';
import { authenticateDueler, fail, json, touch } from '../../../server/duels';
import { REMATCH_WAITING, neutralGame, rematchFrom, rematchesWaiting, rivalByName } from '../../../server/rematch';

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
  if (waiting.toTarget) return fail(409, 'rematch_pending');
  if (await rematchFrom(env, me.id, rival.other)) return fail(409, 'rematch_incoming');
  if (waiting.total >= REMATCH_WAITING) return fail(429, 'rematch_limit');
  const ex = await neutralGame(env, me.id, rival);
  await touch(env, me);
  return json({ ex });
};
