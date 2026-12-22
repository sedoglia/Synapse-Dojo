import { AGE_BANDS, authenticate, dayLimit, deletePlayer, fail, json, randomNameCode, readBody, spend, type Handler } from '../../server/board';
import { deleteSudokuOf } from '../../server/sudoku';
import { ghostOwner } from '../../server/duels';

export const onRequestGet: Handler = async ({ request, env }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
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
  // Nothing new to write: the request itself already counted as use (authenticate).
  if (ageBand === player.age_band && nameCode === player.name_code) return json({ nameCode, ageBand });
  if (!(await spend(env.DB, player.id, 'account'))) return dayLimit();
  await env.DB.prepare('UPDATE players SET age_band = ?, name_code = ? WHERE id = ?').bind(ageBand, nameCode, player.id).run();
  return json({ nameCode, ageBand });
};

/** Leaves the board: everything about the player (results, groups) is deleted at once. */
export const onRequestDelete: Handler = async ({ request, env }) => {
  const player = await authenticate(request, env);
  if (!player) return fail(401, 'unauthorized');
  // Ghosts carry no player id, only a keyed hash of it: recomputed here so they go too.
  await env.DB.batch([...deletePlayer(env.DB, player.id), ...deleteSudokuOf(env.DB, player.id), env.DB.prepare('DELETE FROM duel_ghosts WHERE owner = ?').bind(await ghostOwner(env, player.id))]);
  return json({ deleted: true });
};
