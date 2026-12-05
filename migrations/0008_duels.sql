-- Duels between friends (src/duel.ts): two people play the same trials at the same level, at different times.
-- No names, emails or IPs: random ids, generated nicknames and each game's result (right answers and time).
-- Deleted 7 days after the end (or after expiring) by the nightly cleanup.

-- kind: 'duel' (one game) or 'series' (three games, best of three); games: JSON [{ "ex": id, "level": n }].
-- seed: draws the trials, given to the second player only when they start. expires: the challenger has 1 hour to
-- play, then the other player has 24 hours. closed: when both finished. net: keyed hash of the creator's network
-- (never the address itself), only to cap how many duels one network can create in an hour.
CREATE TABLE duels (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  games TEXT NOT NULL,
  seed TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  closed INTEGER,
  net TEXT
);

CREATE INDEX duels_net ON duels (net, created);
CREATE INDEX duels_closed ON duels (closed);
CREATE INDEX duels_expires ON duels (expires);

-- role: 'a' the challenger, who plays first; 'b' whoever answered first with the link.
-- player_id: a leaderboard player or a duel guest; name_code: their generated nickname.
-- results: JSON, one entry per game: { m, ok, n, of?, ms, marks } (see DuelScore in src/duel.ts).
CREATE TABLE duel_players (
  duel_id TEXT NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  player_id TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  started INTEGER NOT NULL,
  finished INTEGER,
  results TEXT,
  PRIMARY KEY (duel_id, role)
);

CREATE INDEX duel_players_player ON duel_players (player_id);

-- People who duel without joining the leaderboard: a random id, the hash of a random secret and a nickname.
-- net: keyed hash of the network, to cap how many guests one network can create in an hour.
-- Deleted after 30 days without duels.
CREATE TABLE duel_guests (
  id TEXT PRIMARY KEY,
  secret_hash TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  created INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  net TEXT
);

CREATE INDEX duel_guests_net ON duel_guests (net, created);
CREATE INDEX duel_guests_last_seen ON duel_guests (last_seen);
