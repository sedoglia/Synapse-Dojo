import { networkHash, readBody, randomSecret, sha256, type Handler } from '../../server/board';
import { authenticateDueler, cleanLang, fail, json, tooMany } from '../../server/duels';
import { isPushEndpoint, overPushLimit, zoneOffset } from '../../server/push';
import { countStat } from '../../server/duelStats';

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const b64 = (v: unknown, min: number, max: number): v is string => typeof v === 'string' && v.length >= min && v.length <= max && /^[\w-]+$/.test(v);

/** GET /api/push — the site's public VAPID key, for the browser to subscribe (404 while reminders are not set up). */
export const onRequestGet: Handler = async ({ env }) => (env.VAPID_PUBLIC_KEY ? json({ key: env.VAPID_PUBLIC_KEY }) : fail(404, 'not_configured'));

/**
 * POST /api/push { endpoint, keys: { p256dh, auth }, minute, days, tz, zone?, lang, daily, duels, id?, secret? } — turns the
 * optional reminders on, or changes them: at most one a day, at `minute` of the person's day (sent as UTC minutes),
 * on `days` (bit 0 Monday). Only the browser's push address and these choices are stored. With the duel identity in
 * Authorization, the challenge reminders can find this address. Answers { id, secret } the first time: the app
 * keeps them to change or delete the reminders. Limited per network and in all (overPushLimit): 429 and 503.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const body = await readBody(request, 4096);
  if (!body) return fail(400, 'bad_body');
  const keys = body.keys as Record<string, unknown> | undefined;
  if (!isPushEndpoint(body.endpoint) || !keys || !b64(keys.p256dh, 80, 100) || !b64(keys.auth, 16, 32)) return fail(400, 'bad_subscription');
  if (!int(body.minute, 0, 1439) || !int(body.days, 1, 127) || !int(body.tz, -840, 840)) return fail(400, 'bad_body');
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const net = (await networkHash(request, `push|${env.TURNSTILE_SECRET ?? ''}|${today}`)) ?? 'unknown';
  const over = await overPushLimit(env.DB, net, today, now);
  if (over === 'network') return tooMany();
  if (over) return json({ error: 'busy' }, 503, { 'Retry-After': '3600' });
  const lang = cleanLang(body.lang) ?? 'en';
  const me = request.headers.has('Authorization') ? await authenticateDueler(request, env) : null;
  const zone = typeof body.zone === 'string' && body.zone.length <= 64 && zoneOffset(body.zone, now) !== null ? body.zone : null;
  const row = [body.endpoint, keys.p256dh, keys.auth, body.minute, body.days, body.tz, zone, lang, body.daily === false ? 0 : 1, body.duels === false ? 0 : 1, me?.id ?? null, now];

  if (typeof body.id === 'string' && typeof body.secret === 'string') {
    const found = await env.DB.prepare('SELECT secret_hash FROM push_subs WHERE id = ?').bind(body.id).first<{ secret_hash: string }>();
    if (found && found.secret_hash === (await sha256(body.secret))) {
      await env.DB.prepare(
        'UPDATE push_subs SET endpoint = ?, p256dh = ?, auth = ?, minute = ?, days = ?, tz = ?, zone = ?, lang = ?, daily = ?, duels = ?, player_id = COALESCE(?, player_id), fails = 0, updated = ? WHERE id = ?',
      )
        .bind(...row, body.id)
        .run();
      return json({ id: body.id, secret: body.secret });
    }
  }
  const id = crypto.randomUUID();
  const secret = randomSecret();
  // One row per push address: subscribing again from the same browser replaces it.
  // Reminders turned on, counted for the Dojo's numbers (server/duelStats.ts): a day's count, nothing about the address.
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO push_subs (endpoint, p256dh, auth, minute, days, tz, zone, lang, daily, duels, player_id, updated, id, secret_hash, created)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, minute = excluded.minute, days = excluded.days, tz = excluded.tz, zone = excluded.zone,
         lang = excluded.lang, daily = excluded.daily, duels = excluded.duels, player_id = excluded.player_id, updated = excluded.updated,
         id = excluded.id, secret_hash = excluded.secret_hash, fails = 0`,
    )
      .bind(...row, id, await sha256(secret), now),
    countStat(env.DB, 'sudoku', 'push_on', now),
  ]);
  return json({ id, secret }, 201);
};

/** DELETE /api/push { id, secret } — the reminders off: the push address is deleted at once. */
export const onRequestDelete: Handler = async ({ request, env }) => {
  const body = await readBody(request);
  if (!body || typeof body.id !== 'string' || typeof body.secret !== 'string') return fail(400, 'bad_body');
  const found = await env.DB.prepare('SELECT secret_hash FROM push_subs WHERE id = ?').bind(body.id).first<{ secret_hash: string }>();
  if (!found || found.secret_hash !== (await sha256(body.secret))) return fail(404, 'not_found');
  await env.DB.batch([env.DB.prepare('DELETE FROM push_subs WHERE id = ?').bind(body.id), countStat(env.DB, 'sudoku', 'push_off')]);
  return json({ deleted: true });
};
