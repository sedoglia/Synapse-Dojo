import { type Handler } from '../../../server/board';
import { BOARD_SIZE, LANG_GAMES, METRIC, authenticateDueler, cleanLang, json, touch, waitingChallenges, type Game } from '../../../server/duels';
import { suitsLevel } from '../../../src/duelMatch';

/** How many waiting challenges the board sends when the app picks the suitable ones itself. */
const LIST_SIZE = 50;

/**
 * GET /api/duels/open?lang=it — the challenge board: the open challenges waiting for someone, oldest first, so that
 * a challenge waiting longer finds someone before its ghost. Anyone may ask, with or without an identity: nothing is
 * sent about the person asking, and the app itself picks the challenges suited to its training levels (src/duel.ts).
 * With an identity, never one's own challenges nor trials one has already seen. With `lang`, the word games only in
 * that language.
 *
 * `games=flanker.5,rotate.3` (the app before 0.36): the server picks up to 3 suited challenges itself, with the same
 * rule (src/duelMatch.ts): a game sent with its training level, within one level (two after 8 hours of waiting).
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  const url = new URL(request.url);
  const lang = cleanLang(url.searchParams.get('lang'));
  const now = Date.now();
  const rows = await waitingChallenges(env, me, now);
  const fits = (game: Game, rowLang: string | null) => !LANG_GAMES.includes(game.ex) || !lang || rowLang === lang;

  const asked = url.searchParams.get('games');
  if (asked === null) {
    const open = [];
    for (const row of rows) {
      const [game] = JSON.parse(row.games) as Game[];
      if (!fits(game, row.lang)) continue;
      open.push({ code: row.code, games: [game], expires: row.expires, a: row.name_code, lang: row.lang });
      if (open.length === LIST_SIZE) break;
    }
    if (me) await touch(env, me);
    return json({ open });
  }

  const levels = new Map<string, number>();
  for (const part of asked.split(',').slice(0, 60)) {
    const [ex, raw] = part.split('.');
    const level = Number(raw);
    if (Object.hasOwn(METRIC, ex) && Number.isInteger(level) && level >= 1 && level <= 20) levels.set(ex, level);
  }
  const open = [];
  for (const row of rows) {
    const [game] = JSON.parse(row.games) as Game[];
    const mine = levels.get(game.ex);
    if (mine === undefined || !suitsLevel(game.level, mine, row.expires, now) || !fits(game, row.lang)) continue;
    open.push({ code: row.code, games: [game], expires: row.expires, a: row.name_code });
    if (open.length === BOARD_SIZE) break;
  }
  if (me) await touch(env, me);
  return json({ open });
};
