-- The championship (src/sudoku/league.ts, server/sudoku.ts): the groups of a week are made by division alone, people of
-- every belt together, and four weeks make a season.

-- The groups made until now were numbered within a belt: they keep their people, under numbers of their own (from
-- 1000 up, one block per belt), so that a week half played ends as it began.
UPDATE sudoku_league SET grp = 1000 * (belt + 1) + grp;
DROP INDEX sudoku_league_group;
CREATE INDEX sudoku_league_group ON sudoku_league (week, division, grp);

-- One row per player and season: the sum of their best 3 weeks and the highest division they played in. It is the
-- season's standings and, once over, the badge the player keeps for as long as they are here.
CREATE TABLE sudoku_season (
  season INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  division INTEGER NOT NULL,
  pts INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (season, player_id)
);
CREATE INDEX sudoku_season_rank ON sudoku_season (season, pts);
CREATE INDEX sudoku_season_player ON sudoku_season (player_id);
