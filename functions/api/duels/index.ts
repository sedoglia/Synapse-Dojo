import { isMember, networkHash, randomSecret, readBody, type Handler } from '../../../server/board';
import { GROUP_PER_DAY, MAX_SEATS, MIN_LINK_SEATS } from '../../../server/teams';
import {
  CHALLENGER_TIME,
  DUELS_PER_HOUR,
  LANG_GAMES,
  OPEN_PER_DAY,
  OPEN_PER_PLAYER,
  authenticateDueler,
  cleanLang,
  duelLang,
  fail,
  ghostOwner,
  json,
  newDuelCode,
  parseGames,
  pickGhost,
  seenBy,
  tooMany,
  touch,
} from '../../../server/duels';
import { countStat, statKind } from '../../../server/duelStats';

/**
 * POST /api/duels { kind: 'duel' | 'series' | 'open' | 'team', games: [{ ex, level }], lang?, seats?, group? } — the
 * challenger starts a duel and plays at once: the server draws the seed and records when the challenger started.
 * Returns { code, seed }.
 * An open challenge (leaderboard members only, a few a day) reuses, when there is one, the seed of a ghost: someone
 * else's real result on the same game and level, which the challenger meets if nobody takes the challenge in time.
 * A team match ('team', one game) has `seats` people per team, the challenger in the first seat of team 🔵; with
 * `group` it is a group challenge, posted in that private group of the leaderboard (its members only, a few a day).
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

  let seed = randomSecret().slice(0, 16);
  const owner = await ghostOwner(env, me.id);
  let ghost: string | null = null;
  if (body.kind === 'open') {
    if (me.guest) return fail(403, 'members_only');
    const today = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM duels d JOIN duel_players p ON p.duel_id = d.id AND p.role = 'a'
        WHERE d.kind = 'open' AND p.player_id = ? AND d.created > ?`,
    )
      .bind(me.id, now - 24 * 3_600_000)
      .first<{ n: number }>();
    if ((today?.n ?? 0) >= OPEN_PER_DAY) return fail(429, 'open_limit');
    const picked = await pickGhost(env, games[0], duelLang(games, lang), owner, now);
    if (picked) ({ id: ghost, seed } = picked);
  }

  const db = env.DB;
  let code = '';
  for (let i = 0; i < 5 && !code; i++) {
    const candidate = newDuelCode();
    if (!(await db.prepare('SELECT 1 FROM duels WHERE code = ?').bind(candidate).first())) code = candidate;
  }
  if (!code) return fail(500, 'code_generation_failed');
  const id = crypto.randomUUID();
  await db.batch([
    db.prepare('INSERT INTO duels (id, code, kind, games, seed, created, expires, net, lang, ghost, seats, grp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, code, body.kind, JSON.stringify(games), seed, now, now + CHALLENGER_TIME, net, lang, ghost, seats, group),
    db.prepare('INSERT INTO duel_players (duel_id, role, player_id, name_code, started) VALUES (?, ?, ?, ?, ?)')
      .bind(id, seats ? 'a1' : 'a', me.id, me.nameCode, now),
    seenBy(env, seed, games, lang, owner, me.nameCode, now),
    countStat(db, statKind({ kind: body.kind as string, grp: group }), 'created', now),
    // A rematch (the app says so) shows whether a duel makes people want another.
    ...(body.rematch === true ? [countStat(db, statKind({ kind: body.kind as string, grp: group }), 'rematches', now)] : []),
  ]);
  await touch(env, me);
  return json({ code, seed }, 201);
};
