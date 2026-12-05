import type { Handler } from '../../server/board';
import { isDuelCode, normalizeDuelCode } from '../../server/duels';

/**
 * GET /d/:code — a duel link (synapsedojo.com/d/K7P2QX8M) opens the game on that duel (see src/duel.ts). A function
 * rather than a rule in _redirects, because Pages does not fill placeholders in a redirect's query string.
 */
export const onRequestGet: Handler = async ({ request, params }) => {
  const code = normalizeDuelCode(params.code);
  const to = new URL(isDuelCode(code) ? `/?duel=${code}` : '/', request.url);
  return Response.redirect(to.toString(), 302);
};
