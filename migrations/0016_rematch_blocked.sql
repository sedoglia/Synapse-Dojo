-- A refused direct rematch (functions/api/duels/rematch.ts) is counted in duel_stats ('direct', 'blocked') at most once
-- a UTC day per player and rivalry, so asking again and again writes nothing to the database.
-- blocked_a: the day a_id was last counted; blocked_b: the same for b_id. Deleted with the rivalry.
ALTER TABLE rivalries ADD COLUMN blocked_a TEXT;
ALTER TABLE rivalries ADD COLUMN blocked_b TEXT;
