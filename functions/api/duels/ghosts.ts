import { type Handler } from '../../../server/board';
import { GHOST_PICK_DAYS, LANG_GAMES, METRIC, authenticateDueler, cleanLang, ghostOwner, json } from '../../../server/duels';

/**
 * GET /api/duels/ghosts?lang=it&games=flanker.5,rotate.3 — of these games, each at the level the player would post an
 * open challenge at, the ones that have a ghost ready (see pickGhost in server/duels.ts): if nobody takes such a
 * challenge in time, someone's real play on the same trials answers it. Asked only when the player is about to post
 * an open challenge. Nothing is kept: the levels are only compared with the ghosts.
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  const url = new URL(request.url);
  const lang = cleanLang(url.searchParams.get('lang'));
  // [ex, level, 1 if the ghost must be in the player's language]: one per game and level asked.
  const wanted = new Map<string, [string, number, number]>();
  for (const part of (url.searchParams.get('games') ?? '').split(',').slice(0, 60)) {
    const [ex, raw] = part.split('.');
    const level = Number(raw);
    if (Object.hasOwn(METRIC, ex) && Number.isInteger(level) && level >= 1 && level <= 20) {
      wanted.set(`${ex}.${level}`, [ex, level, LANG_GAMES.includes(ex) ? 1 : 0]);
    }
  }
  if (!wanted.size) return json({ games: [] });
  const owner = me ? await ghostOwner(env, me.id) : '';
  // One indexed lookup per game and level asked (duel_ghosts_game), stopping at the first ghost found: never the
  // whole table, which grows with every duel played.
  const { results } = await env.DB.prepare(
    `SELECT DISTINCT json_extract(w.value, '$[0]') AS ex FROM json_each(?1) w
      WHERE EXISTS (SELECT 1 FROM duel_ghosts g
              WHERE g.ex = json_extract(w.value, '$[0]') AND g.level = json_extract(w.value, '$[1]') AND g.created > ?2
                AND (json_extract(w.value, '$[2]') = 0 OR g.lang IS ?3) AND g.results IS NOT NULL AND g.owner != ?4
                AND g.seed NOT IN (SELECT seed FROM duel_ghosts WHERE owner = ?4))`,
  )
    .bind(JSON.stringify([...wanted.values()]), Date.now() - GHOST_PICK_DAYS * 86_400_000, lang, owner)
    .all<{ ex: string }>();
  return json({ games: results.map((g) => g.ex) });
};
