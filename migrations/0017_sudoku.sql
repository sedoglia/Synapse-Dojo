-- The Sudoku Dojo online (server/sudoku.ts): the daily sudoku of each belt, the weekly belt leagues, the roll of
-- belts and the grids already counted. Players are leaderboard members or duel guests (authenticateDueler); nothing
-- here holds a name, only the nickname code. The challenges reuse the duel tables (game 'sudoku').

-- Today's sudoku, one row per player, belt and day: the time to beat inside a belt and the moves for the reveal of
-- the duel of the day. Kept 3 days.
CREATE TABLE sudoku_daily (
  day TEXT NOT NULL,          -- the grid's date, "YYYY-MM-DD" (the player's own day)
  belt INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  ms INTEGER NOT NULL,        -- time with penalties: +20 s a mistake, +60 s a hint
  hints INTEGER NOT NULL,
  errors INTEGER NOT NULL,
  seq TEXT NOT NULL,          -- JSON: cells in the order they were filled, and when (tenths of a second)
  created INTEGER NOT NULL,
  PRIMARY KEY (day, belt, player_id)
);
CREATE INDEX sudoku_daily_rank ON sudoku_daily (day, belt, ms);

-- Weekly belt leagues: groups of 20 people of the same belt and division, in the order they joined the week.
CREATE TABLE sudoku_league (
  week TEXT NOT NULL,         -- ISO week, "2026-W51"
  player_id TEXT NOT NULL,
  name_code INTEGER NOT NULL,
  belt INTEGER NOT NULL,      -- the player's belt when they joined the week: it stays for the week
  division INTEGER NOT NULL,  -- 0 Bronze, 1 Silver, 2 Gold, 3 Diamond
  pts INTEGER NOT NULL DEFAULT 0,
  day_counts TEXT NOT NULL DEFAULT '[0,0,0,0,0,0,0]',
  joined INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (week, player_id)
);
CREATE INDEX sudoku_league_group ON sudoku_league (week, belt, division, joined);

-- The division a player is in, carried from week to week (promotions are worked out when they join a new week).
CREATE TABLE sudoku_divisions (
  player_id TEXT PRIMARY KEY,
  division INTEGER NOT NULL,
  week TEXT NOT NULL
);

-- The roll of belts: how many people hold each belt. Not a ranking: only the counts are ever shown.
CREATE TABLE sudoku_belts (
  player_id TEXT NOT NULL,
  belt INTEGER NOT NULL,
  earned TEXT NOT NULL,       -- "YYYY-MM-DD"
  PRIMARY KEY (player_id, belt)
);
CREATE INDEX sudoku_belts_belt ON sudoku_belts (belt);

-- Grids already counted for the league, so the same grid never pays twice. Kept 8 days.
CREATE TABLE sudoku_counted (
  player_id TEXT NOT NULL,
  ref TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (player_id, ref)
);
CREATE INDEX sudoku_counted_created ON sudoku_counted (created);

-- Optional reminders (server/push.ts): at most one a day, at the hour and on the days the person chose. A row is a
-- browser's push address, nothing else about the person; the app can delete it at any time.
CREATE TABLE push_subs (
  id TEXT PRIMARY KEY,
  secret_hash TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  minute INTEGER NOT NULL,    -- minute of the day, UTC, when the reminder may go (0-1439)
  days INTEGER NOT NULL,      -- bit 0 Monday … bit 6 Sunday, in the person's own week
  tz INTEGER NOT NULL,        -- minutes to add to UTC for the person's time zone
  lang TEXT NOT NULL,
  daily INTEGER NOT NULL,     -- 1: "today's sudoku is ready"
  duels INTEGER NOT NULL,     -- 1: "someone played your challenge"
  player_id TEXT,             -- the duel identity, only for the challenge notices
  last_sent TEXT,             -- the person's own day of the last reminder: one a day at most
  fails INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX push_subs_minute ON push_subs (minute);
CREATE INDEX push_subs_player ON push_subs (player_id);
