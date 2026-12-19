import { deleteDuelsOf, fail, humanCheck, json, networkHash, randomNameCode, randomSecret, readBody, sha256, type Handler } from '../../../server/board';
import { deleteSudokuOf } from '../../../server/sudoku';
import { GUESTS_PER_HOUR, authenticateDueler, ghostOwner, tooMany } from '../../../server/duels';

/**
 * POST /api/duels/guest — an identity for duels without joining the leaderboard: a random id, a secret returned
 * once (only its hash is stored) and a generated nickname. Turnstile first, and a few per network an hour.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const now = Date.now();
  const net = await networkHash(request, `duel-guest|${env.TURNSTILE_SECRET ?? ''}`);
  if (net) {
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM duel_guests WHERE net = ? AND created > ?')
      .bind(net, now - 3_600_000)
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= GUESTS_PER_HOUR) return tooMany();
  }
  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  if (!(await humanCheck(request, env, body.turnstile))) return fail(403, 'human_check');
  const id = crypto.randomUUID();
  const secret = randomSecret();
  const nameCode = randomNameCode();
  await env.DB.prepare('INSERT INTO duel_guests (id, secret_hash, name_code, created, last_seen, net) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, await sha256(secret), nameCode, now, now, net)
    .run();
  return json({ id, secret, nameCode }, 201);
};

/** DELETE /api/duels/guest — "Delete all data": the guest, every duel it took part in and its ghosts, at once. */
export const onRequestDelete: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me?.guest) return fail(401, 'unauthorized');
  await env.DB.batch([
    ...deleteDuelsOf(env.DB, me.id),
    ...deleteSudokuOf(env.DB, me.id),
    env.DB.prepare('DELETE FROM duel_ghosts WHERE owner = ?').bind(await ghostOwner(env, me.id)),
    env.DB.prepare('DELETE FROM duel_guests WHERE id = ?').bind(me.id),
  ]);
  return json({ deleted: true });
};
