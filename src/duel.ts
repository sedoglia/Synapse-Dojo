/**
 * Duels (docs/basi-scientifiche.md §2, point 11): two people play the same trials at the same level, at different
 * times, and the result is revealed only when both have played. A duel is one game, a series three games (best of
 * three). Online, through a link that the challenger shares, or on the couch, one after the other on the same phone.
 *
 * Fairness: the trials come from a shared seed (`gameRandom` in dom.ts), the level is fixed for the whole game and
 * the number of trials is the daily check's (`Ctx` in duel mode). A duel never changes the training level, earns
 * the same XP whether won or lost, and has no public ranking of wins: only the two players see the numbers, and the
 * shared text has squares and the score of the series, never raw results.
 */
import { store, type DuelGuest } from './storage';
import { byId, EXERCISES, type Exercise, type ExerciseResult } from './exercises';
import type { Ctx } from './ctx';
import { t } from './i18n';
import { APP_NAME, SITE_URL } from './config';
import { BoardError, boardAvailable, humanToken, socialAvailable } from './board';
import { todayKey, shuffle } from './dom';
import { VERIFIED_GAMES, gameSeed, type Answer } from './trials';
import { ANSWER_MS, dailyDuelGame, suitsLevel, utcDay } from './duelMatch';
import { compareScores, tally } from './duelCompare';

export { gameSeed, VERIFIED_GAMES };

/**
 * Games for online duels and how each is won: see docs/scientific-foundations.md §2.11, discrete trials where
 * right answers count more than milliseconds, so the phone does not decide the winner, and whose content all comes
 * from the seed. METRIC in server/duels.ts must say the same.
 * - `trials`: right answers, then the median time of the right answers (one tap per answer);
 * - `solve`: right answers, then fewer mistakes, then the time the whole game took (answers made of several taps,
 *   where the time of one tap means nothing);
 * - `lock` (Crack the code): opened, then fewer attempts, then time.
 */
const METRIC: Record<string, Metric> = {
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
  anagrams: 'solve',
  fluency: 'trials',
  vault: 'trials',
  pairs: 'trials',
};
export const DUEL_GAMES = Object.keys(METRIC);
/** The Synapse Sudoku Dojo's challenges ride on the same duels (src/sudoku/online.ts), outside the list of games above. */
METRIC.sudoku = 'solve';

/**
 * The fast games of group A where the second player sees, trial by trial, where the first one was (a live ghost):
 * being watched helps simple, familiar tasks and hurts complex or new ones (Zajonc 1965; Bond & Titus 1983), so
 * never in memory or logic games, whose opponent is revealed only at the end. Same list in server/duels.ts.
 */
export const LIVE_GAMES = ['flanker', 'gonogo', 'clash', 'dots', 'math'];

/** The opponent seen live while playing: their nickname and right (1) or wrong (0) answer at each trial. */
export interface Rival {
  name: string;
  marks: number[];
}

/** Group B: the words come from the player's language, so these are played only between people with the same one. */
export const LANG_GAMES = ['anagrams', 'fluency', 'vault', 'pairs'];

/** Never in a duel: Speed reading needs the voice, Story memory is long and verbal. */
const EXCLUDED = ['reading', 'stories'];

/** Games for the couch: same phone, so the device's timing is the same for both, and every game but the excluded. */
export const couchGames = (): Exercise[] => EXERCISES.filter((e) => !EXCLUDED.includes(e.id));
export const onlineGames = (): Exercise[] => DUEL_GAMES.map((id) => byId(id)).filter((e): e is Exercise => !!e);

/** Answers faster than this are anticipations, not reactions: they don't count as right in a duel. */
const ANTICIPATION_MS = 150;

/** Time to answer a duel, from the moment the challenger has played. */
export const DUEL_HOURS = 24;

export type Metric = 'trials' | 'solve' | 'lock' | 'score';

/**
 * One player's result in one game of a duel.
 * - `trials`: `ok` right answers out of `n`, then `ms` = median time of the right answers;
 * - `solve`: `ok` right answers out of `n` answers given, then fewer mistakes, then `ms` = time the game took;
 * - `lock` (Crack the code): `ok` = 1 if the lock opened, `n` attempts used out of `of`, then `ms` = time taken;
 * - `score` (the other games, on the couch only): `ok` = the game's score out of 100, then `ms` = time taken.
 * `marks` is every answer in order (1 right, 0 wrong), for the trial-by-trial reveal.
 */
export interface DuelScore {
  m: Metric;
  ok: number;
  n: number;
  of?: number;
  ms: number;
  marks: number[];
  /**
   * Sent to the server for the games it checks (VERIFIED_GAMES): every answer and its time in ms, or for Crack the
   * code every code tried. The server rebuilds the trials from the seed, recomputes the result from these and keeps
   * only the result (with `v: 1`), never the answers themselves.
   */
  ans?: Answer[];
  rts?: number[];
  /** Recomputed by the server from the answers, not taken from the phone. */
  v?: 1;
}

export const metricOf = (id: string): Metric => METRIC[id] ?? 'score';

/** The rule shown before playing: who wins. */
export const ruleText = (id: string) => t(`duel.rule.${metricOf(id)}`);

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

/** A game's duel result, from the context it ran in. `ms` is how long the game took. */
export function duelScore(ex: Exercise, ctx: Ctx, res: ExerciseResult, ms: number): DuelScore {
  const score = rawScore(ex, ctx, res, ms);
  if (!VERIFIED_GAMES.includes(ex.id)) return score;
  // What the server needs to check the result itself: the answers (or the codes tried) and their times.
  if (score.m === 'lock') return { ...score, ans: res.attempts?.guesses ?? [] };
  return { ...score, ans: ctx.trials.map((tr) => tr.ans ?? null), rts: ctx.trials.map((tr) => tr.rt) };
}

function rawScore(ex: Exercise, ctx: Ctx, res: ExerciseResult, ms: number): DuelScore {
  const m = metricOf(ex.id);
  if (m === 'lock' && res.attempts) {
    const a = res.attempts;
    const marks = Array.from({ length: a.used }, (_, i) => (a.solved && i === a.used - 1 ? 1 : 0));
    return { m, ok: a.solved ? 1 : 0, n: a.used, of: a.max, ms: Math.round(a.secs * 1000), marks };
  }
  if (m === 'solve') {
    const marks: number[] = ctx.trials.map((tr) => (tr.ok ? 1 : 0));
    return { m, ok: marks.reduce((a, b) => a + b, 0), n: marks.length, ms: Math.round(ms), marks };
  }
  const counted = ctx.trials.map((tr) => tr.ok && !(tr.rt > 0 && tr.rt < ANTICIPATION_MS));
  const marks: number[] = counted.map((ok) => (ok ? 1 : 0));
  if (m === 'trials') {
    const rts = ctx.trials.filter((tr, i) => counted[i] && tr.rt > 0).map((tr) => tr.rt);
    return { m, ok: marks.reduce((a, b) => a + b, 0), n: marks.length, ms: median(rts), marks };
  }
  return { m: 'score', ok: Math.round(res.score), n: 100, ms: Math.round(ms), marks };
}

export { compareScores, tally };

/** 🟩 won, 🟥 lost, 🟨 draw. */
export const square = (v: number) => (v > 0 ? '🟩' : v < 0 ? '🟥' : '🟨');

export interface DuelGame {
  ex: string;
  level: number;
}


/** The challenger's level choices for a game: easier, their own training level, harder. */
export function levelChoices(ex: Exercise): [number, number, number] {
  const { min, max, start } = ex.levels ?? { min: 1, max: 1, start: 1 };
  const own = Math.round(Math.min(max, Math.max(min, store.level(ex.id, start))));
  return [Math.max(min, own - 1), own, Math.min(max, own + 1)];
}

/** Three games from three different areas, for a series ("surprise me"). */
export function seriesGames(pool: Exercise[]): Exercise[] {
  const out: Exercise[] = [];
  for (const ex of shuffle(pool)) {
    if (!out.some((e) => e.domain === ex.domain)) out.push(ex);
    if (out.length === 3) break;
  }
  return out;
}

// ---- XP ----

/** Duel XP counts once per game a day, as an exercise does: playing ten rematches is not worth ten times more. */
export function duelXpDue(id: string): boolean {
  const today = todayKey();
  const x = store.data.duelXp?.date === today ? store.data.duelXp : { date: today, ids: [] };
  if (x.ids.includes(id)) return false;
  store.data.duelXp = { date: today, ids: [...x.ids, id] };
  store.save();
  return true;
}

// ---- Sharing ----

/** The address that opens a duel: /d/<code> on the public site, `?duel=` on a test server. */
export function duelLink(code: string): string {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return local ? `${location.origin}/?duel=${code}` : `${SITE_URL}/d/${code}`;
}

const gameLine = (games: DuelGame[], per?: number[]) =>
  games
    .map((g, i) => {
      const ex = byId(g.ex);
      return `${ex?.icon ?? '🧩'} ${ex ? t(ex.name) : g.ex}${per ? ` ${square(per[i])}` : ''}`;
    })
    .join('  ');

/** The invitation the challenger sends: the games and the link, nothing about the result to beat. */
export function inviteText(kind: DuelKind, games: DuelGame[], code: string): string {
  return `⚔️ ${APP_NAME} · ${t(`duel.kind.${kind}`)}\n${gameLine(games)}\n${t('duel.shareInvite', { h: DUEL_HOURS })}\n${duelLink(code)}`;
}

/** A finished duel: squares and the score of the series, never the raw numbers. */
export function resultText(kind: DuelKind, games: DuelGame[], per: number[], mine: number, theirs: number): string {
  const line = mine > theirs ? t('duel.shareWon', { s: `${mine}-${theirs}` }) : mine < theirs ? t('duel.shareLost', { s: `${mine}-${theirs}` }) : t('duel.shareDraw', { s: `${mine}-${theirs}` });
  return `⚔️ ${APP_NAME} · ${t(`duel.kind.${kind}`)}\n${gameLine(games, per)}\n${line}\n${SITE_URL}`;
}

/** Shares through the system sheet, or copies to the clipboard. Returns true if the text was copied. */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Sharing refused (not allowed here, nothing to share with): try the clipboard.
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed'; // neither sharing nor the clipboard (some WebViews): the caller shows the text to copy by hand
  }
}

// ---- Server ----

/** Online duels need the server, and are not offered to a minor in the Android app (the couch stays). */
export const onlineDuelsAvailable = socialAvailable;
export { boardAvailable };

export type DuelStatus = 'open' | 'waiting' | 'done' | 'expired';

export type DuelKind = 'duel' | 'series' | 'open' | 'team';

/** One person in a team match: nickname, whether they have played, and their result once one may see it. */
export interface TeamMember {
  name: number;
  done: boolean;
  me?: boolean;
  results?: DuelScore[];
}

export interface DuelInfo {
  code: string;
  kind: DuelKind;
  games: DuelGame[];
  status: DuelStatus;
  /** When the second player's time runs out (ms). */
  expires: number;
  /** Nicknames (leaderboard name codes) of the challenger and, once someone answered, of the other player. */
  a: number;
  b: number | null;
  /** This device's side, if it plays in this duel. */
  role: 'a' | 'b' | null;
  /** The other side is a ghost: an open challenge nobody took in time, answered by someone's real earlier play. */
  ghost?: boolean;
  /** The language of the word games, if the duel has any: only people with that language can take it. */
  lang?: string | null;
  /** For the challenger: the other player had never played before opening the link («Bridge»). */
  bNew?: boolean;
  /** A direct rematch from a rivalry (no link), for the player whose nickname code is `to`. */
  direct?: boolean;
  to?: number | null;
  /** For the challenger: someone has opened the link; a ghost is ready to answer an open challenge nobody takes. */
  opened?: boolean;
  ghostReady?: boolean;
  /** Results: always one's own, the other's only once both have played. */
  results: { a?: DuelScore[]; b?: DuelScore[] };
  /** Team matches: people per team, the group it was posted in (a group challenge), and who sits on each team. */
  seats?: number;
  group?: string | null;
  teams?: { a: TeamMember[]; b: TeamMember[] };
}

const API = 'api/duels';

/** The identity this device duels with: its leaderboard membership if any, otherwise its duel guest id. */
const identity = (): { id: string; secret: string; nameCode: number } | null => store.data.board ?? store.data.duelGuest;

async function call(method: string, path: string, body?: unknown, anonymous = false): Promise<Response> {
  const me = anonymous ? null : identity();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (me) headers.Authorization = `Bearer ${me.id}.${me.secret}`;
  try {
    return await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new BoardError('offline');
  }
}

/** The Synapse Sudoku Dojo's own API (functions/api/sudoku), with the same identity as the duels. */
export async function sudokuCall(method: string, path: string, body?: unknown): Promise<Response> {
  const me = identity();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (me) headers.Authorization = `Bearer ${me.id}.${me.secret}`;
  try {
    const res = await fetch(`api/sudoku${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    forgetGuest(res);
    return res;
  } catch {
    throw new BoardError('offline');
  }
}

/** The open Sudoku challenges waiting for someone (the same board as the other games, which leaves them out). */
export async function sudokuOpen(): Promise<OpenChallenge[]> {
  if (!openAvailable()) return [];
  const list = await boardList();
  const mine = new Set(store.data.duels.map((d) => d.code));
  return list.filter((c) => c.games[0]?.ex === 'sudoku' && !mine.has(c.code) && c.expires > Date.now());
}

export async function failure(res: Response): Promise<BoardError> {
  if (res.status === 401) return new BoardError('unknown_identity');
  const code = ((await res.json().catch(() => ({}))) as { error?: string }).error;
  if (res.status === 403 && code === 'human_check') return new BoardError('human_check');
  if (res.status === 404) return new BoardError('not_found');
  if (
    code === 'taken' ||
    code === 'expired' ||
    code === 'finished' ||
    code === 'not_player' ||
    code === 'open_limit' ||
    code === 'group_limit' ||
    code === 'daily_done' ||
    code === 'rematch_pending' ||
    code === 'rematch_incoming' ||
    code === 'rematch_limit'
  )
    return new BoardError(code);
  if (code === 'full') return new BoardError('team_full');
  return new BoardError('server');
}

/**
 * Makes sure this device can duel: a leaderboard member already can; anyone else gets a duel guest id, after
 * Turnstile's check (shown in `box`) the first time only. Never joins the leaderboard.
 */
export async function ensureIdentity(box: HTMLElement): Promise<void> {
  if (identity()) return;
  const token = await humanToken(box);
  const res = await call('POST', '/guest', { turnstile: token });
  if (!res.ok) throw await failure(res);
  const g = (await res.json()) as DuelGuest;
  store.data.duelGuest = { id: g.id, secret: g.secret, nameCode: g.nameCode };
  store.save();
}

/**
 * Runs a duel action with an identity: if the server no longer knew the one this device had (forgotten by the
 * call), a new guest is made, with the human check in `box`, and the action is tried once more.
 */
export async function asDueler<T>(box: HTMLElement, action: () => Promise<T>): Promise<T> {
  // A device away for months may hold two forgotten identities (a leaderboard member and a duel guest): each refusal
  // forgets one, so up to three tries reach a fresh guest.
  for (let tries = 1; ; tries++) {
    await ensureIdentity(box);
    try {
      return await action();
    } catch (e) {
      if (!(e instanceof BoardError && e.code === 'unknown_identity') || tries >= 3) throw e;
    }
  }
}

/**
 * If the server no longer knows this device's identity (a leaderboard member or a duel guest deleted after a long
 * pause), forget it, as the leaderboard does: the next duel makes a new guest.
 */
function forgetGuest(res: Response) {
  if (res.status !== 401) return;
  if (store.data.board) store.data.board = null;
  else if (store.data.duelGuest) store.data.duelGuest = null;
  else return;
  // The roll of belts goes by identity: the next one tells its belts again (sendBelts).
  if (store.data.sudoku) store.data.sudoku.beltsSent = 0;
  store.save();
}

function remember(code: string, role: 'a' | 'b', open = false, daily: string | null = null) {
  if (store.data.duels.some((d) => d.code === code)) return;
  const until = open && role === 'a' ? { until: Date.now() + ANSWER_MS } : {};
  store.data.duels = [{ code, role, seen: false, added: todayKey(), ...(open ? { open } : {}), ...(daily ? { daily } : {}), ...until }, ...store.data.duels].slice(0, 50);
  boardCache = null;
  store.save();
}

/** Hides a finished challenge from this device's list (the server keeps it until its usual deletion). */
export function hideDuel(code: string) {
  const d = store.data.duels.find((x) => x.code === code);
  if (!d || d.hidden) return;
  d.hidden = true;
  store.save();
}

export function markSeen(code: string) {
  const d = store.data.duels.find((x) => x.code === code);
  if (!d || d.seen) return;
  d.seen = true;
  store.save();
}

/** The language the word games of a duel are played in: the app's. */
export const duelLang = () => store.data.settings.lang;

/**
 * The challenger starts a duel: the server draws the seed and starts the challenger's clock. For an open challenge
 * the seed may be a ghost's, so that someone's real play on the same trials can answer it if nobody takes it.
 */
/**
 * `rematch`: started from a result's Rematch button, for the server's anonymous count of rematches. `rival`: a direct
 * rematch from a private rivalry, for that nickname code only, on the game the server picked (rematchGame).
 */
export async function createDuel(
  kind: DuelKind,
  games: DuelGame[],
  team?: TeamSetup,
  rematch = false,
  rival?: number,
): Promise<{ code: string; seed: string }> {
  const res = await call('POST', '', {
    kind,
    games,
    lang: duelLang(),
    ...(team ? { seats: team.seats, ...(team.group ? { group: team.group } : {}) } : {}),
    ...(rematch ? { rematch: true } : {}),
    ...(rival !== undefined ? { rival } : {}),
  });
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  const r = (await res.json()) as { code: string; seed: string };
  remember(r.code, 'a', kind === 'open');
  return r;
}

// ---- Private rivalries ----

/**
 * The running score with someone this player has finished at least two duels with, over their last 10 duels: seen
 * only by the two of them, never in a ranking, never shared, and no prize depends on it (server/duelPoints.ts).
 */
export interface Rivalry {
  /** The other player's nickname code. */
  name: number;
  mine: number;
  theirs: number;
  draws: number;
  /** Duels decided by one right answer or less. */
  close: number;
  /** Duels counted, at most 10. */
  n: number;
  last: number;
  /** A direct rematch from this player is already waiting for the other one. */
  pending?: boolean;
  /** The code of a direct rematch the other one has played for this player: answer it, never send one back. */
  incoming?: string | null;
}

/** Rivalries shown in the Challenges tab. */
export const RIVALS_SHOWN = 5;

/** Whether this player sees their rivalries: online duels and the setting on. */
export const rivalsShown = () => onlineDuelsAvailable() && store.data.settings.rivals !== false;

/** This player's rivalries, the most recent first; none without an identity or with the setting off. */
export async function fetchRivals(): Promise<Rivalry[]> {
  if (!rivalsShown() || !identity()) return [];
  const res = await call('GET', '/rivals');
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  return ((await res.json()) as { rivals: Rivalry[] }).rivals;
}

// ---- Direct rematches ----
// From a private rivalry, with no link (server/rematch.ts): the server picks the game on neutral ground, the rematch is
// delivered to that one person when they open the app (never a notification) and expires unanswered like any duel.

/** The game of a direct rematch with a rival: chosen by the server, never by the players. */
export async function rematchGame(rival: number): Promise<string> {
  const res = await call('GET', `/rematch?rival=${rival}`);
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  return ((await res.json()) as { ex: string }).ex;
}

/** A direct rematch waiting for this player. */
export interface IncomingRematch {
  code: string;
  games: DuelGame[];
  expires: number;
  /** The challenger's nickname code. */
  a: number;
}

/** Direct rematches waiting for this player, not yet started here; none with the rivalries switched off. */
export async function incomingRematches(): Promise<IncomingRematch[]> {
  if (!rivalsShown() || !identity()) return [];
  const res = await call('GET', '/rematches');
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  const list = ((await res.json()) as { rematches: IncomingRematch[] }).rematches;
  return list.filter((r) => !store.data.duels.some((d) => d.code === r.code));
}

/** Mutes the rivalry with someone: it disappears here and their rematches no longer arrive. They are never told. */
export async function muteRival(rival: number): Promise<void> {
  const res = await call('POST', '/rivals', { rival, mute: true });
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
}

// ---- Open challenges ----

/** Open challenges one may start a day (the server counts the last 24 hours). */
export const OPEN_WAITING = 5;
/**
 * Open challenges, the board and the duel of the day: for everyone who duels online, leaderboard members and guests
 * alike (not a minor in the Android app).
 */
export const openAvailable = () => onlineDuelsAvailable();
/**
 * Open challenges this player may still post: up to 5 waiting at once, and one is free again as soon as someone takes
 * one (or it expires). Counted like the server (openWaiting in server/duels.ts), from what the list last said.
 */
export const openLeft = (now = Date.now()) =>
  Math.max(0, OPEN_WAITING - store.data.duels.filter((d) => d.open && d.role === 'a' && (d.until ?? 0) > now).length);

/** This player's training level in a game: what an open challenge is posted at and matched on. */
export const ownLevel = (ex: Exercise) => levelChoices(ex)[1];

/** Whether this player has ever played a game (trained, practised or reached a level in it). */
export const knowsGame = (ex: Exercise) =>
  store.hasLevel(ex.id) || store.data.practiced.includes(ex.id) || store.data.runs.some((r) => r.ex === ex.id);

export interface OpenChallenge {
  code: string;
  games: DuelGame[];
  expires: number;
  /** The challenger's nickname code. */
  a: number;
  lang?: string | null;
}

/** How many open challenges the board shows at once. */
export const BOARD_SIZE = 3;
/** The board is asked again after this long: the Home and the Challenges tab share one answer meanwhile. */
const BOARD_CACHE_MS = 3 * 60_000;
let boardCache: { at: number; lang: string; list: OpenChallenge[] } | null = null;

/** Every open challenge waiting, Sudoku included, as the server last said (functions/api/duels/open.ts). */
async function boardList(): Promise<OpenChallenge[]> {
  const lang = duelLang();
  if (boardCache && boardCache.lang === lang && Date.now() - boardCache.at < BOARD_CACHE_MS) return boardCache.list;
  const res = await call('GET', `/open?lang=${encodeURIComponent(lang)}`);
  if (!res.ok) throw await failure(res);
  const list = ((await res.json()) as { open: OpenChallenge[] }).open;
  boardCache = { at: Date.now(), lang, list };
  return list;
}

/**
 * The challenge board: up to 3 open challenges suited to this player, oldest first. The server sends the challenges
 * waiting for someone and learns nothing about the player; the app keeps those within one level of its own training
 * level in that game (two after 8 hours of waiting, src/duelMatch.ts), any game, played or not, and the word games
 * only in its language. `limit` is for the Home's card, which skips the challenges set aside with «Not now».
 */
export async function openBoard(limit = BOARD_SIZE): Promise<OpenChallenge[]> {
  if (!openAvailable()) return [];
  const lang = duelLang();
  const list = await boardList();
  const mine = new Set(store.data.duels.map((d) => d.code));
  const now = Date.now();
  return list
    .filter((c) => {
      const g = c.games[0];
      const ex = g && byId(g.ex);
      if (!ex || mine.has(c.code) || c.expires <= now || !DUEL_GAMES.includes(ex.id)) return false;
      if (LANG_GAMES.includes(ex.id) && c.lang !== lang) return false;
      return suitsLevel(g.level, ownLevel(ex), c.expires, now);
    })
    .slice(0, limit);
}

/**
 * The games that have a ghost ready at this player's level: an open challenge in one of them is always answered, by
 * someone's real play on the same trials if nobody takes it in time.
 */
export async function ghostGames(): Promise<Set<string>> {
  const games = onlineGames()
    .map((ex) => `${ex.id}.${ownLevel(ex)}`)
    .join(',');
  const res = await call('GET', `/ghosts?lang=${encodeURIComponent(duelLang())}&games=${games}`);
  if (!res.ok) throw await failure(res);
  return new Set(((await res.json()) as { games: string[] }).games);
}

// ---- The duel of the day ----

/** Today's game of the duel of the day, the same for everyone (it changes at midnight UTC). */
export const dailyDuelEx = (): Exercise | undefined => byId(dailyDuelGame(utcDay()));
/** This device has played today's duel of the day. */
export const dailyDuelDone = () => store.data.duels.some((d) => d.daily === utcDay());

/** A challenge's title: «Duel of the day» for the one played from that card (the server only knows it as open), else its kind. */
export const duelTitle = (kind: DuelKind, code?: string): string =>
  code && store.data.duels.some((d) => d.code === code && d.daily) ? t('duel.daily') : t(`duel.kind.${kind}`);

export interface DailyMatch {
  /** `b`: someone of this level was waiting, and this player answers them; `a`: this player plays first and waits. */
  role: 'a' | 'b';
  code: string;
  seed: string;
  games: DuelGame[];
  /** The challenger's nickname code, when answering. */
  a?: number;
  rival: (number[] | null)[];
}

/** Finds an opponent for the duel of the day, or posts this player's challenge on its game (functions/api/duels/daily.ts). */
export async function joinDaily(): Promise<DailyMatch> {
  const ex = dailyDuelEx();
  if (!ex) throw new BoardError('server');
  const res = await call('POST', '/daily', { level: ownLevel(ex), lang: duelLang(), fresh: store.fresh });
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  const body = (await res.json()) as DailyMatch;
  const rival = Array.isArray(body.rival) ? body.rival.map((m) => (Array.isArray(m) && m.every((x) => x === 0 || x === 1) ? (m as number[]) : null)) : [];
  remember(body.code, body.role, true, utcDay());
  return { ...body, rival };
}

/** What a link shows before accepting: who challenges, which games, until when. */
export async function previewDuel(code: string): Promise<DuelInfo> {
  // A minor in the Android app only learns which game it is, to play it alone: no identity goes with the request.
  const res = await call('GET', `/${encodeURIComponent(code)}`, undefined, !onlineDuelsAvailable());
  if (!res.ok) throw await failure(res);
  return (await res.json()) as DuelInfo;
}

/**
 * The second player accepts: the seed is revealed only now, and their clock starts. In a team match, `team` is the
 * team whose first free seat this player takes.
 */
/** Challenges opened from the Home's card in this session: accepting one says so, for the anonymous daily counts. */
export const fromHome = new Set<string>();

export async function startDuel(code: string, team?: 'a' | 'b'): Promise<{ seed: string; rival: (number[] | null)[] }> {
  // Someone who had never played: the challenger's link brought them here («Bridge»). Only this yes/no is sent, and
  // whether the challenge was opened from the Home's card (counted, never stored with the duel).
  const res = await call('POST', `/${encodeURIComponent(code)}/start`, {
    lang: duelLang(),
    fresh: store.fresh,
    ...(team ? { team } : {}),
    ...(fromHome.has(code) ? { home: true } : {}),
  });
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  remember(code, team ?? 'b');
  const body = (await res.json()) as { seed: string; rival?: unknown };
  const rival = Array.isArray(body.rival) ? body.rival.map((m) => (Array.isArray(m) && m.every((x) => x === 0 || x === 1) ? (m as number[]) : null)) : [];
  return { seed: body.seed, rival };
}

/** Puts this player's link challenge, not yet taken, on the board (functions/api/duels/[code]/post.ts). */
export async function postDuel(code: string): Promise<DuelInfo> {
  const res = await call('POST', `/${encodeURIComponent(code)}/post`, {});
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  const info = (await res.json()) as DuelInfo;
  const entry = store.data.duels.find((d) => d.code === code);
  if (entry) {
    entry.open = true;
    entry.until = info.expires;
    store.save();
  }
  return info;
}

/** Sends this player's results (once). Returns the duel as it now stands. */
export async function finishDuel(code: string, results: DuelScore[]): Promise<DuelInfo> {
  let res = await call('POST', `/${encodeURIComponent(code)}/finish`, { results });
  if (!res.ok) {
    const e = await failure(res);
    if (e.code !== 'finished') throw e;
    // Received already, but the answer was lost on the way: the duel is read as it stands.
    res = await call('GET', `/${encodeURIComponent(code)}`);
    if (!res.ok) throw await failure(res);
  }
  const info = (await res.json()) as DuelInfo;
  noteDuels([info]);
  return info;
}

/**
 * Counts finished duels once each for the social achievements: a first duel, the same person met again (a rematch
 * accepted), three different people, and someone who started playing thanks to one's link. Never the wins.
 */
/**
 * Frees the place of an open challenge as soon as someone takes it or it is over (openLeft). A challenge posted before
 * 0.37 has no `until` yet: the list gives it one, so it is counted while it waits.
 */
function noteWaiting(list: DuelInfo[], now = Date.now()) {
  let changed = false;
  for (const info of list) {
    const entry = store.data.duels.find((d) => d.code === info.code);
    if (!entry?.open || entry.role !== 'a' || entry.until === 0) continue;
    const until = info.status === 'waiting' && info.b === null && info.expires > now ? info.expires : 0;
    if (until !== entry.until) (entry.until = until), (changed = true);
  }
  if (changed) store.save();
}

function noteDuels(list: DuelInfo[]) {
  let changed = false;
  for (const info of list) {
    const entry = store.data.duels.find((d) => d.code === info.code);
    if (!entry || entry.counted || info.status !== 'done') continue;
    entry.counted = changed = true;
    store.data.counters.duels = (store.data.counters.duels ?? 0) + 1;
    if (info.teams) {
      // A team match: everyone met counts (team-mates and the other team), as people met, never as wins.
      store.data.counters.teamMatches = (store.data.counters.teamMatches ?? 0) + 1;
      const others = [...info.teams.a, ...info.teams.b].filter((m) => !m.me).map((m) => m.name);
      if (others.some((n) => store.data.duelRivals.includes(n))) store.data.counters.duelRematches = (store.data.counters.duelRematches ?? 0) + 1;
      store.data.duelRivals = [...store.data.duelRivals, ...others.filter((n) => !store.data.duelRivals.includes(n))].slice(-50);
      if (info.bNew) store.data.counters.duelBridges = (store.data.counters.duelBridges ?? 0) + 1;
      continue;
    }
    const rival = entry.role === 'a' ? info.b : info.a;
    if (!info.ghost && rival !== null) {
      if (store.data.duelRivals.includes(rival)) store.data.counters.duelRematches = (store.data.counters.duelRematches ?? 0) + 1;
      else store.data.duelRivals = [...store.data.duelRivals, rival].slice(-50);
    }
    if (entry.role === 'a' && info.bNew) store.data.counters.duelBridges = (store.data.counters.duelBridges ?? 0) + 1;
  }
  if (changed) store.save();
}

/** This device's duels, as the server has them; duels the server has deleted are forgotten here too. */
export async function myDuels(): Promise<DuelInfo[]> {
  if (!identity() || !store.data.duels.length) return [];
  const asked = store.data.duels.map((d) => d.code);
  const res = await call('GET', `/mine?codes=${asked.join(',')}`);
  forgetGuest(res);
  if (!res.ok) throw await failure(res);
  const list = ((await res.json()) as { duels: DuelInfo[] }).duels;
  noteDuels(list);
  noteWaiting(list);
  const known = new Set(list.map((d) => d.code));
  const before = store.data.duels.length;
  // One made or accepted while the answer was on its way was not asked about: it stays.
  store.data.duels = store.data.duels.filter((d) => known.has(d.code) || !asked.includes(d.code));
  if (store.data.duels.length !== before) store.save();
  return list;
}

/**
 * Results waiting to be revealed on this device (the challenger's side, once the other has played): those of the
 * brain games, or with `sudoku` those of the Dojo's challenges, which have a list of their own.
 */
export const unseenCount = (list: DuelInfo[], sudoku = false) =>
  list.filter((d) => d.status === 'done' && (d.games[0]?.ex === 'sudoku') === sudoku && store.data.duels.some((x) => x.code === d.code && !x.seen)).length;

/** "Delete all data": the server forgets this guest and its duels. */
export async function deleteDuelGuest(): Promise<void> {
  if (!store.data.duelGuest) return;
  await call('DELETE', '/guest').catch(() => {});
}

/** A duel link (?duel=CODE) opened this visit, removed from the address so it isn't shared again by accident. */
export function takeDuelFromUrl(): string | null {
  const url = new URL(location.href);
  const raw = url.searchParams.get('duel');
  if (raw === null) return null;
  url.searchParams.delete('duel');
  history.replaceState(history.state, '', url.toString());
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === 8 ? code : null;
}

// ---- Teams and group challenges ----

/** A team match: people per team (1 to 5) and, for a group challenge, the private group it is posted in. */
export interface TeamSetup {
  seats: number;
  group?: string;
  /** Where to go once the challenger has played: the Challenges tab, or the group's page. Never sent. */
  home?: () => void;
}

/** Team sizes offered: 2 against 2 up to 5 against 5 by link; in a group also 1 against 1. */
export const MAX_SEATS = 5;

/**
 * A team's result in a game: the members' results added up (right answers, answers, attempts, time), so the usual
 * rule decides between two teams (compareScores). In the games of trials the time is the average of the members'
 * median times, not their sum. An empty or unplayed seat adds nothing: the team plays for its absent members too.
 */
export function teamScore(members: TeamMember[], game: DuelGame, i = 0): DuelScore {
  const m = metricOf(game.ex);
  const played = members.map((x) => x.results?.[i]).filter((s): s is DuelScore => !!s);
  const sum = (f: (s: DuelScore) => number) => played.reduce((a, s) => a + f(s), 0);
  const timed = played.filter((s) => s.ok > 0 && s.ms > 0);
  const ms = m === 'trials' ? (timed.length ? Math.round(timed.reduce((a, s) => a + s.ms, 0) / timed.length) : 0) : sum((s) => s.ms);
  return {
    m,
    ok: sum((s) => s.ok),
    n: sum((s) => s.n),
    ...(m === 'lock' ? { of: sum((s) => s.of ?? 0) } : {}),
    ms,
    marks: played.flatMap((s) => s.marks),
  };
}

/** The colour of each team: 🔵 the challenger's, 🟠 the other. */
export const TEAM_ICON = { a: '🔵', b: '🟠' } as const;

/** The invitation of a team match: the game, the teams to choose from and the link. */
export function teamInviteText(seats: number, games: DuelGame[], code: string): string {
  return `⚔️ ${APP_NAME} · ${t('duel.teamVs', { n: seats })}\n${gameLine(games)}\n${t('duel.teamShareInvite', { h: DUEL_HOURS })}\n${duelLink(code)}`;
}

/** A finished team match: the game, its square and how the team did, never the numbers. */
export function teamResultText(seats: number, games: DuelGame[], v: number): string {
  const line = v > 0 ? t('duel.teamShareWon') : v < 0 ? t('duel.teamShareLost') : t('duel.teamShareDraw');
  return `⚔️ ${APP_NAME} · ${t('duel.teamVs', { n: seats })}\n${gameLine(games, [v])}\n${line}\n${SITE_URL}`;
}

/** The challenges of a private group of the leaderboard, as this member sees them (leaderboard identity only). */
export async function groupChallenges(group: string): Promise<DuelInfo[]> {
  const acc = store.data.board;
  if (!acc) return [];
  let res: Response;
  try {
    res = await fetch(`api/groups/${encodeURIComponent(group)}/challenges`, { headers: { Authorization: `Bearer ${acc.id}.${acc.secret}` } });
  } catch {
    throw new BoardError('offline');
  }
  if (!res.ok) throw await failure(res);
  const list = ((await res.json()) as { challenges: DuelInfo[] }).challenges;
  noteDuels(list);
  return list;
}
