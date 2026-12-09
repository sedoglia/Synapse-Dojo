-- Direct rematch from a private rivalry (server/rematch.ts): a duel addressed to one person, with no link. It shows up in
-- their app when they open it, never as a notification, and expires unanswered like any duel.
-- target: the player it is for (a leaderboard player or a duel guest); target_name: their nickname, for the challenger's
-- list. Both go with the duel when it is deleted (7 days after it ends).
ALTER TABLE duels ADD COLUMN target TEXT;
ALTER TABLE duels ADD COLUMN target_name INTEGER;
CREATE INDEX duels_target ON duels (target, expires);

-- A player can mute one rivalry: they no longer see it and receive no rematch from that person, who is never told.
-- muted_a: a_id muted it; muted_b: b_id did. Deleted with the rivalry.
ALTER TABLE rivalries ADD COLUMN muted_a INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rivalries ADD COLUMN muted_b INTEGER NOT NULL DEFAULT 0;
