import { AGE_BANDS, authenticate, deletePlayer, fail, json, randomNameCode, readBody, type Handler } from '../../server/board';
import { SEEN_EVERY, ghostOwner } from '../../server/duels';

export const onRequestGet: Handler = async ({ request, env }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
  // Players are kept 30 days after they were last seen: one write an hour at most (SEEN_EVERY), not one per read.
  const now = Date.now();
  await env.DB.prepare('UPDATE players SET last_seen = ?1 WHERE id = ?2 AND last_seen < ?3').bind(now, player.id, now - SEEN_EVERY).run();
  return json({ nameCode: player.name_code, ageBand: player.age_band });
};

/** { ageBand?: band | null, rename?: true } — a new nickname is drawn at random, never chosen. */
export const onRequestPatch: Handler = async ({ request, env }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  let { age_band: ageBand, name_code: nameCode } = player;
  if ('ageBand' in body) {
    if (body.ageBand !== null && !AGE_BANDS.includes(body.ageBand as string)) return fail(400, 'bad_age_band');
    ageBand = body.ageBand as string | null;
  }
  if (body.rename === true) nameCode = randomNameCode();
  await env.DB.prepare('UPDATE players SET age_band = ?, name_code = ?, last_seen = ? WHERE id = ?')
    .bind(ageBand, nameCode, Date.now(), player.id)
    .run();
  return json({ nameCode, ageBand });
};

/** Leaves the board: everything about the player (results, groups) is deleted at once. */
export const onRequestDelete: Handler = async ({ request, env }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
  // Ghosts carry no player id, only a keyed hash of it: recomputed here so they go too.
  await env.DB.batch([...deletePlayer(env.DB, player.id), env.DB.prepare('DELETE FROM duel_ghosts WHERE owner = ?').bind(await ghostOwner(env, player.id))]);
  return json({ deleted: true });
};
