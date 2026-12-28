import { readBody, fail, type Handler } from '../../server/board';
import { countStat, FUNNEL_STEPS, FUNNEL_DAY_CAP, RETURN_METRICS, returnDayCap, SUDOKU_METRICS, sudokuDayCap, type FunnelStep, type ReturnMetric, type SudokuMetric } from '../../server/duelStats';

/**
 * POST /api/funnel { step: "arrived" | "started" | "done" } — how far someone who opened a game from its page on the
 * site (/games/<slug> → "Play") got: the app opened, the first round begun, the first round finished. Sent at most
 * once per step and arrival, unless the player turned off the anonymous count in Settings. Only a number per UTC day
 * and step is kept (duel_stats, kind 'page'): no id, no network, nothing about the game played. A day's count stops
 * at its FUNNEL_DAY_CAP, so a loop can't spend the database's daily writes.
 */
/**
 * POST /api/funnel { flow: "sudoku", step: one of SUDOKU_METRICS } — the same for the Synapse Sudoku Dojo: the app sends
 * each metric at most once a day per device (the Dojo opened, a grid begun, a grid solved, what was finished, a belt
 * reached, where it was opened from), with the same switch in Settings. Only a number per UTC day and metric is kept
 * (duel_stats, kind 'sudoku'), up to sudokuDayCap a day each.
 */
/**
 * POST /api/funnel { flow: "return", step: one of RETURN_METRICS } — who comes back: a device trained for the first time,
 * or again 7 to 13 days later. Same switch, same rule: a number per UTC day and metric (kind 'return'), up to returnDayCap.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const body = await readBody(request, 128);
  const step = body?.step;
  if (body?.flow === 'sudoku') {
    if (typeof step !== 'string' || !SUDOKU_METRICS.includes(step as SudokuMetric)) return fail(400, 'bad_step');
    await countStat(env.DB, 'sudoku', step as SudokuMetric, Date.now(), sudokuDayCap(step as SudokuMetric)).run();
    return new Response(null, { status: 204 });
  }
  if (body?.flow === 'return') {
    if (typeof step !== 'string' || !RETURN_METRICS.includes(step as ReturnMetric)) return fail(400, 'bad_step');
    await countStat(env.DB, 'return', step as ReturnMetric, Date.now(), returnDayCap(step as ReturnMetric)).run();
    return new Response(null, { status: 204 });
  }
  if (typeof step !== 'string' || !FUNNEL_STEPS.includes(step as FunnelStep)) return fail(400, 'bad_step');
  await countStat(env.DB, 'page', step as FunnelStep, Date.now(), FUNNEL_DAY_CAP[step as FunnelStep]).run();
  return new Response(null, { status: 204 });
};
