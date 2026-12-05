import { networkHash, randomSecret, readBody, type Handler } from '../../../server/board';
import {
  CHALLENGER_TIME,
  DUELS_PER_HOUR,
  OPEN_PER_PLAYER,
  authenticateDueler,
  fail,
  json,
  newDuelCode,
  parseGames,
  tooMany,
  touch,
} from '../../../server/duels';

/**
 * POST /api/duels { kind: 'duel' | 'series', games: [{ ex, level }] } — the challenger starts a duel and plays at
 * once: the server draws the seed and records when the challenger started. Returns { code, seed }.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const now = Date.now();
  const net = await networkHash(request, `duel|${env.TURNSTILE_SECRET ?? ''}`);
  const usage = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM duels WHERE net = ?1 AND created > ?2) AS recent,
            (SELECT COUNT(*) FROM duel_players p JOIN duels d ON d.id = p.duel_id
              WHERE p.player_id = ?3 AND d.closed IS NULL AND d.expires > ?4) AS open`,
  )
    .bind(net, now - 3_600_000, me.id, now)
    .first<{ recent: number; open: number }>();
  if ((net && (usage?.recent ?? 0) >= DUELS_PER_HOUR) || (usage?.open ?? 0) >= OPEN_PER_PLAYER) return tooMany();

  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  const games = parseGames(body.kind, body.games);
  if (!games) return fail(400, 'bad_games');

  const db = env.DB;
  let code = '';
  for (let i = 0; i < 5 && !code; i++) {
    const candidate = newDuelCode();
    if (!(await db.prepare('SELECT 1 FROM duels WHERE code = ?').bind(candidate).first())) code = candidate;
  }
  if (!code) return fail(500, 'code_generation_failed');
  const id = crypto.randomUUID();
  const seed = randomSecret().slice(0, 16);
  await db.batch([
    db.prepare('INSERT INTO duels (id, code, kind, games, seed, created, expires, net) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, code, body.kind, JSON.stringify(games), seed, now, now + CHALLENGER_TIME, net),
    db.prepare('INSERT INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, ?, ?, ?, ?)')
      .bind(id, 'a', me.id, me.nameCode, now),
  ]);
  await touch(env, me);
  return json({ code, seed }, 201);
};
