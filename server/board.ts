// Shared code for the leaderboard API in functions/api/ (kept outside functions/ so it isn't a route).
import { statsBeforeCleanup } from './duelStats.ts';
import { cleanRivalries, deleteRivalriesOf } from './duelPoints.ts';

export interface Env {
  DB: D1Database;
  /** Turnstile secret key; without it, joining works only on localhost. */
  TURNSTILE_SECRET?: string;
  /** The site's static files (Pages): the duel link reads its preview texts there. */
  ASSETS?: Fetcher;
  /** Web Push keys of the optional reminders (server/push.ts): without them nothing is ever sent. */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

export type Handler = PagesFunction<Env>;

export interface Player {
  id: string;
  name_code: number;
  age_band: string | null;
  last_submit: number;
}

export const AGE_BANDS = ['u30', '30-49', '50-64', '65-74', '75+'];
/** Overall row in `entries`; every other `ex` is an exercise id. */
export const ALL = '_all';
/**
 * The game's exercises: the ids in src/exercises/index.ts, repeated here because that file needs a browser (a test,
 * scripts/test-app.mjs, checks that the two agree). Only these have a board: a made-up name is neither stored nor looked up.
 */
export const BOARD_EXERCISES: ReadonlySet<string> = new Set([
  'glance', 'reflex', 'path', 'reaction', 'pilot', 'radar', 'flanker', 'gonogo', 'msit', 'binding', 'clash', 'switch', 'sorting',
  'echo', 'grid', 'digits', 'span', 'vault', 'pairs', 'stories', 'memoria', 'rotate', 'matrix', 'nonogram', 'tangram',
  'towers', 'odd', 'resources', 'game2048', 'crackTheCode', 'math', 'reading', 'dots', 'anagrams', 'fluency',
  'tapSeq', 'swipePattern', 'rhythm', 'crossMove', 'dualTask',
]);
export const isExId = (v: unknown): v is string => typeof v === 'string' && (v === ALL || BOARD_EXERCISES.has(v));

/** Seconds between two result uploads from the same player. */
export const SUBMIT_INTERVAL = 30;
const KEEP_WEEKS = 2;
const KEEP_PLAYERS_DAYS = 30;
const KEEP_GHOST_DAYS = 7;
export const KEEP_TRANSFER_DAYS = 1;
const MAX_BODY = 8 * 1024;
const DAY = 86_400_000;

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    // public/_headers covers the static files only: the Functions' answers carry their own.
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });

export const fail = (status: number, error: string) => json({ error }, status);

/**
 * The body as text, read piece by piece and dropped as soon as it passes `max` bytes: a body sent without
 * Content-Length (chunked) is never held in memory whole before being refused. Null if too large.
 */
async function readLimited(request: Request, max: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** Parses a small JSON object body, or returns null. */
export async function readBody(request: Request, max = MAX_BODY): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > max) return null;
  const text = await readLimited(request, max);
  if (text === null) return null;
  try {
    const v: unknown = JSON.parse(text);
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

/** Expands an IPv6 address to its eight groups, or returns null. */
function ipv6Groups(ip: string): string[] | null {
  const [head, tail, extra] = ip.split('::');
  if (extra !== undefined) return null;
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const fill = tail === undefined ? 0 : 8 - left.length - right.length;
  if (fill < 0) return null;
  const groups = [...left, ...Array<string>(fill).fill('0'), ...right];
  return groups.length === 8 ? groups.map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')) : null;
}

/**
 * The sender's network, hashed together with `salt` (which includes a server secret) so the stored value can't be
 * turned back into an address. An IPv6 user gets a whole /64 block, so limits count that block, not one address.
 */
export async function networkHash(request: Request, salt: string): Promise<string | null> {
  const ip = request.headers.get('CF-Connecting-IP')?.trim();
  if (!ip) return null;
  const v6 = ip.includes(':') ? ipv6Groups(ip) : null;
  const network = v6 ? `${v6.slice(0, 4).join(':')}::/64` : ip;
  return (await sha256(`${salt}|${network}`)).slice(0, 32);
}

export function randomSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A random 31-bit number; the app turns it into an adjective + animal + number nickname in each language. */
export const randomNameCode = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;

/**
 * Players and duel guests are deleted after weeks without use (cleanUp): every request they sign counts as use, so
 * reading the leaderboard, a group or the challenges keeps them as much as sending results. The date moves at most
 * once an hour, written only when it is older, so a read costs no write.
 */
export const SEEN_EVERY = 3_600_000;

/** Marks a player (or a duel guest) as seen now, if the date stored is older than SEEN_EVERY. */
export async function markSeen(db: D1Database, table: 'players' | 'duel_guests', id: string, lastSeen: number, now = Date.now()) {
  if (lastSeen < now - SEEN_EVERY) await db.prepare(`UPDATE ${table} SET last_seen = ? WHERE id = ?`).bind(now, id).run();
}

/** The player from `Authorization: Bearer <id>.<secret>`, or null. Marks them as seen (see SEEN_EVERY). */
export async function authenticate(request: Request, env: Env): Promise<Player | null> {
  const m = /^Bearer ([0-9a-f-]{36})\.([\w-]{20,100})$/.exec(request.headers.get('Authorization') ?? '');
  if (!m) return null;
  const row = await env.DB.prepare('SELECT id, secret_hash, name_code, age_band, last_submit, last_seen FROM players WHERE id = ?')
    .bind(m[1])
    .first<Player & { secret_hash: string; last_seen: number }>();
  if (!row || row.secret_hash !== (await sha256(m[2]))) return null;
  await markSeen(env.DB, 'players', row.id, row.last_seen);
  return { id: row.id, name_code: row.name_code, age_band: row.age_band, last_submit: row.last_submit };
}

/** Checks a Turnstile token; skipped on localhost when no secret is configured. */
export async function humanCheck(request: Request, env: Env, token: unknown): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname);
  if (typeof token !== 'string' || token.length > 2048) return false;
  const form = new FormData();
  form.append('secret', env.TURNSTILE_SECRET);
  form.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) form.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const out = (await res.json()) as { success?: boolean; hostname?: string };
    if (out.success !== true) return false;
    // The check must have been solved on the site that is asking (synapsedojo.com, the app, a preview deployment), not
    // on another page that embeds the same widget. Cloudflare's test keys always answer "example.com": not checked.
    const testKey = /^[123]x0{20,}/.test(env.TURNSTILE_SECRET);
    return testKey || out.hostname === new URL(request.url).hostname;
  } catch {
    return false;
  }
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/**
 * What one leaderboard profile may spend in a UTC day, so that none can use up the database's 100,000 daily writes.
 * - submit: one per upload plus one per exercise whose numbers changed. An upload follows a session, which changes one
 *   exercise or a few: 300 is over a hundred sessions, and at most about 1,500 writes.
 * - account: groups created and joined, invite codes replaced, nicknames drawn, age bands changed. Leaving a group or
 *   removing a member is never refused: each needs someone to have joined first.
 */
export const PLAYER_DAY_LIMITS = { submit: 300, account: 30 } as const;

/**
 * Takes `cost` from the player's day; false (and nothing written) if it doesn't fit. One statement checks and counts,
 * so requests sent together can't slip past.
 */
export async function spend(db: D1Database, playerId: string, kind: keyof typeof PLAYER_DAY_LIMITS, cost = 1): Promise<boolean> {
  const limit = PLAYER_DAY_LIMITS[kind];
  if (cost > limit) return false;
  const res = await db
    .prepare('INSERT INTO player_limits (day, player_id, kind, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (day, player_id, kind) DO UPDATE SET n = n + ?4 WHERE n + ?4 <= ?5')
    .bind(dayKey(new Date()), playerId, kind, cost, limit)
    .run();
  return res.meta.changes > 0;
}

/** The answer to a player over a daily limit: the app waits for the next result instead of trying again. */
export const dayLimit = () => json({ error: 'day_limit' }, 429, { 'Retry-After': '3600' });

/** ISO 8601 week of a UTC date, e.g. "2026-W45" (Monday to Sunday). */
export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of the same week
  const week = Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** The "YYYY-MM-DD" date `days` days before or after another one. */
export const shiftDay = (date: string, days: number) => dayKey(new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY));

/** Days kept for the anonymous count of people who trained (the total itself covers only the last 7). */
export const KEEP_COMMUNITY_DAYS = 14;

/**
 * The player's local date, accepted only if it is within a day of the server's (time zones run from
 * UTC−12 to UTC+14), so training days can only be added on the day they happen.
 * Returns its ISO week and weekday (0 = Monday), or null.
 */
export function localDay(value: unknown, now = new Date()): { week: string; day: number } | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || dayKey(d) !== value) return null;
  const today = new Date(`${dayKey(now)}T00:00:00Z`);
  if (Math.abs(d.getTime() - today.getTime()) > DAY) return null;
  return { week: isoWeek(d), day: (d.getUTCDay() + 6) % 7 };
}

/**
 * Consistency points: 10 for each training day plus 1 for each activity (exercise or Neuro check), counting up to
 * 12 a day (three workouts). Training more helps, but spreading it over the week helps more: seven light days
 * beat three heavy ones, as spaced practice beats massed practice.
 */
export const DAY_POINTS = 10;
export const DAY_CAP = 12;
export const consistencyPoints = (counts: number[]) => counts.reduce((sum, c) => sum + (c > 0 ? DAY_POINTS + Math.min(c, DAY_CAP) : 0), 0);

/** The seven per-day activity counts stored for a week (Monday first). */
export function parseCounts(value: unknown): number[] {
  try {
    const v: unknown = JSON.parse(String(value));
    if (Array.isArray(v) && v.length === 7 && v.every((n) => Number.isInteger(n) && n >= 0)) return v as number[];
  } catch {
    /* fall through */
  }
  return [0, 0, 0, 0, 0, 0, 0];
}

/** Weeks the board can be read for: the current one (with a day of slack either side) and the previous. */
export function readableWeek(value: unknown, now = new Date()): string | null {
  if (value === undefined || value === null || value === '') return isoWeek(now);
  if (typeof value !== 'string' || !/^\d{4}-W\d{2}$/.test(value)) return null;
  const ok = [-7, -1, 0, 1].map((days) => isoWeek(new Date(now.getTime() + days * DAY)));
  return ok.includes(value) ? value : null;
}

/** Groups left without members are deleted together with their name. */
export const DROP_EMPTY_GROUPS = 'DELETE FROM friend_groups WHERE id NOT IN (SELECT group_id FROM group_members)';

/** Bans left without a group are deleted explicitly, so the cleanup never depends on foreign keys being enforced. */
export const DROP_ORPHAN_BANS = 'DELETE FROM group_bans WHERE group_id NOT IN (SELECT id FROM friend_groups)';

/** A group whose creator is gone passes to its oldest member, so someone can always manage it. */
export const REASSIGN_OWNERS = `UPDATE friend_groups SET owner = COALESCE(
    (SELECT m.player_id FROM group_members m WHERE m.group_id = friend_groups.id ORDER BY m.joined, m.player_id LIMIT 1), owner)
  WHERE NOT EXISTS (SELECT 1 FROM group_members o WHERE o.group_id = friend_groups.id AND o.player_id = friend_groups.owner)`;

/**
 * The duels a player took part in, whole (the other player's side too), and their private rivalries. Removing only one side would leave the
 * duel open for someone else to take, and a duel is worth nothing to the other player without both results.
 */
export const deleteDuelsOf = (db: D1Database, id: string) => [
  // Duels first (read from the player's seats), then every seat of those duels, by duel id: an indexed lookup, never a
  // pass over all the seats of every duel.
  db.prepare('DELETE FROM duels WHERE id IN (SELECT duel_id FROM duel_players WHERE player_id = ?)').bind(id),
  db.prepare('DELETE FROM duel_players WHERE duel_id IN (SELECT duel_id FROM duel_players WHERE player_id = ?)').bind(id),
  // The rematches others sent to this player and nobody has taken carry their id and nickname too.
  db.prepare('DELETE FROM duel_players WHERE duel_id IN (SELECT id FROM duels WHERE target = ?)').bind(id),
  db.prepare('DELETE FROM duels WHERE target = ?').bind(id),
  deleteRivalriesOf(db, id),
];

/** Everything the server keeps about a player: results, group memberships and bans, the player itself. */
export const deletePlayer = (db: D1Database, id: string) => [
  db.prepare('DELETE FROM entries WHERE player_id = ?').bind(id),
  ...deleteDuelsOf(db, id),
  db.prepare('DELETE FROM group_members WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM group_bans WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM player_limits WHERE player_id = ?').bind(id),
  db.prepare('DELETE FROM players WHERE id = ?').bind(id),
  db.prepare(REASSIGN_OWNERS),
  db.prepare(DROP_EMPTY_GROUPS),
  db.prepare(DROP_ORPHAN_BANS),
];

/** Duels kept for a week after closing, or after expiring with nobody answering (see server/duels.ts). */
const KEEP_DUEL_DAYS = 7;
const KEEP_GUEST_DAYS = 30;
/** Ghosts of the open challenges (duel_ghosts): KEEP_DUEL_GHOST_DAYS in server/duels.ts, repeated here to avoid a cycle. */
const KEEP_DUEL_GHOST_DAYS = 30;
const OLD_DUELS = 'SELECT id FROM duels WHERE COALESCE(closed, expires) < ?';
const ORPHAN_GROUP_DUELS = 'SELECT id FROM duels WHERE grp IS NOT NULL AND grp NOT IN (SELECT id FROM friend_groups)';

/**
 * Drops old weeks and players who stopped using the board, as the privacy notice promises.
 * Run every night by the cron Worker in cleanup/ (Pages has no cron). Returns the rows deleted, for its log.
 */
export async function cleanUp(db: D1Database, now = new Date()) {
  const oldWeek = isoWeek(new Date(now.getTime() - KEEP_WEEKS * 7 * DAY));
  const idle = now.getTime() - KEEP_PLAYERS_DAYS * DAY;
  const idleGhost = now.getTime() - KEEP_GHOST_DAYS * DAY;
  const transferCutoff = now.getTime() - KEEP_TRANSFER_DAYS * DAY;
  const idlePlayers =
    'SELECT id FROM players WHERE last_seen < ?1 OR (last_submit = 0 AND last_seen < ?2 AND id NOT IN (SELECT player_id FROM group_members))';
  const duelCutoff = now.getTime() - KEEP_DUEL_DAYS * DAY;
  const guestCutoff = now.getTime() - KEEP_GUEST_DAYS * DAY;
  const ghostCutoff = now.getTime() - KEEP_DUEL_GHOST_DAYS * DAY;
  // Three parts in one batch, read back by position within each part: adding a count to the stats never shifts the rest.
  const head = [
    db.prepare('DELETE FROM entries WHERE week < ?').bind(oldWeek),
    db.prepare(`DELETE FROM entries WHERE player_id IN (${idlePlayers})`).bind(idle, idleGhost),
    db.prepare(`DELETE FROM group_members WHERE player_id IN (${idlePlayers})`).bind(idle, idleGhost),
    db.prepare(`DELETE FROM group_bans WHERE player_id IN (${idlePlayers})`).bind(idle, idleGhost),
    db.prepare(`DELETE FROM players WHERE id IN (${idlePlayers})`).bind(idle, idleGhost),
    db.prepare(REASSIGN_OWNERS),
    db.prepare(DROP_EMPTY_GROUPS),
    db.prepare(DROP_ORPHAN_BANS),
    db.prepare('DELETE FROM temp_transfers WHERE created < ?').bind(transferCutoff),
    db.prepare('DELETE FROM community_days WHERE day < ?').bind(dayKey(new Date(now.getTime() - KEEP_COMMUNITY_DAYS * DAY))),
    db.prepare('DELETE FROM community_hours WHERE hour < ?').bind(Math.floor((now.getTime() - KEEP_COMMUNITY_DAYS * DAY) / 3_600_000)),
  ];
  // The anonymous daily counts of the challenges: how the duels about to go ended, distinct challengers.
  const stats = statsBeforeCleanup(db, OLD_DUELS, duelCutoff, now.getTime());
  const tail = [
    // Duels: 7 days after they closed, or after they expired unanswered; players first, never relying on foreign keys.
    db.prepare(`DELETE FROM duel_players WHERE duel_id IN (${OLD_DUELS})`).bind(duelCutoff),
    db.prepare(`DELETE FROM duels WHERE id IN (${OLD_DUELS})`).bind(duelCutoff),
    db.prepare('DELETE FROM duel_guests WHERE last_seen < ? AND id NOT IN (SELECT player_id FROM duel_players)').bind(guestCutoff),
    // Ghosts (anonymous results replayed by the open challenges): 30 days.
    db.prepare('DELETE FROM duel_ghosts WHERE created < ?').bind(ghostCutoff),
    // Group challenges of a group that no longer exists (deleted when its last member left): nobody can see them.
    db.prepare(`DELETE FROM duel_players WHERE duel_id IN (${ORPHAN_GROUP_DUELS})`),
    db.prepare(`DELETE FROM duels WHERE id IN (${ORPHAN_GROUP_DUELS})`),
    // Private rivalries: 60 days after their last duel, or as soon as one of the two players is gone.
    ...cleanRivalries(db, now.getTime()),
    // Results whose player no longer exists. None should: a player's entries go with them, and D1 enforces the foreign
    // key. But the leaderboard counts read only `entries` (functions/api/board.ts), so one left behind would count.
    db.prepare('DELETE FROM entries WHERE player_id NOT IN (SELECT id FROM players)'),
  ];
  const res = await db.batch([...head, ...stats, ...tail]);
  const [weeks, idleEntries, , bansIdle, players, , groups, bansOrphan, transfers, pings, hours] = res;
  const [duelPlayers, duels, guests, ghosts, , groupDuels] = res.slice(head.length + stats.length);
  const orphanEntries = res[res.length - 1];
  return {
    entries: (weeks.meta.changes ?? 0) + (idleEntries.meta.changes ?? 0) + (orphanEntries.meta.changes ?? 0),
    players: players.meta.changes ?? 0,
    groups: groups.meta.changes ?? 0,
    bans: (bansIdle.meta.changes ?? 0) + (bansOrphan.meta.changes ?? 0),
    transfers: transfers.meta.changes ?? 0,
    pings: (pings.meta.changes ?? 0) + (hours.meta.changes ?? 0),
    duels: duels.meta.changes ?? 0,
    duelPlayers: duelPlayers.meta.changes ?? 0,
    guests: guests.meta.changes ?? 0,
    ghosts: ghosts.meta.changes ?? 0,
    groupDuels: groupDuels.meta.changes ?? 0,
  };
}

// ---- Groups ----

/** Invite codes: 10 characters without look-alikes (0/O, 1/I/L), about 50 bits, so they can't be guessed. */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const MAX_GROUPS = 10;
export const MAX_MEMBERS = 100;

/**
 * Generates an invite code uniformly at random without modulo bias.
 * Since CODE_CHARS has 31 characters, taking 5 bits (0..31) and rejecting index 31
 * guarantees each character has an exact 1/31 probability without using the modulo operator.
 */
export function newCode(): string {
  let code = '';
  const buf = new Uint8Array(16);
  while (code.length < 10) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && code.length < 10; i++) {
      const idx = buf[i] & 0x1f;
      if (idx < CODE_CHARS.length) code += CODE_CHARS[idx];
    }
  }
  return code;
}
/** Accepts codes typed with spaces, dashes or lowercase letters. */
export const normalizeCode = (v: unknown) => (typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');
export const isCode = (v: string) => v.length === 10 && [...v].every((c) => CODE_CHARS.includes(c));

/** Generates an 8-character transfer code formatted as XXXX-XXXX. */
export function newTransferCode(): string {
  let code = '';
  const buf = new Uint8Array(16);
  while (code.length < 8) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && code.length < 8; i++) {
      const idx = buf[i] & 0x1f;
      if (idx < CODE_CHARS.length) code += CODE_CHARS[idx];
    }
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Accepts 8-character transfer codes typed with spaces, dashes or lowercase letters, returning XXXX-XXXX or empty. */
export function normalizeTransferCode(v: unknown): string {
  if (typeof v !== 'string') return '';
  const clean = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length !== 8 || ![...clean].every((c) => CODE_CHARS.includes(c))) return '';
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

/** A group name: 1–30 characters, single spaces, no control characters. Only members ever see it. */
export function cleanGroupName(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const name = v.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  return [...name].length >= 1 && [...name].length <= 30 ? name : null;
}

/** A member's handle inside one group: it can't be traced to their id or matched across groups. */
export const memberKey = async (groupId: string, playerId: string) => (await sha256(`member:${groupId}:${playerId}`)).slice(0, 32);

export const groupCount = async (db: D1Database, playerId: string) =>
  (await db.prepare('SELECT COUNT(*) AS n FROM group_members WHERE player_id = ?').bind(playerId).first<{ n: number }>())?.n ?? 0;

export const isMember = async (db: D1Database, groupId: string, playerId: string) =>
  !!(await db.prepare('SELECT 1 AS ok FROM group_members WHERE group_id = ? AND player_id = ?').bind(groupId, playerId).first());
