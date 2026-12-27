import { networkHash, readBody, type Handler } from '../../../server/board';
import {
  DUELS_PER_HOUR,
  OPEN_WAITING,
  authenticateDueler,
  cleanLang,
  fail,
  insertDuel,
  json,
  loadDuel,
  openWaiting,
  status,
  takeSeat,
  tooMany,
  waitingChallenges,
  type Game,
} from '../../../server/duels';
import { countStat } from '../../../server/duelStats';
import { dailyDuelGame, postedAt, suitsLevel, utcDay } from '../../../src/duelMatch';

/**
 * POST /api/duels/daily { level, lang?, fresh? } — the duel of the day: one game for everyone each day
 * (dailyDuelGame in src/duelMatch.ts), so that the few people playing meet on the same game. `level` is the player's
 * training level in it, never stored.
 * - If an open challenge in that game waits for someone of this level (within one level, two after 8 hours), the
 *   player takes it, as from the board: the closest level first, then the oldest. Answer { role: 'b', code, seed,
 *   games, rival, a }: the challenger's nickname and, in the fast games, their answers as a live ghost.
 * - Otherwise the player posts an open challenge in that game at their own level and plays first: it waits on the
 *   board, and a ghost answers it if nobody does within 24 hours. Answer { role: 'a', code, seed, games }.
 * Once a UTC day per player (409 'daily_done'), counted with the usual open challenges (5 a day).
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  const level = body.level;
  if (!Number.isInteger(level) || (level as number) < 1 || (level as number) > 20) return fail(400, 'bad_level');
  const now = Date.now();
  const day = utcDay(now);
  const ex = dailyDuelGame(day);
  const dayStart = Date.parse(`${day}T00:00:00Z`);

  // Already played today's game in an open challenge, whether posted or taken.
  const played = await env.DB.prepare(
    `SELECT 1 FROM duel_players p JOIN duels d ON d.id = p.duel_id
      WHERE p.player_id = ? AND d.kind = 'open' AND p.started >= ? AND d.games LIKE ? LIMIT 1`,
  )
    .bind(me.id, dayStart, `[{"ex":"${ex}",%`)
    .first();
  if (played) return fail(409, 'daily_done');

  const candidates = (await waitingChallenges(env, me, now))
    .map((row) => ({ row, game: (JSON.parse(row.games) as Game[])[0] }))
    .filter(({ row, game }) => game.ex === ex && suitsLevel(game.level, level as number, row.expires, now))
    .sort((x, y) => Math.abs(x.game.level - (level as number)) - Math.abs(y.game.level - (level as number)) || postedAt(x.row.expires) - postedAt(y.row.expires));
  for (const { row, game } of candidates) {
    const found = await loadDuel(env, row.code, now);
    if (!found || status(found.duel, found.players, now) !== 'waiting' || found.players.some((p) => p.role === 'b')) continue;
    const taken = await takeSeat(env, me, found.duel, found.players, body.fresh === true, now);
    if (!taken) continue; // someone else took it a moment ago: the next one
    await env.DB.batch([countStat(env.DB, 'daily', 'played', now), countStat(env.DB, 'daily', 'matched', now)]);
    return json({ role: 'b', code: row.code, games: [game], a: row.name_code, ...taken });
  }

  if ((await openWaiting(env, me.id, now)) >= OPEN_WAITING) return fail(429, 'open_limit');
  const games: Game[] = [{ ex, level: level as number }];
  // The same cap per network as any new duel (functions/api/duels/index.ts).
  const net = await networkHash(request, `duel|${env.TURNSTILE_SECRET ?? ''}`);
  if (net) {
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM duels WHERE net = ? AND created > ?').bind(net, now - 3_600_000).first<{ n: number }>();
    if ((recent?.n ?? 0) >= DUELS_PER_HOUR) return tooMany();
  }
  const created = await insertDuel(env, me, { kind: 'open', games, lang: cleanLang(body.lang), net }, now);
  if (!created) return fail(500, 'code_generation_failed');
  if (created === 'open_limit') return fail(429, 'open_limit');
  await countStat(env.DB, 'daily', 'played', now).run();
  return json({ role: 'a', code: created.code, seed: created.seed, games }, 201);
};
