import { type Handler } from '../../../../server/board';
import { authenticateDueler, fail, isDuelCode, json, loadDuel, normalizeDuelCode, status, touch } from '../../../../server/duels';

/**
 * POST /api/duels/:code/start — the first person other than the challenger takes the duel: their clock starts and
 * only now do they get the seed. One attempt: starting again (after quitting) is refused, as is a third person.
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
  const st = status(duel, players);
  if (st === 'open') return fail(404, 'not_found');
  if (st !== 'waiting' || players.some((p) => p.role === 'b')) return fail(409, st === 'expired' ? 'expired' : 'taken');
  // The primary key (duel, role) makes the first of two simultaneous starts win.
  const res = await env.DB.prepare('INSERT OR IGNORE INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, ?, ?, ?, ?)')
    .bind(duel.id, 'b', me.id, me.nameCode, Date.now())
    .run();
  if (!res.meta.changes) return fail(409, 'taken');
  await touch(env, me);
  return json({ seed: duel.seed });
};
