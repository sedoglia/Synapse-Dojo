import { readBody, type Handler } from '../../../server/board';
import { authenticateDueler, fail, json } from '../../../server/duels';
import { addPoints, bankGrid, checkPlay, dailyGrid, penalised, smallGrid, variantGrid } from '../../../server/sudoku';
import { gridPoints, variantPoints } from '../../../src/sudoku/league';
import { dailyBoard } from './daily';

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/**
 * POST /api/sudoku/solved { belt, kind: 'free' | 'daily' | 'variant', ref?, date?, dbelt?, grid, raw, errors, hints, seq } — a grid this
 * player solved: the server rebuilds the puzzle (from the bank ref with its symmetry seed, or from the date of the
 * daily sudoku), checks the grid sent solves it, and only then:
 * - adds its points to this week's stage of the championship (once per grid, within the daily cap): answer `pts`, and
 *   `week`, the week's total;
 * - for the daily sudoku, records the time (with penalties) in the belt's board for the day and answers where it
 *   stands, with the duel of the day: someone else of the same belt who solved the same grid, and their moves.
 * `belt` is the player's own belt: points go by how the grid compares with it (src/sudoku/league.ts).
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const body = await readBody(request, 8_192);
  if (!body || !int(body.belt, 0, 7)) return fail(400, 'bad_body');
  const own = body.belt as number;
  const now = Date.now();

  let puzzle: string | null = null;
  let gridBelt = 0;
  let ref = '';
  let tiny = false;
  if (body.kind === 'daily') {
    if (!int(body.dbelt, 0, 7)) return fail(400, 'bad_body');
    puzzle = dailyGrid(body.dbelt, body.date, now);
    gridBelt = body.dbelt as number;
    ref = `daily:${body.date}:${gridBelt}`;
  } else if (body.kind === 'free') {
    const found = bankGrid(body.ref);
    const small = found ? null : smallGrid(body.ref);
    if (found) ({ puzzle, belt: gridBelt } = found);
    else if (small) ({ puzzle, tiny } = small);
    ref = String(body.ref);
  }
  let vlevel = 0;
  if (body.kind === 'variant') {
    const found = variantGrid(body.ref);
    if (!found || typeof body.grid !== 'string' || !found.check(body.grid)) return fail(400, 'bad_grid');
    puzzle = found.puzzle;
    vlevel = found.level;
    ref = String(body.ref);
  }
  if (!puzzle) return fail(400, 'bad_grid');
  const play = checkPlay(puzzle, body);
  if (!play) return fail(400, 'bad_grid');

  const earned = vlevel ? variantPoints(vlevel, own, play.hints) : gridPoints(gridBelt, own, play.hints, tiny);
  const got = await addPoints(env, me.id, me.nameCode, own, ref, earned, now);
  if (body.kind !== 'daily') return json(got);

  const day = body.date as string;
  const added = await env.DB.prepare(
    `INSERT OR IGNORE INTO sudoku_daily (day, belt, player_id, name_code, ms, hints, errors, seq, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(day, gridBelt, me.id, me.nameCode, penalised(play), play.hints, play.errors, JSON.stringify(play.seq), now)
    .run();
  // A new time reads the board again (and refreshes the copy at the edge); the same grid sent twice does not.
  const daily = await dailyBoard(env, new URL(request.url).origin, day, gridBelt, me.id, { rival: true, fresh: added.meta.changes > 0 });
  return json({ ...got, daily });
};
