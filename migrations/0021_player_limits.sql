-- Caps on what one leaderboard profile may write in a day (server/board.ts spend): results sent ('submit') and changes
-- to groups and nickname ('account'). Without them a single profile could use up the database's daily writes.
-- n: units spent that UTC day. Deleted by the nightly cleanup once the day is over, and with the player.
CREATE TABLE player_limits (
  day TEXT NOT NULL,
  player_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, player_id, kind)
) WITHOUT ROWID;
