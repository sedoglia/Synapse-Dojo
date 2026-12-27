import { isMember, networkHash, readBody, type Handler } from '../../../server/board';
import { GROUP_PER_DAY, MAX_SEATS, MIN_LINK_SEATS } from '../../../server/teams';
import { countStat, type StatMetric } from '../../../server/duelStats';
import { REMATCH_WAITING, neutralGame, rematchFrom, rematchesWaiting, rivalByName } from '../../../server/rematch';
import {
  DUELS_PER_HOUR,
  LANG_GAMES,
  OPEN_WAITING,
  OPEN_PER_PLAYER,
  authenticateDueler,
  cleanLang,
  fail,
  insertDuel,
  json,
  openWaiting,
  parseGames,
  tooMany,
  type Kind,
} from '../../../server/duels';

/**
 * POST /api/duels { kind: 'duel' | 'series' | 'open' | 'team', games: [{ ex, level }], lang?, seats?, group? } — the
 * challenger starts a duel and plays at once: the server draws the seed and records when the challenger started.
 * Returns { code, seed }.
 * An open challenge (anyone who duels online, members and guests, a few a day) reuses, when there is one, the seed of a ghost: someone
 * else's real result on the same game and level, which the challenger meets if nobody takes the challenge in time.
 * A team match ('team', one game) has `seats` people per team, the challenger in the first seat of team 🔵; with
 * `group` it is a group challenge, posted in that private group of the leaderboard (its members only, a few a day).
 * With `rival` (a nickname code) it is a direct rematch from a private rivalry (server/rematch.ts): one game, the one
 * the server picks on neutral ground (GET /api/duels/rematch), delivered to that person only, with no link.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const me = await authenticateDueler(request, env);
  if (!me) return fail(401, 'unauthorized');
  const now = Date.now();
  const net = await networkHash(request, `duel|${env.TURNSTILE_SECRET ?? ''}`);
  const usage = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM duels WHERE net = ?1 AND created > ?2) AS recent,
            (SELECT COUNT(*) FROM duel_players p JOIN duels d ON d.id = p.duel_id
              WHERE p.player_id = ?3 AND d.closed IS NULL AND d.expires > ?4) AS open`,
  )
    .bind(net, now - 3_600_000, me.id, now)
    .first<{ recent: number; open: number }>();
  if ((net && (usage?.recent ?? 0) >= DUELS_PER_HOUR) || (usage?.open ?? 0) >= OPEN_PER_PLAYER) return tooMany();

  const body = await readBody(request);
  if (!body) return fail(400, 'bad_body');
  const games = parseGames(body.kind, body.games);
  if (!games) return fail(400, 'bad_games');
  const lang = cleanLang(body.lang);
  // The word games are played only between people with the same language: the duel needs to know which.
  if (games.some((g) => LANG_GAMES.includes(g.ex)) && !lang) return fail(400, 'bad_lang');

  let seats: number | null = null;
  let group: string | null = null;
  if (body.kind === 'team') {
    group = typeof body.group === 'string' && /^[0-9a-f-]{36}$/.test(body.group) ? body.group : null;
    if (body.group !== undefined && !group) return fail(400, 'bad_group');
    const min = group ? 1 : MIN_LINK_SEATS;
    if (!Number.isInteger(body.seats) || (body.seats as number) < min || (body.seats as number) > MAX_SEATS) return fail(400, 'bad_seats');
    seats = body.seats as number;
    if (group) {
      if (me.guest) return fail(403, 'members_only');
      if (!(await isMember(env.DB, group, me.id))) return fail(403, 'not_member');
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM duels WHERE grp = ? AND created > ?')
        .bind(group, now - 24 * 3_600_000)
        .first<{ n: number }>();
      if ((recent?.n ?? 0) >= GROUP_PER_DAY) return fail(429, 'group_limit');
    }
  }

  if (body.kind === 'open' && (await openWaiting(env, me.id, now)) >= OPEN_WAITING) return fail(429, 'open_limit');

  let target: { id: string; name: number } | null = null;
  let after: StatMetric | null = null;
  if (body.rival !== undefined) {
    if (body.kind !== 'duel' || !Number.isInteger(body.rival)) return fail(400, 'bad_rival');
    const rival = await rivalByName(env, me.id, body.rival as number);
    if (!rival || rival.mutedByMe) return fail(404, 'not_found');
    // Neutral ground: only the game the server picked, never one the challenger chose.
    if (games[0].ex !== (await neutralGame(env, me.id, rival))) return fail(409, 'rematch_game');
    const waiting = await rematchesWaiting(env, me.id, rival.other, now);
    if (waiting.toTarget) return fail(409, 'rematch_pending');
    if (await rematchFrom(env, me.id, rival.other, now)) return fail(409, 'rematch_incoming');
    if (waiting.total >= REMATCH_WAITING) return fail(429, 'rematch_limit');
    target = { id: rival.other, name: rival.name };
    // How the challenger's last duel with this rival ended, from their side (a rivalry is stored with a_id < b_id).
    const last = (rival.history.at(-1)?.r ?? 0) * (me.id < rival.other ? 1 : -1);
    after = last > 0 ? 'after_win' : last < 0 ? 'after_loss' : 'after_draw';
  }

  const created = await insertDuel(
    env,
    me,
    { kind: body.kind as Kind, games, lang, net, seats, group, rematch: body.rematch === true || target !== null, target },
    now,
  );
  if (!created) return fail(500, 'code_generation_failed');
  if (created === 'open_limit') return fail(429, 'open_limit');
  const { code, seed } = created;
  if (after) await countStat(env.DB, 'direct', after, now).run();
  return json({ code, seed }, 201);
};
