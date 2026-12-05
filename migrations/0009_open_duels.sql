-- Open challenges and real ghosts (phase 2 of the duels, src/duel.ts and server/duels.ts).

-- kind gains 'open': a challenge from a leaderboard member, shown on the challenge board to members whose level
-- in that game is within one step; the first who takes it plays it.
-- lang: the challenger's language. It names the link's preview in that language and, for the games that depend on
-- it (anagrams, word sprint, word vault, pairs), lets only people with the same language play them together.
-- ghost: for an open challenge, the ghost whose seed it reuses (see duel_ghosts): if nobody takes the challenge
-- within 24 hours, the challenger meets that ghost instead, declared as such.
ALTER TABLE duels ADD COLUMN lang TEXT;
ALTER TABLE duels ADD COLUMN ghost TEXT;

-- fresh: 1 when the second player had never played Synapse Dojo before opening the link. Only the challenger learns
-- it, for the «Bridge» achievement (someone started playing thanks to your link); nothing else about them is kept.
ALTER TABLE duel_players ADD COLUMN fresh INTEGER;

CREATE INDEX duels_board ON duels (kind, expires);

-- Ghosts: anonymous results of the first game of online duels, so that a later open challenge can reuse the same
-- trials (same seed, game and level) and be answered by a real person's play if nobody takes it in time.
-- A row is written as soon as someone starts a duel, with results NULL: the trials they have seen, so that they never
-- get them again even if they quit. Their result fills it when they finish; a game given up stays NULL, never a ghost.
-- No player id: owner is a keyed hash of it, only so that nobody ever meets their own ghost or plays the same
-- trials twice, and so that "Delete all data" deletes them too. name_code: the nickname shown ("the ghost of
-- Patient Owl 7"). lang: only for the word games. results: JSON, one DuelScore (see src/duel.ts).
-- Deleted after 30 days by the nightly cleanup.
CREATE TABLE duel_ghosts (
  id TEXT PRIMARY KEY,
  ex TEXT NOT NULL,
  level INTEGER NOT NULL,
  seed TEXT NOT NULL,
  lang TEXT,
  owner TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  results TEXT,
  created INTEGER NOT NULL
);

CREATE INDEX duel_ghosts_game ON duel_ghosts (ex, level, created);
CREATE INDEX duel_ghosts_seed ON duel_ghosts (seed);
CREATE UNIQUE INDEX duel_ghosts_owner_seed ON duel_ghosts (owner, seed);
CREATE INDEX duel_ghosts_created ON duel_ghosts (created);
