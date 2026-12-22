-- The time zone's name ("Europe/Rome") next to its offset: when the clocks change, server/push.ts moves the UTC minute
-- of a reminder so that it still goes at the hour the person chose. Null for reminders saved before this: the app sends
-- the name the next time it is opened.
ALTER TABLE push_subs ADD COLUMN zone TEXT;
