-- The unexpected errors of the API (status 500), written by functions/api/_middleware.ts (server/apiErrors.ts) because
-- Cloudflare Pages keeps no logs. Nothing about who was asking: no address, no identity, no request content.
-- route: the path with every code or id replaced by '*'; message: the error's text, shortened, without ids or quoted
-- text; ms: how long the request had been running. At most 100 rows a day, deleted by the nightly cleanup after 30 days.
CREATE TABLE api_errors (
  day TEXT NOT NULL,
  id TEXT NOT NULL,
  at INTEGER NOT NULL,
  method TEXT NOT NULL,
  route TEXT NOT NULL,
  message TEXT NOT NULL,
  ms INTEGER NOT NULL,
  PRIMARY KEY (day, id)
) WITHOUT ROWID;
