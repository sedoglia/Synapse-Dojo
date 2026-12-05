// Shared code for the duel API in functions/api/duels/ (see src/duel.ts and migrations/0008_duels.sql).
import { fail, json, sha256, type Env } from './board';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The challenger plays at once: an hour is plenty, and a duel never played is dropped. */
export const CHALLENGER_TIME = HOUR;
/** Time the other player has to answer, from the moment the challenger finished. */
export const ANSWER_TIME = DAY;
/** Someone who started before the deadline may still finish a little after it. */
const FINISH_GRACE = 30 * 60_000;
// Results are kept 7 days after the end, guests 30 days after their last duel: see cleanUp in server/board.ts.

/**
 * Limits per network and per player: generous for friends, tight for anyone filling the database. Mobile carriers
 * often put many people behind one IPv4 address, so the network limits leave room for a crowd, Turnstile does the rest.
 */
export const GUESTS_PER_HOUR = 20;
export const DUELS_PER_HOUR = 60;
export const OPEN_PER_PLAYER = 20;

/**
 * Games allowed in an online duel and how each is won (phase 1, group A): see DUEL_GAMES and metricOf in
 * src/duel.ts, which must say the same.
 */
const METRIC: Record<string, 'trials' | 'lock'> = {
  flanker: 'trials',
  gonogo: 'trials',
  clash: 'trials',
  rotate: 'trials',
  dots: 'trials',
  math: 'trials',
  span: 'trials',
  crackTheCode: 'lock',
};

/** Duel codes: 8 characters without look-alikes (0/O, 1/I/L), about 40 bits; with 24 hours of life, unguessable. */
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newDuelCode(): string {
  let code = '';
  const buf = new Uint8Array(16);
  while (code.length < 8) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && code.length < 8; i++) {
      const idx = buf[i] & 0x1f;
      if (idx < CODE_CHARS.length) code += CODE_CHARS[idx];
    }
  }
  return code;
}
export const normalizeDuelCode = (v: unknown) => (typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');
export const isDuelCode = (v: string) => v.length === 8 && [...v].every((c) => CODE_CHARS.includes(c));

export interface Dueler {
  id: string;
  nameCode: number;
  guest: boolean;
}

/** The player from `Authorization: Bearer <id>.<secret>`: a leaderboard member or a duel guest. */
export async function authenticateDueler(request: Request, env: Env): Promise<Dueler | null> {
  const m = /^Bearer ([0-9a-f-]{36})\.([\w-]{20,100})$/.exec(request.headers.get('Authorization') ?? '');
  if (!m) return null;
  const hash = await sha256(m[2]);
  const player = await env.DB.prepare('SELECT secret_hash, name_code FROM players WHERE id = ?')
    .bind(m[1])
    .first<{ secret_hash: string; name_code: number }>();
  if (player) return player.secret_hash === hash ? { id: m[1], nameCode: player.name_code, guest: false } : null;
  const guest = await env.DB.prepare('SELECT secret_hash, name_code FROM duel_guests WHERE id = ?')
    .bind(m[1])
    .first<{ secret_hash: string; name_code: number }>();
  if (!guest || guest.secret_hash !== hash) return null;
  return { id: m[1], nameCode: guest.name_code, guest: true };
}

/** Keeps a guest alive while it duels (members are kept alive by the leaderboard). */
export const touch = (env: Env, d: Dueler) =>
  d.guest ? env.DB.prepare('UPDATE duel_guests SET last_seen = ? WHERE id = ?').bind(Date.now(), d.id).run() : Promise.resolve();

export interface Game {
  ex: string;
  level: number;
}

/** `[{ex, level}]`: one game for a duel, three different games for a series. */
export function parseGames(kind: unknown, value: unknown): Game[] | null {
  if ((kind !== 'duel' && kind !== 'series') || !Array.isArray(value)) return null;
  if (value.length !== (kind === 'duel' ? 1 : 3)) return null;
  const games: Game[] = [];
  for (const g of value) {
    if (typeof g !== 'object' || g === null) return null;
    const { ex, level } = g as Record<string, unknown>;
    if (typeof ex !== 'string' || !(ex in METRIC) || !Number.isInteger(level) || (level as number) < 1 || (level as number) > 20) return null;
    if (games.some((x) => x.ex === ex)) return null;
    games.push({ ex, level: level as number });
  }
  return games;
}

export interface Score {
  m: 'trials' | 'lock';
  ok: number;
  n: number;
  of?: number;
  ms: number;
  marks: number[];
}

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/**
 * Checks one player's results against the duel's games. The score is computed on the phone, so this only keeps
 * results possible: right answers never above the answers given, times within what a person can do, the metric
 * of the game. The stakes stay low on purpose (no prize for winning, no ranking of wins).
 */
export function parseResults(games: Game[], value: unknown): Score[] | null {
  if (!Array.isArray(value) || value.length !== games.length) return null;
  const out: Score[] = [];
  for (let i = 0; i < games.length; i++) {
    const r = value[i];
    if (typeof r !== 'object' || r === null) return null;
    const { m, ok, n, of, ms, marks } = r as Record<string, unknown>;
    const metric = METRIC[games[i].ex];
    if (m !== metric || !int(ms, 0, 3_600_000) || !Array.isArray(marks) || marks.length > 100) return null;
    if (!marks.every((x) => x === 0 || x === 1)) return null;
    const right = (marks as number[]).filter((x) => x === 1).length;
    if (metric === 'trials') {
      if (!int(n, 0, 100) || n !== marks.length || !int(ok, 0, n) || ok !== right) return null;
      // Faster than any real reaction. A time of 0 means no right answer was timed (a Go/No-Go player who only held
      // back): allowed, and it never wins a tie (see compareScores in src/duel.ts).
      if (ok > 0 && (ms as number) > 0 && (ms as number) < 150) return null;
      out.push({ m: metric, ok, n, ms: ms as number, marks: marks as number[] });
    } else {
      if (!int(of, 1, 12) || !int(n, 0, of) || !int(ok, 0, 1) || n !== marks.length || ok !== right) return null;
      out.push({ m: metric, ok, n, of, ms: ms as number, marks: marks as number[] });
    }
  }
  return out;
}

/** A game takes at least a few seconds: a faster round trip means the results were not played. */
export const MIN_GAME_MS = 8_000;
/** Nobody needs more than this to play a series. */
export const MAX_PLAY_MS = 2 * HOUR;

export interface DuelRow {
  id: string;
  code: string;
  kind: 'duel' | 'series';
  games: string;
  seed: string;
  created: number;
  expires: number;
  closed: number | null;
}

export interface PlayerRow {
  role: 'a' | 'b';
  player_id: string;
  name_code: number;
  started: number;
  finished: number | null;
  results: string | null;
}

export async function loadDuel(env: Env, code: string): Promise<{ duel: DuelRow; players: PlayerRow[] } | null> {
  const duel = await env.DB.prepare('SELECT id, code, kind, games, seed, created, expires, closed FROM duels WHERE code = ?')
    .bind(code)
    .first<DuelRow>();
  if (!duel) return null;
  const { results } = await env.DB.prepare(
    'SELECT role, player_id, name_code, started, finished, results FROM duel_players WHERE duel_id = ?',
  )
    .bind(duel.id)
    .all<PlayerRow>();
  return { duel, players: results };
}

export function status(duel: DuelRow, players: PlayerRow[], now = Date.now()): 'open' | 'waiting' | 'done' | 'expired' {
  const a = players.find((p) => p.role === 'a');
  const b = players.find((p) => p.role === 'b');
  if (a?.finished && b?.finished) return 'done';
  if (now < duel.expires) return a?.finished ? 'waiting' : 'open';
  // Someone who started in time may still finish within the grace period.
  if (a?.finished && b && !b.finished && b.started < duel.expires && now < duel.expires + FINISH_GRACE) return 'waiting';
  return 'expired';
}

/** Whether a player who started at `started` may still send results. */
export const canFinish = (duel: DuelRow, started: number, now = Date.now()) => now < duel.expires || (started < duel.expires && now < duel.expires + FINISH_GRACE);

/**
 * The duel as one player sees it: their own results always, the other's only once both have played, so nobody
 * knows the score to beat before playing (no anchoring, no chase). The seed is never sent here.
 */
export function view(duel: DuelRow, players: PlayerRow[], me: string | null, now = Date.now()) {
  const st = status(duel, players, now);
  const a = players.find((p) => p.role === 'a');
  const b = players.find((p) => p.role === 'b');
  const mine = players.find((p) => p.player_id === me);
  const results: { a?: unknown; b?: unknown } = {};
  // Only the two players ever see results: someone else with the link sees who played and nothing more.
  for (const p of [a, b]) {
    if (!p?.results || !mine) continue;
    if (st === 'done' || p === mine) results[p.role] = JSON.parse(p.results);
  }
  return {
    code: duel.code,
    kind: duel.kind,
    games: JSON.parse(duel.games) as Game[],
    status: st,
    expires: duel.expires,
    a: a?.name_code ?? 0,
    b: b?.name_code ?? null,
    role: mine?.role ?? null,
    results,
  };
}

export const tooMany = () => json({ error: 'limit' }, 429, { 'Retry-After': '3600' });
export { fail, json };
