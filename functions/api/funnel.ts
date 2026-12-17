import { readBody, fail, type Handler } from '../../server/board';
import { countStat, FUNNEL_STEPS, FUNNEL_DAY_CAP, type FunnelStep } from '../../server/duelStats';

/**
 * POST /api/funnel { step: "arrived" | "started" | "done" } — how far someone who opened a game from its page on the
 * site (/games/<slug> → "Play") got: the app opened, the first round begun, the first round finished. Sent at most
 * once per step and arrival, unless the player turned off the anonymous count in Settings. Only a number per UTC day
 * and step is kept (duel_stats, kind 'page'): no id, no network, nothing about the game played. A day's count stops
 * at its FUNNEL_DAY_CAP, so a loop can't spend the database's daily writes.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const body = await readBody(request, 128);
  const step = body?.step;
  if (typeof step !== 'string' || !FUNNEL_STEPS.includes(step as FunnelStep)) return fail(400, 'bad_step');
  await countStat(env.DB, 'page', step as FunnelStep, Date.now(), FUNNEL_DAY_CAP[step as FunnelStep]).run();
  return new Response(null, { status: 204 });
};
