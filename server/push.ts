// Optional reminders through Web Push (migrations/0017_sudoku.sql push_subs, docs/basi-scientifiche.md §2.12): at
// most one a day, at the hour and on the days the person chose, for today's sudoku, the daily challenge or a challenge
// someone played.
//
// Standard Web Push with no outside service: the message is encrypted for the browser (RFC 8291, aes128gcm) and
// signed with the site's VAPID key (RFC 8292), then sent to the push address the browser gave. The keys are secrets
// of the Pages project and of the cron Worker: VAPID_PUBLIC_KEY (base64url, 65 bytes) and VAPID_PRIVATE_KEY (the
// private key as a JWK, JSON). Without them nothing is ever sent.
import { pushText, type PushKind } from './pushTexts';
import { addStat } from './duelStats';

export interface PushEnv {
  DB: D1Database;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

const SUBJECT = 'https://synapsedojo.com';

export const b64u = {
  encode(bytes: Uint8Array): string {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(text: string): Uint8Array {
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};

const enc = new TextEncoder();
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
};

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/** HKDF in two steps (RFC 5869), with output lengths of at most 32 bytes. */
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, concat(info, new Uint8Array([1])))).slice(0, length);
}

/** Encrypts a payload for one browser (RFC 8291): one record, aes128gcm. */
export async function encryptPayload(p256dh: string, auth: string, payload: string): Promise<Uint8Array> {
  const uaPublic = b64u.decode(p256dh);
  const authSecret = b64u.decode(auth);
  const local = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const localPublic = new Uint8Array((await crypto.subtle.exportKey('raw', local.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey } as unknown as Parameters<SubtleCrypto['deriveBits']>[0], local.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), uaPublic, localPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  // The last (and only) record ends with the delimiter 0x02.
  const plain = concat(enc.encode(payload), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // record size 4096
  return concat(salt, rs, new Uint8Array([localPublic.length]), localPublic, cipher);
}

/** The VAPID authorisation for one push service (RFC 8292): a signed token, valid 12 hours. */
/**
 * The private key as JWK JSON. A secret pasted with its quotes escaped (\"…\"), or wrapped in quotes, as some
 * dashboards and .dev.vars files keep it, is read the same way.
 */
export function privateJwk(secret: string): JsonWebKey {
  let s = secret.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
  if (s.includes('\\"')) s = s.replace(/\\"/g, '"');
  return JSON.parse(s) as JsonWebKey;
}

/** Signed VAPID headers by push service, reused for an hour: one signature per service, not one per reminder. */
const signed = new Map<string, { auth: string; until: number }>();

async function vapid(env: PushEnv, endpoint: string): Promise<string | null> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  const origin = new URL(endpoint).origin;
  const id = `${origin} ${env.VAPID_PUBLIC_KEY}`;
  const kept = signed.get(id);
  if (kept && kept.until > Date.now()) return kept.auth;
  const auth = await signVapid(env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY, origin);
  signed.set(id, { auth, until: Date.now() + 3_600_000 });
  return auth;
}

async function signVapid(publicKey: string, privateKey: string, origin: string): Promise<string> {
  const jwk = privateJwk(privateKey);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = b64u.encode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u.encode(enc.encode(JSON.stringify({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const unsigned = `${header}.${claims}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned)));
  return `vapid t=${unsigned}.${b64u.encode(sig)}, k=${publicKey}`;
}

/** push_subs.daily: no daily reminder, one about today's sudoku, or one about the daily challenge. */
export const DAILY = { off: 0, sudoku: 1, mind: 2 } as const;

const PUSH_URL: Record<PushKind, string> = { daily: '/?sudoku=daily&from=push', mind: '/?daily&from=push', duel: '/?sudoku&from=push' };

export interface PushSub {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lang: string;
  tz: number;
  last_sent: string | null;
  fails?: number;
}

/** Push services this app sends to: the browsers' own, never an address the browser did not give. */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)$/;
export const isPushEndpoint = (url: unknown): url is string => {
  if (typeof url !== 'string' || url.length > 600) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && PUSH_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
};

/**
 * Saving the reminders needs no account, so three limits keep a loop from using up the database's 100,000 daily writes
 * (a save takes up to about 8). Per network: room for many people behind one address (a school, a mobile carrier),
 * each saving a few times while choosing the hour. All together: far above real use (a handful a day in December
 * 2026), and at most about 16,000 writes a day.
 */
export const PUSH_HOUR_LIMIT = 20;
export const PUSH_DAY_LIMIT = 60;
export const PUSH_TOTAL_LIMIT = 2_000;
const HOUR = 3_600_000;

/**
 * Counts one save of the reminders: 'network' if this network is over its limits, 'total' if everyone together is,
 * null if it may go on. Each check and its count are one statement, so requests at the same time can't slip past, and
 * a refusal by the network's own limit writes nothing. The network goes first: a blocked one never uses up the total.
 */
export async function overPushLimit(db: D1Database, net: string, day: string, now = Date.now()): Promise<'network' | 'total' | null> {
  const hour = Math.floor(now / HOUR) * HOUR;
  const own = await db
    .prepare(
      `INSERT INTO push_limits (day, net, n, hour_start, hour_n) VALUES (?1, ?2, 1, ?3, 1)
       ON CONFLICT (day, net) DO UPDATE SET
         n = n + 1,
         hour_n = CASE WHEN hour_start = excluded.hour_start THEN hour_n + 1 ELSE 1 END,
         hour_start = excluded.hour_start
       WHERE n < ?4 AND (hour_start <> excluded.hour_start OR hour_n < ?5)`,
    )
    .bind(day, net, hour, PUSH_DAY_LIMIT, PUSH_HOUR_LIMIT)
    .run();
  if (!own.meta.changes) return 'network';
  const all = await db
    .prepare("INSERT INTO push_limits (day, net, n) VALUES (?1, '*', 1) ON CONFLICT (day, net) DO UPDATE SET n = n + 1 WHERE n < ?2")
    .bind(day, PUSH_TOTAL_LIMIT)
    .run();
  return all.meta.changes ? null : 'total';
}

/** The person's own day ("YYYY-MM-DD") and weekday (0 Monday) at `now`, from their offset in minutes. */
export function localDay(tz: number, now = Date.now()): { day: string; weekday: number } {
  const d = new Date(now + tz * 60_000);
  return { day: d.toISOString().slice(0, 10), weekday: (d.getUTCDay() + 6) % 7 };
}

/** How long a push service has to answer one reminder. */
const SEND_TIMEOUT_MS = 10_000;

/**
 * Sends one reminder, if this person has not had one today: returns true when sent. A push address the service
 * says is gone (404, 410) is deleted; other failures are counted and the address dropped after five.
 */
export async function sendReminder(env: PushEnv, sub: PushSub, kind: PushKind, vars: Record<string, string> = {}, now = Date.now()): Promise<boolean> {
  const { day } = localDay(sub.tz, now);
  if (sub.last_sent === day) return false;
  const auth = await vapid(env, sub.endpoint);
  if (!auth) return false;
  // Claimed first: two reminders at once never both go.
  const claim = await env.DB.prepare('UPDATE push_subs SET last_sent = ? WHERE id = ? AND (last_sent IS NULL OR last_sent != ?)').bind(day, sub.id, day).run();
  if (!claim.meta.changes) return false;
  const text = pushText(sub.lang, kind, vars);
  let body: Awaited<ReturnType<typeof encryptPayload>>;
  try {
    body = await encryptPayload(sub.p256dh, sub.auth, JSON.stringify({ ...text, kind, url: PUSH_URL[kind] }));
  } catch (e) {
    // A key that cannot be used counts as a failure too, or the address would be tried every day for ever.
    await env.DB.prepare('UPDATE push_subs SET fails = fails + 1 WHERE id = ?').bind(sub.id).run();
    throw e;
  }
  let res: Response;
  try {
    res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: { Authorization: auth, TTL: String(12 * 3600), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Urgency: 'normal' },
      body,
      // A push service that never answers must not hold up the rest of the run.
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    // Only the status is read: the unread body would keep its connection open for the rest of the run.
    await res.body?.cancel().catch(() => {});
  } catch {
    await env.DB.prepare('UPDATE push_subs SET fails = fails + 1 WHERE id = ?').bind(sub.id).run();
    return false;
  }
  if (res.status === 404 || res.status === 410) {
    await env.DB.prepare('DELETE FROM push_subs WHERE id = ?').bind(sub.id).run();
    return false;
  }
  if (!res.ok) {
    await env.DB.prepare('UPDATE push_subs SET fails = fails + 1 WHERE id = ?').bind(sub.id).run();
    return false;
  }
  // Written only after a failure: a reminder that goes as usual costs one row (the claim), not two.
  if (sub.fails) await env.DB.prepare('UPDATE push_subs SET fails = 0 WHERE id = ?').bind(sub.id).run();
  return true;
}

/**
 * Reminders sent by one run of the cron. The free Workers plan allows 50 requests to other sites per run: a run that
 * went past them would see the rest fail and count those failures against good addresses. What is left goes in the
 * next runs (CATCH_UP): with a run every 5 minutes, about 1,400 people who chose the same hour.
 */
export const PER_RUN = 40;
/** How late a reminder may still go, in minutes, when a busy moment needs more than one run. */
const CATCH_UP = 180;

/** Minutes to add to UTC in a time zone ("Europe/Rome") at `now`, summer time included; null for an unknown name. */
export function zoneOffset(zone: string, now = Date.now()): number | null {
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(now).find((p) => p.type === 'timeZoneName')!.value;
    const m = /^GMT(?:([+-])(\d{2}):(\d{2}))?/.exec(name);
    return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) : null;
  } catch {
    return null;
  }
}

/** Where the clocks have changed, the reminders' UTC minute moves with them: 20:00 stays 20:00. */
async function followClocks(db: D1Database, now: number): Promise<void> {
  const { results } = await db.prepare('SELECT DISTINCT zone, tz FROM push_subs WHERE zone IS NOT NULL').all<{ zone: string; tz: number }>();
  const moved = results.flatMap(({ zone, tz }) => {
    const offset = zoneOffset(zone, now);
    return offset === null || offset === tz
      ? []
      : [db.prepare('UPDATE push_subs SET minute = (minute + tz - ?1 + 1440) % 1440, tz = ?1 WHERE zone = ?2 AND tz = ?3').bind(offset, zone, tz)];
  });
  if (moved.length) await db.batch(moved);
}

/**
 * The daily reminders due now: run every 5 minutes by the cron Worker (cleanup/index.ts). Picks the addresses whose
 * chosen minute fell in the last CATCH_UP minutes, on one of their chosen days, not yet reminded on their own day:
 * the oldest due first, at most PER_RUN.
 */
export async function dailyReminders(env: PushEnv, now = Date.now()): Promise<number> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return 0;
  const minute = Math.floor((now % 86_400_000) / 60_000);
  // Once an hour is enough: the clocks change on the hour.
  if (minute % 60 < 5) await followClocks(env.DB, now);
  const from = minute - CATCH_UP;
  // The window may wrap around midnight UTC (minutes ?1 to ?2 then become ?1+1440..1439 and 0..?2). The person's
  // day and weekday are worked out in SQL from their offset, so addresses already reminded or off today are not read
  // again in every run of the window.
  // It is the day of the chosen minute, not of the sending: a 22:30 is still yesterday's when the window passes midnight.
  const late = '((?2 - minute + 1440) % 1440)';
  const local = `(?3 / 1000 - ${late} * 60 + tz * 60)`;
  const { results } = await env.DB.prepare(
    `SELECT id, endpoint, p256dh, auth, lang, tz, days, daily, last_sent, fails, ${late} AS late FROM push_subs
      WHERE daily > 0 AND fails < 5
        AND ((minute > ?1 AND minute <= ?2) OR (?1 < 0 AND minute > ?1 + 1440))
        AND (last_sent IS NULL OR last_sent < date(${local}, 'unixepoch'))
        AND (days >> ((CAST(strftime('%w', ${local}, 'unixepoch') AS INTEGER) + 6) % 7)) & 1 = 1
      ORDER BY late DESC
      LIMIT ?4`,
  )
    .bind(from, minute, now, PER_RUN)
    .all<PushSub & { days: number; daily: number; late: number }>();
  if (results.length === PER_RUN) console.log('Reminders: a full run, the rest go in the next ones');
  let sent = 0;
  for (const sub of results) {
    const due = now - sub.late * 60_000;
    const { weekday } = localDay(sub.tz, due);
    if (!(sub.days & (1 << weekday))) continue;
    // One failure (a broken address, the network) never stops the others; the cause goes to the Worker's logs.
    if (await sendReminder(env, sub, sub.daily === DAILY.mind ? 'mind' : 'daily', {}, due).catch((e) => (console.error('Daily reminder failed:', e), false))) sent++;
  }
  // One write for the whole run, for the Dojo's numbers (server/duelStats.ts).
  if (sent) await addStat(env.DB, 'sudoku', 'push_sent', sent, now).run();
  return sent;
}

/** Someone played this player's challenge: one reminder, if they asked for these and had none today. */
export async function challengeReminder(env: PushEnv, playerId: string, now = Date.now()): Promise<void> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;
  const { results } = await env.DB.prepare('SELECT id, endpoint, p256dh, auth, lang, tz, last_sent, fails FROM push_subs WHERE player_id = ? AND duels = 1 AND fails < 5 LIMIT 3')
    .bind(playerId)
    .all<PushSub>();
  for (const sub of results) {
    // In waitUntil an error would vanish: it goes to the logs, so a wrong VAPID secret shows up there.
    if (await sendReminder(env, sub, 'duel', {}, now).catch((e) => (console.error('Sudoku challenge reminder failed:', e), false)))
      await addStat(env.DB, 'sudoku', 'push_sent', 1, now).run();
  }
}
