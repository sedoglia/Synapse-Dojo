-- 0014 put each day's signals counted before the hours were kept at its noon (UTC). With a 168-hour window that
-- adds a whole day back until noon (day D-7 is still in it while day D already counts) and removes a whole day at
-- once every noon for a week: the drop the hourly count was meant to end, moved from midnight to midday.
-- Each of those days is spread over its 24 hours instead (today's only over the hours already gone by), so the old
-- days leave the window an hour at a time. The rows moved are the noon rows of days that have begun; applied before
-- today's noon, none of them holds signals counted by the hour.
CREATE TABLE community_seed AS
SELECT hour - 12 AS day_start, n, MIN(24, MAX(1, unixepoch() / 3600 - (hour - 12))) AS span
FROM community_hours
WHERE hour % 24 = 12 AND hour - 12 <= unixepoch() / 3600;

DELETE FROM community_hours WHERE hour IN (SELECT day_start + 12 FROM community_seed);

WITH RECURSIVE h(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM h WHERE i < 23)
INSERT INTO community_hours (hour, n)
SELECT s.day_start + h.i, s.n / s.span + (CASE WHEN h.i < s.n % s.span THEN 1 ELSE 0 END)
FROM community_seed s JOIN h ON h.i < s.span
WHERE s.n / s.span + (CASE WHEN h.i < s.n % s.span THEN 1 ELSE 0 END) > 0
ON CONFLICT (hour) DO UPDATE SET n = n + excluded.n;

DROP TABLE community_seed;
