import { type Handler } from '../../../server/board';
import { BOARD_SIZE, LANG_GAMES, METRIC, authenticateDueler, cleanLang, fail, ghostOwner, json, touch, type Game } from '../../../server/duels';

/**
 * GET /api/duels/open?lang=it&games=flanker.5,rotate.3 — the challenge board: up to 3 open challenges this member
 * can take. Suitable means a game they have played (the device sends each game with its training level), a level
 * within one step of theirs, the same language for the word games, trials they have never played, and not their
 * own. The oldest first, so a challenge waiting longer finds someone before its ghost. Leaderboard members only.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  if (me.guest) return fail(403, 'members_only');
  const url = new URL(request.url);
  const lang = cleanLang(url.searchParams.get('lang'));
  const levels = new Map<string, number>();
  for (const part of (url.searchParams.get('games') ?? '').split(',').slice(0, 60)) {
    const [ex, raw] = part.split('.');
    const level = Number(raw);
    if (ex in METRIC && Number.isInteger(level) && level >= 1 && level <= 20) levels.set(ex, level);
  }
  const now = Date.now();
  if (!levels.size) return json({ open: [] });
  const { results } = await env.DB.prepare(
    `SELECT d.code, d.games, d.expires, d.lang, a.name_code
       FROM duels d JOIN duel_players a ON a.duel_id = d.id AND a.role = 'a'
      WHERE d.kind = 'open' AND d.closed IS NULL AND d.expires > ?1 AND a.finished IS NOT NULL AND a.player_id != ?2
        AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b')
        AND d.seed NOT IN (SELECT seed FROM duel_ghosts WHERE owner = ?3)
      ORDER BY d.expires LIMIT 200`,
  )
    .bind(now, me.id, await ghostOwner(env, me.id))
    .all<{ code: string; games: string; expires: number; lang: string | null; name_code: number }>();
  const open = [];
  for (const row of results) {
    const [game] = JSON.parse(row.games) as Game[];
    const mine = levels.get(game.ex);
    if (mine === undefined || Math.abs(mine - game.level) > 1) continue;
    if (LANG_GAMES.includes(game.ex) && row.lang !== lang) continue;
    open.push({ code: row.code, games: [game], expires: row.expires, a: row.name_code });
    if (open.length === BOARD_SIZE) break;
  }
  await touch(env, me);
  return json({ open });
};
