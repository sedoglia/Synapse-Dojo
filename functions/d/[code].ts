import type { Handler } from '../../server/board';
import { isDuelCode, normalizeDuelCode, type Game } from '../../server/duels';

/**
 * GET /d/:code — a duel link (synapsedojo.com/d/K7P2QX8M) opens the game on that duel (see src/duel.ts).
 *
 * The page also carries the link's preview for chat apps (WhatsApp, Telegram…), which read it without running any
 * script: "Curious Fox 12 challenges you to Flanker", in the challenger's language, the one their message is in.
 * The texts come from dist/duel-preview/<lang>.json, written from the app's locales by scripts/build-seo-pages.mjs.
 * Only a duel the challenger has finished is described; nothing about the result, ever. People are sent on at once.
 * A team match (the challenger takes seat a1) reads "… invites you to a team challenge".
 * The image is the game's card (public/duel-cards/, drawn by scripts/build-duel-cards.mjs), or the series card.
 */
interface Preview {
  adjectives: string[];
  animals: string[];
  nick: string;
  games: Record<string, string>;
  title: string;
  titleSeries: string;
  titleTeam?: string;
  desc: string;
}

const SITE = 'https://synapsedojo.com';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fill = (s: string, params: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(params[k] ?? m));

async function describe(env: Parameters<Handler>[0]['env'], request: Request, code: string) {
  if (!env.ASSETS) return null;
  const row = await env.DB.prepare(
    `SELECT d.kind, d.games, d.lang, d.grp, a.name_code FROM duels d
      JOIN duel_players a ON a.duel_id = d.id AND a.role IN ('a', 'a1')
      WHERE d.code = ? AND a.finished IS NOT NULL AND d.closed IS NULL AND d.expires > ?`,
  )
    .bind(code, Date.now())
    .first<{ kind: string; games: string; lang: string | null; grp: string | null; name_code: number }>();
  // An open challenge has no link, and a group challenge is seen only by its group's members.
  if (!row || row.kind === 'open' || row.grp) return null;
  const get = (lang: string) => env.ASSETS!.fetch(new URL(`/duel-preview/${lang}.json`, request.url));
  let res = await get(row.lang && /^[\w-]+$/.test(row.lang) ? row.lang : 'en');
  if (!res.ok) res = await get('en');
  if (!res.ok) return null;
  const p = (await res.json()) as Preview;
  const a = p.adjectives.length;
  const n = p.animals.length;
  const c = row.name_code;
  const name = fill(p.nick, { adj: p.adjectives[c % a], animal: p.animals[Math.floor(c / a) % n], n: Math.floor(c / (a * n)) % 100 });
  const list = JSON.parse(row.games) as Game[];
  const games = list.map((g) => p.games[g.ex] ?? g.ex);
  const pattern = row.kind === 'series' ? p.titleSeries : row.kind === 'team' ? (p.titleTeam ?? p.title) : p.title;
  const title = fill(pattern, { name, game: games.join(' · ') });
  const card = row.kind === 'series' || list.length !== 1 || !/^\w+$/.test(list[0].ex) ? 'series' : list[0].ex;
  return { title: `⚔️ ${title}`, desc: p.desc, lang: row.lang ?? 'en', image: `${SITE}/duel-cards/${card}.jpg` };
}

export const onRequestGet: Handler = async ({ request, env, params }) => {
  const code = normalizeDuelCode(params.code);
  const to = isDuelCode(code) ? `/?duel=${code}` : '/';
  const info = isDuelCode(code) ? await describe(env, request, code).catch(() => null) : null;
  if (!info) return Response.redirect(new URL(to, request.url).toString(), 302);
  const html = `<!doctype html>
<html lang="${esc(info.lang)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(info.title)}</title>
<link rel="canonical" href="${SITE}/">
<meta property="og:site_name" content="Synapse Dojo">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(info.title)}">
<meta property="og:description" content="${esc(info.desc)}">
<meta property="og:image" content="${info.image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(info.title)}">
<meta property="og:url" content="${SITE}/d/${code}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${to}">
</head><body><p><a href="${to}">${esc(info.title)}</a></p></body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      // A page with no script, no style and one image: nothing else may load, and nobody may frame it.
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
};
