// The text of the API's unexpected errors (status 500), kept 30 days in api_errors (migrations/0022_api_errors.sql):
// Cloudflare Pages keeps no logs, so without this only their number is known. Read by scripts/api-errors.mjs.
import { fail, type Handler } from './board.ts';

/** The UTC day, as the other tables write it. */
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Rows a day at most: enough to understand a fault, and a loop of errors can't use up the database's daily writes. */
export const ERROR_DAY_LIMIT = 100;
const MAX_MESSAGE = 300;
/**
 * Waits (ms) before each try at writing: the usual error is the database being out of reach for a moment, so the
 * first try may well fail too. All within the 30 seconds a Function may go on after its answer.
 */
const TRIES = [0, 2_000, 8_000, 15_000];

/** The names in the API's paths (a test checks them against functions/api/); anything else is a code or an id. */
export const ROUTE_NAMES: ReadonlySet<string> = new Set([
  'api', 'active', 'board', 'funnel', 'join', 'me', 'ping', 'push', 'stats', 'submit', 'transfer',
  'duels', 'daily', 'ghosts', 'guest', 'mine', 'open', 'rematch', 'rematches', 'rivals', 'finish', 'start', 'post',
  'groups', 'preview', 'bans', 'challenges', 'code', 'members',
  'sudoku', 'belts', 'league', 'solved',
]);
export const errorRoute = (path: string) =>
  path
    .split('/')
    .slice(0, 8)
    .map((s) => (s === '' || ROUTE_NAMES.has(s) ? s : '*'))
    .join('/');

/** The error's text with its cause, without what could come from the request: quoted text, ids, codes, long numbers. */
export function errorText(e: unknown): string {
  const text = (v: unknown) => (v instanceof Error ? `${v.name}: ${v.message}` : String(v));
  const cause = e instanceof Error && e.cause !== undefined ? text(e.cause) : '';
  const all = text(e) + (cause && !text(e).includes(cause) ? ` (cause: ${cause})` : '');
  return all
    .slice(0, 2_000)
    .replace(/"[^"]*"?/g, '"…"')
    .replace(/[\w-]*\d[\w-]*/g, (w) => (w.length >= 8 && !/^D1_[A-Z_]+$/.test(w) ? '#' : w))
    .slice(0, MAX_MESSAGE);
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export async function recordError(db: D1Database, request: Request, e: unknown, started: number, tries = TRIES): Promise<void> {
  const now = Date.now();
  // The same id at every try: a write that went through although its answer was lost is not repeated.
  const row = [dayKey(new Date(now)), crypto.randomUUID(), now, request.method, errorRoute(new URL(request.url).pathname), errorText(e), now - started];
  for (const ms of tries) {
    if (ms) await wait(ms);
    try {
      await db
        .prepare(
          `INSERT OR IGNORE INTO api_errors (day, id, at, method, route, message, ms)
           SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM api_errors WHERE day = ?1) < ?8`,
        )
        .bind(...row, ERROR_DAY_LIMIT)
        .run();
      return;
    } catch (again) {
      console.error('API error not recorded:', again);
    }
  }
}

/** Around every API route: an unexpected error is recorded after the answer, a plain 500 the app already expects. */
export const catchErrors: Handler = async ({ request, env, next, waitUntil }) => {
  const started = Date.now();
  try {
    const res = await next();
    // The few errors a route answers by itself, e.g. code_generation_failed.
    if (res.status === 500) waitUntil(res.clone().text().then((t) => recordError(env.DB, request, t.replace(/["{}]/g, ''), started)));
    return res;
  } catch (e) {
    console.error('API error:', e);
    waitUntil(recordError(env.DB, request, e, started));
    return fail(500, 'server_error');
  }
};
