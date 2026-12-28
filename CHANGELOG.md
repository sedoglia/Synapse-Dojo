# Changelog

> *Read this in [Italiano](CHANGELOG.it.md).*

All notable changes to Synapse Dojo (called Synapse Gym until 0.6.0) are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Version numbers come from `package.json`, and each date is the day of the commit that set that version. A commit made after a version bump is listed under the next version, which is the first one to include it. The short code in parentheses is the Git commit.

## [0.67.1] - 2026-12-28

### Added

- **The devices in use each week**, counted anonymously (`src/community.ts`): the first opening of the app and, apart, the first training of the week, with the app and the browser apart, new or already used in an earlier week; one number a day per item, no identifier, and nothing with the count off. Privacy notice updated in 25 languages and a table in `scripts/duel-stats.mjs` (90f5242).

## [0.67.0] - 2026-12-28

### Changed

- **The first visit to the Sudoku Dojo plays at once**: instead of asking for a level, it offers an easy 9×9 grid with the aids on, one tap away; "I've never played" and the placement test stay below. The level is chosen under the first solved grid, beside today's sudoku, and the championship is offered from the second grid on; in 25 languages (ce60bc9).

## [0.66.2] - 2026-12-28

### Added

- **How many come back to train**, counted anonymously (`src/community.ts`): a device's first day and, once only, its first training 7 to 13 days later, with the app and the browser apart; one number a day per item, no identifier, and nothing with the count off. Privacy notice updated in 25 languages and a table in `scripts/duel-stats.mjs` (11113c7).

## [0.66.1] - 2026-12-28

### Added

- **Why a reminder could not be turned on**, counted anonymously: the taps on "Turn on" in the offer after a game and, when it fails, whether the cause was the network, the server or the browser; one number a day per item, like the other measures, and nothing with the count off. Privacy notice updated in 25 languages and one more line in `scripts/duel-stats.mjs` (7da02ec).

## [0.66.0] - 2026-12-28

### Added

- **"Full screen" on Android**: next to the brightness, in Settings and in the sudoku's "Aa" panel, it hides the phone's bars and buttons. The button bar has a colour of its own, which neither the themes nor the app's brightness change, and it dazzled next to a darkened page. It is off until chosen and comes back at the first tap when the app is opened again, in 25 languages (1770d6b).

### Changed

- **Guide, README and documents** updated (1770d6b).

## [0.65.1] - 2026-12-27

### Added

- **Bing is told about the changed pages** (`scripts/indexnow.mjs`): every deploy compares the pages with the ones online and reports those added, changed or removed to the IndexNow search engines, Bing included. Cloudflare's Crawler Hints does not do it for the pages, which are not cached. If the report fails, the site is published all the same and the addresses are sent the next time (16074ab).

## [0.65.0] - 2026-12-27

### Added

- **A home page for every language** (`scripts/build-seo-pages.mjs`, `index.html`): the app is at `/` in English and at `/it/`, `/de/`, `/fr/`… in the other 24 languages, each with its own title, description, link preview and text without JavaScript, linked to the others for search engines and listed in the sitemap (87d8204).

### Changed

- **Language of a first visit**: the one of the address, or the browser's at `/`; whoever has already played keeps the saved one (87d8204).
- **The text of `/` for search engines is in English**, no longer in Italian, and the title the app sets is in the language in use (87d8204).
- **Offline**, the home page of one language can stand in for another that was never opened (87d8204).
- **Invitation and transfer links** always start from the root (87d8204).

## [0.64.0] - 2026-12-27

### Changed

- **Welcome page in the Home's style** (`src/screens/onboarding.ts`): whoever has never played finds the Synapse Sudoku Dojo first, then the brain training, the daily challenge, the challenges, the Neuro Score and the leaderboard, in the same boxes and themes as the Home; on most phones both main buttons are on the first screen (55fa066).
- **«Aa» on the welcome page**: theme, brightness and text size can be chosen before the first game (55fa066).
- **Search engines**: title, description, link previews and structured data of the site name the Sudoku, and so do the «All games» pages in 25 languages, the guide and the manifest (55fa066).

### Fixed

- **The title in search results was only «Synapse Dojo»**: the app replaced the page's own when it started; now it says «Synapse Dojo: Sudoku & Brain Training» (55fa066).

## [0.63.0] - 2026-12-27

### Added

- **Sudoku championship** (`src/sudoku/league.ts`, `server/sudoku.ts`, `migrations/0023_sudoku_championship.sql`), in place of the belt leagues: weekly groups of 20 people of every belt, seasons of four stages of which the best three count, standings with the first five and the people nearby, and a badge for each season (2081cf6).
- **Weekly goal**: whoever reaches 25 points goes up a division, and so do the first five with at least 10; the page shows the way to the goal, the points to the next place and how last week went (2081cf6).
- **Invitation after a grid**: whoever has no online identity sees what the grid is worth and can join there and then (2081cf6).

### Changed

- **Points measured on one's own belt**: 3 for a grid of the belt, 5 for a harder one, 1 for an easier one or a 4×4, half with hints; 2 more for the first of the day and for every challenge solved; at most 20 a day. The white belt's grids and the exams count too (2081cf6).
- **Every season starts from Bronze** for everyone, the first one on 28 December (2081cf6).
- **Privacy, guide documents and tests** updated, texts in 25 languages; `npm run test:app -- 1/4` runs a part of the tests (2081cf6).

### Fixed

- **A promotion was lost by skipping a week**: within a season it now stays (2081cf6).

## [0.62.0] - 2026-12-27

### Added

- **"2 more waiting for you"**: on the Home, under "All challenges", how many more challenges wait beyond the one at the top, for Sudoku and for Train your mind, in 25 languages (bcec4ff).

## [0.61.0] - 2026-12-27

### Changed

- **"Waiting for you" on the Home**: the challenges waiting are all at the top, at most one for Sudoku and one for Train your mind, each in its own colour; one used to be at the top and the others in the "Challenges" box (17750e5).
- **"Not now"** is the ✕ of the line and brings the next challenge of the same kind (17750e5).
- **The bin of "Finish your challenge"** sits in the corner of the line, with "Resume" at full width (17750e5).
- **Guide and documents** updated, in 25 languages (17750e5).

### Fixed

- **Sudoku challenges on the Home**: the card is no longer violet and no longer says "at your level" for a nearby belt (17750e5).

## [0.60.3] - 2026-12-27

### Fixed

- **Sudoku buttons**: names such as “Candidates” no longer break in the middle on most phones; each button is as wide as its name needs. In languages with very long words some may still wrap (168b0bf).

## [0.60.2] - 2026-12-27

### Fixed

- **Limit of 5 open challenges**: requests sent at the same moment can no longer pass it together, whether they create a challenge, put a link challenge on the board or play the duel of the day (718f5f6).

## [0.60.1] - 2026-12-27

### Changed

- **Guide and README**: how the pages of challenges are laid out and where an open challenge is posted, in 25 languages (b890059).

### Fixed

- **Challenge headings** in Russian, Ukrainian, Persian and Portuguese: "Your turn" and "Waiting for you" now address the person the same way (b890059).

## [0.60.0] - 2026-12-27

### Changed

- **Simpler pages of challenges**: Sudoku and Train your mind are built the same way, with three boxes (who or what waits for you, a new challenge, your challenges), each in its own colour (50d8aff).
- **What waits for you on top**: rematches, results to reveal, seats in a team, the grid left halfway and the challenges to accept, each with its button (50d8aff).
- **Challenge someone** is the main button; friend, teams, couch, duel of the day and Arena are right below (50d8aff).
- **Shorter times** in the lists of Train your mind: the minutes show only with less than 3 hours to go (50d8aff).
- **Taller buttons** in the rivalries (50d8aff).

## [0.59.0] - 2026-12-27

### Changed

- **A simpler Sudoku menu**: three boxes like the Home's (daily sudoku, your belt, "Play more") instead of eight equal entries, in amber; it is little more than half as long (c5ac015).
- **Holiday Sudoku**: the tree sits in the box of the daily sudoku, which used to appear twice (c5ac015).
- **One filled button at a time**: what you left halfway, then today's sudoku, then the next step of the belt (c5ac015).
- **A larger bin** next to a grid in progress, in the Sudoku menu (c5ac015).

## [0.58.0] - 2026-12-27

### Added

- **Link not opened yet**: the list of challenges says when nobody has opened the link, with "Send the link" right below; for team matches and Sudoku too (c710a92).
- **On the board**: with no one to send the link to, the challenge can go on the board; the link keeps working and whoever comes first takes it. For one-game challenges and Sudoku (c710a92).
- **Anonymous count** of the link challenges put on the board, in `scripts/duel-stats.mjs` (c710a92).

### Changed

- **Challenge a friend**: the new name of the link challenge, not to be mistaken for "Challenge someone" on the Home, which looks for an opponent at your level (c710a92).
- **Sudoku challenges**: after playing, the link is always visible, to copy by hand (c710a92).
- **Guide, privacy notice and documents**: the news about links and the board, in 25 languages (c710a92, a2c38de).

## [0.57.1] - 2026-12-26

### Fixed

- **Challenges of Train your mind**: the Home said "Memory · Attention", now "9 skills" (945d3cf).
- **Guide**: the challenges on the Home are split between Sudoku and "Train your mind", and the brightness is among the Settings, in 25 languages (04aca36).

## [0.57.0] - 2026-12-26

### Changed

- **Separate challenges**: the box on the Home has two panels, Sudoku in amber and Train your mind in violet (it was "Other games"), each with who is waiting for you, "Challenge someone" and "All challenges" (d23dfe7).
- **"All challenges" without mixing**: the page of Train your mind no longer holds the Sudoku, and the Arena is on the Sudoku one (d23dfe7).
- **Four tiles in Train your mind**: the challenge of the day, the Neuro Score, Progress and the leaderboard have an icon and say where you stand (d23dfe7).

### Fixed

- **Text of the challenges**: it mentioned open challenges only; now also those with a link and on the same phone, in 25 languages (d23dfe7).

## [0.56.0] - 2026-12-26

### Changed

- **"All games" in plain sight on the Home**: the 40 games were behind the "Gym" line, easy to miss; now there is a button with a few icons right under the Workout (5e5b490).
- **A clearer name**: the Gym is called "All games" on its page, in the guide and in the first presentation too, in 25 languages (5e5b490).

## [0.55.1] - 2026-12-26

### Fixed

- **"All challenges" on the Home**: it led only to those of the other games; now there is one per kind, amber for the Sudoku and violet for the other games, each with the result to reveal or the challenge to finish of its own kind (5bc7810).
- **Long or very large text**: the two kinds of challenge go one under the other when they do not fit side by side (5bc7810).

## [0.55.0] - 2026-12-26

### Changed

- **Simpler Home**: plain cards with one strong button each, amber for the Sudoku and violet for the training, lines instead of tiles and few emoji; the page is about a third shorter (865cbc6).
- **Challenges on the Home**: one button for the Sudoku and one for the other games; challenges waiting, to finish or with a result to reveal appear only when there are any. The duel of the day, the Sudoku challenges and the Arena are in "All challenges" (865cbc6).
- **Level, XP and next achievement**: they are in Progress; the suggestion to join the leaderboard is now one line (865cbc6).

### Fixed

- **Settings always within reach**: with very large text on narrow screens the button no longer leaves the screen (865cbc6).

## [0.54.0] - 2026-12-26

### Added

- **Brightness**: a slider in the Aa panel of the sudoku and in Settings darkens the whole app down to 50%, with deeper texts and buttons when the light is low; the phone's screen does not change (815ff30).

### Changed

- **Transfer check**: a test makes sure that every piece of saved data reaches the new device, except the reminders, which belong to the old one (e31c172).

## [0.53.4] - 2026-12-26

### Changed

- **Guide in 25 languages**: it mentions vibration, very large text, the reminder as a notification and the Aa button of the sudoku, with theme, text size and "Big digits" (8f645a1).
- **README and scientific foundations**: updated reminders, number of sudoku grids (4,460), themes, file list and app size (8f645a1).

### Fixed

- **Guide and privacy notice on the leaderboard**: they no longer say that you can join only in Settings (8f645a1).
- **Guide on the data sent**: besides the date that counts who trains, it mentions the anonymous counts of the parts of the app used, as the privacy notice already did (8f645a1).
- **Workout length in the guide**: 10-15 minutes, as in the rest of the app (8f645a1).

## [0.53.3] - 2026-12-26

### Changed

- **Guide and Sudoku challenge texts**: they say that open challenges are for players of a nearby belt, not only the same one, and the guide points to the "Challenges" box on the Home screen (d29b970).
- **README and scientific foundations**: they describe the two-column box and the rule of one belt, two after 8 hours (d29b970).

## [0.53.2] - 2026-12-26

### Changed

- **Open Sudoku challenges seen by more people**: after 8 hours of waiting they show up to two belts away, as in the other games; before, they stayed within one belt until they expired (3a048e7).

## [0.53.1] - 2026-12-26

### Changed

- **"Challenges" box in two columns**: Sudoku in amber and the other games in violet, each with its own icon on every button (ddae590).
- **Way into the Synapse Sudoku Dojo**: on the Home screen it now looks like a button, not a title (ddae590).
- **Weekly leaderboard and next achievement**: they sit in the "Train your mind" box, which they depend on (ddae590).

### Fixed

- **"Finish your challenge" with no challenge begun**: it no longer appears for a grid only looked at or out of time; a bin gives up the one in progress (ddae590).
- **"Daily sudoku" button in the dark theme**: its text is easier to read (ddae590).

## [0.53.0] - 2026-12-26

### Added

- **"Challenges" box on the Home screen**: right under the Synapse Sudoku Dojo, with whoever is waiting for an answer, two buttons to post an open challenge (Sudoku or other games), the Sudoku challenges, the Arena, the duel of the day and all the other challenges (37f04c0).
- **A way into the Arena**: its page now has the buttons to join the leaderboard and to play a Sudoku challenge (37f04c0).

### Changed

- **Shorter Home screen**: secondary entries sit two on a line and "Open the Dojo" becomes an arrow on the Sudoku card; the suggestion to join the leaderboard is below the challenges (37f04c0).

### Fixed

- **Sudoku challenges never announced**: the "is waiting for you" card at the top of the Home screen only showed those of the other games, and Sudoku challenge results waiting to be revealed were not signalled (37f04c0).

## [0.52.4] - 2026-12-26

### Changed

- **Sudoku in the guide header**: the box at the top of the guide now mentions the Synapse Sudoku Dojo too; a tap opens the card that explains it (cbf49a7).

## [0.52.3] - 2026-12-26

### Fixed

- **Crack the Code with "Very large" text**: the game fits the screen without shrinking the text; when needed, the attempts left are cut down to a symbol and a number. Only with 6 or 7 very long clues a short scroll may be needed (774dd96).
- **"Unlock" button**: its word is no longer split in two, and the wrong code message no longer pushes the keys below the edge of the screen (774dd96).

## [0.52.2] - 2026-12-26

### Fixed

- **Crack the Code without scrolling**: on short screens the attempts and "Unlock" sit beside the dials, the clues are more compact and, when needed, the game drops the hint and the reminder of the rule. With "Very large" text a short scroll may still be needed (c3884c4).
- **Exit button**: in Crack the Code the padlock no longer covers it when the game is taller than the screen (c3884c4).

## [0.52.1] - 2026-12-26

### Fixed

- **Tangram on short screens**: the outline adapts to the height of the screen and the pieces sit four to a row, so they all stay in sight while being dragged (1bec174).
- **Crack the Code**: on short screens the padlock takes less room and both rows of notes can be seen (1bec174).
- **"Very large" text**: in Color clash, Word Sprint, Nonogram, 2048, Cross Movements, Rule switch, Memory Match and Story Memory long words and buttons no longer leave the screen; the same on the home screen, in the Gym, in Progress and in the Guide (1bec174).
- **Guide tabs**: their names are no longer cut in Thai, Tamil and Korean (1bec174).

## [0.52.0] - 2026-12-26

### Added

- **A choice of appearance**: Automatic, Light, Sepia, Dark and High contrast themes, and normal, large or very large text, across the whole app. Chosen in Settings or with the "Aa" button within the sudoku, offered once over the first grid; where the browser reports it, the text follows the size set in Android (ed64805).
- **Vibration separate from sounds**, with a switch of its own; it starts off for those who had turned the sounds off (ed64805).
- **Screen readers**: each sudoku cell says where it is, what it holds and whether it is wrong, a placed digit is announced, and so is the outcome of each answer in the games (ed64805).
- **Anonymous count** of who opens Appearance, changes the theme or a size and comes back to play with a look of their own, never which one; the privacy notice explains it (ed64805).

### Changed

- **A more readable sudoku**: larger digits and candidates, a keypad on two rows with "Erase" as big as a digit, clearer grid lines, mistakes underlined too (ed64805).
- **Every game reviewed**: contrast, tiny text and narrow buttons; in Choice reflex a sign goes with green and red (ed64805).

### Fixed

- **Big digits** no longer distorts the rows of the grid or cuts the candidates, and it enlarges the keypad too (ed64805).

## [0.51.2] - 2026-12-26

### Changed

- **Guide and documents**: the guide in the app, in 25 languages, the READMEs and the scientific foundations explain how to resume or delete a sudoku left halfway, and what happens to an exam, the placement test and the daily sudoku (a27828f).

## [0.51.1] - 2026-12-25

### Fixed

- **Daily sudoku played again**: after deleting it or replacing it with another grid, its clock starts from the time already spent instead of zero, because that time counts for today's board. Mistakes and hints start from zero. The question before deleting says that the time stays (ba23cd3).

## [0.51.0] - 2026-12-25

### Added

- **Delete the sudoku in progress**: a bin on the Home screen and in the Synapse Sudoku Dojo, and a button under the grid, delete the game left halfway, after asking. Belt, lessons and solved grids stay. An exam stops as a whole and starts again from the first grid; the placement test ends with the grids already solved (cab5956).

## [0.50.3] - 2026-12-25

### Added

- **Unexpected API errors**: the server keeps the text of its 500 errors for 30 days, with nothing about who was asking, at most 100 a day; `scripts/api-errors.mjs` lists them (fe19a7f).

## [0.50.2] - 2026-12-25

### Fixed

- **Android app stuck on its logo**: if the browser gives no answer within 5 seconds of the start, the app tries again; if there is still none after 7 more, it opens the site in an ordinary tab of the same browser, with the same progress. It needs the Android package with code 8 (264d746).
- **A network that gives no answer**: a page already kept for offline use opens after a wait of 4 seconds, instead of waiting for the network without a limit (264d746).

## [0.50.1] - 2026-12-24

### Changed

- **Anonymous count**: in the Synapse Sudoku Dojo it also includes how many people begin a grid after beginning one on an earlier day, without saying which day; privacy notice updated (17cc443).

### Fixed

- **Delete all data**: it also removes the marks of the Sudoku anonymous count kept on the device (17cc443).

## [0.50.0] - 2026-12-23

### Added

- **Reminders for every game**: after a game, after the daily challenge and when the plan is complete, the app offers an optional reminder for the daily challenge, at the time you choose and from the next day. The offer appears at most once a day and never again after two "No, thanks" or five days; in Settings you choose between the daily challenge and the sudoku (d4663a3).
- **What is new tomorrow**: the line about tomorrow's streak also appears after the first game of the day, not only when the plan is complete (d4663a3).

### Changed

- **Anonymous count**: it includes the reminder offers shown, accepted and declined, and the times the app is opened from a daily challenge reminder; privacy notice updated (d4663a3).

### Fixed

- **Reminders**: choosing a time that had just gone by sent one within minutes; now it comes the next day (d4663a3).

## [0.49.0] - 2026-12-22

### Added

- **Synapse Sudoku Dojo**: twice as many 9×9 grids, from 2,230 to 4,460, for every belt from yellow up and for the Diagonal and Killer variants; each has one solution only and none is another one shuffled (1059365).

### Changed

- **No grid repeated while there are new ones**: the app remembers every grid dealt on the device, those of the day and of the challenges included, no longer just the last 120; in free play one comes back only after all the others that fit. The list moves with the save to another device (1059365).
- **Daily sudoku**: from 7 January 2027 it uses the new grids too, in an order that repeats none for at least 144 days (1059365).
- **Challenges on the same phone**: they use every grid (1059365).
- **Online challenges**: those created from 7 January 2027 use all 3,740 classic grids; earlier ones, and the past games that stand in as opponents, stay on the grids they had (1de9a55).

## [0.48.11] - 2026-12-22

### Fixed

- **Offline use**: files of earlier versions no longer pile up on the device at each update; duel links, which are private, are not kept (c829084).
- **Synapse Sudoku Dojo**: each grid played freed its memory only at a key press, so almost never on phones (c829084).
- **Deleting your data**: the pending rematches sent to whoever leaves now go at once too, with their nickname (bb0274d).
- **Nightly cleanup**: if one part fails, the other still runs (bb0274d).
- **Sudoku reminders**: a push service that does not answer is dropped after 10 seconds and no longer holds up the others (bb0274d).

### Changed

- **Opening the app**: files already saved are read from the device, without writing them again each time (c829084).
- **Progress**: the best streak is worked out much faster for those who have trained for years (c829084).

### Removed

- Functions, styles and 19 texts per language the app no longer used (59f6c09).

## [0.48.10] - 2026-12-22

### Fixed

- **Guide**: the answer on where data is kept lists every case in which it leaves the device, online sudoku and reminders included, in all 25 languages (fc18f50).
- **Privacy notice**: the reminders' push address is deleted after a year with no changes and no reminders sent, as the server has done since 0.46.1 (fc18f50).
- **README and scientific foundations**: 24-hour anonymous count, app size, Holiday Sudoku, daily limits, online sudoku, reminders and test commands (c4ef0a4).

## [0.48.9] - 2026-12-22

### Security

- **Leaderboard**: only the game's exercises and the numbers that changed are saved, with a daily limit per profile, so none can use up the database's daily writes; past it the app keeps the results and sends them later (93b8df8).
- **Groups and nickname**: at most 30 changes a day per profile; leaving a group or removing a member is never refused (93b8df8).
- **Synapse Sudoku Dojo**: lower daily caps on the anonymous counts (93b8df8).

## [0.48.8] - 2026-12-22

### Security

- **Sudoku reminders**: saving them is limited to 20 an hour and 60 a day per network, and 2,000 a day in all, so a loop can't use up the database's daily writes; turning them off always works. The privacy notes say so in every language (bc78dee).

## [0.48.7] - 2026-12-22

### Fixed

- **Tangram**: on short screens the name of the figure, at the end of a puzzle, is shown in full (3631d3c).

## [0.48.6] - 2026-12-22

### Fixed

- **Team challenges**: the match closes, and counts once, even when the last two players finish together (dab7975).
- **Sudoku**: after importing progress, the belts reach the roll of belts even when the device keeps its own identity (461fb85).
- **Narrow screens**: texts and buttons stay on the screen in every language in Multi-Source Interference, Color clash, Word Sprint, Pairs, Market Stall, Memory Match (b9c18be).

## [0.48.5] - 2026-12-22

### Fixed

- **Bilateral Dual-Task**: on narrow screens both panels always stay on the screen, also when the time is up and in languages with long words (83c92da).
- **The wrong answer message**, once faded, no longer widens the page for a moment (559f478).

## [0.48.4] - 2026-12-22

### Fixed

- **Sudoku challenges**: one already received by the server, expired or deleted no longer stays to be finished (32756a1); "Skip" shows the complete grids in the reveal (d322124).
- **Leaderboard**: a guest who joins keeps their duels, rivalries and nickname (5918081, 7e86584); improvements left waiting from the day before are saved (f5d6ec3), and no empty upload goes when the week has changed (ada3e2d).
- **Duels**: one created while the list is being updated stays in the list (20b03d9); a result sent twice at once counts once in the anonymous counts (ceb8942).
- **Belts**: a new identity sends them to the roll again (45217fa).
- **Groups**: joining twice at once no longer gives an error (9dbbc46).
- **Reminders**: the chosen time stays the same when the clocks change and on a journey (e8508c7, 9968421); a server error is no longer shown as being offline (acb1841).
- **Synapse Sudoku Dojo**: "Another grid" always uses the technique chosen (f2485cc); the streak of the sudoku of the day goes past 60 days (5424591).
- **Tangram**: every keyboard shortcut works, not only the arrows (e023f3a).
- **Progress and Leaderboard**: the tabs no longer run off narrow screens (5e688c7).

## [0.48.3] - 2026-12-22

### Fixed

- **Sudoku challenges**: sending a result again no longer pays the XP and counts the grid again (c22430d); starting or accepting a challenge asks first if it would lose the one in progress (14ccc60); a challenge already completed is sent as soon as it is opened again (8732ca6).
- **Sudoku of the day**: finished after midnight, it still shows its result (e3c0faa); opening one already solved no longer throws confetti (fa5cec5).
- **Sudoku solved in more than two hours** are accepted by the server, up to the four hours the clock allows (02d3d27).
- **Reminders**: a time after 21:00 is respected instead of arriving at midnight (8b72bba); deleting all the data also turns the reminders off on the server (8262eb2); a push address with an invalid key is dropped after five errors (2fd6edf).
- **Crack the Code**: Enter tries the code once, even right after clicking the button (66f8f62).
- **Progress**: the best streak counts days in a row instead of right answers in a row, and "Active days" is translated in all 25 languages (9d79107).
- **Times with decimals** no longer lose a minute when rounded up (1cad2a0).
- **Offline**, links with parameters (a notification, a shared link) open the saved page (8a348eb).
- **Direct rematches** always find a game, even when the oldest duel was on one the server does not check (6fbd279).
- **Anonymous counts**: open challenges answered by a ghost are counted, those the challenger never played are not (d4c9bf5).

### Added

- **Regression tests**: `npm run test:regressions` for the server and `npm run test:app` for the screens, with no new dependency.

## [0.48.2] - 2026-12-20

### Fixed

- **A Sudoku duel counts in the anonymous 24-hour total** (`src/screens/sudokuChallenge.ts`): a finished Sudoku duel saved its result without sending the anonymous "someone trained" signal or the leaderboard summary, as every other game does. Someone who only played a duel that day was counted only the next time the app opened (d6750a1).

## [0.48.1] - 2026-12-20

### Added

- **Offer to turn on the reminder** (`src/screens/sudoku.ts`, `src/sudoku/save.ts`, `src/style.css`, `src/locales/*.ts`): right after a daily sudoku is solved, a box under the result offers the optional reminder ("Don't miss tomorrow's ornament!" during the holidays) and opens the existing reminders screen. It is not shown when the reminder is on or notifications are unavailable or blocked, and never again after two "No, thanks". Texts in all 25 languages (92d3953).

## [0.48.0] - 2026-12-20

### Added

- **Holiday Sudoku** (`src/screens/sudokuFeste.ts`, `src/screens/sudoku.ts`, `src/style.css`, `src/locales/*.ts`): from 24 December to 6 January a little tree at the top of the Synapse Sudoku Dojo gets one ornament for each daily sudoku solved, 14 in all, and the star lights up when it is complete. The event is announced from 20 December and the tree stays up until 13 January. The Home card of the Dojo shows "🎄 n/14" and the daily result says which ornament was just hung. It reads only the days already saved by the daily sudoku: no new data, no server change. Texts in all 25 languages (60e695e).

## [0.47.0] - 2026-12-20

### Added

- **Anonymous numbers of the Synapse Sudoku Dojo** (`src/board.ts`, `src/screens/sudoku.ts`, `src/screens/sudokuChallenge.ts`, `functions/api/funnel.ts`, `server/duelStats.ts`): with the same "Count me in the anonymous total" switch, the app tells the server at most once a day per device and item that the Dojo was opened, a grid begun or solved, which kind of grid (daily, free, lessons and practice, exam, variant, challenge, on the couch), a belt reached, and whether it came from a reminder or from the site. Only one number per day and item is kept, with no identifier and no network fingerprint, up to a daily cap (d844662).
- **Sudoku challenges counted apart** (`server/duelStats.ts`, `server/duels.ts`, `functions/api/duels/`): created, opened, accepted, newcomers, finished, expired and answered by a ghost, plus the distinct challengers for the Dojo's own K factor; they still count in the totals of every challenge (d844662).
- **Reminders and nightly snapshots** (`functions/api/push.ts`, `server/push.ts`, `server/sudoku.ts`): reminders turned on, off and sent; how many played the daily boards, are in the week's leagues and hold each belt, saved as counts before the cleanup deletes those rows (d844662).
- **Sudoku section in the report** (`scripts/duel-stats.mjs`): devices a day from opened to solved, the Dojo's share of people who trained, modes, belts, challenges with K and reminders (d844662).

### Changed

- **Settings and privacy policy** (`src/locales/*.ts`, `privacy.html`): the anonymous count explains the Dojo's items in all 25 languages (d844662).
- **Nightly cleanup** (`server/board.ts`): reads its batch in parts, so a new statistic never shifts the results it counts (d844662).

## [0.46.4] - 2026-12-20

### Changed

- **"Together" and "Your progress" in boxes too** (`src/screens/home.ts`, `src/style.css`): the same frame as the two paths, without a colour of their own, so only the Sudoku Dojo (amber) and the brain training (violet) stand out (cd635d0).
- **Level badges no longer named after belts** (`src/locales/*.ts`, `src/rewards.ts`): "Green belt" and "Black belt" (player levels 5 and 10) are now "Expert" and "Master" in all 25 languages, with a new icon for the first, so they are not mistaken for the belts of the Synapse Sudoku Dojo. Badges already earned are kept (cd635d0).

## [0.46.3] - 2026-12-20

### Changed

- **"Train your mind" in a box of its own on the home screen** (`src/screens/home.ts`, `src/style.css`): like the Synapse Sudoku Dojo in amber, the brain training sits in a box in the brand's violet. The streak, the weekly goal and the level move to the top of the box, since XP is earned only there (the Dojo has belts); the cards inside are lighter, with the workout still the one in full colour. "Together" and "You" stay as plain sections shared by both (09fd46d).

## [0.46.2] - 2026-12-20

### Performance

- **Sudoku reminders every 5 minutes instead of 15** (`cleanup/wrangler.toml`, `cleanup/index.ts`): up to about 1,400 people who chose the same hour get theirs (40 a run, caught up for 3 hours), at most 5 minutes after the time chosen. 288 runs a day, well within the free plan (0946150).

## [0.46.1] - 2026-12-20

### Changed

- **The Sudoku Dojo at the top of the home screen** (`src/screens/home.ts`, `src/screens/sudoku.ts`): a card of its own with the belt, the progress and today's sudoku, so it reads as a path apart from the brain training; below it the sections "Train your mind", "Together" and "You" (cf6e5ea).
- **All settings in one place** (`src/screens/settings.ts`): Profile, General, Train your mind, Synapse Sudoku Dojo, Reminders and Online. The Dojo's options (all aids on, big digits) and its reminders move here; the Dojo links to them (cf6e5ea).
- **The Dojo is always "Synapse Sudoku Dojo"**, with "Synapse" in all 25 languages; guide entry, README, scientific foundations, press kit and a link in the no-JavaScript page updated (cf6e5ea).

### Fixed

- **Backups and transfers** (`src/storage.ts`, `src/transfer.ts`): the Dojo already moved with the save; the reminders now stay with the device that turned them on (they used to look on after an import while still reaching the old device). The import preview shows the belt (cf6e5ea).
- Reminders still being received are no longer deleted after a year (cf6e5ea).

### Performance

- **Built for the free Cloudflare plan** (`server/sudoku.ts`, `server/push.ts`, `functions/api/sudoku/`, `migrations/0018_sudoku_league_groups.sql`): league groups fixed on joining, so a league reads its 20 rows only; the daily board cached at the edge for 60 seconds and readable only for the days it is kept; nothing written past the day's points cap; reminders in batches of 40 a run (the plan allows 50 outside requests), late ones caught up for 3 hours, one VAPID signature per push service and one write per reminder. Apply migration 0018 before deploying (cf6e5ea).

## [0.46.0] - 2026-12-19

### Added

- **Synapse Sudoku Dojo** (`src/screens/sudoku*.ts`, `src/sudoku/`, `functions/api/sudoku/`, `server/sudoku.ts`, `migrations/0017_sudoku.sql`): a section of its own for sudoku, from white belt to Dan. Belts with 28 technique lessons in 25 languages, practice, exams and a placement test; aids that fade as the belt rises. A daily sudoku per belt with the day's board and the duel of the day. Challenges on the same grid (a friend, an open challenge for one's belt, two on one phone) with penalties (+20 s per error, +60 s per hint), a side-by-side replay and a rematch. Weekly leagues per belt (groups of 20, the top 5 go up, nobody goes down, at most 40 points a day), the Arena in the weekly leaderboard and the roll of belts. Killer and diagonal variants on three levels. Pages `/sudoku` and one per technique in every language (30bb281).
- **Optional reminders** (`server/push.ts`, `functions/api/push.ts`, `src/push.ts`, `public/sw.js`): off unless turned on, at most one a day, at the chosen time and days: the daily sudoku is ready, or someone played your challenge. Web Push with encrypted messages (RFC 8291) and VAPID; sent by the cleanup worker every 15 minutes. Only the browser's push address and these choices are kept, deleted when turned off. In the Android app through Chrome's notification delegation; not available in a WebView without Chrome. Privacy policy, scientific foundations and README updated (30bb281).

### Changed

- Android app 0.46.0, version code 7: notifications enabled for the reminders. The stores update only when the new shell is published (30bb281).

## [0.45.0] - 2026-12-19

### Changed

- **The home screen counts who trained in the last 24 hours** (`src/community.ts`, `functions/api/stats.ts`): "In the last 24 hours N people trained" instead of 7 days, to see every day how many people use the game. The app sends its anonymous signal at most once every 24 hours instead of 168 and the server sums the last 24 hours, rolling hour by hour; the guaranteed minimum is the leaderboard players who trained today. In the simulations nobody is counted twice and the number covers about three quarters of those who really trained; on the day of the switch it starts low and is back to normal in about 24 hours. Settings, privacy policy and FAQ texts updated in 25 languages (4699e46).

## [0.44.2] - 2026-12-18

### Security

- **Daily cap of `/api/funnel` per step** (`server/duelStats.ts`, `functions/api/funnel.ts`): the anonymous count from a game's page to the game stopped at 20,000 per step and day, so abuse could use up to 60,000 of the database's 100,000 daily writes. Arrivals now stop at 10,000 and games started and finished at 2,000 each, still far above the real counts: 14,000 writes at most (67bd620).

## [0.44.1] - 2026-12-18

### Changed

- Rivalries in the Challenges tab are now compact lines, name and score (green when ahead, orange when behind), that open on a tap to show the detail, the direct rematch and Mute, one at a time. Rematches waiting for an answer come first, already open. "Show all" lists the rivalries beyond the first five (02700e7).

## [0.44.0] - 2026-12-17

### Added

- In the Android app, regular players (3 days of play, 5 finished exercises) are asked once, gently, whether they would review the app on Google Play. "Not now" brings it back after two weeks, at most twice; "Don't ask again" means never. Never in the browser or during a game (4dfa038).

## [0.43.0] - 2026-12-17

### Changed

- **The first visit starts with a game, not with a name** (`src/screens/onboarding.ts`, `src/screens/play.ts`, `src/screens/home.ts`, `src/main.ts`): the welcome screen asked for a name before letting anyone play. "Play now" and "All games" now sit right under the title, on the first screen of a 360×640 phone in all 25 languages; "Play now" opens Simple Reaction. The name is asked once, after that first game, and can be skipped: home opens without it, and it can be set later in Settings. The same goes for who arrives from a game's page or a challenge link (#223).

## [0.42.1] - 2026-12-16

### Fixed

- **Echo's time bar no longer vanishes on short screens** (`src/style.css`): at 360×640 the layout squeezed the bar that shows the time left to answer, down to nothing where the texts take two lines (Italian, German, Russian, Tamil, Japanese), and the grid covered part of the question. The bar now keeps its height and the grid shrinks with the screen; on taller screens nothing changes (129a0b5).

## [0.42.0] - 2026-12-14

### Changed

- **From a game's page, Start comes first** (`src/screens/play.ts`, `src/main.ts`): who opened a game from its page on the site (`/games/<slug>` → "Play") found the same explanation again, with Start below the bottom of a phone's screen. The buttons now sit right under the game's name, Start as the main one and the guided practice second; the explanation stays below. Every other way into a game is unchanged (8716ec4).

### Added

- **Anonymous count of visits from a game's page** (`functions/api/funnel.ts`, `server/duelStats.ts`, `scripts/duel-stats.mjs`): the app tells the server whether it opened, whether the first round was started and whether it was finished. Only a number per day and step is kept (`duel_stats`, kind `page`), with no id and no network fingerprint, at most 20,000 a day per step so a loop can't use up the database's writes. Off with the anonymous count in Settings; the privacy notice says so in every language. `scripts/duel-stats.mjs` prints the steps apart from the challenges (8716ec4).

## [0.41.2] - 2026-12-11

### Security

- **Repeated rematch and rivalry requests no longer write to the database** (`functions/api/duels/rematch.ts`, `functions/api/duels/rivals.ts`, `server/rematch.ts`, `migrations/0016_rematch_blocked.sql`): every refused rematch bumped an anonymous counter, so a member with a rivalry could, by repeating the request, use up the database's daily write quota alone and stop challenges, scores and transfers from being saved for everyone until the next day. A refusal is now counted at most once a day per player and rivalry, and muting a rivalry that is already muted writes nothing (eeaab7c).

## [0.41.1] - 2026-12-10

### Fixed

- **The 7-day count no longer drops at noon** (`migrations/0015_community_hours_spread.sql`): 0014 had placed each day's signals, counted before the hours were kept, at its noon (UTC), so for a week the total held 8 days until noon and then lost a whole day at once. Each of those days is spread over its 24 hours instead (today's over the hours already gone by), so the old days leave the window an hour at a time (25456e7).
- **Members who use the app are no longer deleted as idle** (`server/board.ts`, `server/duels.ts`): for a leaderboard member the server moved the "last seen" date only on sending results, changing profile or ending a duel with points, so someone who stopped training but kept reading their group's leaderboard was deleted after 30 days. Now every request a member or a duel guest signs counts as use (leaderboard, groups, challenges), written at most once an hour, as the privacy notice says (e655960).

### Changed

- **Lighter database reads** (`functions/api/board.ts`, `functions/api/duels/ghosts.ts`, `server/rematch.ts`, `functions/api/groups/[id]/challenges.ts`): the leaderboard computes every rank in one grouped query instead of one count over the whole week per value shown, and counts read only the index of `entries` (same answer, about 7 times faster with 10,000 players); the ghosts ready for an open challenge, a rivalry by nickname and a group's challenges use indexes instead of reading whole tables (2 queries instead of about 40 for a group); deleting a player's duels no longer reads every seat; the nightly cleanup also removes results whose player is gone (e655960).

### Security

- **API protections** (`functions/api/`, `server/board.ts`, `functions/d/[code].ts`): the edge-cache keys of `/api/board` and `/api/stats` hold only valid parameters, so adding others no longer skips the cache to reach the database; request bodies are refused past their limit even when sent without `Content-Length`; the Turnstile check must have been solved on the host that asks; API answers carry `nosniff` and the duel-link page a strict Content-Security-Policy; game and metric names are checked with `Object.hasOwn`, so `toString` or `constructor` no longer pass (e655960).

### Added

- **Tests** (`scripts/test-community.mjs`, `scripts/test-api-queries.mjs`): `npm run test:community` runs the real ping, stats, nightly cleanup and migrations 0014/0015 on an in-memory database with a simulated clock (1,500 devices in 16 time zones for 42 days, many devices behind one address) (cd5dbac); `npm run test:api` checks 1,020 leaderboard views against a brute-force count, small and empty boards, ghosts, rivalries, the cache keys, body limits and Turnstile (e655960).

## [0.41.0] - 2026-12-10

### Changed

- **Count of people who trained, hour by hour** (`functions/api/ping.ts`, `functions/api/stats.ts`, `migrations/0014_community_hours.sql`): the number "N people trained in the last 7 days" sums the last 168 hours instead of 7 calendar days, so it no longer drops suddenly at midnight. The server counts the accepted signals per hour (table `community_hours`, filled with the existing daily counts placed at noon UTC) and the nightly cleanup deletes them after 14 days; the app sends its signal every 168 hours instead of every 7 calendar days, so each device counts once in the window (a431ad6).

## [0.40.0] - 2026-12-10

### Added

- **Anonymous measures of the new features** (`server/duelStats.ts`, `scripts/duel-stats.mjs`): the challenges' anonymous daily counts also count direct rematches (with their funnel, how many come after a win, a defeat or a draw, and how many requests the limits stop), rivalries born and muted, duels of the day played and those that found someone waiting, and challenges accepted from the Home's card (the app says so with a yes that is not saved with the duel). Numbers per day and kind only, with no player, duel or network, and no migration. The script also prints how many players have points in the Challenges leaderboard. Privacy in 25 languages and scientific foundations updated (23cad6d).

## [0.39.2] - 2026-12-10

### Changed

- **Rivalries note in Settings** (`src/locales/*.ts`): under "Show rivalries in duels" it also says that you can ask for a direct rematch from there and that, with the switch off, rematches are neither shown nor received. Text in 25 languages; the READMEs list `server/rematch.ts` in the file tree (c88ba79).

## [0.39.1] - 2026-12-10

### Fixed

- **Crossing rematches** (`server/rematch.ts`, `server/duelPoints.ts`, `src/screens/duels.ts`): when the other person has already asked you for a rematch, the rivalry shows "Answer the rematch" instead of "Direct rematch", and the server no longer accepts a rematch the other way while theirs is open. Texts in 25 languages (6315019).

## [0.39.0] - 2026-12-10

### Added

- **Direct rematch from a rivalry** (`server/rematch.ts`, `functions/api/duels/rematch.ts`, `functions/api/duels/rematches.ts`, `src/screens/duels.ts`): from a private rivalry you can ask for a rematch with no link. The app always picks the game among the 7 games the server verifies, leaving out those the two played in their last 10 duels; the other person finds it in "Your turn" and on the Home screen when they open the app, with no notification. One rematch waiting per pair and 3 in all, 24-hour deadline, points as in a normal duel, guests included. A rivalry can also be muted: it disappears only for whoever mutes it, who gets no more rematches from that person. Migration 0013; texts in 25 languages, guide, privacy, scientific foundations and READMEs updated (42032ab).

## [0.38.1] - 2026-12-09

### Fixed

- **Empty Challenges tab** (`src/screens/board.ts`): when nobody has finished a challenge yet this week, it invites you to send one ("the loser earns points too") instead of telling you to train. Text in 25 languages (1cb3db8).

## [0.38.0] - 2026-12-09

### Added

- **Challenge leaderboard** (`server/duelPoints.ts`, `functions/api/board.ts`, `src/screens/board.ts`): a fourth "Challenges" tab in the weekly leaderboard counts how many challenges you play and with how many people, not how many you win. Winner and loser earn the same points: 3 for a duel, 5 for a series, 3 for a team challenge, 1 when a ghost answers, +2 the first time in the week with someone new; up to 15 points a day and 2 duels a day with the same person. The server computes the points when the duel closes (b34192d).
- **Private rivalries** (`functions/api/duels/rivals.ts`, `src/screens/duels.ts`): after two finished duels with the same person, the tally of the last 10 duels and how many were close, seen only by the two of you, in the Challenges tab and under the result. No prizes; it can be hidden in Settings and is deleted after 60 days without duels. Texts in 25 languages, privacy, guide and scientific foundations updated (b34192d).

## [0.37.1] - 2026-12-08

### Fixed

- **Open challenges posted before 0.37** (`src/duel.ts`): they did not count among those waiting, so "Open challenge" could say "you can post 4 more" with 4 challenges waiting. Now the duel list counts them too (05880eb).

## [0.37.0] - 2026-12-08

### Changed

- **Open challenges: 5 waiting at once instead of 5 a day** (`server/duels.ts`, `src/duel.ts`, `src/storage.ts`): as soon as someone accepts one of your open challenges, or it expires, you can post another; there is no daily cap any more. Whoever finds opponents keeps playing, and nobody fills on their own the board of the players at their level. "Open challenge" says how many can still be posted. Texts in 25 languages, guide and scientific foundations updated (b53dba6).

## [0.36.3] - 2026-12-08

### Fixed

- **Open challenge limit** (`server/duels.ts`, `src/duel.ts`, `src/storage.ts`): the app could say "left today: 2" while the server answered that the day's 5 challenges were used up, because the server counted the last 24 hours and the challenges given up halfway too. Now the app and the server count the same way: the challenges of the UTC day, like the duel of the day, played to the end (906ab78).

## [0.36.2] - 2026-12-08

### Fixed

- **Duel of the day title** (`src/duel.ts`, `src/screens/duels.ts`): after the game, in the result and in "Your duels" the duel of the day was called "Open challenge", because the server knows it as one. Now it says "Duel of the day" (5a81dd0).

## [0.36.1] - 2026-12-08

### Fixed

- **"Not now" on the Home card** (`src/duel.ts`, `src/screens/duels.ts`): the "… is waiting for you" card only chose among the first 3 suitable challenges, so after three "Not now" it disappeared even when there were others. Now it moves on to the next one; the board still shows at most 3 (2c6bcb8).

## [0.36.0] - 2026-12-08

### Added

- **Duel of the day** (`functions/api/duels/daily.ts`, `src/duelMatch.ts`, `src/screens/duels.ts`): one game a day, the same for everyone, rotating through 16 trial games. "Find an opponent" matches you with the waiting open challenge closest to your level, or posts a new one; it can be played once a day. The card is in the Challenges tab and the Home subtitle mentions it (cf83f4a).
- **A challenge is waiting for you** (`src/screens/home.ts`, `src/screens/duels.ts`): when the app opens, the Home shows an open challenge suited to your level, to accept or put off. No notifications (cf83f4a).
- **Warm-up before a new game** (`src/screens/duels.ts`): before an online duel in a game never played, you do the guided practice first, so the first match is not played cold (cf83f4a).

### Changed

- **Open challenges for everyone** (`functions/api/duels/index.ts`, `functions/api/duels/[code]/start.ts`, `functions/api/duels/open.ts`): players not on the leaderboard can post and accept open challenges too, still at most 5 a day. The board arrives whole and the app filters it on the device, so the server no longer receives levels to show it; older apps still get the server-side filter (cf83f4a).
- **Levels widen over time** (`src/duelMatch.ts`): an open challenge is shown to players within ±1 level; after 8 hours unanswered, within ±2. Each row says whether the game will be harder or easier than usual (cf83f4a).
- **👻 on games with a ghost ready** (`functions/api/duels/ghosts.ts`): when picking the game for an open challenge, games with a recorded game to face right away show 👻, and "Surprise me" prefers them. Texts in 25 languages, privacy notice, guide and scientific foundations updated (cf83f4a).

### Fixed

- **Press kit email** (`scripts/build-seo-pages.mjs`): Cloudflare no longer turns the /press page address into a /cdn-cgi link that returned 404 (d1af492).

## [0.35.1] - 2026-12-07

### Fixed

- **Challenges with an identity the server no longer knows** (`src/duel.ts`, `src/screens/duels.ts`): a phone whose leaderboard membership had been deleted by the server (30 days without use) got "Something went wrong" at every challenge, for good. Now the app forgets that identity, as the leaderboard already did, makes a new guest and tries once more (918f83e).

## [0.35.0] - 2026-12-06

### Changed

- **A tidier list of your challenges** (`src/screens/duels.ts`, `src/duel.ts`, `src/storage.ts`): "Your duels" is split into **Your turn** (results to reveal, group challenges with seats to take), **Waiting** and **Finished**, closed by default with won · lost · drawn, showing the last 5 and "Show the others". A finished challenge can be hidden on this device with ✕ (kept by the backup). Challenges never played on this side and those expired unanswered more than a day ago leave the list; the server keeps them 7 days as before, so the anonymous counts do not change. Texts in 25 languages (0a00b81).
- **Fewer database reads** (`functions/api/duels/mine.ts`, `server/duels.ts`): the list of one's challenges is read in two queries instead of two per challenge (0a00b81).

## [0.34.2] - 2026-12-06

### Changed

- **External links in the privacy notice** (`src/locales/*.ts`): the "No account, no cookies" section now says that the links to the social profiles and to Ko-fi open other sites, with their own rules, only if you tap them, in 25 languages (174d5f7).

## [0.34.1] - 2026-12-06

### Changed

- **Five open challenges a day** (`server/duels.ts`, `src/duel.ts`): leaderboard members can post up to 5 open challenges in 24 hours instead of 3, like group challenges, so the board has more challenges to accept while there are few players. The limit message and the guide say so in 25 languages, and so do the scientific foundations; challenges to a friend by link or on the couch still have no limit (2676dba).

## [0.34.0] - 2026-12-06

### Added

- **Challenges page** (`scripts/build-seo-pages.mjs`, `src/main.ts`, `src/seoPages.ts`): a public page at /challenge (and /<language>/challenge) in 25 languages, where the challenge videos lead. It shows the two rival brains of the videos (an AI-generated illustration), the two ways to challenge, by link or on the couch, the rules, and a button that opens the app straight on the Challenges tab (`?challenge`). It is in the sitemap and linked from the games index, and its link preview uses the same picture (8357fbb).

## [0.33.0] - 2026-12-06

### Added

- **"Buy me a coffee" line** (`src/ui.ts`, `src/config.ts`, `src/screens/home.ts`, `src/screens/settings.ts`): at the bottom of the home screen and in Settings, a quiet line "Synapse Dojo is free, with no ads. Buy me a coffee ☕" links the Ko-fi tip page, in 25 languages. A plain link, with no widget, so no third-party script or cookie; nothing is given in return. Hidden in the Android app (and the installed PWA), because Google Play's payments policy does not allow links to other payment methods (66fc060).

## [0.32.1] - 2026-12-05

### Fixed

- **Everything moves to a new device** (`src/storage.ts`): the progress file and the transfer code also carry the exercises' recently-seen lists (anagram words, nonograms, reading passages, stories, tangrams, towers), so a new device does not deal the same puzzles again. Importing an older backup, made before the challenges, no longer drops this device's duel identity and its challenges in progress; a save of another player still replaces them. Leaderboard, groups, duel identity and challenges in progress already travelled with the save; now a test checks it (`npm run test:transfers`, which runs again: it had stopped finding the app's modules) (ced3aee).

## [0.32.0] - 2026-12-05

### Added

- **Team challenges, family against family** (`src/screens/duels.ts`, `src/duel.ts`, `server/teams.ts`, `functions/api/duels/`, `migrations/0010_teams.sql`): two teams of 2 to 5 people, 🔵 and 🟠, play one game on the same trials at the same level; each team's right answers are added up and time breaks a tie. The challenger plays first for 🔵 and sends a link; whoever opens it picks a team while there are seats and has 24 hours. The reveal shows the members' lines alternating, the running totals and the team's verdict, never a ranking inside the team. Same XP for winners and losers, a new "Team player" achievement, and the link preview reads "… invites you to a team challenge" (Tauer & Harackiewicz 2004) (36c402e).
- **Group challenges** (`functions/api/groups/[id]/challenges.ts`, `src/screens/groups.ts`): on the page of a private leaderboard group, a team challenge (from 1 against 1 to 5 against 5) that only the group's members see and join, with no link; at most 5 a day per group. Only the players see the results (36c402e).
- **Results recomputed by the server** (`src/trials.ts`, `server/verify.ts`, `server/duels.ts`): in Flanker Test, Go / No-Go, MSIT, Color clash, Math sprint, Dot comparison and Crack the code the app sends each answer with its time (or the codes tried) instead of its score; the server rebuilds the trials from the seed with the game's own code, recomputes the result and rejects impossible sequences. The reveal says "🛡️ Results recomputed by the server". The answers are never stored (36c402e).
- **Measuring the spread of challenges** (`server/duelStats.ts`, `migrations/0011_duel_stats.sql`, `scripts/duel-stats.mjs`): anonymous daily counts per kind of challenge (created, rematches, links opened, seats accepted, new players brought by a link, finished, expired, answered by a ghost) and the distinct challengers, never a player or a duel. `node scripts/duel-stats.mjs` prints the funnel and the K factor (new players per player who challenges). The privacy notice says so in 25 languages (36c402e).

### Changed

- **Trials drawn in one shared file** (`src/trials.ts`, `src/exercises/`): the seven verified games draw their trials through functions shared with the server, so a phone and the server always deal the same trials. Crack the code's solver is faster (about 1.3 ms at high levels instead of 3 ms) (36c402e).
- **Privacy, guide and documentation**: a new "Teams, group challenges and checking results" section in the privacy notice (25 languages and the static page), a guide entry, and §2.11 and §6.7 of the scientific foundations (36c402e).

## [0.31.0] - 2026-12-05

### Added

- **Live ghost in the fast games** (`src/screens/play.ts`, `src/duel.ts`, `functions/api/duels/[code]/start.ts`): in Flanker Test, Go / No-Go, Color clash, Dot Estimation and Math sprint, whoever plays second sees under the bar, trial by trial, how many right answers the other had at the same point ("Curious Fox 12 at this point: ✓ 9"), online and on the couch. Never in memory, logic or word games, where the opponent is revealed only at the end (afc4fdf).
- **Social achievements** (`src/rewards.ts`, `src/duel.ts`): First duel, Couch, Rematch accepted, Family challenge (3 different people) and Bridge (someone started playing thanks to your link), shown at the end of the duel. No achievement for wins; the online ones are not shown to those who cannot duel online (afc4fdf).
- **Image in the link preview** (`functions/d/[code].ts`, `public/duel-cards/`, `scripts/build-duel-cards.mjs`): in chat apps a duel link shows the game's card (one for each of the 28 games and one for series), without words, so it serves every language (afc4fdf).
- **Open challenge and challenge board** (`functions/api/duels/open.ts`, `functions/api/duels/index.ts`, `server/duels.ts`, `src/screens/duels.ts`, `migrations/0009_open_duels.sql`): leaderboard members can post up to 3 open challenges a day on a game of their choice (or "surprise me"), played at once at their training level. The "Challenges" tab shows a board with up to 3 challenges suited to the player (a game they have played, level within ±1, same language for word games, never trials already played), each with its deadline; the first to accept takes it. Those not on the leaderboard find a button to join it in Challenges (afc4fdf).
- **Real ghosts** (`server/duels.ts`): the first game of every online duel is kept for 30 days as an anonymous ghost (no player id, only a keyed hash of it). A new open challenge reuses a ghost's seed when there is one, and if nobody accepts within 24 hours the challenger meets that ghost, always declared as such. Never bots passed off as people. The seed is noted as soon as a duel starts, so even someone who quits never meets those trials again; a game given up or without a single right answer never becomes a ghost (afc4fdf).
- **Every game of groups A and B online** (`src/duel.ts`, `server/duels.ts`): 28 games for duels, series and open challenges, including the 4 word games (anagrams, word sprint, word vault, pairs), played only between people with the same language. Puzzles and multi-tap games are won on right answers, then fewer mistakes, then the time of the whole game (afc4fdf).
- **Link preview in chat apps** (`functions/d/[code].ts`, `scripts/build-seo-pages.mjs`): `/d/<code>` describes the duel ("Curious Fox 12 challenges you to Flanker") in the challenger's language, with no result, then opens the game (afc4fdf).
### Fixed

- **The right message when a challenge is already taken or expired** (`src/duel.ts`, `src/board.ts`, `src/screens/duels.ts`): accepting a challenge someone else had taken, or one that had expired, said "You are already in the maximum number of groups (10)". It now says "Someone else has already accepted this challenge" (or "This challenge has expired"), and Accept stays disabled (afc4fdf).
- **A draw when nobody solves anything** (`src/duel.ts`): in the puzzles, when both finish without a single right answer the game is a draw, instead of going to whoever ran out of timers a few milliseconds earlier (afc4fdf).
- **Identical trials in duels** (`src/exercises/`): in a duel, Echo, Card memory and Pairs no longer change level between blocks, Towers, Nonogram, Tangram and Anagrams ignore the puzzles recently seen on the device, card sorting draws its rules at the start and reshuffling the letters of an anagram no longer draws from the seed, so both players always get the same trials (afc4fdf).
### Changed

- **Privacy, guide and documentation**: a new "Open challenges and ghosts" section in the privacy notice (25 languages and the static page), a guide entry, and §2.11 and §6.7 of the scientific foundations (afc4fdf).
## [0.30.2] - 2026-12-05

### Fixed

- **Some duel results were refused and lost** (`server/duels.ts`, `src/duel.ts`, `src/screens/duels.ts`): in Go/No-Go a correctly withheld tap has no reaction time, so a player whose only right answers were withheld sent right answers with a time of 0, which the server took for an impossibly fast reaction and refused. A time of 0 is now accepted, never beats a measured time on equal right answers and is not shown as "0 ms"; a game given up no longer shows how many right answers were missing (92619f2).

## [0.30.1] - 2026-12-05

### Fixed

- **Duel links opened the home page on the published site** (`functions/d/[code].ts`): Cloudflare Pages does not fill placeholders in the query string of a `_redirects` rule, so `/d/<code>` led to `?duel=:code`. A Pages Function now normalizes the code and redirects to `/?duel=<code>`, or to the home page when the code is not valid (bf0dc70).

## [0.30.0] - 2026-12-05

### Added

- **Challenges and duels between friends** (`src/duel.ts`, `src/screens/duels.ts`, `functions/api/duels/`, `server/duels.ts`, `migrations/0008_duels.sql`): a "Challenges" card on the Home screen.
  - **Online**: a duel on one game or a series of three (best of three), sent as a `/d/<code>` link. The challenger plays first, then the other player has 24 hours, with no sign-up (a guest id after a Turnstile check). Both play the same trials at the level the challenger picks, and the results are revealed trial by trial only when both have played. Rematch, and a share text made of squares with no raw numbers. Phase 1 uses 8 games decided by accuracy. Quitting after accepting gives up the games left (shown as "Gave up", always a loss) and closes the duel at once.
  - **Couch challenge**: two players on one phone, offline, with every game except reading and stories.
  - **Principles**: the same XP for winning and losing, the training level never changes, no ranking of wins, no notifications, time counts only when the right answers are equal. In the Android app online duels are not offered to people under 18.
  - **Retention**: duels are deleted 7 days after they close and guests after 30 days without duels; "Delete all data" (or leaving the leaderboard) also deletes the duel guest and every duel it took part in (a975276).
- **Seeded random source for every game** (`src/dom.ts`, `src/exercises/`): the exercises draw from `gameRandom()`, which a duel seeds so both players get the same trials. Secret codes keep using the crypto random source (a975276).

### Changed

- **Guide, privacy and documentation**: the guide explains challenges and duels and the FAQ and privacy page list duels among the data that can leave the device, in all 25 languages. The README, the static privacy page, the press kit and §2.11 and §6.7 of the scientific foundations describe duels, with 9 new references (a975276).

## [0.29.3] - 2026-12-05

### Fixed

- **Search engines indexed the "Play" links instead of the game pages** (`src/main.ts`, `scripts/build-seo-pages.mjs`): Google listed addresses like `/?play=anagrams&lang=en` as separate pages, because they show a game and not the home page whose canonical they carried. When the app opens from `?play=<id>` or `?daily`, the canonical now points at that game's page (or the daily challenge page) in the link's language, and the "Play" buttons of the game, index and daily pages are `rel="nofollow"` (3d604e6).

## [0.29.2] - 2026-11-29

### Fixed

- **Nonogram grid off-centre on phones** (`src/style.css`): the row clues sit only on the left of the grid, so the cells looked about 29 px to the right of the screen centre. The board now has a matching space on the right, narrowed when the screen is too small, so the grid sits in the middle without shrinking the cells (1c25b86).

## [0.29.1] - 2026-11-29

### Changed

- **The daily challenge in the guide** (`src/screens/guide.ts`, `src/locales`): the "App" tab explains the daily lock in all 25 languages: the same for everyone, easier on Monday and hardest on Saturday, shared as a line of squares with the time and a link, nothing about the player. It ends with "it is a puzzle, not a measure of your mind". (#151)
- **Documentation** (`README.md`, `README.it.md`, `docs/scientific-foundations.md`, `docs/basi-scientifiche.md`): the README lists the daily challenge, the `/daily` page, the press kit and the official social profiles. Section 2.7 of the scientific foundations explains that the daily challenge shares only the puzzle result, never the Neuro Score, the age or the name, and that sharing earns no XP. (#151)

## [0.29.0] - 2026-11-29

### Added

- **Official social profiles** (`src/seoPages.ts`, `src/ui.ts`, `scripts/build-seo-pages.mjs`, `index.html`): links to Instagram (@synapsedojo), TikTok (@synapsedojo) and YouTube (@SynapseDojoApp) in the footer of the first screen and of Settings, on every game page, the daily challenge page and the press kit (also in the README of its ZIP), in the no-JavaScript home page and as `sameAs` in the structured data (#149).

## [0.28.2] - 2026-11-28

### Changed

- **Game page titles in five more languages** (`scripts/build-seo-pages.mjs`): Spanish, Portuguese, French, German and Indonesian pages now use the terms people search for, from DataForSEO volumes of 28 November 2026 (for example "Memorama: juego de memoria", "Jogo da memória", "Reaktionstest", "Test de Stroop"). Hindi keeps the app's names, since India searches these games in English (#147).

## [0.28.1] - 2026-11-28

### Fixed

- **Press kit ZIP blocked on synapsedojo.com** (`scripts/build-seo-pages.mjs`, `public/_headers`): the Cloudflare firewall rule that stops scanners blocks every path ending in `.zip`, so the download answered 403. The ZIP is now served at `/press-kit/download`, with the ZIP type and the file name `synapse-dojo-press-kit.zip` given by `_headers`; the firewall rule is unchanged (#145).

## [0.28.0] - 2026-11-28

### Added

- **Press kit** (`/press` in English, `/it/press` in Italian; `scripts/build-seo-pages.mjs`, `public/press-kit/`): a page for journalists and bloggers with a short description, a fact sheet, what makes the game different, links, contact, the icon, the feature graphic and the 8 store screenshots in English and Italian, light and dark (light WebP previews, full-size PNG files). The build also packs everything, with the fact sheet as `README.txt`, into `press-kit/synapse-dojo-press-kit.zip`. Both pages are in the sitemap (#143).

## [0.27.1] - 2026-11-28

### Changed

- **Google Play links on the game pages tagged with UTM** (`scripts/build-seo-pages.mjs`): the "Get it on Google Play" buttons of the game pages, the game indexes and the daily challenge page now carry `utm_source=sito`, `utm_medium=web`, the kind of page as `utm_campaign` (`pagina-gioco`, `indice-giochi`, `sfida-del-giorno`) and the language as `utm_content`, inside Google Play's `referrer` parameter, so Play Console's acquisition reports show how many installs the site brings (#141).

## [0.27.0] - 2026-11-28

### Added

- **Daily challenge** (`src/daily.ts`, `src/screens/daily.ts`, `src/exercises/crackTheCode.ts`, `src/dom.ts`): one Crack the code lock a day, the same for every player, drawn from the date with a repeatable sequence of numbers (`withSeed`), easier on Monday and harder towards Saturday. The result is saved once a day and can be shared as a line of squares, one per attempt (🟥 wrong, 🟩 right, ⬜ left over), with the time and a link: no name, age or score of the player. It has its own card on the home screen and a public page in 25 languages (`/daily`, `/<lang>/daily`), added to the sitemap; `/?daily` opens it (#137).
- Ten new texts in all 25 languages (`daily.*`) (#137).

## [0.26.0] - 2026-11-28

### Added

- **A page for every game, in every language** (`scripts/build-seo-pages.mjs`, `game.html`, `src/seoPages.ts`, `src/gamePage.ts`): after `vite build`, one plain-HTML page per exercise in all 25 languages (`/games/<slug>`, `/<lang>/games/<slug>`, 1,000 pages) and an index of the games per language (`/games/`, `/<lang>/games/`). Each has the rules, the example, the study behind the exercise, the medical note, the other games of the same area, `hreflang` links between languages and structured data; English slugs and titles use the terms people search for ("reaction-time-test", "Stroop Test"). The pages are added to the sitemap, linked from the guide and the first screen, and need no new Android package (#135).
- **Play an exercise straight from a link** (`src/main.ts`): `/?play=<id>&lang=<lang>`, the "Play" button of the game pages, opens that exercise at once; a first visit starts in the page's language and picks a name afterwards (#135).
- Eight new texts for the pages in all 25 languages (`seo.*`) (#135).

## [0.25.1] - 2026-11-26

### Fixed

- **The no-JavaScript version of the privacy policy did not mention the age passed on by Google Play** (`privacy.html`): the `<noscript>` summary, read by people with JavaScript turned off and by some search engines, now has the paragraph on the age passed on by Google Play in the Android app, like the full policy (#133).
- **Sitemap dates stuck at 9 November** (`public/sitemap.xml`): each page now has its real last change (home and privacy policy on 26 November, guide and licence on 22 November, with the new languages) (#133).

## [0.25.0] - 2026-11-26

### Added

- **Age passed on by Google Play in the Android app** (`scripts/android-webview/AgeSignal.java`, `scripts/patch-android.mjs`, `src/ageSignal.ts`): before opening the site the app asks Google Play for the age range through the Play Age Signals API 0.0.6, which from January 2027 shares it on a mandatory basis in California and Brazil, and passes the page only whether the user is a minor or an adult, in an address fragment that the site removes at once. Minors are not offered the leaderboard and groups, and an existing membership is closed with its data deleted; the rest of the game is unchanged. The information stays on the device, Google Play's Data safety form does not change, and the privacy policy has a new section in all 25 languages (docs/android.md §12.6). A new Android package is needed (#129).

## [0.24.3] - 2026-11-25

### Fixed

- **Back closed the app after an exercise, with no warning** (`src/nav.ts`): the entries that catch Back were added two at a time only once none was left, and taps did not top up the ones already used; after exercise → Gym the history was empty and the next Back closed the app. Every tap now brings them back to three, enough for exercise → Gym → home → "Press Back again to exit" without touching the screen in between (#120).

## [0.24.2] - 2026-11-25

### Fixed

- **Back still closed the app after the first use** (`src/nav.ts`, `src/screens/play.ts`): Chrome skips history entries that a page added with no tap from the person in between, a defence against sites that trap visitors. The entry that catches Back was put back right after each Back, with no tap, so the next Back skipped it and closed the app. Entries are now added only after a tap made since arriving on the current entry, two at a time, so two Backs in a row (Privacy → Settings → home) also stay in the app where Chrome allows it. During an exercise Back leaves the exercise at once, since a second Back with no tap could close the app; the double tap stays on ✕. Back pressed right after opening the app, before touching the screen, closes it: that is Android's normal behaviour and a web page cannot change it (#118).

## [0.24.1] - 2026-11-25

### Fixed

- **"Press Back again to exit" only on the first launch** (`src/nav.ts`): the installed app was recognised by its `android-app://` referrer, which Chrome sends only on some launches, and the result lasted for that tab only; reopening the app, the page took itself for a website and Back left at once again. The recognition is now remembered for good, and the entry that catches Back also comes back when the page becomes visible again, in case the app went to the background right after the first Back (#116).

## [0.24.0] - 2026-11-25

### Added

- **Rate, share and suggest** (`src/screens/settings.ts`, `src/config.ts`, `src/style.css`, `src/locales/*.ts`): Settings has an "Enjoying Synapse Dojo?" section with three buttons. "Rate the app" appears only on Android and opens the app's page in the phone's store (`market://`, so Google Play or AppGallery); "Share the app" uses the system share sheet, or copies the link where there is none; "Send a suggestion" opens an e-mail to the contact address already given on the Privacy page, with the version in the subject. Asked for by the testers of the Google Play closed test (#114).

### Fixed

- **Android's Back button closed the app** (`src/nav.ts`, `src/ui.ts`, `src/main.ts`, `src/style.css`, `src/locales/*.ts`): the game is a single page that added no history entries, so Back left it from any screen, even in the middle of an exercise. It now does what the screen's own ← does (or closes the open dialog); on the home screen and on a first visit the app asks for a second press within 2.5 seconds before closing. In a browser tab the home screen behaves like any other site (#114).
- **Quitting an exercise by mistake** (`src/screens/play.ts`, `src/style.css`, `src/locales/*.ts`): ✕ and Back stopped the exercise at once. The first tap now turns ✕ red and asks for a second press within 3 seconds; no confirmation dialog, which would stop the clock of the trial under way (#114).
- **"Top skill" at 0% before any exercise** (`src/screens/progress.ts`, `src/locales/*.ts`): before any exercise, Progress still named a domain as the top skill, at 0%. It now invites the player to complete a few exercises instead (#114).

## [0.23.1] - 2026-11-22

### Added

- **Offer to switch to the device's language** (`src/screens/home.ts`, `src/i18n.ts`, `src/main.ts`, `src/storage.ts`, `src/locales/*.ts`): only a first visit starts in the device's language, so players who came before their language was added stayed in English, the fallback. When the device's language is supported and the app is in English, the home screen now asks once which language to use, in the device's language with the English underneath, with two buttons named after the languages ("Türkçe" / "English"). The answer is remembered for that device language; players who chose a language other than English never see it (#112).

## [0.23.0] - 2026-11-22

### Added

- **13 new languages, 25 in all** (`src/locales/*.ts`, `src/i18n.ts`, `src/textRules.ts`): Bengali, Urdu, Turkish, Vietnamese, Korean, Persian, Traditional Chinese, Thai, Polish, Ukrainian, Marathi, Telugu and Tamil, chosen by number of speakers not yet covered. Every text, label and badge is translated, and each language has its own words, anagram answers, reading passages, stories and nicknames. Urdu and Persian are laid out right to left; a phone set to Taiwan, Hong Kong or Macau Chinese starts in Traditional Chinese, and the Simplified Chinese entry is now called 简体中文. The word games follow each language's letters: Turkish capitals keep dotted and dotless i apart (İ/I), Word Sprint asks Korean words by their initial consonant (ㄱ, ㄴ…), Thai by the first consonant after a leading vowel and Vietnamese by the letter without its tone, while Vietnamese anagrams use one-syllable words. `npm run check:anagrams` now also checks Word Sprint, and both checks accept language codes to check only those (#110).

### Fixed

- **Labels left in English** (`src/locales/*.ts`, `src/exercises/crackTheCode.ts`, `src/exercises/game2048.ts`, `src/screens/progress.ts`): the share text for level 6 in Tangram was in English in every language, Tangram's name was untranslated in Arabic, Hindi, Japanese, Russian and Chinese, and the screen-reader labels of the 2048 arrows, the Crack the Code dials and the Progress filters were English everywhere. `npm run check:i18n` now also reports texts left in English. In Chinese, two badges now name the right exercises and a typo in a story is fixed (#110).
- **Plurals after numbers** (`src/i18n.ts`, `src/exercises/anagrams.ts`, `src/exercises/matrix.ts`, `src/exercises/tangram.ts`, `src/screens/play.ts`, `src/locales/*.ts`): the letters of Anagrams, the blocks of Spatial Matrix, the Tangram pieces and the time bonus put a number before a fixed word, which is wrong in Russian, Ukrainian and Polish ("5 буквы") and in Arabic. Texts can now hold plural forms, `{n|one:# letter|other:# letters}`, chosen by each language's plural rules ("21 буква", "22 litery", "حرفان"), and `npm run check:i18n` checks that every language gives all the forms it needs (#110).

## [0.22.0] - 2026-11-22

### Changed

- **The training count covers the last 7 days** (`functions/api/ping.ts`, `functions/api/stats.ts`, `migrations/0007_community_days.sql`, `src/board.ts`, `src/screens/home.ts`, `src/locales/*.ts`): it used to follow the calendar week and started again from zero on Mondays; it is now a rolling window, "👥 In the last 7 days N people trained", that changes gradually every day. Each device sends only the date at most once every 7 days, at an activity; the server counts per day and adds up the last 7, never below the leaderboard players active on the same days. Each network can add at most 60 people a day and 30 an hour, enough for a group session in a care home or a hospital ward; the network hash is tied to the day and deleted after 2 weeks. The count starts again from zero: below 20 people the sentence without a number is shown. Privacy notice, the option's label, static privacy page and README updated, in all 12 languages (#106, #107).

## [0.21.2] - 2026-11-21

### Fixed

- **The privacy notice says group members without results stay 30 days** (`src/locales/*.ts`): the leaderboard deletes players who never submitted results after 7 days, but not members of a group, who stay like everyone else until 30 days of inactivity; the notice only mentioned the 7 days. In all 12 languages. The technical docs also mention the cleanup of the anonymous weekly counts (#103).

## [0.21.1] - 2026-11-21

### Changed

- **The training count is always shown, also on the welcome screen** (`src/screens/home.ts`, `src/screens/onboarding.ts`, `src/board.ts`, `src/locales/*.ts`): until either week reaches 20 people, "👥 Every week people train with Synapse Dojo: join them!" takes the place of the number, so a small number doesn't discourage anyone. The line now also appears under the badges of the welcome screen, for first-time visitors. In all 12 languages (#96).

### Fixed

- **The guide says when data leaves the device** (`src/locales/*.ts`): the personal data FAQ mentioned only the leaderboard; it now also lists the online transfer and the anonymous weekly count, and the Settings card says you can leave the count. In all 12 languages (#97).
- **More precise legal basis for the anonymous count** (`src/locales/*.ts`): the privacy notice states the actual purpose of the legitimate interest, showing on the home screen how many people train and keeping that number from being inflated, instead of a generic "measuring how much the game is used". The terms follow each language's law ("base légale" in French, the LGPD's "legítimo interesse" in Portuguese, "keberatan" in Indonesian), and in Chinese and Japanese the data section uses full-width punctuation (#95).

## [0.21.0] - 2026-11-21

### Added

- **The home screen says how many people trained this week** (`functions/api/stats.ts`, `functions/api/ping.ts`, `migrations/0006_community_pings.sql`, `src/screens/home.ts`, `src/board.ts`): a line under the goals, for example "👥 This week 128 people trained", shows that others are training too (social proof). It counts training, not visits: once a week, at the first activity, the game sends its server only today's date, with no identifier, name or result, and the total never drops below the leaderboard players who trained. Below 20 people last week's total is shown, or no line, because a small number discourages rather than motivates. Each network can add at most 150 people a week and 15 an hour, so a care home or a hospital is counted in full and an automated loop is not; the network is kept only as a keyed hash tied to the week and deleted after 2 weeks. It can be turned off with "Count me in the anonymous weekly total" in Settings; the privacy notice has a new section, in all 12 languages (#93).

## [0.20.1] - 2026-11-18

### Fixed

- **Nonogram picture names follow the app's language** (`src/exercises/nonogramPuzzles.ts`, `src/exercises/nonogram.ts`, `src/locales/*.ts`): the 124 names were written in Italian in the puzzle file, so the victory and time's-up messages showed, for example, "Revealed: Ragno!" even in English or Japanese. They are now translations like the Tangram figures, in all 12 languages (#90).

## [0.20.0] - 2026-11-18

### Changed

- **Nonogram and Tangram have a time limit** (`src/ctx.ts`, `src/exercises/nonogram.ts`, `src/exercises/tangram.ts`): in training each puzzle must be completed within 3 times its benchmark time, the same one that since 0.18 decides whether a solve raises the level: 78 to 204 seconds in Nonogram, 108 to 180 seconds in Tangram (× 1.4 with the relaxed pace). In Nonogram a bar shows the time; in Tangram, after Bronze, the timer counts down the time left. When it runs out the grid locks and the solution appears: the picture revealed in Nonogram, the silhouette completed in Tangram. The trial counts as not solved, as a slow solve already did for the level, so the adaptive difficulty converges as before. A solve found at the last moment counts even if its animation runs past the limit. The Neuro Score and the guided practice stay untimed. Both games' instructions say so in all 12 languages (#88).

## [0.19.0] - 2026-11-18

### Changed

- **Math sprint has a time limit** (`src/exercises/math.ts`): in training each calculation must be solved within 8 seconds (11.2 with the relaxed pace), shown by a bar; when time runs out it counts as an error and the right result appears. The limit is twice the 4 seconds needed for a level-up and the point where the Neuro Score's speed scale reaches zero; it stays generous and fixed, because time pressure weighs on people anxious about arithmetic, while difficulty keeps adapting on operations and number size. The Neuro Score and the guided practice stay untimed. The game's instructions say so in all 12 languages (#86).
- **Bibliography**: added Dinges & Powell (1985), already cited for the missed responses in Simple reaction, and Ashcraft & Kirk (2001) (#86).

## [0.18.1] - 2026-11-18

### Changed

- **Card Sorting: at least 3 seconds per card** (`src/exercises/sorting.ts`): the time per card now goes down from 5.5 to 3 seconds instead of 2.2, about 7% less at each level, so every level stays harder than the one before. The Wisconsin Card Sorting Test it draws on has no time limit, and below 3 seconds an error came more and more from haste rather than from sticking to an outdated rule, which is what the game measures. Players already at the higher levels will get a little more time and climb. The Neuro Score, which allows 60 seconds, is unchanged (#84).

## [0.18.0] - 2026-11-18

### Changed

- **Time counts toward level-ups in untimed puzzles** (`src/ctx.ts`, `src/exercises/tangram.ts`, `src/exercises/nonogram.ts`, `src/exercises/crackTheCode.ts`): in training, a Tangram, Nonogram or Crack the Code solve raises the level only if it comes within 3 times the puzzle's benchmark time, the same one already used for the speed bonus. The puzzle is never cut off and a slow solve still counts as solved; before, a player solving very calmly climbed anyway, and the level measured patience as well as skill. The Neuro Score is unchanged. In simulation accuracy stays on target (72–76%) and only very slow players settle about half a level lower. In Tangram the Gold/Silver/Bronze bands widen with the relaxed pace (#82).
- **Simple reaction records missed responses** (`src/exercises/reaction.ts`): if the green screen is not tapped within 2 seconds (2.8 with the relaxed pace) the trial ends as "Time's up", like the lapses of the Psychomotor Vigilance Task. Before, the trial waited forever. A miss counts as an error for the level but is left out of the average and the best time (#82).

## [0.17.3] - 2026-11-16

### Security

- **Limits on online transfer uploads** (`functions/api/transfer.ts`, `migrations/0005_transfer_limits.sql`): uploading a save for the transfer with a code needs no account, and each save can be up to about 1.8 MB, so one script could fill the leaderboard database in a few minutes and stop every write, scores included, until the nightly cleanup. Now all pending transfers together may take at most 100 MB, and each network may upload at most 5 saves an hour (for IPv6, the whole /64 block); beyond that the server answers "try again in an hour", in all 12 languages. The checks run before the upload is read. To count uploads, the database keeps a one-way encrypted fingerprint of the network, never the IP address, deleted together with the transfer; the privacy page and the in-app privacy screen say so. A player moving to a new device never meets either limit (#80).

## [0.17.2] - 2026-11-15

### Security

- **Safe "Save as" in the Android WebView screen** (`scripts/android-webview/WebViewActivity.java`): when the page saves a file (progress export, calendar reminder, share card), the app now writes only to an address that the system "Save" screen could really return: a `content://` document of a provider outside the app, with no `..` in its path. Before, the address chosen by the file manager was used as it came, so a malicious app posing as a file manager could make the app overwrite its own private files. The file is also truncated when overwritten. The name of a shared file, also sent by the page, keeps only its last part, refuses `..` and must stay inside the shared folder. Fixes the CodeQL alerts `java/android/unsafe-content-uri-resolution` and `java/path-injection`. Android version 0.17.2, code 4 (`b7f7492`).

## [0.17.1] - 2026-11-15

### Changed

- **Visual polish of the home, gym and welcome page** (`src/style.css`): balanced headings and paragraphs without stranded last words, a larger and tighter welcome title, fixed-width digits for XP and streaks; on phones the guide button on the welcome page fits on two lines instead of three. With a mouse, menu and exercise cards lift slightly and primary buttons brighten; keyboard users get a clear focus ring. The welcome page enters with a short fade, skipped under "reduce motion". The changes are CSS only and leave the games out; background colours and the Android app are unchanged (`7898d83`).

## [0.17.0] - 2026-11-14

### Added

- **Android app without Chrome too** (`scripts/android-webview/`, `scripts/patch-android.mjs`, `npm run android:patch`): on phones with no browser able to run the Trusted Web Activity (for example Huawei phones without Google services, or installs from AppGallery and Uptodown) the app no longer opens a browser tab with an address bar, but shows the site full screen in its own WebView screen, looking the same as on Google Play. The screen adds what a WebView does not do by itself: choosing a file to import a save, saving the files made by the page (progress export, calendar reminder, share card) through the system "Save" screen, the system share sheet, vibration, the phone's light/dark theme, system bars in the colour of the page (also with the edge-to-edge display of Android 15+), the Back key, and links to other sites opening outside the app. Where Chrome is present the app keeps using the Trusted Web Activity: nothing changes for installs from Google Play. The site was not modified. Android version 0.17.0, code 3; the guide [`docs/android.md`](docs/android.md) (Italian) now covers the procedure and the other stores.

### Changed

- **System bars of the Android app in the colour of the background** (`android/twa-manifest.json`, HTML pages): the status bar and the navigation bar go from purple to the site's background (`#F4F5FB` light, `#11121A` dark), and the pages declare one `theme-color` per theme (`44a1617`).
- **Real links to the guide, privacy and licence pages in the home footer** (`src/screens/onboarding.ts`): they used to be JavaScript buttons, which search engines do not follow; a plain click still opens the in-app screen (`eeee149`).

## [0.16.0] - 2026-11-11

### Added

- **Groundwork for the Android app** (a Trusted Web Activity built with Bubblewrap): the `android/twa-manifest.json` configuration (package `com.synapsedojo.app`), the Digital Asset Links file `public/.well-known/assetlinks.json` with the SHA-256 fingerprints of the upload key and of Play App Signing, served as JSON without caching (`public/_headers`), and the step-by-step guide [`docs/android.md`](docs/android.md) (in Italian) from the signing key to publishing on Google Play. The signing key, the `.aab`/`.apk` packages and the generated Android project are kept out of git. The website stays the single source: every deploy also updates the app (`12ed725`, `fb3b169`).
- **PNG icons** (`public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, rendered from `icon.svg` by `scripts/make-icons.mjs`): the manifest now separates the "any" icons from the "maskable" one, which is full-bleed with the drawing inside the safe zone, so Android launchers don't clip its edges. The manifest also declares `id`, `lang`, `categories` and `prefer_related_applications`; start URL, scope and display mode are unchanged (`12ed725`).

## [0.15.1] - 2026-11-11

### Changed

- **Starting language from the device** (`src/i18n.ts`, `src/storage.ts`): on a first visit the app starts in the device's preferred language when it is one of the 12 supported ones ("it-IT" → Italian), and only otherwise in English. Players with a save keep the language they chose (`17079a2`).

### Fixed

- **Anagrams showing English words under an Italian interface**: an app that started in English and was auto-translated by Chrome showed Italian texts but tiles and answers from the English list (e.g. FLAME). The pages now declare `translate="no"` and `<meta name="google" content="notranslate">`, so the browser's translator no longer hides the games' real language (`17079a2`).

## [0.15.0] - 2026-11-10

### Changed

- **Redesigned guide** (`src/screens/guide.ts`): no longer one long wall of text but five tabs (Start, Science, Games, App, FAQ) in a sticky bar, a gradient header with the key numbers and a "sections explored" meter that chimes on each new tab and celebrates with confetti once all are seen. Details stay folded until tapped; games can be filtered by skill and, inside the app, "Try it now" starts a practice round straight from the guide. Animations respect reduced motion.
- **New Science tab**: six principles the app is built on (neuroplasticity, optimal difficulty, spacing, dopamine and prediction error, sleep, lifestyle), each with what it means in Synapse Dojo and a DOI link to the study (Draganski 2004, Wilson 2019, Cepeda 2006, Schultz 1997, Diekelmann & Born 2010, Lancet Commission 2024, FINGER 2015), plus a "What to really expect" box on the limits of transfer (Simons 2016, Sala 2019). Texts in 12 languages; unused keys of the old guide removed.
- **Scientific foundations reviewed** (`docs/scientific-foundations.md`, `docs/basi-scientifiche.md`): every DOI, PMID and PMC link checked against Crossref and PubMed. Fixed six wrong or non-existent references (Danek 2014, Batenburg & Kosters 2009 and 2012, Pertzov 2012, Novick & Sherman 2003, Schultz 2015), two dead links (Trick 2005, Repp 2006), four titles and the citations missing from the bibliography. Lampit 2014 is now reported in full: unsupervised home training showed no significant benefit, and more than three sessions a week were no better than three or fewer.
- **No claims the evidence doesn't support**, in the app (12 languages), README, web pages and changelog: a "not a medical device" notice; the limits of ACTIVE, NeuroRacer and EndeavorRx spelled out; claims about dopamine release or brain areas in the games removed; "habit solidified" after 21 days removed (Lally 2010 found 66 days on median). Streak prompts are now conditional ("If you train today…"), the guide says two or three sessions a week are enough, and the progress page's "Boost" button is now "Train".
- **Privacy notice completed** (12 languages, `privacy.html`, README): the online transfer is listed with the leaderboard as the two optional cases where data leaves the device, and Cloudflare's services (hosting, visit statistics, Turnstile) are named; last updated 10 November 2026.

## [0.14.1] - 2026-11-09

### Fixed

- **Leaderboard blocked by 2048** (`server/board.ts`): the server accepted only exercise ids made of letters, so it refused `game2048`. After a game of 2048 every upload of the week was rejected as a whole (the summary lists every exercise played) and the player stayed frozen on the board until Monday; the 2048 "best level" board failed too. Ids may now contain digits, and the limit of exercises per upload has headroom (64) for future games.
- **Anagrams, "Shuffle letters"**: the button and the Space key cleared the chosen letters but left the tiles in the same order. They now really shuffle them, into an order that is always different from the one on screen and never already solved.
- **Day streak**: if yesterday was skipped, the Home screen showed the streak at zero until today's first exercise, when the weekly rest day brought it back. It now stays visible while the rest day can still save it.
- **Import**: importing a save that had never joined the leaderboard (an old backup, for instance) silently took the device off the board. The device's membership is now kept. Hand-edited files with fields of the wrong type (`bestFrom`, `bestStreak`, `plan.done`…) are refused instead of breaking a screen; a saved level outside the scale is brought back within the exercise's range.
- **Online transfer**: the save was uploaded indented and with a 512 KB limit, which a few months of daily training could exceed (the error shown was generic). It is now compact and the limit is 1.8 MB, checked in bytes against D1's limit.
- **Card Sorting**: the instructions and the documentation said that from level 6 the rule change is not announced, but the game always announced it and kept the rule highlighted. From level 6 the change must now be noticed unaided and the rule held in mind, as in the original test (🤫 in the level label). Removed a "+150 XP" from the set-completed message that was never awarded.
- **Speed bonus**: in exercises with a response window (Flanker, Go/No-Go, Stroop, Rule Switch, Multi-Source Interference, Choice Reflex) it was earned in every session, because it was compared with a fixed 3-second threshold. It now goes to sessions answered on average within 65% of the time allowed, so it is again a reward for a fast day; where speed is not the player's to choose it is no longer awarded.
- **Go/No-Go**: the guided practice could show no stop signal at all (6 trials at 20%); it now always shows two.
- **Story Memory**: a wrong answer taken from another scene could appear twice among the options.
- **Nonogram**: quitting during the victory animation left an unhandled error in the console.
- Comments and texts that spoke of 90 idle days for the leaderboard (it is 30).

### Added

- **Home, before the first exercise of the day**: how many days the streak will reach by training today and the welcome-back bonus (+15 XP), in 12 languages.
- **Privacy notice**: a new section on the optional online transfer (what is stored on the server, for how long, and who can read it), in 12 languages.
- Scientific documentation and README updated (Card Sorting, speed bonus, transfer, nightly cleanup); three repeated lines removed from the source tree in the README.

## [0.14.0] - 2026-11-09

### Fixed

- **Adaptive engine, short sessions** (`src/adaptive.ts`): in games with few trials per session the next level was computed without the last answer and then lowered by a quarter-level warm-up, which cancelled the small step up. **Crack the Code** (one trial per session) therefore dropped 0.25 levels every session even when solved, and in simulation (300 players × 60 sessions) stayed stuck at level 1 with 99.9% success. The threshold now includes the level after the last answer, and sessions with fewer than 8 answers resume exactly where they stopped: Crack the Code converges on 77% success (target 80%).
- **Nonogram and Tangram** forced the fast start every session, contrary to the documentation, and in simulation kept players at 59% success instead of the intended 75% (too hard). The fast start now applies only to the first session, as in every other game, and success converges on 75%.
- **Memory Match**: efficiency was measured against one turn per pair, impossible without luck: even perfect memory scored about 60% and the level could never rise. Efficiency is now measured against the turns a perfect memory needs (about 1.61 per pair, Velleman & Warrington 2013); the level rises below 1.25 times that and drops beyond 1.8 times. Turning up new cards no longer counts as a mistake (it counted towards the speed-bonus accuracy gate, which almost never opened): a mistake is only forgetting a card already seen. Removed the double sounds on every pair and the wrong response time used for the bonus.
- **Speed reading**: the speed bonus was also added in the Neuro Score, which must stay comparable across exercises.
- **Choice reflex and Go/No-Go**: correctly withheld "don't tap" trials recorded the whole waiting window as a response time, skewing the speed bonus.
- **Tangram**: quitting mid-puzzle left the stopwatch running in the background.
- **Badges**: removed a rough estimate of speed bonuses guessed from result texts, which could make progress rise and then fall; badge icons are now all different (⚡, 🥋 and 🌌 were repeated).
- **Documentation**: 2048 goes up to the 2048 tile (not 4096) and has the stone block at levels 9 and 10 (not 8 and 10).
- **Tangram in 10 languages**: description, rationale, example, in-game messages, buttons, 49 figure names and the "Tangram Master" badge were still in English in Spanish, Portuguese, French, German, Russian, Chinese, Japanese, Hindi, Arabic and Indonesian; they are now translated (the "Flip ⇄" button included). Italian "pts tempo" is now "punti tempo".

### Added

- **Step-by-step instructions for all 40 games**: a "How to play" box with 3–4 numbered steps (what appears, what to do, what counts as a mistake, how difficulty changes) on the intro card and in the guide, in all 12 languages (segmenting principle, Mayer 2009).
- **Timed Word Anagrams with progress bar**:
  - Dynamic trial time limit (16–30 s based on word length, expanded to 26–42 s at a relaxed pace) shown by a smooth progress bar with urgency alert in the closing seconds.
  - Eliminates infinite cognitive deadlock (*Einstellung effect* / impasse; Smith & Blankenship 1991, Novick & Sherman 2003) that led to frustration on higher levels.
  - Active hypothesis testing without aborting the trial: entering an invalid word provides immediate tactile feedback and resets tiles so players can keep trying until time runs out.
  - Clear target word reveal on timeout in the letter slots to provide cognitive closure and lexical updating before adaptive level drop.
  - Full physical keyboard support (direct typing, Backspace, Space to scramble, Esc/Delete to clear).
  - Streamlined sessions calibrated to 8 trials (1.5–2.5 minutes), matching the pacing of the rest of the catalog.
- **Adaptive Speed reading**: it was the only game without levels. The level now sets a reading-aloud pace to keep up with (90 → 180 words per minute), shown by a "hare" bar that empties at the target pace. The level rises when the text was understood and the bar beaten and drops after a wrong answer: comprehension always comes first. In the Neuro Score players read at their own pace.
- **Rewards that bring players back**:
  - **Streak multiplier**: +10% XP for every day in a row, up to +50% (loss aversion, Kahneman & Tversky 1979; spaced practice, Cepeda et al. 2006).
  - **Welcome-back bonus**: +15 XP for the first exercise of the day.
  - **Golden synapse**: about one exercise in five gives a 15–50 XP surprise with an animated golden card (variable reward: Schultz 1998; Fiorillo, Tobler & Schultz 2003), plus the new *Golden synapse* badge (3 bonuses found).
  - **Near record**: "Only N points from your record!" when a score is within 5 points of the best.
  - **A hook for tomorrow**: at the end of a workout, how many days the streak will reach by coming back tomorrow.
- Scientific documentation: added Tangram (missing from the catalog), the short-session rule, the new rewards and 5 new references; the English version also gains 6 references that were only in the Italian one.

## [0.13.4] - 2026-11-09

### Added

- **New "Memory Match" Exercise (`memoria`)**:
  - Full implementation of the classic card matching game (*Pelmanism / Concentration*), expanding the Synapse Dojo suite to **40 official exercises** (4 in the Episodic Memory domain).
  - **Design references**: inspired by the *What-Where binding* paradigm (Ungerleider & Mishkin, 1982; Pertzov et al., 2012), relational memory (Eichenbaum, 2004) and proactive interference (Postle et al., 2004; Jonides & Nee, 2006).
  - **Gamified feedback**: realistic 3D perspective card flips, golden particle/confetti bursts on matches, floating combo praise toasts (*DOUBLE MATCH!*, *UNSTOPPABLE!*), ascending pentatonic scale chimes (`sfx.ok`), and victory fanfare on board clearance.
  - **10-level Adaptive Progression**: from 3 pairs (6 cards, 3×2) for beginners up to 18 pairs (36 cards, 6×6) for masters, calibrated under the 85% rule (Wilson et al., 2019; Kaernbach, 1991).
  - **6 High-contrast Thematic Decks**: wildlife, space, sweets/food, adventure, music, and abstract geometric symbols (the latter maximizing visual interference to train fine discrimination).
  - **Full Progression Integration**: 0–100 score based on move efficiency, non-punitive additive speed bonus (up to +10 score and +10 XP for quick solves), guided tutorial practice mode, and daily Neuro Score check battery integration.
  - **Complete 12-Language Localization**: all interface strings and descriptions translated and verified across English, Italian, Spanish, German, French, Portuguese, Russian, Arabic, Hindi, Indonesian, Japanese, and Chinese.

## [0.13.3] - 2026-11-08

### Security

- **Resolution for CodeQL alert #3 (`js/insecure-randomness` / CWE-338)**:
  - Implemented Web Crypto API (`crypto.getRandomValues`) in global randomness utilities (`secureRandom`, `rand`, `pick`, `shuffle`) in `src/dom.ts` and in `wordNear` (`src/i18n.ts`), eliminating `Math.random` for element selection and sequence shuffling.
  - Replaced `Math.random` in `check-anagrams.mjs` with `node:crypto` (`randomInt`), and in `tangram` (piece rotation & distractor ID), `path`, `sorting`, and `dualTask` exercises.
  - Strengthened profile token validation (`board.secret`) in `src/storage.ts` with strict regex matching server specifications (`/^[A-Za-z0-9_-]{30,60}$/`).

## [0.13.2] - 2026-11-08

### Added

- Cognitive difficulty overhaul and pacing for **Tangram**:
  - **Dynamic Tier Stopwatch & Timer Bar (Gold / Silver / Bronze / Standard)**: Introduced active visual timer bar tracking processing speed in real-time; finishing within the Gold tier awards maximum score bonus and triggers the +10 XP Speed Bonus according to processing speed theory (Salthouse, 1996; WAIS-IV Block Design).
  - **Monolithic Blind Silhouette**: Disabled magnetic target highlighting (`.target-ready`) during drag and eliminated internal seam hints; solvers must engage authentic part-whole mental decomposition (Shepard & Metzler, 1971) by analyzing the dark silhouette unassisted.
  - **Decoy Distractor Pieces (Levels 5–8)**: Added extra geometric shapes to the tray that do not belong to the target silhouette, so players must work out which pieces to use and which to discard.
  - **Anti-Bruteforce Accuracy Tracking**: Logs misplace attempts and suppresses angle reveals, penalizing blind trial-and-error to reward deliberative mental simulation.

## [0.13.1] - 2026-11-08

### Changed

- Resolved icon collisions across catalog games to ensure every game and interface section has a unique, characteristic icon:
  - **Radar** (`radar`): icon updated to `📡` (radar dish for multiple object tracking), removing collision with **Flanker Test** which retains `🎯` (selective attention and flanker inhibition).
  - **Digit Span** (`span`): icon updated to `🧮` (abacus for forward and backward digit working memory), removing collision with **Number Path** (`🔢`).
  - **Word Sprint** (`fluency`): icon updated to `💬` (verbal fluency and lexical classification), removing collision with **Light Grid** (`💡`).
  - Updated reference tables in `README.md` and `README.it.md` with the 39 unique icons.

## [0.13.0] - 2026-11-08

### Added

- Comprehensive profile transfer and temporary cloud sync across devices:
  - Added temporary cloud transfer via D1 database (`temp_transfers` table) generating unique, unambiguous 8-character codes (`XXXX-XXXX`, e.g. `K9XP-4M2J`).
  - Added copy code, copy link (`?transfer=CODE`), and native share buttons for seamless migration between devices without user accounts.
  - Added import by transfer code dialog with real-time profile preview (name, leaderboard nickname, exercise runs, levels, and last activity) before replacement.
  - Automatic privacy deletion: temporary database records are purged immediately upon successful import, and expired transfers (>24 hours) are cleaned up by the nightly cron Worker.
  - Added direct import shortcut on the Onboarding screen for new devices.
  - Localized all transfer dialogs and error notifications in all 12 supported languages.

### Fixed

- Preserved complete user profile data during export, import, and device migration:
  - Fixed `exportJson()`, `parseSave()`, and `store.replace()` to retain leaderboard accounts (`board.id`, `board.secret`, `board.nameCode`, `board.ageBand`) and group memberships.
  - Restoring a save file on another device now completely restores the player's nickname, weekly leaderboard rankings, and group owner/member privileges without data loss.

## [0.12.34] - 2026-11-08

### Changed

- Recalibrated match length and adaptive staircase progression for **Tangram**:
  - Increased puzzle count from 2 to 3 schemes per match in training mode (`ctx.count(3, 2, 1)`: 3 in training, 2 in daily check, 1 in practice/tutorial) matching player feedback following fluid piece controls and instant snapping.
  - Updated duration estimate to `minutes: [1.5, 2.5]`.
  - Re-aligned adaptive staircase to target accuracy `0.75` (consistent with `nonogram`, `stories`, and `game2048`), ensuring natural progression across 3 trials: 3 unassisted solves step up, 2 maintain mastery without punitive drops.
  - Verified speed bonus benchmarks measuring average solving time per puzzle, ensuring consistent rewards (+10 XP and score bonuses) across 3-puzzle matches.

## [0.12.33] - 2026-11-08

### Changed

- Resolved visual icon collision between the **Gym** and the **Tangram** game:
  - Assigned the dedicated `🥋` icon (Dojo uniform / mental training gi) to the **Gym** menu card and the **Exercises** tab in Progress, reinforcing the Synapse Dojo brand identity alongside Daily Workout (`🏋️`), Onboarding, and Guide.
  - Preserved `🧩` exclusively for **Tangram** and the *Tangram Master* badge.
  - Updated `README.md`, `README.it.md`, `onboarding.ts`, and all 12 localization files with the `🥋` icon and the 39-exercise catalog count.

## [0.12.32] - 2026-11-08

### Changed

- Addressed all 7 feedback points in **Tangram** with comprehensive geometric overhaul, ergonomic controls, and reward pacing:
  - **1:1 Piece Scale & Tray Visibility**: Tray items enlarged from 54px to 72px with tight viewBox (`-52 -52 104 104`) eliminating the jarring size disparity with the silhouette; dragging clones now scale 1:1 with board units (96px, 1 SVG unit = 1 CSS px) providing seamless visual fit.
  - **Zero Layout Jitter & Rock-solid Stability**: Eliminated bouncing animations and `translateY` shifts that caused vertical layout jumps on interaction; rotating a piece now directly modifies the SVG polygon transform in place without tearing down the board DOM; `.stage-tangram` is top-anchored and the flip button preserves layout geometry via `visibility: hidden`.
  - **Certified Geometry & Clear Snap Feedback**: Fully regenerated puzzles eliminating 72 legacy geometric distortions (e.g. non-orthogonal triangle legs in boat and complex shapes); fixed canonical centered coordinates for the parallelogram `PR`; implemented SVG coordinate snapping with generous proximity tolerance (58 units) and visual orientation pulsing (`.tangram-slot-hint-glow`), clearly demonstrating the required alignment on angle mismatch and eliminating blind trial-and-error.
  - **Optimized Session Length (2 Puzzles)**: Calibrated match length to 2 puzzles per session (1 in practice/check), aligning total duration to ~1.5 minutes like all other dojo exercises.
  - **Speed Bonuses Calibration**: Rebalanced adaptive time benchmarks per level (`18s + 6s per piece`) connected to `ctx.withTimeBonus` and `ctx.isSpeedBonus` to reward swift solutions with +10 XP bonus and score multipliers.
  - **80 Mathematically Certified Schemes**: Authored 80 zero-distortion puzzles across all 8 levels (10 unique puzzles per level, 3 to 7 tans), localized in all 12 supported languages.
  - **Intuitive Multi-modal Controls**: Added mouse wheel scrolling (WheelUp/WheelDown) for instant rotation, right-click quick spin, live magnetic highlight during drag (`.tangram-slot.target-ready`), and keyboard shortcuts (1-4, A/D, arrows, Space).

## [0.12.31] - 2026-11-08

### Changed

- Resolved visual icon collision in the Gym catalog between **Tangram** and **Odd One Out** (L'intruso):
  - Assigned **Odd One Out** (`odd`) its own dedicated icon `🔍` (magnifying glass / inspection), intuitive for spotting the outlier figure that breaks the common inductive rule, and eliminating duplicate usage of the general Reasoning domain icon (`🧩`).
  - Preserved `🧩` (jigsaw puzzle piece) exclusively for **Tangram**, perfectly matching the classic 7-piece dissection puzzle and the *Tangram Master* achievement badge.
  - Updated `README.md` and `README.it.md` reflecting the 39 exercises and cataloging Tangram in the Visuospatial domain.

## [0.12.30] - 2026-11-08

### Optimized

- Anti-repetition recency memory enhancements for **Tangram**:
  - Verified persistence of proposed puzzle IDs in `localStorage` (`synapse_tangram_recent_puzzles`) with a 30-item sliding window to prevent repeating recent puzzles, matching `nonogram`, `towers`, `stories`, and `reading`.
  - Added deterministic LRU (*Least Recently Used*) fallback recycling: when all puzzles of a staircase level have been completed in recent sessions, the system prioritizes the puzzles played furthest in the past rather than picking randomly.
  - Excluded tutorial practice mode (`ctx.practice`) from recency storage to preserve the memory window exclusively for real training sessions.

## [0.12.29] - 2026-11-08

### Changed

- Radical cognitive challenge overhaul of **Tangram**:
  - Transformed the target board into an authentic **solid mystery silhouette ("sagoma pura")**: removed all internal dashed piece division outlines and hover/drag magnetic highlights that gave away piece placements in live play.
  - Restored genuine part-whole spatial decomposition and mental rotation complexity (*Wagemans et al., 2012; Shepard & Metzler, 1971*): players must mentally unpack the solid figure, deduce orientations, and place pieces through spatial reasoning.
  - Smart, non-intrusive feedback: tapping or dropping a piece onto the silhouette informs the player whether the piece shape itself is unsuitable or whether the shape is correct but requires rotation.
  - Preserved tutorial onboarding: dashed internal guidelines remain active exclusively during the initial interactive practice mode to facilitate onboarding.
  - Updated exercise description and worked example, with full localization of all new guidance keys across all 12 supported languages.

## [0.12.28] - 2026-11-08

### Added

- New cognitive game **Tangram** (#39) in the Visuospatial domain:
  - Inspired by research paradigms on mental rotation (*Shepard & Metzler, 1971*) and part-whole decomposition (*Wagemans et al., 2012*).
  - "Game Feel" (*Juice*, Swink 2008): magnetic snapping with satisfying tactile woody clacks (`sfx.clack`) and haptic pulse, ascending pentatonic pitch scale on each placed tan, victory fanfare with confetti explosion (`burstConfetti`) and thematic silhouette reveal.
  - Dual frictionless interaction: tap to select, rotate (↺ -45° / ↻ +45°) and tap target slot, or smooth pointer drag-and-drop with magnetic auto-snap; full keyboard accessibility (arrows, A/D, R, Space, Enter, H, Z).
  - Continuous staircase adaptive difficulty (*Kaernbach 1991; Wilson et al. 2019 "85% rule"*): 8 difficulty tiers ranging from 3 to 7 tans across a rich catalog of 48 mathematically verified puzzle figures (animals, objects, characters, architecture, and classic tangram forms).
  - Seamless ecosystem integration: calibrated session length (~1.5–2 minutes), speed efficiency bonus (+XP & score bonus), recent puzzle anti-repetition memory (`synapse_tangram_recent_puzzles`), dedicated *Tangram Master* achievement badge (level 6), and complete localization across all 12 languages.

## [0.12.27] - 2026-11-08

### Added

- Modular overhaul of the Progress dashboard:
  - Divided the progress experience into 4 distinct, quickly accessible views (`Overview`, `Exercises`, `Consistency`, `Badges`) using a sticky segmented tab bar, eliminating endless scrolling and reducing extraneous cognitive load (*Sweller 1988; Cowan 2001; Miller 1956*).
  - *Overview* tab: summary dashboard featuring key visual indicators (active streak flame, total sessions, badges earned), XP progress bar, daily Neuro Check action banner, a *Next Milestones* card highlighting the 3 closest badges (goal-gradient effect, *Hull 1932; Kivetz et al. 2006*), and an interactive 9-domain radar chart identifying top strengths and growth areas with a 1-tap training button.
  - *Exercises & Skills* tab: chunked catalog of all 38 exercises filterable by cognitive domain and play status, featuring 20-point historical sparklines, levels, personal bests, and an interactive *▶ Play* button launching immediate practice with automatic return to Progress.
  - *Consistency & Habits* tab: 28-day activity calendar, weekly goal progress bar, consistency metrics, and a short explanation of distributed practice (*Spacing Effect*, Cepeda et al. 2006).
  - *Achievements & Trophies* tab: full Trophy Room with 50+ badges, master completion bar, and dedicated filters (*All*, *In Progress*, *Earned*, *Locked*) leveraging the Zeigarnik Effect (1927) and the endowed progress effect (Nunes & Drèze 2006).
  - Comprehensive localization across all 12 supported languages (`en`, `it`, `es`, `fr`, `de`, `pt`, `ru`, `zh`, `ja`, `ar`, `hi`, `id`).

### Fixed

- Fixed DOM event forwarding from Home to Progress, ensuring the Overview tab always opens and renders immediately by default with all its data and metrics.

## [0.12.26] - 2026-11-08

### Added

- Milestone expansion from 17 to 53 badges (36 new achievements):
  - Goal-gradient structure (*Hull 1932; Kivetz et al. 2006*) with granular micro-wins, intermediate markers and long-term milestones, so a goal is always within reach.
  - Neural habit consolidation milestones (*Lally et al. 2010; Hebb 1949*): added badges for 14-day streak (*Two golden weeks*), 21-day streak (*Iron habit*), 60-day streak (*Neural highway*), and 100-day streak (*Centenary mind*), alongside *Perfect week* (7/7 days), *Active weekend*, and *Morning mind* (session completed before 9:00 AM).
  - Training volume and dedication: milestones for 5, 25, 50, and 100 completed daily workouts; 10, 50, 100, 250, and 500 total exercises; 7 and 30 Neuro Score assessments.
  - Multidomain cognitive reserve and bilateral coordination (*Stern 2002; Swinnen 2002; Livingston et al., Lancet 2024*): milestones for 10 and 20 exercises explored, *Versatile mind* (5 different cognitive skills in one day), and *Corpus callosum* (all 5 bilateral coordination tasks explored).
  - Flow, precision, and speed (*Csikszentmihalyi 1990; Schultz 1998, 2015*): *Spark* (5 combo), *Flow State* (50 combo), total level-ups at 50 and 100, speed bonuses collected at 10 and 50 times.
  - XP progression, player levels, and task mastery: milestones for 1,000, 5,000, 10,000, and 25,000 XP, player levels 5 and 10, and level 6 mastery in Towers of Hanoi and Speed math.
- Celebration and social sharing reminder component (*Social Habit Loop*, Christakis & Fowler 2007; Aral & Nicolaides 2017; Ryan & Deci 2000):
  - Upon earning one or more milestones at the end of a session, a festive golden celebration box appears with confetti burst and fanfare, reminding players to share their achievements with family and friends for social reinforcement and mutual inspiration.
  - Direct 1-tap actions: private canvas social card (1080×1080 px, completely client-side without private metrics or names), instant WhatsApp share (`💬 Send on WhatsApp`), Telegram share (`✈️ Send on Telegram`), text copying, and image saving.
  - Extended shareability to 49 out of 53 badges, keeping unvalidated raw diagnostic scores private.
  - Full localization of all 118 new keys across all 12 languages (`en`, `it`, `es`, `fr`, `de`, `pt`, `ru`, `zh`, `ja`, `ar`, `hi`, `id`), verified with `scripts/verify-i18n.mjs`.

## [0.12.25] - 2026-11-08

### Changed

- Extension, unblocking, and recalibration of time and XP bonuses:
  - Systematic audit across all 38 exercises to ensure the availability of the additive temporal efficiency bonus (`withTimeBonus`, awarding up to +10 score points and +10 XP with the `⚡ Speed bonus` badge).
  - Unblocked bonus in Crack the Code (`ex.crackTheCode`): fixed the check in `src/ctx.ts` that required at least 2 correct trials and excluded single-puzzle sessions; introduced dynamic threshold `minCorrect = Math.min(2, Math.max(1, totalAnswers))` and scaled benchmark based on deductive combination length and clues count (`14 + codeLength * 6 + cluesCount * 2`).
  - Fixed and recalibrated 2048 (`ex.game2048`): resolved milestone-level RT mismatch where full milestone durations (20–40s) were tested against the 1.4s benchmark; now tracks the mean decision time per slide move (`milestoneAvgRt`), rewarding fluidity and flow state.
  - Nonogram (`ex.nonogram`): ensured compatibility with single clean solves and verified visuospatial puzzle benchmarks.
  - Integration across missing non-strictly timed games: added score bonus and XP speed bonus logic to Mental Rotation (`ex.rotate`), Speed Reading (`ex.reading`, rewarding high WPM with 100% comprehension), Shape & Color conjunction search (`ex.binding`), and bilateral coordination tasks (`ex.crossMove`, `ex.tapSeq`, `ex.swipePattern`, `ex.dualTask`).
  - Speed bonus feedback: in `src/screens/play.ts`, earning the speed bonus triggers the `sfx.coins()` audio-haptic feedback even when not breaking an all-time personal best.
  - Academic documentation updated: section 8 in `docs/basi-scientifiche.md` and `docs/scientific-foundations.md` on reward prediction error, drift diffusion modeling (DDM) and the "Aha!" moment.

## [0.12.24] - 2026-11-08

### Changed

- Persistent anti-repetition memory across all fixed-puzzle and fixed-content exercises:
  - Extended the persistent anti-repetition shuffle-bag architecture originally introduced in Nonogram to all games with fixed puzzles, boards, or scenarios, preventing boredom and avoiding answer recall from prior sessions.
  - Shared storage utilities in `src/storage.ts`: added `getRecentHistory` and `saveRecentHistory` with robust FIFO sliding windows in `localStorage` safe against private browsing restrictions.
  - Speed Reading (`ex.reading`): added `synapse_reading_recent_passages` (up to 20 passages) prioritizing unread texts and falling back to least-recently-used (LRU), ensuring comprehension questions measure authentic processing instead of remembered answers.
  - Stories (`ex.stories`): added `synapse_stories_recent_scenarios` (up to 20 scenarios) preventing repeat characters/scenarios across sessions and within the same session.
  - Anagrams (`ex.anagrams`): added `synapse_anagrams_recent_words` (up to 40 words) prioritizing unplayed words at each target length and eliminating in-session duplicate words.
  - Tower of London (`ex.towers`): added `synapse_towers_recent_puzzles` (up to 30 puzzles) tracking `${start}->${goal}` configurations to continuously cycle unique planning challenges.
  - Nonogram (`ex.nonogram`): harmonized to use the shared storage helpers.

## [0.12.23] - 2026-11-07

### Changed

- Nonogram (`ex.nonogram`):
  - Massive puzzle library expansion to 124 unique pixel-art nonograms:
    - Multiplied puzzle variety across all tiers, particularly high levels: Level 1 (8 puzzles, 4×4), Level 2 (10 puzzles, 5×5), Level 3 (16 puzzles, 5×5), Level 4 (16 puzzles, 6×6), Level 5 (16 puzzles, 6×6), Level 6 (18 puzzles, 7×7), Level 7 (18 puzzles, 7×7), and Level 8 (22 master puzzles, 7×7).
    - High tiers (Levels 6, 7, and 8) now feature an extensive collection of 58 distinct 7×7 puzzles (up from 15), providing weeks of daily gym training with zero puzzle repetition.
    - Every single one of the 124 puzzles was exhaustively verified with a backtracking solver to guarantee exactly 1 unique solution solvable with pure deductive reasoning.
  - Cross-session persistent anti-repetition memory (Shuffle-bag):
    - Added a persistent history cache via `localStorage` (`synapse_nonogram_recent_puzzles`) tracking recently solved puzzles across sessions (sliding window of up to 30 puzzles).
    - The puzzle picker filters out recently played puzzles, ensuring high-level players cycle through all puzzles in their difficulty tier before any puzzle is reused.

## [0.12.22] - 2026-11-07

### Changed

- 2048 (`ex.game2048`):
  - Recalibrated adaptive difficulty and cognitive challenge:
    - Replaced pre-stacked adjacent domino chains with an orthogonal corner-and-far-edge layout (`CORNER_LAYOUTS` across all 4 orientations), requiring genuine spatial navigation, tile alignment, and active planning instead of trivial 2-swipe auto-merges.
    - Re-tuned target progression from level 1 to 10: starts at Target 32 (🎯 32) instead of trivial 16, advancing through 64, 128, 256, 512, 1024, to 2048 (with stone obstacles at levels 9–10).
    - Move budgets (28 to 55 moves) checked across 2,000 algorithmic simulation runs to keep the Kaernbach (1991) 75–85% target accuracy and an average of 10–18 moves per puzzle.
    - Preserves snappy session pacing (~50–70 seconds total for 3 puzzles), perfectly matching the duration of other gym exercises.

## [0.12.21] - 2026-11-07

### Changed

- Nonogram (`ex.nonogram`):
  - Recalibrated adaptive difficulty (DDA) with dynamic, responsive progression:
    - Enabled responsive fast-climb staircase (`fastStart: true`) with unit step (+1.0 level per clean independent solve), allowing skilled players to level up across rounds within a single session instead of being trapped on the same grid size.
    - Adjusted starting level to Level 3 (`start: 3`): players start directly on deductive 5×5 puzzles featuring multi-run constraints and cross-eliminations (eliminating trivial full-row giveaways).
    - Refined grid scaling curve: Level 1 (4×4), Levels 2–3 (5×5), Levels 4–5 (6×6, 36 cells), Levels 6–8 (7×7, 49 cells with master-tier constraints).
    - Balanced 3-puzzle workout sessions (`ctx.count(3, 2, 1)`): provides an engaging 75–90 second session with a 3-stage challenge arc.
  - Assistance caps & clean solve tracking:
    - Capped "Check" button at 2 uses per puzzle (`checksLeft = 2`), preventing blind trial-and-error and encouraging prospective deduction.
    - Capped hints at 2 on levels 1–3 and 1 on levels 4–8 (`maxHints`), displayed directly on the button badge (`💡`).
    - Clean solve tracking in Kaernbach staircase: using hints or incurring check errors prevents premature overpromotion to larger boards while still rewarding picture completion.
  - Expanded puzzle library to 45 mathematically verified nonograms: added 5 new 7×7 master-tier puzzles (Dragon 🐉, Phoenix 🦅, Samurai ⚔️, Temple ⛩️, Scorpion 🦂), each exhaustively proven to possess exactly 1 unique solution solvable with pure deductive logic.

## [0.12.20] - 2026-11-07

### Changed

- Crack the Code (`ex.crackTheCode`):
  - Calibrated minimum 3-digit combination: restored combination length to a minimum of 3 digits across levels 1–5, scaling to 4 digits for levels 6–8 (`codeLengthFor`), ensuring the exercise retains its authentic padlock identity and intellectual depth.
  - Fine-tuned Dynamic Difficulty Adjustment (DDA):
    - Level 1: 3 digits with 2 elimination ("none") clues (crossing off 6 impossible digits immediately, leaving only 4 candidate digits for 3 dial positions) with 6 attempts for friendly, confident onboarding.
    - Levels 2–3: 3 digits with 1 elimination clue and 5 total clues (5 attempts).
    - Levels 4–5: 3 digits with 4 tight clues (4 attempts) requiring advanced cross-referencing and proof-by-contradiction.
    - Levels 6–8: 4 digits ramping from 5 clues down to 4 minimalist clues (5 to 4 attempts).

## [0.12.19] - 2026-11-07

### Changed

- Crack the Code (`ex.crackTheCode`):
  - Single-puzzle focused session: reduced trials from 2 to 1 in workout/gym mode (`ctx.count(1, 1, 1)`), making each session a concise, self-contained ~30–45s challenge without cognitive overload.
  - Gentle learning curve starting at Level 1 (`start: 1`): corrected initial level from 2 to 1 and introduced an approachable 2-digit padlock for levels 1–2, 3 digits for levels 3–5, and 4 digits for levels 6–8.
  - Guided deductive progression: Level 1 and 3 puzzles now supply 2 elimination ("none") clues (crossing out candidate digits immediately) alongside direct placement clues, ensuring intuitive, stress-free solving for beginners.
  - Interactive scratchpad guidance: added an explicit subtitle hint (`· Tap a digit to eliminate or mark it`) directly beneath the scratchpad header for clear discovery.

## [0.12.18] - 2026-11-07

### Changed

- Crack the Code (`ex.crackTheCode`):
  - Calibrated session pacing: reduced trials from 3 to 2 in gym mode (`ctx.count(2, 1, 1)`), keeping session time at an engaging ~60–80 seconds that prevents cognitive fatigue and matches other reasoning games (like Nonogram and 2048).
  - Adaptive attempt budget: dynamically allocates deduction attempts based on level (`attemptsFor(level)`), giving 6 attempts at level 1, 5 at levels 2–3, and 4 at higher levels. This prevents early frustration, enables stress-free hypothesis testing for beginners, and smoothly tightens constraints as mastery increases.
  - In-game deduction rule banner: added a prominent explanatory banner (`💡 Each row shows the exact count of digits in the code. Other digits are excluded.`) that explicitly clarifies all unmentioned digits are excluded.
  - Disambiguated clue phrasings: refined clue copy across all 12 supported languages to make it crystal clear that clues specify the *exact* count of matching digits, completely eliminating ambiguity and guessing.

## [0.12.17] - 2026-11-07

### Added

- Crack the Code (`ex.crackTheCode`):
  - New deductive reasoning game under the **Reasoning & Planning** domain, inspired by classic padlock deduction puzzles (Cognitive Train, Mastermind, Bulls & Cows).
  - Inspired by research on deductive reasoning (Prado et al., 2011; Goel, 2007), working-memory updating (Baddeley, 2000; Miyake et al., 2000) and the "Aha!" moment (Kounios & Beeman, 2014; Tik et al., 2018).
  - 100% mathematically proven unique solvability: dynamic puzzle generator with an exact constraint-satisfaction solver guarantees every combination has one and only one unique solution.
  - Interactive Padlock & Scratchpad: physical dial wheels (keyboard 0-9 and arrow key navigation supported), spring-open shackle animation, and a tactile digit scratchpad (0-9) to cross out impossible digits and highlight confirmed ones across clues.
  - Dynamic Difficulty Adjustment: 8 adaptive levels calibrated by Kaernbach's (1991) staircase algorithm towards the optimal 80% accuracy zone (Wilson et al., 2019). Scales from 3-digit combinations with 5 redundant clues down to 4-digit master codes with tight clues.
  - Balanced session duration: 3 trials in gym mode (~60–90 seconds total) and 1 quick trial in daily check mode.
  - Full native localization in all 12 languages.
  - Security: replaced Math.random with Web Crypto API (`crypto.getRandomValues`) and renamed puzzle solution identifiers in Crack the Code (CWE-338), resolving CodeQL alert #2 (`js/insecure-randomness`).

## [0.12.16] - 2026-11-07

### Changed

- Nonogram (`ex.nonogram`):
  - Balanced session duration: reduced trials from 4 to 2 puzzles (1 in daily check and practice) for a concise, engaging ~60–90s session that prevents fatigue and matches the rhythm of the app.
  - Accurate solution validation: removed the staircase penalty that falsely marked puzzles completed with hints as errors; victory is now recognized both by exact solution and by full row/column constraint satisfaction.
  - Constructive checking feedback: the "Check" button differentiates between genuinely incorrect filled cells and incomplete boards, encouraging players when all current deductions are correct.
  - Continuous drag painting: smooth brush-style drag interaction across mouse and touch without unintentional reverts or axis-locking issues.
  - Puzzle refinement: polished the 4×4 `l1_window` grid into a clean symmetric window frame and corrected the guide illustration's column clues.

## [0.12.15] - 2026-11-07

### Changed

- 2048 (`ex.game2048`):
  - Standardized adaptive trial architecture: each milestone now generates a distinct, self-contained puzzle with dynamic corner seeding, fully integrated with the Kaernbach (1991) staircase algorithm.
  - Re-tuned difficulty curve: starts smoothly at level 1 (target 16 instead of 64), ramping up through progressive powers of 2 with generous move budgets (35–60 moves instead of 22) and 3 undos per puzzle.
  - Organic puzzle variety: randomized corner anchoring (bottom-right, bottom-left, top-right, top-left) and secondary placements ensure no two boards are identical, completely eliminating repetitive groundhog-day loops upon defeat.
  - Controlled game duration: session takes 60–80 seconds across 3 puzzles (approx. 20–25s per puzzle), perfectly aligned with other reasoning exercises like Towers and Nonogram.

## [0.12.14] - 2026-11-07

### Changed

- 2048 (`ex.game2048`):
  - Balanced session duration: reduced milestone challenges from 5 to 3 in workout/gym mode (2 in daily check battery, 1 in practice), bringing total game time to a snappy ~60–90 seconds consistent with all other exercises.
  - Hyper-responsive swipe engine: swipe gestures now trigger immediately on `pointermove` as soon as a 16px threshold is crossed without waiting for finger release (`pointerup`), eliminating touch lag.
  - Broad swipe capture: swipe detection now covers the entire game board wrapper area, preventing dropped swipes started near the edges.
  - Zero-delay tactile D-Pad: D-Pad buttons now execute moves instantly on `pointerdown` with event propagation isolation and snappy press animations.
  - DOM diffing optimization: pre-allocated persistent 4×4 cell elements to eliminate grid layout reflows and DOM destruction on each move.
  - Cleaned keyboard listeners preventing duplicate listener accumulation across trials.

## [0.12.13] - 2026-11-07

### Added

- Nonogram (`ex.nonogram`):
  - Introduced the 37th exercise in the cognitive gym under the *Spatial Skills* domain (`spatial`), bringing the spatial area to 3 exercises to balance the daily Neuro Score battery rotation.
  - Authored and mathematically verified 40 original single-solution puzzles across 8 progressive difficulty levels (4×4 to 7×7), guaranteed 100% line-solvable with zero blind guessing required (*Batenburg & Kosters, 2009*).
  - Continuous drag-and-swipe painting (`pointerdown` and `pointerenter`) for swift cell marking across mobile touch and desktop mouse.
  - Dual input toggle (*Fill* and *Cross*) plus desktop right-click shortcut to place crosses instantly.
  - Real-time constraint satisfaction indicators: satisfied row and column clues highlight in green; non-punitive *Check* button and subtle *Hint* (💡) system with pulse animation.
  - Full *Undo* stack (↩) allowing risk-free hypothesis testing and mental spatial planning.
  - Rewarding Gestalt closure celebration: grid borders dissolve upon completion to reveal pixel art with an elastic pop animation, Web Audio API harmonic fanfare, celebratory confetti, and reveal banner naming the illustration.
  - Design rationale (NP-complete discrete tomography, visuospatial deduction and the "Aha!" moment) documented in `docs/scientific-foundations.md`.
  - Full localization with 13 dedicated strings translated across all 12 supported languages.

### Fixed

- 2048 (`ex.game2048`):
  - Added full visual and layout CSS styling for the 4×4 grid board, empty cell slots, high-contrast pastel tile backgrounds, pop-in and merge animations.
  - Refined the HUD dashboard with structured pill badges for Target, Moves (with warning pulse under 5 moves), Score, and Undo.
  - Styled the tactile accessibility D-Pad with generous touch targets and tactile feedback states.

## [0.12.12] - 2026-11-07

### Added

- 2048 (`ex.game2048`):
  - Added the 36th exercise in the cognitive gym under the *Reasoning & Planning* domain (`reasoning`).
  - Structured around adaptive milestone challenges (target tiles from 32 up to 4096) tailored for quick 60–120s training sessions.
  - Continuous adaptive difficulty via the weighted up-down staircase algorithm with stone obstacles (`🪨`) introduced at levels 8 and 10 to stimulate complex spatial rerouting.
  - Multi-input accessible controls: touch/mouse swipe, keyboard (Arrow keys, WASD), and an on-screen tactile D-Pad designed for older adults and touch accessibility, plus an Undo action (↩).
  - Rich multimodal feedback: harmonic musical pitch scale for merges, merge pulses, haptics, and high-contrast pastel tile palettes.
  - Design rationale documented in `docs/scientific-foundations.md` and complete localization across all 12 supported languages.

## [0.12.11] - 2026-11-07

### Changed

- Card Sorting (`ex.sorting`):
  - Streamlined and unified terminology across all 12 supported languages, eliminating artificial "cipher/protocol" metaphors in favor of natural, crystal-clear card sorting language ("Regola segreta", "Carte di riferimento", "Carta da abbinare", "Progresso serie").
  - Replaced title lock icon with clean card icon (`🃏`).

## [0.12.10] - 2026-11-07

### Changed

- Towers of London (`ex.towers`):
  - Fixed peg button shifting and layout jumps: converted pegs into persistent DOM elements with zero-reflow `box-shadow` selection halo and physical grounded baseplate (`.tower-base`).
  - Fluid flight and levitation physics: top ball smoothly elevates with gentle breathing hover on pickup, followed by a parabolic arc flight trajectory across pegs with landing squash-and-stretch.
  - Localized error feedback: attempting to drop a ball onto a full peg now triggers a targeted, tactile shake on that specific peg without jarring the rest of the board.
  - Enhanced sensory feedback: airy lift swoosh on ball pickup, warm mechanical woody clack on drop, tabular numerals on move counter, and celebratory sparkles on completion.

## [0.12.9] - 2026-11-07

### Fixed

- Internationalization (i18n): comprehensive audit and 100% translation coverage across all 12 supported languages (en, it, es, zh, hi, ar, pt, fr, ru, de, ja, id):
  - Market Stall (`ex.resources`): translated and integrated all 7 missing keys (`sell`, `targetGoal`, `tally`, `success`, `perfect`, `itemsCount`, `selectPrompt`) across the 10 languages that were previously lacking them.
  - Anagrams & Towers of Hanoi: eliminated hardcoded Italian tooltips (`'Rimescola lettere'` and `'Annulla mossa'`), now fully localized via new `ex.anagrams.scramble` and `ex.towers.undo` keys across all 12 languages.
  - Added automated audit script `npm run check:i18n` ensuring complete key parity, placeholder consistency, and structural integrity across all locales.

## [0.12.8] - 2026-11-07

### Changed

- Glance (UFOV / Double Decision) & Radar (MOT):
  - Fixed star button displacement on click: decoupled spatial centering via `translate: -50% -50%` and introduced dedicated elastic `glance-pop` animation, eliminating unwanted spatial shifts during interaction.
  - High-fidelity radar aesthetics: concentric radial ring reticle matching the exact ring geometry (24%, 42%, 50%) with precision crosshairs.
  - Luminous golden star with bloom effect, instant tactile pressed states (`:active`), and emerald halo reveals on correct choices.
  - MOT Radar: 3D spherical rendering with radial lighting gradients, glowing target auras during cue phase, subtle sonar background grid, and clear dashed indicators for missed targets.
  - Synchronized audio-visual-haptic feedback for a more engaging game feel.

## [0.12.7] - 2026-11-07

### Changed

- Echo (N-Back): ergonomic duration and pacing optimization, aligning exercise length with app averages (reduced from ~3:00 min down to ~1:30 min):
  - Calibrated series: block length reduced from 20+N to 14+N items (and 10+N in quick Neuro Score check), maintaining psychometric sensitivity and intra-session level adaptation.
  - Dynamic pacing: response window streamlined from 2200 ms to 1600 ms and stimulus duration to 500 ms, eliminating idle dead-time and creating a brisk, rhythm-like flow state.
  - Declared duration updated from `[2, 4]` to `[1, 2]` minutes.

## [0.12.6] - 2026-11-07

### Changed

- Echo (N-Back): enabled explicit "✓ Right! (No match)" verdict banner and full-screen green glow on correct response withholdings (*Correct Rejections*). Removed subtle suppression so users receive unmistakable visual confirmation of successful motor inhibition alongside success chimes and combo progression.

## [0.12.5] - 2026-11-07

### Added

- Internationalization: full native translation of the redesigned Card Sorting ("Secret Cipher") exercise across all 12 supported languages (English, Italian, Spanish, French, German, Portuguese, Russian, Japanese, Chinese, Arabic, Hindi, and Indonesian). All HUD indicators, deduction clues, Eureka prompts, protocol states, and combo feedback are fully localized.

## [0.12.4] - 2026-11-07

### Added

- Echo (N-Back): introduced Zen sensory micro-feedback for successful response withholding (*Correct Rejections* - Signal Detection Theory, Green & Swets 1966), eliminating the feedback void on 70% of non-target trials:
  - Visual validation featuring an emerald pulse on the timer, a gentle aura on the board and unpressed action buttons, and clear affirmative text (`✓ No match: correctly withheld`).
  - Dedicated harmonic `sfx.zen` soft sine chime evolving along the pentatonic scale for calming non-action reinforcement.
  - Continuous combo streak advancement (`🔥 ×3`, `🔥 ×5`...) also for correct withholding of responses, so that self-control is rewarded too (Guitart-Masip et al., 2012).
  - Updated animated walkthrough with `✓ ✋` zen chip and full native localization across all 12 languages.

## [0.12.3] - 2026-11-07

### Added

- Card Sorting: comprehensive game redesign ("Secret Cipher" / Cifrario Segreto) to make the task less dry and more engaging:
  - Structured, tactile cards with symmetrical pip layouts (1, 2, 3, or 2x2 grid) and smooth entrance animations.
  - Rich audio design and haptic feedback (`sfx.whoosh` on deal, `sfx.clack` on selection, ascending pentatonic scale chords on combos, `sfx.sparkle` on cracked codes, and `sfx.coins` on Eureka discoveries).
  - Visual deduction HUD with 3 protocol frequency pills (Color, Shape, Count) providing non-punitive hypothesis testing and eliminating false rules with informative clues.
  - Automated deduction highlight: when 2 dimensions are ruled out, the system automatically spotlights the deduced target rule with a golden glow.
  - 4-combo progress dots (`[ ● ● ● ○ ]`) providing clear, rewarding visual feedback on sequence completion.
  - Seamless, exciting rule shift transitions ("Protocol Shifted!") celebrating cracked codes rather than penalizing players with unpredictable errors.
  - Humane timing curve (scaling from 5.5s down to 2.2s) coupled with additive speed efficiency bonus.

## [0.12.2] - 2026-11-07

### Fixed

- Audio: resolved pentatonic streak ceiling issue where long correct streaks repeated the highest pitch indefinitely (`3135 Hz`). Replaced with a cyclical multi-tier harmonic system (spanning 523 Hz – 1760 Hz to prevent ear fatigue) that seamlessly evolves with tiered harmonic overtones, fifth-interval chords every 5th consecutive hit, and grand major chords every 10th milestone hit.

## [0.12.1] - 2026-11-07

### Fixed

- Security: eliminated modulo bias in group invite code generation (`newCode`), ensuring completely uniform distribution across characters via rejection sampling and resolving CodeQL alert #1 (`js/biased-cryptographic-random`).

## [0.12.0] - 2026-11-06

### Added

- Comprehensive game-feel, sensory responsiveness, and audio overhaul across exercises to maximize engagement and flow:
  - Number Trail: added dynamic glowing laser connecting lines between tapped nodes (SVG trails) and node pop animation on successful taps.
  - Tower of London: added an Undo (↩) button to revert accidental moves before reaching the minimum move threshold; added a natural woody clack sound effect on ball drops.
  - Anagrams: added a Scramble (🔀) button to shuffle available letter tiles; added ascending marimba musical notes when typing letters.
  - Word Sprint: added mobile touch swipe gestures (swipe right for match, swipe left for mismatch) with card tilt feedback.
  - Light Grid: sequence blocks now play a harmonious pentatonic melody during both memorization and user reproduction.
  - Color Clash: added a radial glowing "Color Splash" matching the target color on correct answers.
  - Mental Rotation: added smooth snap rotation animation aligning the test shape with the reference shape on reveal.
  - Bilateral Rhythm & Bilateral Tap: added percussive acoustic drum samples differentiated for left (low tom/bongo) and right (high conga) and natural metronome groove.
  - Bilateral Dual-Task: pulsing energy reactor glow and audio feedback for continuous isometric motor hold.
  - Celebratory confetti particle burst on result screen when beating a personal best, earning a badge, or scoring ≥85.
  - Global audio engine upgrade: ascending warm pentatonic chord progression on streaks and replaced harsh 180Hz sawtooth with gentle wooden thud on errors.

## [0.11.9] - 2026-11-06

### Changed

- Market Stall: redesigned to train heuristic estimation and gameplay engagement. Completely removed the timer and countdown bar, aligning it with other untimed reasoning exercises (Towers, Odd one out); costs and earnings now use friendly numbers (multiples of 5) to eliminate tedious mental arithmetic; earnings are revealed only upon selling via a dynamic count-up animation and coin chime sound effects (preventing blind trial-and-error clicking); added a "Perfect combination" highlight for finding the exact knapsack optimum and an optional speed efficiency bonus.
- Weekly leaderboard results retention is reduced from 8 to 2 weeks: earlier weeks cannot be viewed in the UI or API and improvement is computed locally, so older entries were unused.
- Inactive player retention is reduced from 90 to 30 days. Players who enable the leaderboard but never submit results and join no groups are removed after 7 days.
- Updated the privacy policy across all languages and the scientific documentation to reflect the updated retention rules.

### Fixed

- Deleting an empty group did not clean up its associated bans from the D1 database: orphan bans are now purged automatically during nightly cleanup, when the last member leaves, or when an account is deleted.

## [0.11.8] - 2026-11-05

### Fixed

- Go/No-Go, Choice reflex, Color & Shape, Bilateral Tap, Bilateral Swipe, Bilateral Dual-Task, Pilot and Towers showed "Right answer:" before phrases that are not answers, such as "too slow" or "Time’s up". These cases now show only the reason for the mistake. Real answers stay as they were (`190e5dd`).

## [0.11.7] - 2026-11-05

### Changed

- In Market Stall the earnings bar is purple until the goal is reached, then turns green and thicker, with a check mark and a green border. It does not light up when over budget (`ae6e790`).
- In Simple Reaction the whole play area now counts, not just the pad (`ae6e790`).
- The Neuro Score has a new scale because of the fix below: earlier results stay saved but are no longer compared (`ae6e790`).

### Fixed

- Simple Reaction could call a well-timed tap slow: the green faded in over 150 ms and the clock started before it was on screen. The green now appears at once, and the time runs from the visible green to the touch (`ae6e790`).
- Simple Reaction and Market Stall showed "Right answer:" before the player's own time or the reason for the mistake. They now show only the reason, such as the time and the target missed (`ae6e790`).
- An exercise could score 0 despite several right answers, because accuracy counted only the second half of the trials, the hardest ones in the Neuro Score. It now uses the better of the second half and the whole session. This applies to almost all exercises (`ae6e790`).

## [0.11.6] - 2026-11-05

### Removed

- Vibration and its option in the settings. It depended on the browser and the phone's settings: Firefox for Android does not support it and Chrome on Android drops it in silent mode, so the option could stay on with no effect and the app could not tell. Lengthening the pulses in 0.11.5 did not fix this on the phone where the problem was reported, and the cause given there was never measured. Existing saves still load (`f15dc31`).

## [0.11.5] - 2026-11-05

### Fixed

- Vibration was hard to feel, or absent, on many Android phones because its pulses lasted only 12-30 ms. They now start at 40 ms, and turning the option on in the settings buzzes once as a test. Chrome on Android still drops vibration while the phone is in silent mode, which the app cannot detect (`910df95`).

## [0.11.4] - 2026-11-05

### Changed

- The guide now shows each exercise's duration as a range, such as ~1-2 min or ~3-5 min for Market Stall, instead of figures such as ~2.5 min. The ranges are estimated from the exercises' trials and timings, not timed (`69fd9b3`).

## [0.11.3] - 2026-11-05

### Changed

- The daily workout now says about 10–15 minutes on the home screen, the welcome page and in the README, in all 12 languages, instead of a calculated figure such as "about 11 min", which looked like a timed measurement (`504dcff`).

## [0.11.2] - 2026-11-05

### Fixed

- The home screen, welcome page and FAQ said the Neuro Score takes about 4 minutes, a figure that 0.10.10 had also wrongly restored in the guide and FAQ. They now say about 10–15 minutes in all 12 languages, an estimate from the exercises' trials and timings, not a timed measurement (`20c796a`).

## [0.11.1] - 2026-11-05

### Changed

- Shared cards now say what was done ("First exercise completed") instead of repeating the badge's goal, and the offer button names the badge, in all 12 languages (`e5cb5d4`).

### Fixed

- The week card used the plural with a single training day (`e5cb5d4`).
- The share dialog stays usable on older browsers, with a slow font or when the image can't be created: sharing the text and copying it still work (`e5cb5d4`).

## [0.11.0] - 2026-11-05

### Added

- Optional milestone sharing: an image drawn on the device for sharing your training days this week and your consistency and exploration badges, from Progress or from an offer after earning a badge, in all 12 languages. The card holds no name, date, scores or age. The Neuro Score, levels, skill badges and leaderboard positions stay private, sharing gives no XP, and the offers can be turned off (`fac964f`).
- The scientific documentation explains the choice in §2.7, and the privacy page and the guide's FAQ describe the feature (`fac964f`).

## [0.10.10] - 2026-11-05

### Changed

- App, guide, page metadata and README texts now match the scientific documentation, in all 12 languages. The Neuro Score is described as a trend over several weeks, not validated and not clinical; claims about neuroplasticity and about effects on brain areas are gone; the "Evidence-Based" badge is now "Research-Inspired". The exercise card "Why it works" is now "What it's based on" (`3690f66`).

### Fixed

- Guide and FAQ gave the Neuro Score 15–20 minutes while the home screen said about 4; they now say about 4 (`3690f66`).
- The README and the no-JavaScript page described Rotations as 3D, the no-JavaScript page still used an old game name, and the manifest said "open-source" although the license is source-available (`3690f66`).

## [0.10.9] - 2026-11-05

### Fixed

- Market Stall now gives the real reason for each mistake. It reports what you earned, the minimum and the maximum possible, and says when time ran out or the budget was exceeded, in all 12 languages (`10103d4`).

## [0.10.8] - 2026-11-04

### Changed

- Market Stall shows the minimum earnings to reach, with a generous visible time limit so that players cannot try every combination. After a mistake, the solution and message stay on screen until the player presses Continue (`c98966c`).

### Fixed

- The version in Settings was written by hand and stuck at 0.9.6. It is now read from `package.json` (`c98966c`).

## [0.10.7] - 2026-11-04

### Fixed

- Odd One Out no longer has more than one solution. Depending on the level, 56% to 91% of puzzles had another figure that was unique in some feature but counted as a mistake. Every value of a varying feature now appears on at least two figures (`9fc7818`).

### Changed

- After a mistake, Odd One Out names the feature that sets the right figure apart, in all 12 languages (`9fc7818`).

## [0.10.6] - 2026-11-04

### Changed

- Color and Shape, Bilateral Tap, Bilateral Swipe and Bilateral Dual-Task show the time limit with a bar and say when it has expired (`6b8329c`).
- Bilateral Rhythm has an indicator with the valid zone and the position of the last tap, and explains the opening beats (`6b8329c`).
- Bilateral Tap ends the turn at the first wrong tap (`6b8329c`).
- Bilateral Swipe can be played with a mouse, where only the time limit counts, and explains its controls (`6b8329c`).
- Market Stall highlights the best choice after a mistake (`6b8329c`).

## [0.10.5] - 2026-11-04

### Changed

- The Story Memory break now follows the player's pace. Each number stays until answered, a bar shows the time left and the buttons give feedback. Before, numbers changed by themselves every 1.2 seconds and the last one could flash by for a fraction of a second (`863f6cd`).
- The break text explains, in all 12 languages, that it does not count towards the score. The break respects the relaxed pace and accepts the arrow keys (`863f6cd`).

## [0.10.4] - 2026-11-04

### Fixed

- The Echo grid no longer changes size with the letter: all three rows now have the same height (`41c276c`).

## [0.10.3] - 2026-11-04

### Changed

- Pilot signs have a draining ring showing the time left to answer, which turns green or red with the outcome. The time runs from 3.5 s down to about 0.8 s and expires while the sign is still visible. A white disc separates the sign from the grass (`3bd7c20`).
- Pilot instructions explain the time window and the controls in all 12 languages (`3bd7c20`).

### Fixed

- In Pilot, a late click no longer lands on a sign that has just appeared, and a double click or a held space bar counts as one press (`3bd7c20`).
- With the arrow keys, the car stops when the key is released. Once the keys have been used, mouse movement no longer steers (`3bd7c20`).

## [0.10.2] - 2026-11-04

### Fixed

- Pilot no longer reports false errors about the sign. The road check runs every 2 seconds but its message mentioned an incoming sign even when there was none. It now only says to stay on the road, in all languages, as a small note instead of the large ✗ (`7db4702`).
- Signs appear on the side of the road that has room, so they no longer end up off screen (`7db4702`).
- A slightly late tap on an expired sign no longer counts as a mistake, and the expired sign fades (`7db4702`).

### Changed

- In Pilot, the ✓/✗ mark disappears after 1.2 seconds. The answer time runs from 2.6 s to 0.7 s and starts when the sign is visible (`7db4702`).

## [0.10.1] - 2026-11-04

### Changed

- Anagrams now has 5 levels, so languages with 5 available lengths do not repeat any (`6c46139`).

### Fixed

- Pilot, Color and Shape and Bilateral Tap level labels use the language's decimal separator (`6c46139`).
- In all 12 languages, the guide gives 15-20 minutes for the Neuro Score instead of 4-5, and the descriptions of Story Memory, Color and Shape and Bilateral Tap explain scenes, the break and the time limit (`6c46139`).
- In Russian and Arabic, the question about the moment no longer assumes the character's gender (`6c46139`).
- The scientific documentation reports the real Anagrams lengths (`6c46139`).

### Removed

- The unused text for the Market Stall goal (`6c46139`).

## [0.10.0] - 2026-11-04

### Changed

- **Adaptive engine:** the fast start applies only to the first session and the Neuro Score. The first mistake returns to the last level passed, and the warm-up is a quarter of a level (`b99a913`).
- **Neuro Score:** a perfect performance is worth 100 in every exercise, with no time bonus. Echo measures from 1-back to 3-back, and Pairs uses a fixed list (`b99a913`).
- **Redesigned exercises:** Bilateral Rhythm, Pilot, Story Memory, Market Stall, Color and Shape, Bilateral Tap, Bilateral Swipe, Bilateral Dual-Task and Card Sorting (`b99a913`).
- Time limits and parameters of the other exercises were recalibrated using the cited literature (`b99a913`).
- **Saved data:** timed levels are converted, redesigned exercises recalibrate, and old Neuro Scores are no longer compared (`b99a913`).
- Scientific documentation and README brought in line with the code (`b99a913`).

## [0.9.6] - 2026-11-04

### Added

- Open windows and the installed app update themselves when a new version comes out. When the app returns to the foreground or to Home, it checks at most every 10 minutes whether the main file online has changed. It reloads only with Home on screen, never during an exercise or while typing on another screen (`4e01d15`).

## [0.9.5] - 2026-11-04

### Added

- Group creators can ban a member, who is removed and cannot rejoin with the code. A list visible only to the creator allows readmission (`4532d62`).
- Group creators can replace the invite code. The old code and links stop working and members stay (`4532d62`).
- A button that copies just the group code (`4532d62`).
- Migration 0003. Bans are deleted with the player's data and by the nightly cleanup, and the privacy notice was updated (`4532d62`).
- `npm run check:anagrams` verifies the Anagrams rules across the 12 languages (`2fcf96e`).

### Fixed

- Anagrams accepts every valid anagram in every language, using a per-language table of other valid words with the same letters. Before, only the word on its own list was accepted, so in Italian O C U B rejected CUBO because the list had BUCO (`2fcf96e`).
- In Anagrams, the initial tile order is no longer a valid answer. Words with spaces or hyphens, with all identical letters, or two-letter words also valid backwards are no longer offered (`2fcf96e`).

## [0.9.4] - 2026-11-04

### Added

- "Saved" confirmation after changing the age group in Settings, in 12 languages (`a7b9c45`).

### Changed

- Leaderboard cleanup moved to a new Worker, `cleanup/` (`synapse-cleanup`), running every night at 03:00 UTC with no public address and a log of deleted rows. `npm run deploy` also publishes the Worker (`4b3407f`).

### Fixed

- Cleanup ran at random during score submissions, so without submissions it never ran and the privacy notice's deadlines were not guaranteed. The random cleanup was removed from `submit` (`4b3407f`).
- If saving the age group fails, the menu returns to the previous value and shows the error (`a7b9c45`).
- The page no longer jumps to the top after leaderboard actions: age group, new nickname, leaving (`a7b9c45`).

## [0.9.3] - 2026-11-04

### Added

- Each group lists its members with nickname, creator and weekly consistency, including those who have not trained yet. The list is visible only to members and uses a per-group key instead of the identifier (`e286156`).
- Group creators can remove a member, who can rejoin with the code (`e286156`).

### Changed

- If the creator leaves or deletes their data, the role passes to the longest-standing member (`e286156`).

### Fixed

- The welcome page said the Neuro Score takes 3 minutes over 4 areas. It now says about 4 minutes over all 9 areas, as Home already did, in 12 languages. A leftover formal "vos" in French was also corrected (`289c682`).

## [0.9.2] - 2026-11-04

### Added

- A welcome page card about the optional weekly leaderboard (`03cf5e9`).
- README (Italian and English): leaderboard and groups, more precise privacy details (Turnstile only on joining, cookie-free Web Analytics), project structure with API, migrations and `wrangler.toml`, the `dev:api` and `check:api` commands, and one-time setup for deploying the leaderboard (`284f9f6`).
- Guide (12 languages): a card about the leaderboard and groups. The training time FAQ now links to the consistency formula (`284f9f6`).

### Changed

- The reminder to join appears from the first visit, at the top of Home. "Not now" and "Don't ask again" are unchanged (`03cf5e9`).
- Towers: the counter shows the maximum moves and the trial ends when they run out. Scoring and levels are unchanged (`03cf5e9`).
- "Resource Management" becomes "Market Stall": familiar products, costs and earnings written out in coins, two progress bars and a concrete example. The logic, id and saved levels stay the same (`03cf5e9`).
- Text in 12 languages, README and scientific documentation updated (`03cf5e9`).

### Fixed

- Market Stall excludes cases where every product fits in the budget, and the selected card is readable in the dark theme (`03cf5e9`).
- The guide's Settings card no longer mentions a high-contrast theme, which does not exist (`284f9f6`).

## [0.9.1] - 2026-11-03

### Changed

- After a break of more than 14 days, the improvement starting point drops one level along with the game, so returning players do not start at a loss. The threshold is shared in `adaptive.ts` (`a273820`).
- "Best level", the only skill-based board, opens on the player's age group. Without one, it invites the player to set it (`a273820`).
- The Home box shows the position only in the top half, otherwise the points needed to climb: informative feedback rather than a judgement (`a273820`).

### Fixed

- Scientific documentation: Festinger and Hamari citations corrected, and a source on anxiety and working memory added (Eysenck et al. 2007) (`a273820`).

## [0.9.0] - 2026-11-03

### Added

- Friend groups: create, invite by link or code, boards visible only to members, and deletion of empty groups (`eba172f`).
- Home reminder for those who have not joined, with "Not now" and "Don't ask again". Group invitations also work for players who have not joined yet (`eba172f`).
- Migration 0002, text in 12 languages, privacy notice, scientific documentation and README updated (`eba172f`).

### Changed

- Consistency is now scored in points: 10 per training day plus 1 per exercise or Neuro check, up to 12 a day. The server counts the day's activities and lets them grow by at most one a minute (`eba172f`).
- Improvement: a new exercise starts from the initial level, the overall average uses only exercises with a previous level, and the one exercise without levels uses medians (`eba172f`).
- Ties go to whoever reached the value first, with a time stored per metric (`eba172f`).
- The app requests the leaderboard for the local week (`eba172f`).

## [0.8.0] - 2026-11-03

### Added

- Optional weekly leaderboard that rewards consistency and improvement rather than absolute skill, so that those starting further behind are not discouraged (`a78bc0f`):
  - **API** on Cloudflare Pages Functions with a D1 database (`join`, `submit`, `board`, `me`): random ID and secret hash, generated nickname, days counted by the server, plausibility checks, one submission every 30 seconds, cleanup after 8 weeks or 90 days of inactivity, and equal rank for ties.
  - **Client:** the week's summary is sent after each session and retried if offline. The secret is not exported or overwritten by imports, and a reset also leaves the leaderboard.
  - **Interface:** a Settings section with Turnstile loaded only on joining, a screen with three boards (consistency, improvement, best level) and filters by exercise and age group, and a box on Home.
  - **Tooling:** the service worker does not cache `/api/`, the CSP allows Turnstile, `/api` is proxied in development, and `check:api` and `dev:api` were added.
  - Text and nicknames in 12 languages, privacy notice, FAQ, scientific documentation and README updated.
- `public/404.html`, so missing files get a real 404 and a readable page (`be484fb`).

### Changed

- `wrangler.toml` points to the `synapse-board` D1 database. The deploy script applies pending migrations before publishing and warns if `VITE_TURNSTILE_SITE_KEY` is missing, since nobody could join without it (`875aafd`).

### Fixed

- Pages opened before a deploy failed to load a language and silently fell back to English. If a translation cannot load while online, the app now saves the choice and reloads once, with protection against reload loops (`be484fb`).
- The service worker no longer caches HTML pages in place of scripts or styles. Cache v2 discards wrong copies saved by earlier versions (`be484fb`).
- In six languages (Arabic, German, Hindi, Indonesian, Japanese, Russian), the welcome page and guide still said 17 exercises and 8 areas instead of 35 and 9. 30 sentences were corrected, along with a comment in `progress.ts` (`b5ef2e5`).
- Remaining counts corrected in the achievements: "Explorer" from 17 to 35 exercises (Arabic, Japanese), "Balanced" from 8 to 9 skills (Arabic, Hindi, Indonesian, Japanese, Chinese). In the Arabic welcome page, "eight" spelled out became "nine" in two sentences (`7cc6d81`).

## [0.7.0] - 2026-11-03

This version collects everything done after 0.6.0, including the rename to Synapse Dojo and the growth from 17 to 35 exercises.

### Added

- 18 new cognitive and bilateral exercises with 12-language localization (`b52de91`).
- Responsive mobile header, engaging landing page, game guide, SEO (`robots.txt`, `sitemap.xml`) and translations for the new content (`addc108`).
- Card Sorting: adaptive card timer and processing speed bonus (`e151cd2`).
- Bilateral exercises: full desktop and mobile support with mouse clicks, keyboard shortcuts and touch gestures (`ac6921d`).
- Neuro Score: comprehensive daily check across 9 domains, with exercises rotating daily (`a8e0370`).
- Speed bonus for XP and response time bonus for score across exercises (`7527e14`).
- More stories, reading passages and vocabulary (`cfaf408`).
- Native 24-scenario Story Memory datasets for the remaining languages (`f950521`).
- Dedicated license page with a link in the navigation (`95cbe77`), with the license text localized in 12 languages (`a15b133`).
- References and links to the GitHub repository across the site (`8348371`).
- English versions of the README and scientific documentation (`db162f3`).
- `preview` launch configuration for trying the production build (`fb04396`).

### Changed

- **Renamed the project to Synapse Dojo** in all languages (`941b87b`), with canonical URLs and the sitemap moved to synapsedojo.com (`e6230ff`).
- **License changed to PolyForm Noncommercial 1.0.0** to protect against commercial use (`ce8f59b`).
- **Requires Node 22.12.0 or later.** Vite 5.4.21 → 8.3.5 and TypeScript 5.6.3 → 7.0.2, which resolves two Vite 5 dev server security advisories and leaves 0 npm vulnerabilities. In `vite.config.ts`, `rollupOptions` became `rolldownOptions` (`fb04396`).
- Older adult calibration: initial reaction time threshold of 600 ms, more tolerant Neuro Score scales that respect the relaxed pace, and Cross Movements and Word Sprint starting from the easiest level (`e64b8b6`).
- Working memory difficulty recalibrated: backward sequences moved to advanced levels (`c09d22f`).
- Daily workouts rotate domains and exercises chronologically, so that repeated workouts cover all 9 areas (`616eafe`).
- Meta tags, SEO and catalog updated to 35 games in `index.html` and `guide.html` (`61d07f3`).
- README rewritten with the full architecture and the 9-domain Neuro Score, and the deploy section tidied (`25b0b4f`).
- Scientific documentation renewed for 35 exercises and 9 domains with a full bibliography (`e8b60ce`), and moved from `docs/ricerca-e-proposta.md` to `docs/basi-scientifiche.md` (`74ed7ee`).
- Scientific documentation aligned with the code and the literature. Wrong citations corrected (Enge 2014, Au 2015, Lumsden 2016, Nouchi 2016) along with overstated claims. Added: ACTIVE at 20 years, Lampit 2014, Cochrane 2020, US POINTER, the 2024 Lancet Commission, the original paradigms and a section on older adult calibration (`e64b8b6`).
- Version raised to 0.7.0 (`c7af6ae`).

### Removed

- VPS/Tailscale and GitHub Pages deployment configurations (`13d49f2`).
- GitHub repository links from user-facing screens (`30f9115`). Links came back later in this same version (`8348371`).

### Fixed

- Card Sorting: clearer rules, stimulus generation, dynamic feedback and layout (`6ea6ae4`). Luck bias removed with rational hypothesis tracking and visual elimination of hypotheses, with a penalty only for perseveration (`32244e7`).
- Dot Calculation and Spatial Matrix pacing and difficulty adjusted, Word Sprint controls centered, and the duplicate practice hint toast removed (`4a87b10`).
- Spatial Matrix: rigid 1:1 square cells, with no distortion on selection (`9d2bb0e`).
- Bilateral Dual-Task: balanced difficulty, longer timing, better multi-touch holding and PC keyboard controls (`eb3b6ab`).
- Bilateral Rhythm: beat with tick and visual pulse, and taps judged against the nearest beat (`e64b8b6`).
- MSIT: control ("1 0 0") and interference trials as in the original paradigm (`e64b8b6`).
- Reaction Time: no more unhandled rejected promises during the wait (`e64b8b6`).
- Keyboard listeners are also removed on exit (Flanker, Go/No-Go, MSIT, Bilateral Dual-Task) (`e64b8b6`).
- Bilateral Dual-Task: the hold must last the whole trial, and fixed Italian text was removed (`e64b8b6`).
- Pauses no longer overwrite the response time used for the speed bonus (`e64b8b6`).
- Radar no longer freezes on small screens. Light Grid has no repeats and two attempts per length (`e64b8b6`).
- Level labels are consistent and localizable, and Speed Reading no longer rewards skipping the text (`e64b8b6`).
- Localization completed across the 12 languages with full content parity (`0b6d720`, `18567d9`, `bd836b9`):
  - Intro card example scenes no longer contain fixed Italian text.
  - Bilateral exercises use ◀ ▶ arrows instead of the English letters L/R.
  - In Arabic (right-to-left), controls with a physical side (hand, arrow keys) stay on the left or right.
  - Anagrams handles letters as graphemes with `Intl.Segmenter`, so Hindi does not split vowels, and short-word languages such as Chinese use the nearest available length.
  - Decimals and dates follow the language, always with Latin digits.
  - Arabic gained `{best}` in the Reaction Time result, Hindi lost "(Even)/(Odd)", and a duplicate word was removed from the English list.
  - Word Sprint and Dot Calculation explanations corrected in all languages.
  - `tsconfig` uses ES2022 types for `Intl.Segmenter`, while the target stays ES2020.
- Author name corrected to Sergio Dogliani (`39dec0c`).

### Security

- No more `innerHTML`, and stricter validation of imported saves (`e64b8b6`).
- RFC 5545 escaping in the `.ics` reminder, and no-cache for `/license` (`e64b8b6`).
- Vite 5.4.21 and Wrangler 4.156.2 security patches, followed by the Vite 8 upgrade listed above (`e64b8b6`, `fb04396`).

## [0.6.0] - 2026-10-31

### Added

- 12 languages: English, Spanish, Chinese, Hindi, Arabic, Portuguese, French, Russian, German, Japanese, Indonesian and Italian. There is one locale file per language in `src/locales`, loaded on demand, with English bundled as the fallback (`7a05fbc`).
- Language menu at the top of the welcome and home screens, on the privacy page and in Settings (`7a05fbc`).
- Echo letters and voice per language, and Speed Reading counts characters in Chinese and Japanese (`7a05fbc`).
- Right-to-left layout for Arabic, with exercises keeping their spatial layout (`7a05fbc`).
- Self-hosted Cyrillic subset of Nunito (`7a05fbc`).

### Changed

- The first visit is in English. The choice is saved and restored on the next visit (`7a05fbc`).
- Contact shown on the privacy page set (`2e3f72b`).

## [0.5.0] - 2026-10-31

### Added

- Public release on Cloudflare Pages: `deploy:web` publishes `dist/` by direct upload (`150bbcc`).
- Privacy and legal notes screen (Settings, onboarding) and a static `privacy.html`, in Italian and English (`150bbcc`).
- Cloudflare Web Analytics in the web build only (`150bbcc`).
- Export and import of progress as JSON, validated and confirmed before replacing (`150bbcc`).
- `public/_headers` with CSP, security and cache headers (`150bbcc`).
- Echo: looping 1-back walkthrough on the intro card, a memory strip in guided practice highlighting the item to compare, and a card explaining dual mode the first time letters appear (`5920667`).
- Echo: opening and closing cards for each series, a turn counter and a time bar for every square (`8456eb8`).

### Changed

- Self-hosted Nunito (latin and latin-ext), with no more Google Fonts requests (`150bbcc`).
- The service worker caches same-origin requests only, with a new cache name (`150bbcc`).
- Pairs study screen: each pair is one linked card in a single column, the title and tip explain that only the symbol will be shown later, and the countdown is labelled in seconds and reflected in the progress bar (`da615dd`).
- Echo: simpler description and correct singular wording for 1-back (`5920667`).
- Echo: a press is judged at once and a missed match is reported at the end of the same turn. Every series has at least 20% matches, with a minimum of 2 (`8456eb8`).
- Echo dual mode: guided practice runs at the player's level, so dual can be practised (`ad68b5e`).

### Fixed

- Echo dual mode: letters chosen so their spoken names do not sound alike, with separate sets per language. The letter is also written in the square, speech is no longer dropped after `cancel()`, and wrong-press feedback names the button (`ad68b5e`).
- All games audited with a rule-following bot (`d353ed7`):
  - **Pilot:** presses went to the nearest sign even when reacting to the green circle, signs at the top edge did not count yet, feedback came only when the sign passed the car, and a stray press also failed the next sign. Presses now go to the green circle on screen, are judged at once, and each error says why.
  - **Grid:** ✓/✗ arrived after the 1.8 s answer display and now comes right after the last tap.
  - Odd One Out, Math Sprint and Grid show the right answer in the ✗ banner.
  - The audio context resumes if a mobile browser starts it suspended.

## [0.4.0] - 2026-10-31

### Added

- Multiple workouts per day: after finishing one, you can start another that picks the skills and exercises trained least that day (`4fe0729`).
- Every answer shows a big right/wrong banner with a screen glow and, on mistakes, the right answer. Correct buttons and tiles are highlighted (`4fe0729`).

### Changed

- Glance is slower: 700 ms start, 11% steps, 85% target and fast start only in the first session, with longer pauses and a visible solution after each trial (`4fe0729`).

### Fixed

- Echo scores hits minus false alarms, so silence no longer scores 70%. Staircase scores scale with accuracy in the second half, and the Math check times answers only (`4fe0729`).

## [0.3.0] - 2026-10-31

### Added

- `deploy:vps` script serving the game over Tailscale on dedicated HTTPS port 8443, with the manifest renamed to `.json` so it gets a JSON content type (`c422c4e`).
- Illustrated example and one-line worked example on every intro card (`bd9936f`).
- Guided, unscored practice round, offered automatically the first time (`bd9936f`).
- In-game streak combo with rising pitch, level-change toasts and vibration (`bd9936f`).
- Results with a level message, level history sparkline, XP and player level (`bd9936f`).
- 17 achievements, weekly goal, forgiving streak, next goal on Home and a daily reminder as a downloadable calendar event (`bd9936f`).

### Changed

- Adaptive engine v2: weighted up-down staircase (Kaernbach) on continuous levels targeting about 80% accuracy, with fast start, frustration guard, warm-up start and detraining (`bd9936f`).
- Home actions clarified: Workout versus Measure your Neuro Score (`9b7f400`).
- Research notes for this round added to `docs/ricerca-e-proposta.md` (`bd9936f`).

## [0.2.0] - 2026-10-30

### Added

- Evidence-based redesign with 17 adaptive exercises across 8 skills, on a shared staircase engine with per-exercise levels saved between sessions (`a5b424e`).
- New exercises: Glance (UFOV), Echo (dual n-back), Rule Switch, Rotations, Radar (MOT), Pilot (multitasking), Towers (Tower of London), Odd One Out, Last Digits (running span), Pairs and Speed Reading (`a5b424e`).
- Daily workout picked from the least-trained skills, a new 4-test daily check, skill radar, weekly goal, "why it works" cards, relaxed pace and large text (`a5b424e`).
- Research notes and design rationale in `docs/ricerca-e-proposta.md` (`a5b424e`).

### Changed

- Existing exercises became adaptive: Corsi also runs backwards, Choice Reflex has go/no-go, and Stroop is timed with rule switching (`a5b424e`).
- The GitHub Pages deploy became manual while the repository is private (`3facaac`).

## [0.1.0] - 2026-10-30

### Added

- Repository created with an MIT license (`17beffd`), then merged with the local project (`73cee99`).
- First version, named Synapse Gym: six original exercises, daily Neuro Score check, progress tracking, Italian and English localization, offline PWA support and GitHub Pages deployment (`a89780b`).
