// Team matches and group challenges (phase 3 of the duels): the shared code of functions/api/duels/ and
// functions/api/groups/[id]/challenges.ts. See src/duel.ts on the client and migrations/0010_teams.sql.
//
// Two teams, 🔵 'a' (the challenger's) and 🟠 'b', of the same size, play one game on the same trials at the same
// level; each team's results are added up. Competition between teams with cooperation inside each team raises
// intrinsic motivation more than a contest between individuals (Tauer & Harackiewicz 2004). A team match travels by
// link like a duel (family against family), or is posted in a private group of the leaderboard, where only its
// members see it and take a seat (a group challenge).
import { isMember, type Env } from './board';
import { FINISH_GRACE, duelLang, view, type DuelRow, type Game, type PlayerRow } from './duels';

/** People per team: from 1 (a duel inside a group) to 5; a team match by link has at least 2. */
export const MAX_SEATS = 5;
export const MIN_LINK_SEATS = 2;
/** Group challenges a group can have in 24 hours: enough for a family, not a flood. */
export const GROUP_PER_DAY = 5;
/** How many of a group's challenges its page lists (the newest first). */
export const GROUP_LIST = 20;

export type Team = 'a' | 'b';
export const teamOf = (p: PlayerRow) => p.role[0] as Team;
const seatOf = (p: PlayerRow) => Number(p.role.slice(1));
export const isTeamRole = (v: unknown): v is Team => v === 'a' || v === 'b';

/** Seats a team still has free, in order: the next person takes the first. */
export function freeSeats(duel: DuelRow, players: PlayerRow[], team: Team): string[] {
  const taken = new Set(players.filter((p) => teamOf(p) === team).map((p) => p.role));
  return Array.from({ length: duel.seats ?? 0 }, (_, i) => `${team}${i + 1}`).filter((r) => !taken.has(r));
}

/**
 * Where a team match stands. 'open' until the challenger has played (only they see it); 'waiting' while seats can be
 * taken and played; 'done' when every seat has played, or at the deadline if both teams have at least one result
 * (an empty or unplayed seat adds nothing to its team); 'expired' if one team never played.
 */
export function teamStatus(duel: DuelRow, players: PlayerRow[], now = Date.now()): 'open' | 'waiting' | 'done' | 'expired' {
  const creator = players.find((p) => p.role === 'a1');
  const seats = duel.seats ?? 0;
  if (!creator?.finished) return now < duel.expires ? 'open' : 'expired';
  if (players.length === 2 * seats && players.every((p) => p.finished)) return 'done';
  if (now < duel.expires) return 'waiting';
  // Someone who started in time may still finish within the grace period.
  if (players.some((p) => !p.finished && p.started < duel.expires) && now < duel.expires + FINISH_GRACE) return 'waiting';
  const played = (team: Team) => players.some((p) => teamOf(p) === team && p.finished);
  return played('a') && played('b') ? 'done' : 'expired';
}

/** Whether the team match closes now that this seat has finished: every seat taken and played. */
export const allPlayed = (duel: DuelRow, players: PlayerRow[], finishing: string) =>
  players.length === 2 * (duel.seats ?? 0) && players.every((p) => p.finished || p.role === finishing);

/**
 * The team match as one person sees it: both teams with each member's nickname and whether they have played; the
 * results only to those who played in it, their own at once and everyone's once the match is over. A member of the
 * group who did not play sees who played, never the results. The seed is never sent here.
 */
export function teamView(duel: DuelRow, players: PlayerRow[], me: string | null, now = Date.now()) {
  const st = teamStatus(duel, players, now);
  const mine = players.find((p) => p.player_id === me);
  const side = (team: Team) =>
    players
      .filter((p) => teamOf(p) === team)
      .sort((x, y) => seatOf(x) - seatOf(y))
      .map((p) => ({
        name: p.name_code,
        done: !!p.finished,
        ...(p === mine ? { me: true } : {}),
        ...(p.results && mine && (st === 'done' || p === mine) ? { results: JSON.parse(p.results) as unknown[] } : {}),
      }));
  const games = JSON.parse(duel.games) as Game[];
  return {
    code: duel.code,
    kind: duel.kind,
    games,
    status: st,
    expires: duel.expires,
    a: players.find((p) => p.role === 'a1')?.name_code ?? 0,
    b: null,
    role: mine ? teamOf(mine) : null,
    ghost: false,
    lang: duelLang(games, duel.lang),
    /** For the challenger: someone on either team had never played before this link («Bridge»). */
    bNew: mine?.role === 'a1' && players.some((p) => p.fresh === 1),
    results: {},
    seats: duel.seats ?? 0,
    group: duel.grp,
    teams: { a: side('a'), b: side('b') },
  };
}

/** Who may see a team match: anyone with the link, or for a group challenge only the group's members and players. */
export async function canSee(env: Env, duel: DuelRow, players: PlayerRow[], me: { id: string; guest: boolean } | null) {
  if (!duel.grp) return true;
  if (!me) return false;
  return players.some((p) => p.player_id === me.id) || (!me.guest && (await isMember(env.DB, duel.grp, me.id)));
}

/** A duel or a team match, as `me` sees it. */
export const anyView = (duel: DuelRow, players: PlayerRow[], me: string | null, now = Date.now()) =>
  duel.kind === 'team' ? teamView(duel, players, me, now) : view(duel, players, me, now);
