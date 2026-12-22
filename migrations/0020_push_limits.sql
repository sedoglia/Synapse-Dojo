-- Caps on saving the reminders (POST /api/push, server/push.ts allowPushSave), which needs no account: without them a
-- loop could use up the database's daily writes and fill it with made-up push addresses.
-- net: keyed hash of the sender's network and the day (never the address itself, and not comparable across days), or
-- '*' for everyone together; n: saves that day; hour_start / hour_n: start of the current clock hour (ms) and saves in it.
-- Rows are deleted by the nightly cleanup once their day is over.
CREATE TABLE push_limits (
  day TEXT NOT NULL,
  net TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  hour_start INTEGER NOT NULL DEFAULT 0,
  hour_n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, net)
) WITHOUT ROWID;
