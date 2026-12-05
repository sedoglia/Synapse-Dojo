-- Daily anonymous counts of the challenges, to see whether they spread (server/duelStats.ts, scripts/duel-stats.mjs).
-- One row per UTC day, kind of challenge and metric, with a number: never a player, a duel or a network.
-- kind: duel | series | open | team | group (a team match posted in a group) | all (the distinct challengers).
-- metric: created, rematches, opened, accepted, newcomers, done (counted when they happen); expired, ghost, done
-- (team matches closed at the deadline), counted by the nightly cleanup when it deletes a duel; challengers and
-- challengers7 (distinct challengers in the day and in the 7 days ending that day), set by the nightly cleanup.
CREATE TABLE duel_stats (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  metric TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, kind, metric)
);

-- Whether someone other than its players has opened the duel's link: «link opened» is counted once per duel.
ALTER TABLE duels ADD COLUMN opened INTEGER;
