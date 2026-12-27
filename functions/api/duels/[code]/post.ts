import type { Handler } from '../../../../server/board';
import { countDuel } from '../../../../server/duelStats';
import {
  ANSWER_TIME,
  OPEN_WAITING,
  OPEN_WAITING_SQL,
  authenticateDueler,
  fail,
  isDuelCode,
  json,
  loadDuel,
  normalizeDuelCode,
  openWaiting,
  openWaitingArgs,
  status,
  view,
} from '../../../../server/duels';

/**
 * POST /api/duels/:code/post — the challenger puts a link challenge nobody has taken yet on the board: from now on it
 * is an open challenge, with 24 new hours, and whoever comes first takes it, from the board or from the link, which
 * keeps working. Only a duel of one game (the board shows no series), already played by the challenger; it counts
 * among the open challenges that may wait at once. It has no ghost: nobody else has played its trials.
 */
export const onRequestPost: Handler = async ({ request, env, params }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const code = normalizeDuelCode(params.code);
  if (!isDuelCode(code)) return fail(404, 'not_found');
  const found = await loadDuel(env, code);
  if (!found) return fail(404, 'not_found');
  const { duel, players } = found;
  const mine = players.find((p) => p.player_id === me.id);
  if (mine?.role !== 'a') return fail(403, 'not_player');
  // Posted already (the answer was lost on the way): as it stands.
  if (duel.kind === 'open') return json(view(duel, players, me.id));
  if (duel.kind !== 'duel' || duel.target || !mine.finished) return fail(409, 'not_postable');
  const now = Date.now();
  if (players.some((p) => p.role === 'b')) return fail(409, 'taken');
  if (status(duel, players, now) !== 'waiting') return fail(409, 'expired');
  if ((await openWaiting(env, me.id, now)) >= OPEN_WAITING) return fail(429, 'open_limit');
  const res = await env.DB.prepare(
    `UPDATE duels SET kind = 'open', expires = ? WHERE id = ? AND kind = 'duel' AND closed IS NULL
       AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = duels.id AND b.role = 'b')
       AND (${OPEN_WAITING_SQL}) < ?`,
  )
    .bind(now + ANSWER_TIME, duel.id, ...openWaitingArgs(me.id, now), OPEN_WAITING)
    .run();
  const fresh = await loadDuel(env, code);
  if (!fresh) return fail(404, 'not_found');
  if (!res.meta.changes && fresh.duel.kind !== 'open') {
    // Someone took it from the link in the meantime, or other challenges sent at the same moment filled the places.
    return fresh.duel.closed || fresh.players.some((p) => p.role === 'b') ? fail(409, 'taken') : fail(429, 'open_limit');
  }
  // Counted under the kind it was created as: how many link challenges end up on the board.
  if (res.meta.changes) await env.DB.batch(countDuel(env.DB, duel, 'posted', now));
  return json(view(fresh.duel, fresh.players, me.id));
};
