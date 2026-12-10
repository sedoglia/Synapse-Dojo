import { authenticate, fail, isMember, json, type Handler } from '../../../../server/board';
import { loadDuels } from '../../../../server/duels';
import { GROUP_LIST, teamStatus, teamView } from '../../../../server/teams';

/**
 * GET /api/groups/<id>/challenges — the group's challenges (team matches posted in the group), for its members only,
 * the newest first: the ones still open to take a seat in and those of the last days (kept 7 days after the end).
 * Each as the caller sees it: who is on each team, and the results only if the caller played in it.
 * A challenge whose creator has not played yet is shown only to them.
 */
export const onRequestGet: Handler = async ({ request, env, params }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
  const id = String(params.id);
  if (!/^[0-9a-f-]{36}$/.test(id) || !(await isMember(env.DB, id, player.id))) return fail(403, 'not_member');
  const { results } = await env.DB.prepare(`SELECT code FROM duels WHERE grp = ? AND kind = 'team' ORDER BY created DESC LIMIT ?`)
    .bind(id, GROUP_LIST)
    .all<{ code: string }>();
  const challenges = [];
  // All of them and their players in two queries, newest first (loadDuels keeps the order of the codes).
  for (const found of await loadDuels(env, results.map((r) => r.code))) {
    const mine = found.players.some((p) => p.player_id === player.id);
    if (!mine && teamStatus(found.duel, found.players) === 'open') continue;
    challenges.push(teamView(found.duel, found.players, player.id));
  }
  return json({ challenges });
};
