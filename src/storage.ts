import { STORAGE_KEY } from './config';
import type { Lang } from './i18n';
import { todayKey } from './dom';
import { cleanSudoku, newSudoku, type SudokuSave } from './sudoku/save';

export interface RunRecord {
  ex: string;
  date: string; // YYYY-MM-DD
  score: number; // 0–100
  detail: string;
}

export interface CheckRecord {
  date: string;
  score: number; // 0–1000
  parts: Record<string, number>;
  /** Version of the scoring scale; missing on results from before the recalibration. */
  v?: number;
}

/** Current Neuro Score scale. Older checks stay saved, but are not compared with new ones. */
export const NEURO_SCALE = 3;
/** Current meaning of the exercise levels; a save with a lower number is converted when loaded. */
const BALANCE = 2;

/** 'auto' follows the phone. */
export type Theme = 'auto' | 'light' | 'sepia' | 'dark' | 'contrast';
/** Below this not even black on white keeps enough contrast. */
export const MIN_BRIGHTNESS = 50;
export type TextSize = 'auto' | 'normal' | 'large' | 'xlarge';

export interface Settings {
  lang: Lang;
  sound: boolean;
  relaxed: boolean;
  theme: Theme;
  textSize: TextSize;
  /** Light of the app's own colours, 50-100%: a page cannot turn down the phone's screen, but it can be darker itself. */
  brightness: number;
  /** Vibration, on its own: with the sounds off it is what is left to who cannot hear them. */
  haptics: boolean;
  /** The phone's own bars hidden while playing (src/look.ts). */
  fullscreen: boolean;
  /** Offer to share a milestone when one is earned (sharing from Progress always stays available). */
  shareOffer: boolean;
  /** Count this device, anonymously, in the weekly total of people who trained (shown on the home screen). */
  community: boolean;
  /** Show the private rivalries: the running score with people one keeps challenging (only the two of them see it). */
  rivals: boolean;
}

export interface LevelPoint {
  date: string;
  level: number;
}

/**
 * Opt-in leaderboard membership: an anonymous id and the secret that proves it. Both are part of an exported save and
 * of an online transfer, so the same anonymous player continues on the new device.
 */
export interface BoardAccount {
  id: string;
  secret: string;
  /** Turned into a generated nickname in each language. */
  nameCode: number;
  ageBand: string | null;
  /** Results not yet sent (offline, or sent too soon after the previous ones). */
  pending: boolean;
}

export interface SaveData {
  name: string;
  created: string;
  runs: RunRecord[];
  checks: CheckRecord[];
  levels: Record<string, number>;
  /** Current workout: `round` counts workouts started today, `done` the exercises finished in this one. */
  plan: { date: string; ids: string[]; done?: string[]; round?: number } | null;
  /** Level after each gym session, per exercise (most recent last). */
  history: Record<string, LevelPoint[]>;
  /** Exercises whose guided practice has been completed or skipped. */
  practiced: string[];
  xp: number;
  /** Earned badge id → date. */
  badges: Record<string, string>;
  bestStreak: number;
  /** Lifetime counters for badges (completed plans, level-ups, …). */
  counters: Record<string, number>;
  settings: Settings;
  /** Null unless the player joined the leaderboard. */
  board: BoardAccount | null;
  /** Invite code from a group link, kept until the player joins the group or declines. */
  boardInvite: string | null;
  /** The home-screen suggestion to join the leaderboard: hidden until `snoozed` (a date), or for good. */
  boardPrompt: { snoozed?: string; never?: boolean };
  /** Day of the last signal for the anonymous 7-day total, so a device counts once in it (also after a transfer). */
  communityDay: string | null;
  /** When the last signal was sent (ms): the total is a rolling 168 hours, so a device signals again only after them. */
  communityAt: number | null;
  /**
   * The device language the player was last offered (or started in), so the offer to switch from English to it is
   * made once; a device later set to another supported language gets its own offer.
   */
  langOffer: string | null;
  /** Version of the level scales this save uses. */
  balance: number;
  /** Exercises that were redesigned: scores from before this date don't count as personal bests. */
  bestFrom: Record<string, string>;
  /** The last daily challenge played (src/daily.ts): one result a day, the one that is shared. */
  daily: DailyRecord | null;
  /**
   * Anonymous identity for duels (src/duel.ts) of a player who is not on the leaderboard: a random id, the secret that
   * proves it and a generated nickname. Leaderboard members duel with their board identity instead.
   */
  duelGuest: DuelGuest | null;
  /** Online duels this device took part in, newest first; the server keeps their results for 7 days after the end. */
  duels: DuelEntry[];
  /** Games that already earned duel XP today: like training, a duel's XP counts once per game a day. */
  duelXp: { date: string; ids: string[] } | null;
  /** Nicknames (name codes) of the real people this device has finished a duel with, for the social achievements. */
  duelRivals: number[];
  /** The Synapse Sudoku Dojo (src/sudoku/save.ts): belt, lessons, the grid in progress; null until it is first opened. */
  sudoku: SudokuSave | null;
  /**
   * Only in an exported save, never kept here: the exercises' lists of recently seen items (src/exercises/anagrams.ts,
   * nonogram.ts, …), stored apart from the save, so that a new device does not deal the same puzzles again.
   */
  recent?: Record<string, string[]>;
}

export interface DuelGuest {
  id: string;
  secret: string;
  nameCode: number;
}

export interface DuelEntry {
  code: string;
  /** `a` launched the duel and played first, `b` answered it. In a team match, the team: `a` 🔵 (the challenger's) or `b` 🟠. */
  role: 'a' | 'b';
  /** The result has been revealed on this device (it is revealed once, with suspense). */
  seen: boolean;
  /** Local date the duel was added, to forget it once the server has deleted it. */
  added: string;
  /** An open challenge from the board (counted against the few a day). */
  open?: boolean;
  /** Already counted for the social achievements, once the duel was over. */
  counted?: boolean;
  /** Hidden from the list on this device by its owner (a finished challenge they no longer want to see). */
  hidden?: boolean;
  /** The duel of the day of that UTC day ("2026-12-08"), posted or answered: one a day (src/duelMatch.ts). */
  daily?: string;
  /** An open challenge posted by this player: when it expires while nobody takes it, 0 once taken or over. The few
   * that may wait at once are counted by it, as the server does (openWaiting in server/duels.ts). */
  until?: number;
}

export interface DailyRecord {
  date: string;
  used: number;
  max: number;
  solved: boolean;
  secs: number;
  code: string;
}

function defaults(): SaveData {
  const lang: Lang = 'en';
  return {
    name: '',
    created: todayKey(),
    runs: [],
    checks: [],
    levels: {},
    plan: null,
    history: {},
    practiced: [],
    xp: 0,
    badges: {},
    bestStreak: 0,
    counters: {},
    settings: { lang, sound: true, relaxed: false, theme: 'auto', textSize: 'auto', brightness: 100, haptics: true, fullscreen: false, shareOffer: true, community: true, rivals: true },
    board: null,
    boardInvite: null,
    boardPrompt: {},
    communityDay: null,
    communityAt: null,
    langOffer: null,
    balance: BALANCE,
    bestFrom: {},
    daily: null,
    duelGuest: null,
    duels: [],
    duelXp: null,
    duelRivals: [],
    sudoku: null,
  };
}

/** Timed exercises: [start ms, old ratio per level, new ratio per level, old floor, new floor]. */
const TIME_SCALES: Record<string, [number, number, number, number, number]> = {
  reflex: [1100, 0.9, 0.928, 250, 420],
  reaction: [600, 0.9, 0.933, 200, 280],
  flanker: [1400, 0.89, 0.92, 350, 480],
  gonogo: [850, 0.9, 0.93, 260, 330],
  msit: [1800, 0.88, 0.914, 450, 560],
  clash: [3000, 0.88, 0.9, 0, 0],
  crossMove: [1500, 0.89, 0.908, 380, 520],
  fluency: [2200, 0.9, 0.912, 650, 800],
  dualTask: [4000, 0.91, 0.835, 1600, 800],
};
/** Redesigned exercises: what a level meant is gone, so the first session finds the level again. */
const REDESIGNED = ['pilot', 'rhythm', 'stories', 'resources', 'binding', 'tapSeq', 'swipePattern', 'sorting'];

/** The level of the new scale asking for what the old level asked for (the same time limit, ratio or word length). */
function convertLevel(id: string, level: number): number {
  const time = TIME_SCALES[id];
  if (time) {
    const [start, oldRatio, newRatio, oldFloor, newFloor] = time;
    const ms = Math.max(oldFloor, newFloor, start * Math.pow(oldRatio, level - 1));
    return Math.round((1 + Math.log(ms / start) / Math.log(newRatio)) * 10) / 10;
  }
  if (id === 'dots') return Math.round((1 + ((level - 1) * 0.04) / 0.044) * 10) / 10;
  if (id === 'anagrams') return Math.max(1, Math.min(8, 3 + Math.floor(level * 0.6)) - 2);
  return level;
}

/** Brings a save from before the recalibration onto the new level scales. */
function migrate(saved: Partial<SaveData>): Partial<SaveData> {
  if ((saved.balance ?? 1) >= BALANCE) return saved;
  const levels: Record<string, number> = {};
  for (const [id, level] of Object.entries(saved.levels ?? {})) {
    if (!REDESIGNED.includes(id)) levels[id] = convertLevel(id, level);
  }
  const history: Record<string, LevelPoint[]> = {};
  for (const [id, points] of Object.entries(saved.history ?? {})) {
    if (!REDESIGNED.includes(id)) history[id] = points.map((p) => ({ ...p, level: convertLevel(id, p.level) }));
  }
  const today = todayKey();
  return { ...saved, levels, history, balance: BALANCE, bestFrom: Object.fromEntries(REDESIGNED.map((id) => [id, today])) };
}

function cleanPrompt(saved: unknown): SaveData['boardPrompt'] {
  if (typeof saved !== 'object' || saved === null) return {};
  const p = saved as Record<string, unknown>;
  return {
    ...(typeof p.snoozed === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.snoozed) ? { snoozed: p.snoozed } : {}),
    ...(p.never === true ? { never: true } : {}),
  };
}

function cleanBoard(saved: unknown): BoardAccount | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const b = saved as Record<string, unknown>;
  const ok =
    typeof b.id === 'string' &&
    /^[0-9a-f-]{36}$/.test(b.id) &&
    typeof b.secret === 'string' &&
    /^[A-Za-z0-9_-]{30,60}$/.test(b.secret) &&
    typeof b.nameCode === 'number' &&
    (b.ageBand === null || typeof b.ageBand === 'string');
  if (!ok) return null;
  return {
    id: b.id as string,
    secret: b.secret as string,
    nameCode: b.nameCode as number,
    ageBand: b.ageBand as string | null,
    pending: b.pending === true,
  };
}

/** Keeps only settings of the right type, so a hand-edited or old save can't switch on the wrong option. */
function cleanSettings(saved: unknown): Partial<Settings> {
  if (typeof saved !== 'object' || saved === null) return {};
  const s = saved as Record<string, unknown>;
  const out: Partial<Settings> = {};
  if (typeof s.lang === 'string') out.lang = s.lang as Lang;
  for (const k of ['sound', 'relaxed', 'haptics', 'fullscreen', 'shareOffer', 'community', 'rivals'] as const) if (typeof s[k] === 'boolean') out[k] = s[k];
  if (['auto', 'light', 'sepia', 'dark', 'contrast'].includes(s.theme as string)) out.theme = s.theme as Theme;
  if (['auto', 'normal', 'large', 'xlarge'].includes(s.textSize as string)) out.textSize = s.textSize as TextSize;
  // Before 0.52.0: large text was a yes or no, and the vibration went with the sounds.
  else if (s.bigText === true) out.textSize = 'large';
  if (typeof s.brightness === 'number' && s.brightness >= MIN_BRIGHTNESS && s.brightness <= 100) out.brightness = Math.round(s.brightness);
  if (out.haptics === undefined && s.sound === false) out.haptics = false;
  return out;
}

/** A daily challenge result as saved, or null if it is malformed (a hand-edited backup must not break the screen). */
function cleanDaily(d: unknown): DailyRecord | null {
  if (typeof d !== 'object' || d === null) return null;
  const r = d as Record<string, unknown>;
  const count = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 99;
  return typeof r.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    count(r.used) &&
    count(r.max) &&
    typeof r.solved === 'boolean' &&
    typeof r.secs === 'number' &&
    Number.isFinite(r.secs) &&
    typeof r.code === 'string' &&
    /^\d{1,8}$/.test(r.code)
    ? { date: r.date, used: r.used as number, max: r.max as number, solved: r.solved, secs: r.secs, code: r.code }
    : null;
}

function withDefaults(old: Partial<SaveData>): SaveData {
  const base = defaults();
  const saved = migrate(old);
  return {
    ...base,
    ...saved,
    settings: { ...base.settings, ...cleanSettings(saved.settings) },
    board: cleanBoard(saved.board),
    boardInvite: typeof saved.boardInvite === 'string' && /^[A-Z0-9]{10}$/.test(saved.boardInvite) ? saved.boardInvite : null,
    boardPrompt: cleanPrompt(saved.boardPrompt),
    communityDay: typeof saved.communityDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.communityDay) ? saved.communityDay : null,
    communityAt: typeof saved.communityAt === 'number' && Number.isFinite(saved.communityAt) && saved.communityAt > 0 ? saved.communityAt : null,
    langOffer: typeof saved.langOffer === 'string' && saved.langOffer.length <= 10 ? saved.langOffer : null,
    daily: cleanDaily(saved.daily),
    duelGuest: cleanDuelGuest(saved.duelGuest),
    duels: cleanDuels(saved.duels),
    duelXp: cleanDuelXp(saved.duelXp),
    duelRivals: Array.isArray(saved.duelRivals) ? saved.duelRivals.filter((n: unknown) => Number.isInteger(n)).slice(0, 50) : [],
    sudoku: cleanSudoku(saved.sudoku),
    recent: cleanRecent(saved.recent),
  };
}

/** The keys of the exercises' recently-seen lists (`synapse_<exercise>_recent_<items>`). */
const RECENT_KEY = /^synapse_[a-z]+_recent_[a-z]+$/;

/** The sudoku list holds every grid dealt (src/sudoku/bank.ts), the others a few dozen items. */
function cleanRecent(saved: unknown): Record<string, string[]> | undefined {
  if (!isObj(saved)) return undefined;
  const lists = Object.entries(saved).filter(
    (e): e is [string, string[]] =>
      RECENT_KEY.test(e[0]) && Array.isArray(e[1]) && e[1].length <= 6000 && e[1].every((x) => typeof x === 'string' && x.length <= 300),
  );
  return lists.length ? Object.fromEntries(lists) : undefined;
}

/** This device's recently-seen lists, for an export. */
function readRecent(): Record<string, string[]> {
  const lists: Record<string, string[]> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && RECENT_KEY.test(key)) lists[key] = getRecentHistory(key);
    }
  } catch {
    /* storage unavailable: nothing to carry */
  }
  return lists;
}

function cleanDuelGuest(saved: unknown): DuelGuest | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const g = saved as Record<string, unknown>;
  return typeof g.id === 'string' &&
    /^[0-9a-f-]{36}$/.test(g.id) &&
    typeof g.secret === 'string' &&
    /^[A-Za-z0-9_-]{30,60}$/.test(g.secret) &&
    typeof g.nameCode === 'number'
    ? { id: g.id, secret: g.secret, nameCode: g.nameCode }
    : null;
}

function cleanDuels(saved: unknown): DuelEntry[] {
  if (!Array.isArray(saved)) return [];
  return saved
    .filter(
      (d): d is DuelEntry =>
        typeof d === 'object' &&
        d !== null &&
        typeof d.code === 'string' &&
        /^[A-Z0-9]{8}$/.test(d.code) &&
        (d.role === 'a' || d.role === 'b') &&
        typeof d.seen === 'boolean' &&
        typeof d.added === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(d.added),
    )
    .slice(0, 50)
    .map(({ code, role, seen, added, open, counted, hidden, daily, until }) => ({
      code,
      role,
      seen,
      added,
      ...(open === true ? { open } : {}),
      ...(counted === true ? { counted } : {}),
      ...(hidden === true ? { hidden } : {}),
      ...(typeof daily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(daily) ? { daily } : {}),
      ...(typeof until === 'number' && Number.isFinite(until) && until >= 0 ? { until } : {}),
    }));
}

function cleanDuelXp(saved: unknown): SaveData['duelXp'] {
  if (typeof saved !== 'object' || saved === null) return null;
  const x = saved as Record<string, unknown>;
  return typeof x.date === 'string' && Array.isArray(x.ids) && x.ids.every((i) => typeof i === 'string')
    ? { date: x.date, ids: x.ids as string[] }
    : null;
}

function noSaveYet(): boolean {
  try {
    return !localStorage.getItem(STORAGE_KEY) && !localStorage.getItem('synapse-gym/v1');
  } catch {
    return true;
  }
}

function load(): SaveData {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem('synapse-gym/v1');
    }
    if (raw) return withDefaults(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return defaults();
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const numbers = (v: unknown) => isObj(v) && Object.values(v).every((n) => typeof n === 'number' && Number.isFinite(n));

/** Checks the shape of an exported save (or a bare SaveData) and returns it completed with defaults, or null. */
export function parseSave(json: unknown): SaveData | null {
  const d = isObj(json) && (json.app === 'synapse-dojo' || json.app === 'synapse-gym') ? json.data : json;
  if (!isObj(d)) return null;
  const ok =
    typeof d.name === 'string' &&
    d.name.length <= 100 &&
    isDate(d.created) &&
    Array.isArray(d.runs) &&
    d.runs.every((r) => isObj(r) && typeof r.ex === 'string' && isDate(r.date) && typeof r.score === 'number' && typeof r.detail === 'string') &&
    Array.isArray(d.checks) &&
    d.checks.every((c) => isObj(c) && isDate(c.date) && typeof c.score === 'number' && numbers(c.parts)) &&
    numbers(d.levels) &&
    (d.history === undefined || (isObj(d.history) && Object.values(d.history).every((pts) => Array.isArray(pts) && pts.every((p) => isObj(p) && isDate(p.date) && typeof p.level === 'number')))) &&
    (d.practiced === undefined || (Array.isArray(d.practiced) && d.practiced.every((x) => typeof x === 'string'))) &&
    (d.plan === undefined || d.plan === null || (isObj(d.plan) && isDate(d.plan.date) && Array.isArray(d.plan.ids) && d.plan.ids.every((x) => typeof x === 'string'))) &&
    (d.xp === undefined || typeof d.xp === 'number') &&
    (d.badges === undefined || (isObj(d.badges) && Object.values(d.badges).every(isDate))) &&
    (d.counters === undefined || numbers(d.counters)) &&
    (d.settings === undefined || isObj(d.settings)) &&
    // Fields the game reads without checking: a hand-edited file must not be able to break a screen.
    (d.plan === undefined || d.plan === null || !isObj(d.plan) || d.plan.done === undefined || (Array.isArray(d.plan.done) && d.plan.done.every((x) => typeof x === 'string'))) &&
    (d.plan === undefined || d.plan === null || !isObj(d.plan) || d.plan.round === undefined || typeof d.plan.round === 'number') &&
    (d.bestStreak === undefined || (typeof d.bestStreak === 'number' && Number.isFinite(d.bestStreak))) &&
    (d.balance === undefined || typeof d.balance === 'number') &&
    (d.bestFrom === undefined || (isObj(d.bestFrom) && Object.values(d.bestFrom).every(isDate)));
  return ok ? withDefaults(d as Partial<SaveData>) : null;
}

export const store = {
  /** True when this browser had no save yet: the language then comes from the device, not the English default. */
  fresh: noSaveYet(),
  data: load(),

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: keep playing in memory */
    }
  },

  /**
   * The complete save wrapped with a marker, ready to be downloaded as a file or transferred.
   * `compact` leaves out the indentation: the online transfer has a size limit, and indenting adds about a third.
   */
  exportJson(compact = false): string {
    const data = { ...this.data, recent: readRecent() };
    return JSON.stringify({ app: 'synapse-dojo', version: 1, exported: new Date().toISOString(), data }, null, compact ? undefined : 1);
  },

  /**
   * Loads an imported save, restoring all game progress, levels, settings, leaderboard account and groups, duel
   * identity and challenges in progress, and the exercises' recently-seen lists.
   * A save from a device that never joined the leaderboard keeps this device's membership (and a pending group
   * invite) instead of silently dropping it: importing an old backup must not take the player off the board. The same
   * goes for the duel identity and the challenges in progress played with it.
   */
  replace(data: SaveData) {
    const { recent, ...imported } = data;
    const old = this.data;
    const board = imported.board ?? old.board;
    const duelGuest = imported.duelGuest ?? old.duelGuest;
    // Duels are played with the board identity, or the guest one off the board (src/duel.ts). The challenges in
    // progress here stay reachable when that identity is still the one in use after the import (an older backup without
    // duels, or one of the same player): keep them next to the imported ones instead of losing them.
    const active = board ?? duelGuest;
    const keepDuels = active !== null && active.id === (old.board ?? old.duelGuest)?.id;
    const codes = new Set(imported.duels.map((d) => d.code));
    // The reminders belong to this browser's push address, not to the player: a backup from another device must not
    // claim them here (they would keep reaching the old device) nor drop the ones set on this one.
    const here = old.sudoku?.reminder ?? null;
    const sudoku = imported.sudoku || here ? { ...(imported.sudoku ?? newSudoku()), reminder: here } : null;
    // The roll of belts goes by identity: unless the backup's is the one in use, the belts are told again (sendBelts).
    if (sudoku && active?.id !== (imported.board ?? imported.duelGuest)?.id) sudoku.beltsSent = 0;
    this.data = {
      ...imported,
      sudoku,
      board,
      boardInvite: imported.boardInvite ?? old.boardInvite,
      duelGuest,
      duels: keepDuels ? [...imported.duels, ...old.duels.filter((d) => !codes.has(d.code))].slice(0, 50) : imported.duels,
      duelRivals: keepDuels ? [...new Set([...imported.duelRivals, ...old.duelRivals])].slice(0, 50) : imported.duelRivals,
    };
    this.save();
    if (recent) {
      try {
        for (const [key, list] of Object.entries(recent)) localStorage.setItem(key, JSON.stringify(list));
      } catch {
        /* storage full or blocked: the lists only avoid repeats */
      }
    }
  },

  reset() {
    const { lang } = this.data.settings;
    this.data = defaults();
    this.data.settings.lang = lang;
    this.save();
  },

  addRun(run: RunRecord) {
    this.data.runs.push(run);
    this.save();
  },

  addCheck(check: CheckRecord) {
    this.data.checks.push(check);
    this.save();
  },

  level(id: string, fallback: number): number {
    return this.data.levels[id] ?? fallback;
  },

  hasLevel(id: string): boolean {
    return id in this.data.levels;
  },

  setLevel(id: string, level: number) {
    this.data.levels[id] = level;
    const h = (this.data.history[id] ??= []);
    h.push({ date: todayKey(), level });
    if (h.length > 120) h.splice(0, h.length - 120);
    this.save();
  },

  bump(counter: string, by = 1) {
    this.data.counters[counter] = (this.data.counters[counter] ?? 0) + by;
    this.save();
  },

  best(ex: string): number | null {
    const from = this.data.bestFrom[ex] ?? '';
    const scores = this.data.runs.filter((r) => r.ex === ex && r.date >= from).map((r) => r.score);
    return scores.length ? Math.max(...scores) : null;
  },

  lastPlayed(ex: string): string {
    let last = '';
    for (const r of this.data.runs) if (r.ex === ex && r.date > last) last = r.date;
    return last;
  },

  playedToday(ex: string) {
    const today = todayKey();
    return this.data.runs.some((r) => r.ex === ex && r.date === today);
  },

  todayCheck(): CheckRecord | undefined {
    const today = todayKey();
    return this.data.checks.find((c) => c.date === today);
  },

  activeDays(): Set<string> {
    return new Set([...this.data.runs.map((r) => r.date), ...this.data.checks.map((c) => c.date)]);
  },

  /** The longest streak of days ever (`bestStreak` in the save is another thing: right answers in a row). */
  longestStreak(): number {
    // A streak still going the day after is one longer there: only the days it stops on are worth counting from.
    const days = this.activeDays();
    let longest = this.streak(new Date(), days);
    for (const day of days) {
      const end = new Date(`${day}T12:00:00`);
      const next = new Date(end);
      next.setDate(next.getDate() + 1);
      if (!days.has(todayKey(next))) longest = Math.max(longest, this.streak(end, days));
    }
    return longest;
  },

  /**
   * Days of activity in a row, ending today (or yesterday if today is still open).
   * One rest day per week doesn't break the streak: missing a day shouldn't wipe out weeks of effort.
   */
  streak(until = new Date(), known?: Set<string>): number {
    const days = known ?? this.activeDays();
    const d = new Date(until);
    let n = 0;
    let sinceRest = 7;
    if (!days.has(todayKey(d))) {
      d.setDate(d.getDate() - 1);
      if (!days.has(todayKey(d))) {
        // Yesterday was skipped and today is still open: yesterday can be the week's rest day, so the streak is shown
        // as still alive (it is, as soon as the player trains today) instead of dropping to 0 and coming back later.
        d.setDate(d.getDate() - 1);
        sinceRest = 0;
      }
    }
    for (;;) {
      if (days.has(todayKey(d))) {
        n++;
        sinceRest++;
      } else {
        const before = new Date(d);
        before.setDate(before.getDate() - 1);
        if (n === 0 || sinceRest < 7 || !days.has(todayKey(before))) break;
        sinceRest = 0; // use the rest day
      }
      d.setDate(d.getDate() - 1);
    }
    return n;
  },

  /** Active days in the current week (Monday to Sunday). */
  daysThisWeek(): number {
    const days = this.activeDays();
    const d = new Date();
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    let n = 0;
    for (const x = new Date(monday); x <= d; x.setDate(x.getDate() + 1)) if (days.has(todayKey(x))) n++;
    return n;
  },
};

/**
 * Reads a recent list of item IDs/keys from localStorage for anti-repetition memory.
 */
export function getRecentHistory(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Saves a recently completed item ID/key into a FIFO sliding-window in localStorage.
 */
export function saveRecentHistory(key: string, id: string, maxItems = 30): void {
  try {
    const recent = getRecentHistory(key).filter((x) => x !== id);
    recent.push(id);
    if (recent.length > maxItems) recent.shift();
    localStorage.setItem(key, JSON.stringify(recent));
  } catch {
    // Ignore storage quota or disabled storage in private browsing
  }
}

