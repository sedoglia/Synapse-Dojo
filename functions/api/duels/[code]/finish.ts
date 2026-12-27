import { readBody, type Handler } from '../../../../server/board';
import {
  ANSWER_TIME,
  MAX_PLAY_MS,
  MIN_GAME_MS,
  authenticateDueler,
  canFinish,
  fail,
  ghostOf,
  ghostOwner,
  isDuelCode,
  json,
  loadDuel,
  normalizeDuelCode,
  parseResults,
  type Game,
} from '../../../../server/duels';
import { anyView } from '../../../../server/teams';
import { countDuel } from '../../../../server/duelStats';
import { settleDuel } from '../../../../server/duelPoints';
import { challengeReminder } from '../../../../server/push';
import { addChallengePoints } from '../../../../server/sudoku';

/**
 * POST /api/duels/:code/finish { results } — a player's results, accepted once and only within a plausible time
 * since they started. When the challenger finishes, the other player's 24 hours begin; when the second finishes,
 * the duel closes and both results become visible to both. A team match closes when every seat has played. The first game of every result played (not given up)
 * is also kept as an anonymous ghost, for the open challenges (see pickGhost in server/duels.ts).
 */
export const onRequestPost: Handler = async ({ request, env, params, waitUntil }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const code = normalizeDuelCode(params.code);
  if (!isDuelCode(code)) return fail(404, 'not_found');
  const found = await loadDuel(env, code);
  if (!found) return fail(404, 'not_found');
  const { duel, players } = found;
  const mine = players.find((p) => p.player_id === me.id);
  if (!mine) return fail(403, 'not_player');
  if (mine.finished) return fail(409, 'finished');
  const now = Date.now();
  if (!canFinish(duel, mine.started, now)) return fail(409, 'expired');
  const games = JSON.parse(duel.games) as Game[];

  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  const results = parseResults(games, body.results, duel.seed);
  if (!results) return fail(400, 'bad_results');
  // Each game played takes a few seconds; a game given up (no answers) takes none, so quitting early is accepted
  // at once instead of leaving the other player waiting for the duel to expire.
  const played = results.filter((r) => r.n > 0).length;
  const took = now - mine.started;
  if (took < MIN_GAME_MS * played || took > MAX_PLAY_MS) return fail(400, 'bad_time');

  const db = env.DB;
  const other = players.find((p) => p.role !== mine.role);
  // A duel closes when the second player finishes, a team match when the last seat does: the database tells which one
  // that is, as the last two may finish at the same time.
  const team = duel.kind === 'team';
  const closing = team ? mine.role !== 'a1' : !!other?.finished;
  const update = db.prepare('UPDATE duel_players SET finished = ?, results = ? WHERE duel_id = ? AND role = ? AND finished IS NULL')
    .bind(now, JSON.stringify(results), duel.id, mine.role);
  const after =
    mine.role === 'a' || mine.role === 'a1'
      ? db.prepare('UPDATE duels SET expires = ? WHERE id = ?').bind(now + ANSWER_TIME, duel.id)
      : closing
        ? db
            .prepare(
              `UPDATE duels SET closed = ?1 WHERE id = ?2 AND closed IS NULL
                 AND (?3 = 0 OR (SELECT COUNT(*) FROM duel_players WHERE duel_id = ?2 AND finished IS NOT NULL) = ?3)`,
            )
            .bind(now, duel.id, team ? 2 * (duel.seats ?? 0) : 0)
        : null;
  const ghost = ghostOf(env, duel, games, results, await ghostOwner(env, me.id), me.nameCode, now);
  const done = await db.batch([update, ...(after ? [after] : []), ...(ghost ? [ghost] : [])]);
  // Counted by the request that closed the duel: the same result sent twice at once counts once.
  if (closing && done[1].meta.changes) await db.batch(countDuel(db, duel, 'done', now));

  const fresh = await loadDuel(env, code);
  // Challenge points and rivalries, once the duel (or both teams) has results to settle.
  if (fresh) await settleDuel(env, fresh.duel, fresh.players, now);
  // A Sudoku challenge solved counts for the championship, won or lost. Never at the cost of the result just saved.
  if (games[0]?.ex === 'sudoku' && results[0].ok && done[0].meta.changes)
    waitUntil(addChallengePoints(env, me, duel.id, games[0].level, results[0].h ?? 0, now).catch((e) => console.error('championship points', e)));
  // A Sudoku challenge answered: the challenger may have asked for a reminder (at most one a day).
  if (closing && !team && games[0]?.ex === 'sudoku' && other && mine.role === 'b') waitUntil(challengeReminder(env, other.player_id, now));
  return fresh ? json(anyView(fresh.duel, fresh.players, me.id, now)) : fail(404, 'not_found');
};
