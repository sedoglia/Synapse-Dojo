import { fail, type Handler } from '../../../server/board';
import { ACTIVE_METRICS, activeDayCap, countStat, type ActiveMetric } from '../../../server/duelStats';

/**
 * POST /api/active/<one of ACTIVE_METRICS> — a device opened the app, or trained, for the first time this week
 * (Monday to Sunday, UTC): in the app or in a browser, new or already used in an earlier week. The app sends each at
 * most once a week, unless the player turned off the anonymous count in Settings, so a week's sum is devices.
 * Only a number per UTC day and metric is kept (duel_stats, kind 'active'), up to activeDayCap: no id, no network, no
 * country. The step is in the address, with no body, so the site's own traffic statistics can tell the steps apart.
 */
export const onRequestPost: Handler = async ({ params, env }) => {
  const step = params.step;
  if (typeof step !== 'string' || !ACTIVE_METRICS.includes(step as ActiveMetric)) return fail(400, 'bad_step');
  await countStat(env.DB, 'active', step as ActiveMetric, Date.now(), activeDayCap(step as ActiveMetric)).run();
  return new Response(null, { status: 204 });
};
