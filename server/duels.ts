// Shared code for the duel API in functions/api/duels/ (see src/duel.ts and migrations/0008_duels.sql).
import { fail, json, markSeen, randomSecret, sha256, type Env } from './board';
import { recompute } from './verify';
import { VERIFIED_GAMES } from '../src/trials';
import { countDuel } from './duelStats';
import { settleDuel } from './duelPoints';
import { markSeed } from '../src/sudoku/deal';
import { challengeGrid, checkPlay, isChallengeLevel, penalised } from './sudoku';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The challenger plays at once: an hour is plenty, and a duel never played is dropped. */
export const CHALLENGER_TIME = HOUR;
/** Time the other player has to answer, from the moment the challenger finished. */
export const ANSWER_TIME = DAY;
/** Someone who started before the deadline may still finish a little after it. */
export const FINISH_GRACE = 30 * 60_000;
// Results are kept 7 days after the end, guests 30 days after their last duel: see cleanUp in server/board.ts.

/**
 * Limits per network and per player: generous for friends, tight for anyone filling the database. Mobile carriers
 * often put many people behind one IPv4 address, so the network limits leave room for a crowd, Turnstile does the rest.
 */
export const GUESTS_PER_HOUR = 20;
export const DUELS_PER_HOUR = 60;
export const OPEN_PER_PLAYER = 20;

/**
 * Games allowed in an online duel and how each is won (see docs/scientific-foundations.md §2.11): see
 * DUEL_GAMES and METRIC in src/duel.ts, which must say the same.
 * - `trials`: right answers, then the median time of the right answers (one tap per answer);
 * - `solve`: right answers, then fewer mistakes, then the time the whole game took (answers made of several taps);
 * - `lock` (Crack the code): opened or not, then fewer attempts, then time.
 */
export const METRIC: Record<string, Metric> = {
  flanker: 'trials',
  gonogo: 'trials',
  msit: 'trials',
  clash: 'trials',
  switch: 'trials',
  binding: 'trials',
  sorting: 'trials',
  odd: 'trials',
  rotate: 'trials',
  matrix: 'trials',
  dots: 'trials',
  math: 'trials',
  span: 'trials',
  digits: 'trials',
  grid: 'trials',
  glance: 'trials',
  echo: 'solve',
  memoria: 'solve',
  towers: 'solve',
  nonogram: 'solve',
  tangram: 'solve',
  game2048: 'solve',
  resources: 'solve',
  crackTheCode: 'lock',
  // Group B: the words come from the player's language, so only people with the same language play them together.
  anagrams: 'solve',
  fluency: 'trials',
  vault: 'trials',
  pairs: 'trials',
  // The Synapse Sudoku Dojo's challenges (server/sudoku.ts): solved, then the time with penalties. Played only from the Dojo.
  sudoku: 'solve',
};
export type Metric = 'trials' | 'solve' | 'lock';

/**
 * The fast games of group A where the second player sees, trial by trial, how the first was doing (a live ghost).
 * Never in memory or logic games: being watched helps simple, familiar tasks and hurts complex or new ones
 * (social facilitation: Zajonc 1965; Bond & Titus 1983).
 */
export const LIVE_GAMES = ['flanker', 'gonogo', 'clash', 'dots', 'math'];

/** Games whose content depends on the language (group B). */
export const LANG_GAMES = ['anagrams', 'fluency', 'vault', 'pairs'];
/** A language code as the app sends it ("it", "pt-BR", "zh"). */
export const cleanLang = (v: unknown) => (typeof v === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(v) ? v : null);
/** The language a duel is bound to: the challenger's (stored for every duel), only if one of its games depends on it. */
export const duelLang = (games: Game[], lang: string | null) => (games.some((g) => LANG_GAMES.includes(g.ex)) ? lang : null);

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

/** The player from `Authorization: Bearer <id>.<secret>`: a leaderboard member or a duel guest. Marks them as seen (SEEN_EVERY in board.ts). */
export async function authenticateDueler(request: Request, env: Env): Promise<Dueler | null> {
  const m = /^Bearer ([0-9a-f-]{36})\.([\w-]{20,100})$/.exec(request.headers.get('Authorization') ?? '');
  if (!m) return null;
  const hash = await sha256(m[2]);
  const player = await env.DB.prepare('SELECT secret_hash, name_code, last_seen FROM players WHERE id = ?')
    .bind(m[1])
    .first<{ secret_hash: string; name_code: number; last_seen: number }>();
  if (player) {
    if (player.secret_hash !== hash) return null;
    await markSeen(env.DB, 'players', m[1], player.last_seen);
    return { id: m[1], nameCode: player.name_code, guest: false };
  }
  const guest = await env.DB.prepare('SELECT secret_hash, name_code, last_seen FROM duel_guests WHERE id = ?')
    .bind(m[1])
    .first<{ secret_hash: string; name_code: number; last_seen: number }>();
  if (!guest || guest.secret_hash !== hash) return null;
  await markSeen(env.DB, 'duel_guests', m[1], guest.last_seen);
  return { id: m[1], nameCode: guest.name_code, guest: true };
}

export interface Game {
  ex: string;
  level: number;
}

export type Kind = 'duel' | 'series' | 'open' | 'team';

/** `[{ex, level}]`: one game for a duel, an open challenge or a team match, three different games for a series. */
export function parseGames(kind: unknown, value: unknown): Game[] | null {
  if ((kind !== 'duel' && kind !== 'series' && kind !== 'open' && kind !== 'team') || !Array.isArray(value)) return null;
  if (value.length !== (kind === 'series' ? 3 : 1)) return null;
  const games: Game[] = [];
  for (const g of value) {
    if (typeof g !== 'object' || g === null) return null;
    const { ex, level } = g as Record<string, unknown>;
    if (typeof ex !== 'string' || !Object.hasOwn(METRIC, ex) || !Number.isInteger(level) || (level as number) < 1 || (level as number) > 20) return null;
    if (ex === 'sudoku' && !isChallengeLevel(level as number)) return null;
    if (games.some((x) => x.ex === ex)) return null;
    games.push({ ex, level: level as number });
  }
  return games;
}

export interface Score {
  m: Metric;
  ok: number;
  n: number;
  of?: number;
  ms: number;
  marks: number[];
  /** Recomputed by the server from the answers (VERIFIED_GAMES), not taken from the phone. */
  v?: 1;
  /** Sudoku: mistakes, hints, and the cells in the order they were filled with their time (for the reveal). */
  e?: number;
  h?: number;
  seq?: number[][];
}

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/**
 * Checks one player's results against the duel's games.
 * - In the games the server can rebuild from the seed (VERIFIED_GAMES, src/trials.ts), it recomputes the result
 *   itself from the answers sent: right answers, the times of the right ones, the lock opened or not. The phone's
 *   own count is ignored, and only the result is kept, never the answers.
 * - In the others the score is computed on the phone, so this only keeps results possible: right answers never
 *   above the answers given, times within what a person can do, the metric of the game.
 * The stakes stay low on purpose anyway (no prize for winning, no ranking of wins).
 */
export function parseResults(games: Game[], value: unknown, seed: string): Score[] | null {
  if (!Array.isArray(value) || value.length !== games.length) return null;
  const out: Score[] = [];
  for (let i = 0; i < games.length; i++) {
    const r = value[i];
    if (typeof r !== 'object' || r === null) return null;
    const { m, ok, n, of, ms, marks, ans, rts } = r as Record<string, unknown>;
    const metric = METRIC[games[i].ex];
    if (games[i].ex === 'sudoku') {
      // Given up: nothing filled in, it loses to any grid solved.
      if ((r as Record<string, unknown>).grid === undefined) {
        out.push({ m: 'solve', ok: 0, n: 0, ms: 0, marks: [] });
        continue;
      }
      const play = checkPlay(challengeGrid(games[i].level, seed, i), r as Record<string, unknown>);
      if (!play) return null;
      out.push({ m: 'solve', ok: 1, n: 1, ms: penalised(play), marks: [1], v: 1, e: play.errors, h: play.hints, seq: play.seq });
      continue;
    }
    if (m !== metric || !int(ms, 0, 3_600_000) || !Array.isArray(marks) || marks.length > 100) return null;
    if (VERIFIED_GAMES.includes(games[i].ex)) {
      // A game given up has no answers: nothing to check, and it loses to any game played.
      if (n === 0 && ok === 0 && (ans === undefined || (Array.isArray(ans) && !ans.length))) {
        out.push(metric === 'lock' ? { m: metric, ok: 0, n: 0, of: 1, ms: 0, marks: [] } : { m: metric, ok: 0, n: 0, ms: 0, marks: [] });
        continue;
      }
      const checked = recompute(games[i].ex, games[i].level, i, seed, ans, rts, ms as number);
      if (!checked) return null;
      out.push(checked);
      continue;
    }
    if (!marks.every((x) => x === 0 || x === 1)) return null;
    const right = (marks as number[]).filter((x) => x === 1).length;
    if (metric === 'trials') {
      if (!int(n, 0, 100) || n !== marks.length || !int(ok, 0, n) || ok !== right) return null;
      // Faster than any real reaction. A time of 0 means no right answer was timed (a Go/No-Go player who only held
      // back): allowed, and it never wins a tie (see compareScores in src/duel.ts).
      if (ok > 0 && (ms as number) > 0 && (ms as number) < 150) return null;
      out.push({ m: metric, ok, n, ms: ms as number, marks: marks as number[] });
    } else if (metric === 'solve') {
      // The time is the whole game's: at least a second per answer.
      if (!int(n, 0, 100) || n !== marks.length || !int(ok, 0, n) || ok !== right) return null;
      if (n > 0 && (ms as number) < 1000 * Math.min(n, 5)) return null;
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
  kind: Kind;
  games: string;
  seed: string;
  created: number;
  expires: number;
  closed: number | null;
  lang: string | null;
  ghost: string | null;
  /** Team matches: people per team; null in a duel. */
  seats: number | null;
  /** Group challenges: the private group it was posted in. */
  grp: string | null;
  /** Someone not playing in it has opened its link (counted once, server/duelStats.ts). */
  opened?: number | null;
  /** A direct rematch (server/rematch.ts): the one player who may take it, and their nickname. */
  target?: string | null;
  target_name?: number | null;
}

export interface PlayerRow {
  /** 'a' or 'b' in a duel; a seat in a team match: 'a1'…'a5' (the challenger's team, a1 the challenger) or 'b1'…'b5'. */
  role: string;
  player_id: string;
  name_code: number;
  started: number;
  finished: number | null;
  results: string | null;
  fresh: number | null;
  /** Challenge points credited to this seat (server/duelPoints.ts); null until the duel ends. */
  pts: number | null;
}

const GHOST_PREFIX = 'ghost:';
export const isGhost = (p: PlayerRow | undefined) => !!p?.player_id.startsWith(GHOST_PREFIX);

export async function readDuel(env: Env, code: string): Promise<{ duel: DuelRow; players: PlayerRow[] } | null> {
  const duel = await env.DB.prepare('SELECT id, code, kind, games, seed, created, expires, closed, lang, ghost, seats, grp, opened, target, target_name FROM duels WHERE code = ?')
    .bind(code)
    .first<DuelRow>();
  if (!duel) return null;
  const { results } = await env.DB.prepare(
    'SELECT role, player_id, name_code, started, finished, results, fresh, pts FROM duel_players WHERE duel_id = ?',
  )
    .bind(duel.id)
    .all<PlayerRow>();
  return { duel, players: results };
}

/** Whether an open challenge has to get its ghost now (see loadDuel). */
const ghostDue = (duel: DuelRow, players: PlayerRow[], now: number) =>
  duel.kind === 'open' && !!duel.ghost && !duel.closed && !!players.find((p) => p.role === 'a')?.finished && !players.some((p) => p.role === 'b') && now >= duel.expires;

/**
 * Several duels and their players in two queries, whatever their number, in the order of `codes`; codes the server
 * no longer has are left out. Open challenges whose ghost is due get it through loadDuel, one by one (rare).
 */
export async function loadDuels(env: Env, codes: string[], now = Date.now()): Promise<{ duel: DuelRow; players: PlayerRow[] }[]> {
  if (!codes.length) return [];
  const marks = codes.map(() => '?').join(',');
  const { results: duels } = await env.DB.prepare(
    `SELECT id, code, kind, games, seed, created, expires, closed, lang, ghost, seats, grp, opened, target, target_name FROM duels WHERE code IN (${marks})`,
  )
    .bind(...codes)
    .all<DuelRow>();
  if (!duels.length) return [];
  const { results: rows } = await env.DB.prepare(
    `SELECT duel_id, role, player_id, name_code, started, finished, results, fresh, pts FROM duel_players WHERE duel_id IN (${duels.map(() => '?').join(',')})`,
  )
    .bind(...duels.map((d) => d.id))
    .all<PlayerRow & { duel_id: string }>();
  const byCode = new Map(duels.map((d) => [d.code, d]));
  const out = [];
  for (const code of codes) {
    const duel = byCode.get(code);
    if (!duel) continue;
    const players = rows.filter((r) => r.duel_id === duel.id).map(({ duel_id: _, ...p }) => p as PlayerRow);
    if (ghostDue(duel, players, now)) {
      const found = await loadDuel(env, code, now);
      if (found) out.push(found);
    } else out.push({ duel, players });
  }
  return out;
}

/**
 * A duel and its players. An open challenge that nobody took within its 24 hours gets its ghost now, as the other
 * player: the real result of someone who played the very same trials, always shown as a ghost, never as a person.
 */
export async function loadDuel(env: Env, code: string, now = Date.now()): Promise<{ duel: DuelRow; players: PlayerRow[] } | null> {
  const found = await readDuel(env, code);
  if (!found) return null;
  const { duel, players } = found;
  if (!ghostDue(duel, players, now)) return found;
  const ghost = await env.DB.prepare('SELECT id, name_code, results FROM duel_ghosts WHERE id = ? AND results IS NOT NULL')
    .bind(duel.ghost)
    .first<{ id: string; name_code: number; results: string }>();
  if (!ghost) return found; // deleted in the meantime: the challenge simply expired
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO duel_players (duel_id, role, player_id, name_code, started, finished, results) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(duel.id, 'b', GHOST_PREFIX + ghost.id, ghost.name_code, duel.expires, duel.expires, `[${ghost.results}]`),
    env.DB.prepare('UPDATE duels SET closed = ? WHERE id = ? AND closed IS NULL').bind(now, duel.id),
  ]);
  const closed = await readDuel(env, code);
  // The challenger gets the ghost's challenge point (server/duelPoints.ts).
  if (closed) await settleDuel(env, closed.duel, closed.players, now);
  return closed;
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
    if (st === 'done' || p === mine) results[p.role as 'a' | 'b'] = JSON.parse(p.results);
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
    /** The other side is a ghost: an open challenge nobody took in time (never a bot passed off as a person). */
    ghost: isGhost(b),
    lang: duelLang(JSON.parse(duel.games) as Game[], duel.lang),
    /** For the challenger only: the other player had never played before this link (the «Bridge» achievement). */
    bNew: mine?.role === 'a' && b?.fresh === 1,
    /** A direct rematch from a rivalry: no link, for one person only, whose nickname is `to`. */
    direct: !!duel.target,
    to: duel.target_name ?? null,
    /** For the challenger only: whether someone has opened the link, and whether a ghost answers if nobody does. */
    ...(mine?.role === 'a' ? { opened: !!duel.opened, ghostReady: !!duel.ghost } : {}),
    results,
  };
}

// ---- Open challenges and ghosts ----

/**
 * Open challenges a player may have waiting at once: when someone takes one, there is room for another. Few, so one
 * player never fills the board for everyone at their level; no daily cap, so whoever finds opponents keeps playing.
 */
export const OPEN_WAITING = 5;
/** How many open challenges the board shows at once. */
export const BOARD_SIZE = 3;
/** Ghosts are kept 30 days; an open challenge only reuses ghosts young enough to outlive it. */
export const KEEP_DUEL_GHOST_DAYS = 30;
export const GHOST_PICK_DAYS = 28;

/** A keyed hash of the player id: never the id itself, only enough to recognise one's own ghosts. */
export const ghostOwner = async (env: Env, playerId: string) => (await sha256(`ghost|${env.TURNSTILE_SECRET ?? ''}|${playerId}`)).slice(0, 32);

/**
 * A ghost for a new open challenge: the result of someone else who played this game at this level (and in this
 * language, for the word games), on trials this player has never played. Its seed becomes the challenge's seed.
 */
export async function pickGhost(env: Env, game: Game, lang: string | null, owner: string, now = Date.now()) {
  return env.DB.prepare(
    `SELECT id, seed FROM duel_ghosts
      WHERE ex = ?1 AND level = ?2 AND (?3 IS NULL OR lang = ?3) AND owner != ?4 AND created > ?5 AND results IS NOT NULL
        AND seed NOT IN (SELECT seed FROM duel_ghosts WHERE owner = ?4)
      ORDER BY RANDOM() LIMIT 1`,
  )
    .bind(game.ex, game.level, lang, owner, now - GHOST_PICK_DAYS * DAY)
    .first<{ id: string; seed: string }>();
}

/**
 * Someone starts a duel: its first game's trials are now seen by them (a ghost row without results), so no open
 * challenge ever gives them those trials again, even if they quit. Their result fills it in at the end (ghostOf).
 */
export function seenBy(env: Env, seed: string, games: Game[], lang: string | null, owner: string, nameCode: number, now = Date.now()) {
  return env.DB.prepare('INSERT OR IGNORE INTO duel_ghosts (id, ex, level, seed, lang, owner, name_code, results, created) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)')
    .bind(crypto.randomUUID(), games[0].ex, games[0].level, seed, duelLang(games.slice(0, 1), lang), owner, nameCode, now);
}

/** A finished player's first game becomes a ghost, unless it was given up or got no answer right. */
export function ghostOf(env: Env, duel: DuelRow, games: Game[], results: Score[], owner: string, nameCode: number, now = Date.now()) {
  const first = results[0];
  // A game given up, or left to run out without a single right answer, is nobody to play against. A lock that
  // stayed shut after every attempt is a real game, though.
  if (!first || first.n === 0 || (first.ok === 0 && first.m !== 'lock')) return null;
  return env.DB.prepare(
    `INSERT INTO duel_ghosts (id, ex, level, seed, lang, owner, name_code, results, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (owner, seed) DO UPDATE SET results = excluded.results, name_code = excluded.name_code, created = excluded.created`,
  ).bind(crypto.randomUUID(), games[0].ex, games[0].level, duel.seed, duelLang(games.slice(0, 1), duel.lang), owner, nameCode, JSON.stringify(first), now);
}

/** A challenge started this long ago and never finished was given up: it is never shown and does not count. */
const GIVEN_UP_MS = 60 * 60_000;

/**
 * This player's open challenges still waiting for someone: played to the end (or being played), not expired and not
 * taken. The app counts the same way (openLeft in src/duel.ts), so what it says is left and the server's limit agree.
 */
export async function openWaiting(env: Env, playerId: string, now = Date.now()): Promise<number> {
  const row = await env.DB.prepare(OPEN_WAITING_SQL).bind(...openWaitingArgs(playerId, now)).first<{ n: number }>();
  return row?.n ?? 0;
}

/**
 * The same count as a subquery, for the statements that put a challenge on the board: counted while writing, requests
 * sent all at once cannot pass OPEN_WAITING together.
 */
export const OPEN_WAITING_SQL = `SELECT COUNT(*) AS n FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
      WHERE d.kind = 'open' AND p.player_id = ? AND d.expires > ? AND (p.finished IS NOT NULL OR d.created > ?)
        AND NOT EXISTS (SELECT 1 FROM duel_players q WHERE q.duel_id = d.id AND q.role = 'b')`;
export const openWaitingArgs = (playerId: string, now: number) => [playerId, now, now - GIVEN_UP_MS] as const;

/**
 * Creates a duel with the challenger in its first seat and their clock started; an open challenge reuses, when there
 * is one, the seed of a ghost (see pickGhost). Returns the code and the seed, null if no free code was found, or
 * 'open_limit' if the player already has OPEN_WAITING open challenges waiting.
 */
export async function insertDuel(
  env: Env,
  me: Dueler,
  o: {
    kind: Kind;
    games: Game[];
    lang: string | null;
    net: string | null;
    seats?: number | null;
    group?: string | null;
    rematch?: boolean;
    /** A direct rematch: the one player it is for (server/rematch.ts). */
    target?: { id: string; name: number } | null;
  },
  now = Date.now(),
): Promise<{ code: string; seed: string } | 'open_limit' | null> {
  let seed = randomSecret().slice(0, 16);
  if (o.games.some((g) => g.ex === 'sudoku')) seed = markSeed(seed, now);
  const owner = await ghostOwner(env, me.id);
  let ghost: string | null = null;
  if (o.kind === 'open') {
    const picked = await pickGhost(env, o.games[0], duelLang(o.games, o.lang), owner, now);
    if (picked) ({ id: ghost, seed } = picked);
  }
  const db = env.DB;
  let code = '';
  for (let i = 0; i < 5 && !code; i++) {
    const candidate = newDuelCode();
    if (!(await db.prepare('SELECT 1 FROM duels WHERE code = ?').bind(candidate).first())) code = candidate;
  }
  if (!code) return null;
  const id = crypto.randomUUID();
  const group = o.group ?? null;
  const counted = { kind: o.kind, grp: group, target: o.target?.id, games: o.games };
  // The duel and its challenger go in together, or neither does when an open challenge finds no room.
  const [added] = await db.batch([
    db.prepare(
      `INSERT INTO duels (id, code, kind, games, seed, created, expires, net, lang, ghost, seats, grp, target, target_name)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ? <> 'open' OR (${OPEN_WAITING_SQL}) < ?`,
    ).bind(
      id, code, o.kind, JSON.stringify(o.games), seed, now, now + CHALLENGER_TIME, o.net, o.lang, ghost, o.seats ?? null, group, o.target?.id ?? null, o.target?.name ?? null,
      o.kind, ...openWaitingArgs(me.id, now), OPEN_WAITING,
    ),
    db.prepare('INSERT INTO duel_players (duel_id, role, player_id, name_code, started) SELECT id, ?, ?, ?, ? FROM duels WHERE id = ?')
      .bind(o.seats ? 'a1' : 'a', me.id, me.nameCode, now, id),
  ]);
  if (!added.meta.changes) return 'open_limit';
  await db.batch([
    seenBy(env, seed, o.games, o.lang, owner, me.nameCode, now),
    ...countDuel(db, counted, 'created', now),
    // A rematch (the app says so) shows whether a duel makes people want another.
    ...(o.rematch ? countDuel(db, counted, 'rematches', now) : []),
  ]);
  return { code, seed };
}

/**
 * The second player takes a duel or an open challenge (not a team match): their clock starts and only now do they get
 * the seed. Returns null if someone else took it first. `rival`: for the fast games (LIVE_GAMES), the challenger's
 * answers trial by trial, shown as a live ghost; null for the others, where the opponent is revealed only at the end.
 */
export async function takeSeat(
  env: Env,
  me: Dueler,
  duel: DuelRow,
  players: PlayerRow[],
  fresh: boolean,
  now = Date.now(),
): Promise<{ seed: string; rival: (number[] | null)[] } | null> {
  const games = JSON.parse(duel.games) as Game[];
  // The primary key (duel, role) makes the first of two simultaneous starts win.
  const res = await env.DB.prepare('INSERT OR IGNORE INTO duel_players (duel_id, role, player_id, name_code, started, fresh) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(duel.id, 'b', me.id, me.nameCode, now, fresh ? 1 : null)
    .run();
  if (!res.meta.changes) return null;
  await env.DB.batch([
    seenBy(env, duel.seed, games, duel.lang, await ghostOwner(env, me.id), me.nameCode, now),
    ...countDuel(env.DB, duel, 'accepted', now),
    ...(fresh ? countDuel(env.DB, duel, 'newcomers', now) : []),
  ]);
  const first = JSON.parse(players.find((p) => p.role === 'a')?.results ?? '[]') as { marks?: unknown }[];
  const rival = games.map((g, i) => {
    const marks = first[i]?.marks;
    return LIVE_GAMES.includes(g.ex) && Array.isArray(marks) ? (marks as number[]) : null;
  });
  return { seed: duel.seed, rival };
}

/** An open challenge someone could take now, with what the board and the duel of the day need of it. */
export interface WaitingChallenge {
  id: string;
  code: string;
  games: string;
  expires: number;
  lang: string | null;
  name_code: number;
}

/**
 * Open challenges waiting for someone, oldest first: the challenger has played, nobody has taken them, they have not
 * expired. With a player, never their own and never trials they have already seen.
 */
export async function waitingChallenges(env: Env, me: Dueler | null, now = Date.now(), limit = 200): Promise<WaitingChallenge[]> {
  const { results } = await env.DB.prepare(
    `SELECT d.id, d.code, d.games, d.expires, d.lang, a.name_code
       FROM duels d JOIN duel_players a ON a.duel_id = d.id AND a.role = 'a'
      WHERE d.kind = 'open' AND d.closed IS NULL AND d.expires > ?1 AND a.finished IS NOT NULL AND a.player_id != ?2
        AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b')
        AND d.seed NOT IN (SELECT seed FROM duel_ghosts WHERE owner = ?3)
      ORDER BY d.expires LIMIT ?4`,
  )
    .bind(now, me?.id ?? '', me ? await ghostOwner(env, me.id) : '', limit)
    .all<WaitingChallenge>();
  return results;
}

export const tooMany = () => json({ error: 'limit' }, 429, { 'Retry-After': '3600' });
export { fail, json };
