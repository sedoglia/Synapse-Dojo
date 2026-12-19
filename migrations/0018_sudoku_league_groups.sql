-- The group of 20 a player sits in for the week, fixed when they join (server/sudoku.ts joinWeek): showing a league
-- then reads only that group, not everyone of the same belt and division.
ALTER TABLE sudoku_league ADD COLUMN grp INTEGER NOT NULL DEFAULT 0;

-- The weeks already played: the same groups the old reading made, in the order people joined.
UPDATE sudoku_league SET grp = (
  SELECT (r.n - 1) / 20 FROM (
    SELECT week, player_id, ROW_NUMBER() OVER (PARTITION BY week, belt, division ORDER BY joined, player_id) AS n FROM sudoku_league
  ) r
  WHERE r.week = sudoku_league.week AND r.player_id = sudoku_league.player_id
);

DROP INDEX sudoku_league_group;
CREATE INDEX sudoku_league_group ON sudoku_league (week, belt, division, grp);
