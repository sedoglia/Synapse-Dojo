import { appRoot } from './config';
import { h, todayKey, clamp } from './dom';
import { store, type BoardAccount } from './storage';
import { levelScore, DETRAIN_DAYS } from './adaptive';
import { EXERCISES, type Exercise } from './exercises';
import { t, nicknames } from './i18n';
import { isMinor } from './ageSignal';
import { activeStep, communityDue, returnStep, weekOf, type ActiveMark, type ReturnMark } from './community';
import { ownLook } from './look';
import { inApp } from './nav';

/**
 * Opt-in weekly leaderboard (API in functions/api/). It ranks showing up and getting better, not raw ability:
 * consistency (training days and how much was trained on each), change of level since the start of the week,
 * and the week's best level per exercise; for everyone or within private groups of friends.
 * Only this week's summary is ever sent; the training history stays on the device.
 */

export const AGE_BANDS = ['u30', '30-49', '50-64', '65-74', '75+'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export type Metric = 'days' | 'improvement' | 'best' | 'duels' | 'arena';

export interface BoardRow {
  /** Shared by equal values ("two players at #3"). */
  rank: number;
  /** Place in the list, ties broken by who got there first. */
  pos: number;
  nameCode: number;
  ageBand: AgeBand | null;
  value: number;
  /** Consistency only: training days and point-earning activities behind the points. */
  days?: number;
  activities?: number;
  me?: true;
}

export interface BoardResult {
  week: string;
  total: number;
  top: BoardRow[];
  me: BoardRow | null;
  above: BoardRow[];
  below: BoardRow[];
}

export interface BoardQuery {
  metric: Metric;
  /** Exercise id; omitted for the overall board. Required for `best`. */
  ex?: string;
  band?: AgeBand;
  /** Group id: only its members. */
  group?: string;
}

type ErrorCode =
  | 'offline'
  | 'human_check'
  | 'server'
  | 'not_member'
  | 'not_found'
  | 'limit'
  | 'full'
  | 'bad_name'
  | 'banned'
  // Duels: someone else accepted first, too late, three open challenges already today.
  | 'taken'
  | 'expired'
  // Duels: the result was already received; this identity is not one of the duel's players.
  | 'finished'
  | 'not_player'
  | 'open_limit'
  // The duel of the day: already played today.
  | 'daily_done'
  // Team matches: the chosen team has no free seat; the group has had its challenges for today.
  | 'team_full'
  | 'group_limit'
  // Direct rematches: one already waiting for that person; REMATCH_WAITING waiting in all.
  | 'rematch_pending'
  | 'rematch_incoming'
  | 'rematch_limit'
  // Duels: the server no longer knows this device's identity (a member or guest deleted after a long pause).
  | 'unknown_identity';

/** `offline`: no connection; `human_check`: Turnstile failed; group errors; `server`: anything else. */
export class BoardError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

/** The generated nickname for a server name code, in the current language ("Swift Otter 42"). */
export function nickname(code: number): string {
  const { adjectives, animals } = nicknames();
  const a = adjectives.length;
  const n = animals.length;
  return t('board.nick', { adj: adjectives[code % a], animal: animals[Math.floor(code / a) % n], n: Math.floor(code / (a * n)) % 100 });
}

/** A message for a failed leaderboard action. */
export function boardErrorText(e: unknown): string {
  const code = e instanceof BoardError ? e.code : 'server';
  if (code === 'offline' || code === 'human_check' || code === 'server') return t(`board.err.${code}`);
  if (code === 'unknown_identity' || code === 'finished') return t('board.err.server');
  if (code === 'not_player') return t('duel.gone');
  if (code === 'taken') return t('duel.taken');
  if (code === 'expired') return t('duel.expiredLink');
  if (code === 'open_limit') return t('duel.openNone');
  if (code === 'daily_done') return t('duel.dailyDone');
  if (code === 'team_full') return t('duel.teamFull');
  if (code === 'group_limit') return t('duel.groupLimit');
  if (code === 'rematch_pending') return t('duel.rematchPending');
  if (code === 'rematch_incoming') return t('duel.rematchIncoming');
  if (code === 'rematch_limit') return t('duel.rematchLimit');
  return t(`groups.err.${code}`);
}

const API = 'api/';
/** The server accepts one upload every 30 s per player. */
const GAP = 31_000;
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();

/** The leaderboard needs the Cloudflare API, so it's off when the game is opened from a file. */
export const boardAvailable = () => location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);

/** The leaderboard and its groups, where players meet others: not offered to a minor in the Android app. */
export const socialAvailable = () => boardAvailable() && !isMinor();

async function call(method: string, path: string, body?: unknown, acc: { id: string; secret: string } | null = store.data.board): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (acc) headers.Authorization = `Bearer ${acc.id}.${acc.secret}`;
  try {
    return await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new BoardError('offline');
  }
}

/** The server forgets players after 30 idle days: then this device is simply off the board again. */
function forget(acc: BoardAccount) {
  if (store.data.board !== acc) return;
  store.data.board = null;
  if (store.data.sudoku) store.data.sudoku.beltsSent = 0;
  store.save();
}

// ---- This week's summary ----

const round1 = (v: number) => Math.round(clamp(v, -100, 100) * 10) / 10;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Whole days from one date key to another (the game measures breaks the same way). */
const daysBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000;

/** Monday of the current week, as a local date key. */
function weekStart(d = new Date()): string {
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return todayKey(monday);
}

/** ISO week of the local date ("2026-W45"): the board shown is the week the player is living in, not the server's. */
export function localWeek(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7)); // Thursday of the same week
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

interface ExerciseSummary {
  ex: string;
  improvement: number;
  best: number;
  /** False when the exercise is new this week, so there is no earlier level to improve on. */
  baseline: boolean;
}

/**
 * Improvement on the 0–100 scale used everywhere else. Exercises with levels: from the level reached before this
 * week, or from the starting level for an exercise first played this week (so the first session counts too).
 * After a break of more than DETRAIN_DAYS the game restarts one level lower, and so does the baseline: coming back
 * must never start with a loss.
 * The one exercise without levels: median of the last three scores this week against the three before it, which
 * a single lucky or unlucky game can't swing.
 */
function exerciseSummary(ex: Exercise, from: string): ExerciseSummary | null {
  const runs = store.data.runs.filter((r) => r.ex === ex.id);
  const week = runs.filter((r) => r.date >= from);
  if (!week.length) return null;
  const points = store.data.history[ex.id] ?? [];
  const thisWeek = points.filter((p) => p.date >= from);
  if (ex.levels && thisWeek.length) {
    const { min, max, start } = ex.levels;
    const score = (level: number) => levelScore(level, min, max);
    const before = points.filter((p) => p.date < from);
    let base = before.length ? before[before.length - 1].level : start;
    const lastBefore = runs.filter((r) => r.date < from).pop()?.date;
    // The game compares the time of the session with the start of the last day played, so a gap of exactly
    // DETRAIN_DAYS calendar days already counts as a break (only a session just after midnight wouldn't).
    if (lastBefore && daysBetween(lastBefore, week[0].date) >= DETRAIN_DAYS) base = Math.max(min, base - 1);
    const now = thisWeek[thisWeek.length - 1].level;
    const best = Math.max(...thisWeek.map((p) => p.level));
    return { ex: ex.id, improvement: round1(score(now) - score(base)), best: Math.round(score(best)), baseline: before.length > 0 };
  }
  const scores = week.map((r) => clamp(r.score, 0, 100));
  const prior = runs.filter((r) => r.date < from).slice(-3).map((r) => clamp(r.score, 0, 100));
  const base = prior.length ? median(prior) : scores[0];
  return { ex: ex.id, improvement: round1(median(scores.slice(-3)) - base), best: Math.round(Math.max(...scores)), baseline: prior.length > 0 };
}

export function snapshot() {
  const from = weekStart();
  const today = todayKey();
  const summaries = EXERCISES.map((e) => exerciseSummary(e, from)).filter((e) => e !== null);
  // The overall improvement only averages exercises with an earlier level: trying a new exercise (as the daily plan
  // keeps suggesting) must neither pull the average down nor push it up with its first calibration.
  const known = summaries.filter((e) => e.baseline);
  return {
    today,
    // Exercises and Neuro checks finished today: consistency rewards training more, not only more days.
    todayCount: store.data.runs.filter((r) => r.date === today).length + store.data.checks.filter((c) => c.date === today).length,
    relaxed: store.data.settings.relaxed,
    improvement: known.length ? round1(mean(known.map((e) => e.improvement))) : 0,
    exercises: summaries.map(({ ex, improvement, best }) => ({ ex, improvement, best })),
  };
}

// ---- Sending results ----

let lastSent = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Bumped on every new result, so a reply to an older upload doesn't clear `pending`. */
let changes = 0;

function schedule() {
  if (timer || !store.data.board?.pending) return;
  timer = setTimeout(flush, Math.max(0, lastSent + GAP - Date.now()));
}

async function flush() {
  timer = null;
  const acc = store.data.board;
  if (!acc?.pending) return;
  const sent = changes;
  const week = snapshot();
  // Left over from a week already gone: this one has nothing yet, and an empty upload would enter it with no points.
  if (!week.todayCount && !week.exercises.length) {
    acc.pending = false;
    return store.save();
  }
  lastSent = Date.now();
  let res: Response;
  try {
    res = await call('POST', 'submit', week);
  } catch {
    return; // offline: retried when the connection is back or at the next start
  }
  if (res.status === 401) return forget(acc);
  if (res.status === 429) {
    // Too soon: again in a moment. The day's uploads used up: it stays pending until the next result or start.
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    return error === 'day_limit' ? undefined : schedule();
  }
  // A rejected snapshot won't get better by resending it, so it is dropped like a sent one.
  if (changes === sent && store.data.board === acc && (res.ok || res.status === 400)) {
    acc.pending = false;
    store.save();
  }
  schedule();
}

/** Call after every saved result. Uploads in the background; never blocks or fails the game. */
export function syncBoard() {
  pingCommunity();
  countReturn();
  countActive();
  const acc = store.data.board;
  if (!acc || isMinor()) return;
  changes++;
  if (!acc.pending) {
    acc.pending = true;
    store.save();
  }
  schedule();
}

/** At start-up: sends anything left over from an offline session. */
export function resumeBoardSync() {
  pingCommunity();
  countReturn();
  countActive();
  schedule();
  window.addEventListener('online', schedule);
}

// ---- Joining and leaving ----

interface Turnstile {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
}

let turnstile: Promise<Turnstile> | null = null;

/** Cloudflare's anti-bot check is loaded only when someone joins, never on a normal visit. */
function loadTurnstile(): Promise<Turnstile> {
  turnstile ??= new Promise<Turnstile>((resolve, reject) => {
    const script = h('script', { src: TURNSTILE });
    script.onload = () => {
      const ts = (window as { turnstile?: Turnstile }).turnstile;
      if (ts) resolve(ts);
      else reject(new BoardError('human_check'));
    };
    script.onerror = () => reject(new BoardError('offline'));
    document.head.append(script);
  }).catch((e: unknown) => {
    turnstile = null;
    throw e;
  });
  return turnstile;
}

/** Shows the Turnstile widget in `box` and waits for its token (none needed without a site key, in local tests). */
export async function humanToken(box: HTMLElement): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  const ts = await loadTurnstile();
  return new Promise<string>((resolve, reject) => {
    const id = ts.render(box, {
      sitekey: SITE_KEY,
      language: 'auto',
      callback: (token: string) => {
        ts.remove(id);
        resolve(token);
      },
      'error-callback': () => {
        ts.remove(id);
        reject(new BoardError('human_check'));
      },
    });
  });
}

/** Joins the leaderboard. `box` hosts the anti-bot check while it runs. */
export async function joinBoard(ageBand: AgeBand | null, box: HTMLElement): Promise<void> {
  if (store.data.board) return;
  const token = await humanToken(box);
  // A duel guest becomes the member (functions/api/join.ts): the duels in progress and the rivalries stay theirs.
  const guest = store.data.duelGuest;
  const res = await call('POST', 'join', { ageBand, turnstile: token }, guest);
  if (res.status === 403) throw new BoardError('human_check');
  if (!res.ok) throw new BoardError('server');
  const r = (await res.json()) as { id: string; secret?: string; nameCode: number; ageBand: string | null };
  const same = guest?.id === r.id;
  store.data.board = { id: r.id, secret: same ? guest.secret : r.secret!, nameCode: r.nameCode, ageBand: r.ageBand, pending: false };
  if (same) store.data.duelGuest = null;
  // The roll of belts goes by identity: a new one tells its belts again (sendBelts).
  else if (store.data.sudoku) store.data.sudoku.beltsSent = 0;
  store.save();
  // Today counts as a training day only if there was some training today.
  if (store.activeDays().has(todayKey())) syncBoard();
}

/** Leaves the leaderboard: the server deletes everything about this player at once. */
export async function leaveBoard(): Promise<void> {
  const acc = store.data.board;
  if (!acc) return;
  const res = await call('DELETE', 'me');
  if (!res.ok && res.status !== 401) throw new BoardError('server');
  forget(acc);
}

/** Changes the age band, or draws a new random nickname. */
export async function updateBoardProfile(change: { ageBand?: AgeBand | null; rename?: true }): Promise<void> {
  const acc = store.data.board;
  if (!acc) return;
  const res = await call('PATCH', 'me', change);
  if (res.status === 401) return forget(acc);
  if (!res.ok) throw new BoardError('server');
  const r = (await res.json()) as { nameCode: number; ageBand: string | null };
  if (store.data.board !== acc) return;
  acc.nameCode = r.nameCode;
  acc.ageBand = r.ageBand;
  store.save();
}

/** Reads a board for the player's local week. Relaxed-pace players see, and are ranked in, the relaxed `best` boards. */
export async function fetchBoard(q: BoardQuery): Promise<BoardResult> {
  const params = new URLSearchParams({ metric: q.metric, week: localWeek() });
  if (q.ex) params.set('ex', q.ex);
  if (q.band) params.set('band', q.band);
  if (q.group) params.set('group', q.group);
  if (q.metric === 'best' && store.data.settings.relaxed) params.set('pace', 'relaxed');
  const acc = store.data.board;
  const res = await call('GET', `board?${params}`);
  if (res.status === 401 && acc) {
    forget(acc);
    return fetchBoard({ ...q, group: undefined });
  }
  if (res.status === 403) throw new BoardError('not_member');
  if (!res.ok) throw new BoardError('server');
  return (await res.json()) as BoardResult;
}

// ---- Community totals ----

/** `people`: everyone who trained in the last 24 hours (anonymous count); `players`, `activities`: the leaderboard's (7 days). */
export interface CommunityTotals {
  people: number;
  players: number;
  activities: number;
}

/**
 * Below this many people the number is not shown, only a sentence without it: "3 people trained" says the game is
 * empty, and a small number discourages more than it motivates (Cialdini 2003).
 */
export const COMMUNITY_MIN_PEOPLE = 20;

/**
 * How many people trained in the last 24 hours, or `people: null` when the number is below the threshold.
 * Null when the server can't be reached. Asked without the player's key: the totals are the same for everyone.
 */
export async function fetchCommunity(): Promise<{ people: number | null } | null> {
  if (!boardAvailable()) return null;
  const res = await fetch(`${API}stats?date=${todayKey()}`).catch(() => null);
  if (!res?.ok) return null;
  const { people } = (await res.json()) as CommunityTotals;
  return { people: people >= COMMUNITY_MIN_PEOPLE ? people : null };
}

let pinging = false;

/**
 * Adds this device to the anonymous total of people who trained in the last 24 hours: a request with only today's
 * date, no id, sent at an activity at most once every 24 hours, so each device counts once in any 24-hour total.
 * Off when the player turned it off in Settings; retried at the next activity or start-up if the device was
 * offline. Never blocks or fails the game.
 */
export function pingCommunity() {
  const today = todayKey();
  const now = Date.now();
  if (pinging || !store.data.settings.community || !boardAvailable() || !store.activeDays().has(today)) return;
  if (!communityDue(store.data.communityDay, store.data.communityAt, today, now)) return;
  pinging = true;
  fetch(`${API}ping`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: today }) })
    .then((res) => {
      if (!res.ok) return;
      store.data.communityDay = today;
      store.data.communityAt = now;
      store.save();
    })
    .catch(() => {
      /* offline: try again later */
    })
    .finally(() => (pinging = false));
}

const RETURN_KEY = 'synapse_return_counted';
let returning = false;

/**
 * Tells the server that this device trained for the first time, and once more if it trains again 7 to 13 days later
 * (src/community.ts), for an anonymous count of how many come back: the app or the browser and the number of days,
 * no id. Off with the anonymous count in Settings; what doesn't arrive is tried again at the next activity.
 */
export function countReturn() {
  if (returning || !store.data.settings.community || !boardAvailable()) return;
  const trained = store.activeDays();
  if (!trained.has(todayKey())) return;
  let mark: ReturnMark | null = null;
  try {
    const kept = JSON.parse(localStorage.getItem(RETURN_KEY) ?? 'null') as Partial<{ first: string; where: string; old: boolean }> | null;
    if (kept) mark = !kept.old && /^\d{4}-\d{2}-\d{2}$/.test(kept.first ?? '') ? { first: kept.first!, where: kept.where === 'app' ? 'app' : 'web' } : { old: true };
  } catch {
    // Broken or not readable: this device can't be followed, so it isn't counted.
    return;
  }
  const { send, keep } = returnStep(mark, trained.size, new Date().toISOString().slice(0, 10), inApp() ? 'app' : 'web');
  const remember = () => {
    try {
      if (keep) localStorage.setItem(RETURN_KEY, JSON.stringify(keep));
    } catch {
      /* storage full: at worst counted again */
    }
  };
  if (!send) return remember();
  returning = true;
  fetch(`${API}funnel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flow: 'return', step: send }),
    keepalive: true,
  })
    .then((res) => {
      if (res.ok) remember();
    })
    .catch(() => {
      /* offline: try again later */
    })
    .finally(() => (returning = false));
}

const ACTIVE_KEY = 'synapse_active_counted';
/** Search engines and test browsers open the app too: they are not devices in use. */
const ROBOT = /bot|crawl|spider|headless|lighthouse/i;
const activating = new Set<string>();

/**
 * Tells the server that this device opened the app and, apart, that it trained, each once a week (src/community.ts),
 * for an anonymous count of the devices in use: the app or the browser, and whether it was already used in an earlier
 * week, no id. Off with the anonymous count in Settings; what doesn't arrive is tried again at the next activity or start.
 */
export function countActive() {
  if (!store.data.settings.community || !boardAvailable() || navigator.webdriver || ROBOT.test(navigator.userAgent)) return;
  const week = weekOf(Date.now());
  const read = (): ActiveMark | null => {
    const kept = JSON.parse(localStorage.getItem(ACTIVE_KEY) ?? 'null') as ActiveMark | null;
    return typeof kept?.first === 'string' ? kept : null;
  };
  let mark: ActiveMark;
  try {
    // No mark yet: new if there was no save when the app started, otherwise used before this count existed. Kept at
    // once, so a first opening offline is still a new device when the signal gets through.
    mark = read() ?? { first: store.fresh ? week : '' };
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(mark));
  } catch {
    // Broken or not writable: this device would be counted at every start, so it isn't counted.
    return;
  }
  for (const action of ['open', 'play'] as const) {
    if (activating.has(action) || (action === 'play' && !store.activeDays().has(todayKey()))) continue;
    const step = activeStep(mark, action, week, inApp() ? 'app' : 'web');
    if (!step) continue;
    activating.add(action);
    fetch(`${API}active/${step}`, { method: 'POST', keepalive: true })
      .then((res) => {
        if (!res.ok) return;
        // Read again: the other action may have been counted meanwhile. Gone if the data was deleted: it stays so.
        const now = read();
        if (now) localStorage.setItem(ACTIVE_KEY, JSON.stringify({ ...now, [action]: week }));
      })
      .catch(() => {
        /* offline: try again later */
      })
      .finally(() => activating.delete(action));
  }
}

/** A step of a visit that opened a game from its page on the site: the app opened, the first round begun, finished. */
export type FunnelStep = 'arrived' | 'started' | 'done';

/**
 * Tells the server how far a visit from a game's page got (functions/api/funnel.ts), for an anonymous count per day
 * and step: nothing else is sent. Off with the anonymous count in Settings. Never retried, never blocks the game.
 */
export function countFunnel(step: FunnelStep) {
  if (!store.data.settings.community || !boardAvailable()) return;
  fetch(`${API}funnel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step }),
    keepalive: true,
  }).catch(() => {
    /* offline: this one is simply not counted */
  });
}

/** What the app may report about the Synapse Sudoku Dojo (functions/api/funnel.ts, server/duelStats.ts SUDOKU_METRICS). */
export type SudokuMetric =
  | 'opened'
  | 'started'
  | 'solved'
  | 'first'
  // A grid begun by a device that had already begun one on an earlier day: who comes back to the Dojo.
  | 'back'
  | 'm_daily'
  | 'm_free'
  | 'm_learn'
  | 'm_exam'
  | 'm_variant'
  | 'm_challenge'
  | 'm_couch'
  | `belt${1 | 2 | 3 | 4 | 5 | 6 | 7}`
  | 'from_push'
  | 'from_site'
  // The reminder's offer and the app opened from a daily challenge reminder: counted with the same rules.
  | 'rm_seen'
  | 'rm_yes'
  | 'rm_no'
  | 'rm_denied'
  // "Turn on" tapped, and what stopped it: no network, the server, the browser's own push service.
  | 'rm_tap'
  | 'rm_err_offline'
  | 'rm_err_server'
  | 'rm_err_push'
  | 'rm_seen_sdk'
  | 'from_mind'
  // The look of the app (theme, sizes): the dialog opened, a choice made, a grid begun with a look of one's own, and
  // the same by a device back from an earlier day. Never which look.
  | 'look_open'
  | 'look_set'
  | 'look_on'
  | 'look_back';

/** The Dojo metrics this device already sent today: kept apart from the save, because they belong to the device. */
const SUDOKU_SENT_KEY = 'synapse_sudoku_counted';

/**
 * Tells the server that this device used a part of the Synapse Sudoku Dojo today, for an anonymous count per day and
 * metric: each metric at most once a day per device, so the counts are devices, not grids. Nothing else is sent (no
 * id, no result). Off with the anonymous count in Settings; never retried, never blocks the game.
 */
export function countSudoku(metric: SudokuMetric) {
  if (!store.data.settings.community || !boardAvailable()) return;
  const today = todayKey();
  // `before`: a grid was begun here on an earlier day. It stays on the device, like the rest of this entry.
  let sent: { day: string; m: string[]; before?: boolean } = { day: today, m: [] };
  try {
    const kept = JSON.parse(localStorage.getItem(SUDOKU_SENT_KEY) ?? 'null') as typeof sent | null;
    if (Array.isArray(kept?.m)) {
      if (kept.day === today) sent = kept;
      else if (kept.before || kept.m.includes('started')) sent.before = true;
    }
  } catch {
    /* a broken entry starts the day again */
  }
  if (sent.m.includes(metric)) return;
  sent.m.push(metric);
  try {
    localStorage.setItem(SUDOKU_SENT_KEY, JSON.stringify(sent));
  } catch {
    /* storage full: counted anyway, at worst twice */
  }
  fetch(`${API}funnel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flow: 'sudoku', step: metric }),
    keepalive: true,
  }).catch(() => {
    /* offline: this one is simply not counted */
  });
  if (metric === 'started') {
    if (sent.before) countSudoku('back');
    if (ownLook()) countSudoku(sent.before ? 'look_back' : 'look_on');
  }
}

/** Forgets what this device counted, with «Delete all data»: whether a grid was begun before goes with the rest. */
export function forgetSudokuCount() {
  try {
    localStorage.removeItem(SUDOKU_SENT_KEY);
    localStorage.removeItem(RETURN_KEY);
    localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* storage not available: nothing was kept */
  }
}

/** A grid solved: counted once a day as the Dojo's day and once as its kind. */
export function countSolved(mode: SudokuMetric) {
  countSudoku('solved');
  countSudoku(mode);
}

// ---- Groups of friends ----

export interface Group {
  id: string;
  name: string;
  code: string;
  members: number;
  /** Created by this player. */
  mine: boolean;
}

/** Turns a failed group request into its error code. */
async function groupFailure(res: Response): Promise<BoardError> {
  const acc = store.data.board;
  if (res.status === 401 && acc) forget(acc);
  const code = ((await res.json().catch(() => ({}))) as { error?: string }).error;
  return new BoardError(code === 'not_found' || code === 'limit' || code === 'full' || code === 'bad_name' || code === 'banned' ? code : 'server');
}

export async function listGroups(): Promise<Group[]> {
  if (!store.data.board) return [];
  const res = await call('GET', 'groups');
  if (!res.ok) throw await groupFailure(res);
  return ((await res.json()) as { groups: Group[] }).groups;
}

export async function createGroup(name: string): Promise<Group> {
  const res = await call('POST', 'groups', { name });
  if (!res.ok) throw await groupFailure(res);
  return ((await res.json()) as { group: Group }).group;
}

export async function joinGroup(code: string): Promise<Group> {
  const res = await call('POST', 'groups/join', { code });
  if (!res.ok) throw await groupFailure(res);
  return ((await res.json()) as { group: Group }).group;
}

export async function leaveGroup(id: string): Promise<void> {
  const res = await call('DELETE', `groups/${encodeURIComponent(id)}`);
  if (!res.ok) throw await groupFailure(res);
}

export interface GroupMember {
  /** Handle valid only inside this group, used to remove the member. */
  key: string;
  nameCode: number;
  points: number;
  days: number;
  activities: number;
  owner?: true;
  me?: true;
}

export interface BannedPlayer {
  key: string;
  nameCode: number;
}

/**
 * Everyone in a group with this week's consistency, including those who haven't trained yet.
 * `banned` is filled only for the group's creator.
 */
export async function listMembers(id: string): Promise<{ members: GroupMember[]; banned: BannedPlayer[] }> {
  const res = await call('GET', `groups/${encodeURIComponent(id)}/members?week=${localWeek()}`);
  if (res.status === 403) throw new BoardError('not_member');
  if (!res.ok) throw await groupFailure(res);
  return (await res.json()) as { members: GroupMember[]; banned: BannedPlayer[] };
}

/** The group's creator removes a member and, with `ban`, stops them coming back with the code. */
export async function removeMember(id: string, key: string, ban = false): Promise<void> {
  const res = await call('DELETE', `groups/${encodeURIComponent(id)}/members/${encodeURIComponent(key)}${ban ? '?ban=1' : ''}`);
  if (!res.ok) throw await groupFailure(res);
}

/** The group's creator lets a banned player back: they can join again with the code. */
export async function unbanMember(id: string, key: string): Promise<void> {
  const res = await call('DELETE', `groups/${encodeURIComponent(id)}/bans/${encodeURIComponent(key)}`);
  if (!res.ok) throw await groupFailure(res);
}

/** The group's creator replaces the invite code; the old code and links stop working. Returns the new code. */
export async function renewGroupCode(id: string): Promise<string> {
  const res = await call('POST', `groups/${encodeURIComponent(id)}/code`);
  if (!res.ok) throw await groupFailure(res);
  return ((await res.json()) as { code: string }).code;
}

/** Name and size of the group behind an invite code, shown before deciding whether to join. */
export async function previewGroup(code: string): Promise<{ name: string; members: number }> {
  const res = await fetch(`${API}groups/preview?code=${encodeURIComponent(code)}`).catch(() => {
    throw new BoardError('offline');
  });
  if (!res.ok) throw await groupFailure(res);
  return (await res.json()) as { name: string; members: number };
}

/** The link that opens the game with an invitation to the group. */
export const inviteLink = (code: string) => `${appRoot()}?group=${code}`;

/**
 * An invite link (?group=CODE) is remembered until the player joins or declines it, even across a reload,
 * and removed from the address bar so it isn't shared again by accident.
 */
export function takeInviteFromUrl() {
  const url = new URL(location.href);
  const code = url.searchParams.get('group')?.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) return;
  url.searchParams.delete('group');
  history.replaceState(null, '', url.toString());
  if (code.length !== 10) return;
  store.data.boardInvite = code;
  store.save();
}

export function clearInvite() {
  if (store.data.boardInvite === null) return;
  store.data.boardInvite = null;
  store.save();
}
