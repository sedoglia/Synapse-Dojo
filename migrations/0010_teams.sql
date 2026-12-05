-- Team challenges and group challenges (phase 3 of the duels, src/duel.ts and server/teams.ts).

-- kind gains 'team': two teams, 🔵 'a' (the challenger's) and 🟠 'b', of `seats` people each, playing the same game on
-- the same trials; each team's results are added up. Competition between teams with cooperation inside each team
-- (Tauer & Harackiewicz 2004). Players take seats a1…a5 and b1…b5 in duel_players.role, so the primary key
-- (duel_id, role) gives each seat to one person only.
-- grp: a group challenge, a team match posted in a private group of the leaderboard: only its members see it and
-- take a seat, without a link. Deleted with the duels' usual cleanup, or when the group no longer exists.
ALTER TABLE duels ADD COLUMN seats INTEGER;
ALTER TABLE duels ADD COLUMN grp TEXT;

CREATE INDEX duels_grp ON duels (grp, created);
