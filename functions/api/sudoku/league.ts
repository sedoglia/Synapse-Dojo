import { isoWeek, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';
import { divisionFor, groupOf, seasonView, weekBefore, weekEnds } from '../../../server/sudoku';
import { GROUP_SIZE, PROMOTED, WEEK_GOAL } from '../../../src/sudoku/league';

/**
 * GET /api/sudoku/league — the championship as this player sees it: this week's group (up to 20 people of the same
 * division and any belt, nicknames only) with who is going up, how last week went, and the season's standings.
 * `group: null` if the player has not scored this week yet (a solved grid makes them join). `belt` and `promoted` are
 * for the versions of the app before the championship.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const now = Date.now();
  const [found, before, season] = await Promise.all([groupOf(env, isoWeek(new Date(now)), me.id), groupOf(env, weekBefore(now), me.id), seasonView(env, me.id, now)]);
  const place = before ? before.members.findIndex((m) => m.player_id === me.id) : -1;
  return json({
    week: isoWeek(new Date(now)),
    ends: weekEnds(now),
    size: GROUP_SIZE,
    promoted: PROMOTED,
    goal: WEEK_GOAL,
    division: found?.division ?? (await divisionFor(env, me.id, now)),
    belt: null,
    group: found ? found.members.map((m) => ({ name: m.name_code, pts: m.pts, up: m.up, me: m.player_id === me.id })) : null,
    // In the first stage of a season last week's promotion went to the badge: here everyone is back in Bronze.
    last: before && place >= 0 ? { rank: place + 1, pts: before.members[place].pts, up: before.members[place].up && season?.stage !== 1, division: before.division } : null,
    season,
  });
};
