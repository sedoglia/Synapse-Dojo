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
  const wanted = new Set<string>();
  for (const part of (url.searchParams.get('games') ?? '').split(',').slice(0, 60)) {
    const [ex, raw] = part.split('.');
    const level = Number(raw);
    if (ex in METRIC && Number.isInteger(level) && level >= 1 && level <= 20) wanted.add(`${ex}.${level}`);
  }
  if (!wanted.size) return json({ games: [] });
  const owner = me ? await ghostOwner(env, me.id) : '';
  const { results } = await env.DB.prepare(
    `SELECT DISTINCT ex, level, lang FROM duel_ghosts
      WHERE created > ?1 AND results IS NOT NULL AND owner != ?2
        AND seed NOT IN (SELECT seed FROM duel_ghosts WHERE owner = ?2)`,
  )
    .bind(Date.now() - GHOST_PICK_DAYS * 86_400_000, owner)
    .all<{ ex: string; level: number; lang: string | null }>();
  const games = new Set<string>();
  for (const g of results) {
    if (LANG_GAMES.includes(g.ex) && g.lang !== lang) continue;
    if (wanted.has(`${g.ex}.${g.level}`)) games.add(g.ex);
  }
  return json({ games: [...games] });
};
