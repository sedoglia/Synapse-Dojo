import { readBody, type Handler } from '../../../../server/board';
import {
  authenticateDueler,
  cleanLang,
  duelLang,
  fail,
  ghostOwner,
  isDuelCode,
  json,
  LIVE_GAMES,
  loadDuel,
  normalizeDuelCode,
  seenBy,
  status,
  touch,
  type Game,
} from '../../../../server/duels';

/**
 * POST /api/duels/:code/start — the first person other than the challenger takes the duel: their clock starts and
 * only now do they get the seed. One attempt: starting again (after quitting) is refused, as is a third person.
 * Body { lang }: a duel with word games is played only in the challenger's language. An open challenge from the
 * board is taken this way too, by leaderboard members only: the first to start it takes it off the board.
 * Body { fresh: true } from someone who had never played: the challenger then earns «Bridge».
 * The answer adds `rival`: for the fast games (LIVE_GAMES), the challenger's answers trial by trial, right or wrong,
 * shown as a live ghost while playing; null for the other games, where the opponent is revealed only at the end.
 */
export const onRequestPost: Handler = async ({ request, env, params }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const code = normalizeDuelCode(params.code);
  if (!isDuelCode(code)) return fail(404, 'not_found');
  const found = await loadDuel(env, code);
  if (!found) return fail(404, 'not_found');
  const { duel, players } = found;
  if (players.some((p) => p.player_id === me.id)) return fail(409, 'taken');
  if (duel.kind === 'open' && me.guest) return fail(403, 'members_only');
  const games = JSON.parse(duel.games) as Game[];
  const body = await readBody(request);
  if (duelLang(games, duel.lang) && cleanLang(body?.lang) !== duel.lang) return fail(409, 'lang');
  const st = status(duel, players);
  if (st === 'open') return fail(404, 'not_found');
  if (st !== 'waiting' || players.some((p) => p.role === 'b')) return fail(409, st === 'expired' ? 'expired' : 'taken');
  // The primary key (duel, role) makes the first of two simultaneous starts win.
  const now = Date.now();
  const res = await env.DB.prepare('INSERT OR IGNORE INTO duel_players (duel_id, role, player_id, name_code, started, fresh) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(duel.id, 'b', me.id, me.nameCode, now, body?.fresh === true ? 1 : null)
    .run();
  if (!res.meta.changes) return fail(409, 'taken');
  await seenBy(env, duel.seed, games, duel.lang, await ghostOwner(env, me.id), me.nameCode, now).run();
  await touch(env, me);
  const first = JSON.parse(players.find((p) => p.role === 'a')?.results ?? '[]') as { marks?: unknown }[];
  const rival = games.map((g, i) => {
    const marks = first[i]?.marks;
    return LIVE_GAMES.includes(g.ex) && Array.isArray(marks) ? marks : null;
  });
  return json({ seed: duel.seed, rival });
};
