import { readBody, type Handler } from '../../../../server/board';
import {
  authenticateDueler,
  cleanLang,
  duelLang,
  fail,
  ghostOwner,
  isDuelCode,
  json,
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
  if (duelLang(games, duel.lang)) {
    const body = await readBody(request);
    if (cleanLang(body?.lang) !== duel.lang) return fail(409, 'lang');
  }
  const st = status(duel, players);
  if (st === 'open') return fail(404, 'not_found');
  if (st !== 'waiting' || players.some((p) => p.role === 'b')) return fail(409, st === 'expired' ? 'expired' : 'taken');
  // The primary key (duel, role) makes the first of two simultaneous starts win.
  const now = Date.now();
  const res = await env.DB.prepare('INSERT OR IGNORE INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, ?, ?, ?, ?)')
    .bind(duel.id, 'b', me.id, me.nameCode, now)
    .run();
  if (!res.meta.changes) return fail(409, 'taken');
  await seenBy(env, duel.seed, games, duel.lang, await ghostOwner(env, me.id), me.nameCode, now).run();
  await touch(env, me);
  return json({ seed: duel.seed });
};
