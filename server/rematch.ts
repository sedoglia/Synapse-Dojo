// Direct rematch from a private rivalry (docs/progetto-sfide.md §12): a duel addressed to one person, with no link,
// on «neutral ground». The game is always chosen here, never by the players: one of the games whose result this server
// recomputes from the answers (src/trials.ts VERIFIED_GAMES), that the two have not played together lately, so that
// nobody can take the other to their own best game (Garcia & Tor 2009) and a rivalry, where cheating tempts more
// (Kilduff et al. 2016), stays on verified games. The pick is fixed for a given state of the rivalry: asking again
// gives the same game, so nobody can draw until their favourite comes up.
// The rematch shows up in the other player's app when they open it, never as a notification; it expires unanswered
// like any duel and the challenger only ever sees «expired», never «declined». A muted rivalry receives nothing.
import { sha256, type Env } from './board';
import type { Dueler } from './duels';
import { RIVALRY_LENGTH, RIVALRY_MIN, type RivalryEntry } from './duelPoints';
import { VERIFIED_GAMES } from '../src/trials';

/** Games a rematch can be played on: those the server checks, none of them a word game tied to a language. */
export const REMATCH_GAMES: readonly string[] = VERIFIED_GAMES;
/** Direct rematches one player may have waiting at once, one per rivalry at most. */
export const REMATCH_WAITING = 3;

/** A rivalry of `me` with the player whose nickname code is `name`, from `me`'s side. */
export interface RivalRow {
  /** The other player's id. */
  other: string;
  /** Their nickname code. */
  name: number;
  history: RivalryEntry[];
  /** `me` muted this rivalry. */
  mutedByMe: boolean;
  /** The other player muted it: rematches to them are accepted and never delivered. */
  mutedByOther: boolean;
}

/** The rivalry of `me` with someone, by their nickname code; null if there is none (or not yet: RIVALRY_MIN duels). */
export async function rivalByName(env: Env, me: string, name: number): Promise<RivalRow | null> {
  // From this player's few rivalries to each opponent's nickname, by id: name_code has no index, and looking the
  // nickname up among all players and guests would read both tables whole.
  const { results } = await env.DB.prepare(
    `SELECT x.other, x.history, x.mine, x.theirs FROM (
        SELECT CASE WHEN a_id = ?1 THEN b_id ELSE a_id END AS other, history,
               CASE WHEN a_id = ?1 THEN muted_a ELSE muted_b END AS mine,
               CASE WHEN a_id = ?1 THEN muted_b ELSE muted_a END AS theirs
          FROM rivalries WHERE a_id = ?1 OR b_id = ?1) x
      WHERE COALESCE((SELECT name_code FROM players WHERE id = x.other), (SELECT name_code FROM duel_guests WHERE id = x.other)) = ?2`,
  )
    .bind(me, name)
    .all<{ other: string; history: string; mine: number; theirs: number }>();
  const row = results[0];
  if (!row) return null;
  const history = JSON.parse(row.history) as RivalryEntry[];
  if (history.length < RIVALRY_MIN) return null;
  return { other: row.other, name, history, mutedByMe: row.mine === 1, mutedByOther: row.theirs === 1 };
}

/**
 * The neutral game of a rematch between `me` and `rival`: a verified game the two have not played together in their
 * last RIVALRY_LENGTH duels the server still has (or, if they played them all, the one played longest ago), picked by
 * a hash of the pair and of the rivalry's last duel, so it is the same whoever asks and until they duel again.
 */
export async function neutralGame(env: Env, me: string, rival: RivalRow): Promise<string> {
  const { results } = await env.DB.prepare(
    `SELECT d.games FROM duels d
       JOIN duel_players p ON p.duel_id = d.id AND p.player_id = ?1
       JOIN duel_players q ON q.duel_id = d.id AND q.player_id = ?2
      ORDER BY d.created DESC LIMIT ?3`,
  )
    .bind(me, rival.other, RIVALRY_LENGTH)
    .all<{ games: string }>();
  // Most recent first: the index of a game's latest appearance, to fall back on the one played longest ago.
  const recent = new Map<string, number>();
  results.forEach((r, i) => {
    for (const g of JSON.parse(r.games) as { ex: string }[]) if (!recent.has(g.ex)) recent.set(g.ex, i);
  });
  const fresh = REMATCH_GAMES.filter((ex) => !recent.has(ex));
  const pair = [me, rival.other].sort().join('|');
  const last = rival.history[rival.history.length - 1]?.t ?? 0;
  const h = parseInt((await sha256(`rematch|${pair}|${last}`)).slice(0, 8), 16);
  if (fresh.length) return fresh[h % fresh.length];
  // Among the rematch games only: the pair's oldest duel may be on another one (Sudoku, a game not checked here).
  const oldest = Math.max(...REMATCH_GAMES.map((ex) => recent.get(ex)!));
  const candidates = REMATCH_GAMES.filter((ex) => recent.get(ex) === oldest);
  return candidates[h % candidates.length];
}

/** Direct rematches `me` has waiting: in total, and for one player (target). */
export async function rematchesWaiting(env: Env, me: string, target: string, now = Date.now()): Promise<{ total: number; toTarget: number }> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS total, COALESCE(SUM(d.target = ?2), 0) AS toTarget
       FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
      WHERE p.player_id = ?1 AND d.target IS NOT NULL AND d.closed IS NULL AND d.expires > ?3
        AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b')`,
  )
    .bind(me, target, now)
    .first<{ total: number; toTarget: number }>();
  return { total: row?.total ?? 0, toTarget: row?.toTarget ?? 0 };
}

/**
 * A direct rematch `other` has open for `me` (played or still being played, not taken, not expired): while there is
 * one, `me` answers it rather than sending one back, so two rematches never cross.
 */
export async function rematchFrom(env: Env, me: string, other: string, now = Date.now()): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 FROM duels d JOIN duel_players a ON a.duel_id = d.id AND a.role = 'a'
      WHERE d.target = ?1 AND a.player_id = ?2 AND d.closed IS NULL AND d.expires > ?3
        AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b')
      LIMIT 1`,
  )
    .bind(me, other, now)
    .first();
  return row !== null;
}

/** A direct rematch waiting for this player. */
export interface IncomingRematch {
  code: string;
  games: { ex: string; level: number }[];
  expires: number;
  /** The challenger's nickname code. */
  a: number;
}

/**
 * Direct rematches waiting for `me`, the oldest first: the challenger has played, nobody has started it, it has not
 * expired, and `me` has not muted the rivalry with the challenger.
 */
export async function incomingRematches(env: Env, me: Dueler, now = Date.now()): Promise<IncomingRematch[]> {
  const { results } = await env.DB.prepare(
    `SELECT d.code, d.games, d.expires, a.name_code AS a
       FROM duels d JOIN duel_players a ON a.duel_id = d.id AND a.role = 'a'
      WHERE d.target = ?1 AND d.closed IS NULL AND d.expires > ?2 AND a.finished IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM duel_players b WHERE b.duel_id = d.id AND b.role = 'b')
        AND NOT EXISTS (SELECT 1 FROM rivalries r
                         WHERE (r.a_id = ?1 AND r.b_id = a.player_id AND r.muted_a = 1)
                            OR (r.b_id = ?1 AND r.a_id = a.player_id AND r.muted_b = 1))
      ORDER BY d.expires LIMIT 20`,
  )
    .bind(me.id, now)
    .all<{ code: string; games: string; expires: number; a: number }>();
  return results.map((r) => ({ ...r, games: JSON.parse(r.games) as IncomingRematch['games'] }));
}

/**
 * Marks that `me` was refused a rematch with `other` today: true only the first time in the UTC day, so the refusal is
 * counted once (server/duelStats.ts) and asking again writes nothing (the update then matches no row).
 */
export async function markBlocked(env: Env, me: string, other: string, now = Date.now()): Promise<boolean> {
  const day = new Date(now).toISOString().slice(0, 10);
  const res = await env.DB.prepare(
    `UPDATE rivalries SET blocked_a = CASE WHEN a_id = ?1 THEN ?3 ELSE blocked_a END, blocked_b = CASE WHEN b_id = ?1 THEN ?3 ELSE blocked_b END
      WHERE (a_id = ?1 AND b_id = ?2 AND blocked_a IS NOT ?3) OR (b_id = ?1 AND a_id = ?2 AND blocked_b IS NOT ?3)`,
  )
    .bind(me, other, day)
    .run();
  return res.meta.changes > 0;
}

/** `me` mutes their rivalry with `other`: they stop seeing it and receive no rematch from them. */
export const muteRivalry = (env: Env, me: string, other: string) =>
  env.DB.prepare(
    `UPDATE rivalries SET muted_a = CASE WHEN a_id = ?1 THEN 1 ELSE muted_a END, muted_b = CASE WHEN b_id = ?1 THEN 1 ELSE muted_b END
      WHERE (a_id = ?1 AND b_id = ?2) OR (a_id = ?2 AND b_id = ?1)`,
  )
    .bind(me, other)
    .run();
