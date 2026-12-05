import { choose, rint, seededStream, shuffleWith } from './trials';
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === 'class') {
      el.className = String(v);
    } else if (k === 'style' && typeof v === 'object') {
      Object.assign(el.style, v);
    } else {
      el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of children) {
    if (c != null && c !== false) el.append(typeof c === 'number' ? String(c) : c);
  }
  return el;
}

/**
 * Cryptographically secure pseudo-random float in [0, 1) using Web Crypto API (`crypto.getRandomValues`).
 * CWE-338 compliant. Never seeded: anything secret may rely on it, even while a seeded game is running.
 */
export function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / (0xffffffff + 1);
}

export { seededStream } from './trials';

/** The game's own source of chance while a seeded game runs (a duel, a daily lock), otherwise null. */
let stream: (() => number) | null = null;

/**
 * Game content draws from here (and through `rand`, `pick` and `shuffle`): secure random numbers normally, the
 * seeded sequence while a duel or the daily lock is running, so both players get the same trials. Never for codes,
 * keys or anything secret: those use `secureRandom` or `crypto` directly, which a seed never touches.
 */
export function gameRandom(): number {
  return stream ? stream() : secureRandom();
}

/**
 * Makes `next` the game's source of chance until the returned function is called. Unlike `withSeed` it lasts across
 * awaits, for a whole game: only one game runs at a time, and nothing outside the game draws from `gameRandom`.
 */
export function useGameStream(next: (() => number) | null): () => void {
  const prev = stream;
  stream = next;
  return () => {
    stream = prev;
  };
}

/** Runs the synchronous `fn` with the sequence of `seed` (the daily lock is built this way). */
export function withSeed<T>(seed: string, fn: () => T): T {
  const restore = useGameStream(seededStream(seed));
  try {
    return fn();
  } finally {
    restore();
  }
}

export const rand = (min: number, max: number) => rint(gameRandom, min, max);
export const pick = <T>(arr: readonly T[]): T => choose(gameRandom, arr);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const shuffle = <T>(arr: readonly T[]): T[] => shuffleWith(gameRandom, arr);

/** Maps a measurement to 0–100: `best` gives 100, `worst` gives 0. Works in either direction. */
export function scale(value: number, best: number, worst: number): number {
  return clamp((worst - value) / (worst - best), 0, 1) * 100;
}

export function flash(el: HTMLElement, cls: string, ms = 350) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the animation
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

export function todayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
