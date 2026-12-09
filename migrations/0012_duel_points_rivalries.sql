-- The «Challenges» leaderboard and the private rivalries (server/duelPoints.ts, docs/basi-scientifiche.md §2.11).
--
-- Challenge points live in `entries` like the other boards, in a row with ex = '_duels' per player and week (UTC):
-- points, points_at and day_counts (the points earned on each weekday, Monday first, capped at 15 a day). They count
-- how many challenges someone plays and with how many different people, never who wins: winner and loser get the
-- same points. Only leaderboard members have them; the row goes with the old weeks like the others.
--
-- pts: the challenge points this seat was credited with (NULL until the duel ends; 0 for a guest, a capped day or a
-- third duel in a day with the same opponent); pts_day: the UTC day it was credited, to cap duels with the same
-- opponent at 2 a day and to recognise a new opponent in the week.
ALTER TABLE duel_players ADD COLUMN pts INTEGER;
ALTER TABLE duel_players ADD COLUMN pts_day TEXT;
CREATE INDEX duel_players_pts ON duel_players (player_id, pts_day);

-- Private rivalries: two people (members or guests) who have finished at least two duels against each other see a
-- running score, only the two of them. a_id < b_id. history: JSON array of the last 10 one-on-one duels between them,
-- oldest first, each { r, c, t }: r = 1 if a won, -1 if b won, 0 for a draw; c = 1 if decided by one right answer or
-- less (a close game); t = when it ended. Never the results themselves.
-- Deleted 60 days after their last duel, and with either player.
CREATE TABLE rivalries (
  a_id TEXT NOT NULL,
  b_id TEXT NOT NULL,
  history TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (a_id, b_id)
);
CREATE INDEX rivalries_b ON rivalries (b_id);
CREATE INDEX rivalries_updated ON rivalries (updated);
