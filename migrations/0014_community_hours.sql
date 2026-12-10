-- The anonymous 7-day count of people who trained becomes a rolling window of 168 hours instead of 7 calendar days,
-- so it no longer drops at midnight, when a whole day leaves the window and the new one starts from zero.
-- community_days stays: it caps how many signals one network can add per day and per hour (see ping.ts).
-- hour: start of a UTC clock hour, in hours since 1970; n: signals accepted in it. Deleted after 2 weeks by the
-- nightly cleanup.
CREATE TABLE community_hours (
  hour INTEGER PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0
);

-- The signals counted so far have only a day: each day's total goes to its noon (UTC), so the number doesn't start
-- again from zero.
INSERT INTO community_hours (hour, n)
SELECT unixepoch(day || ' 12:00:00') / 3600, SUM(n) FROM community_days GROUP BY day;
