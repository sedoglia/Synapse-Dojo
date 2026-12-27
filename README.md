# Synapse Dojo

[![Live](https://img.shields.io/badge/Live-synapsedojo.com-5b5bf0)](https://synapsedojo.com/)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-blue)](https://www.typescriptlang.org/)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20Ready-success)](https://synapsedojo.com/)
[![Languages](https://img.shields.io/badge/Languages-25-orange)](https://synapsedojo.com/)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/N3B82BXOJ1)

> *Read this in [Italiano](README.it.md).*
>
> Follow Synapse Dojo on [Instagram](https://www.instagram.com/synapsedojo), [TikTok](https://www.tiktok.com/@synapsedojo) and [YouTube](https://www.youtube.com/@SynapseDojoApp).

Free cognitive training and bilateral coordination web application (source-available for noncommercial use): a few minutes a day, directly in your browser on phone, tablet, or desktop.

> **Note:** For personal enjoyment and curiosity only. This is not a medical device or diagnostic tool: it is not intended to diagnose, prevent or treat any disease and does not promise to prevent or delay cognitive decline or dementia. The studies cited concern the paradigms the exercises are inspired by, not Synapse Dojo, which has not been evaluated in clinical trials.

---

## 🧠 What's Inside

- **🏋️ Daily Workout**: About 10–15 minutes with 4 daily exercises selected across your least recently trained skills. Once finished, you can immediately start another workout with different exercises and domains.
- **📏 Measure Neuro Score**: Daily battery covering all **9 cognitive and motor domains** (selecting one rotating exercise per domain daily) to calculate a **Neuro Score** from 0 to 1000, for following your own trend in these exercises. Read it as a trend over several weeks: it has not yet been validated on real players, is not a clinical test, and cannot be compared with clinical norms.
- **🥋 All games**: Full catalog of **40 exercises** categorized into **9 cognitive and bilateral coordination domains**. Every exercise, Speed reading included, features a **continuous adaptive difficulty engine** that calibrates in real-time to stay near your own threshold, neither too easy nor too hard, saving your progress across sessions.
- **🏆 Weekly Leaderboard & Friend Groups** (optional, off by default): each week compare **consistency** (10 points per training day plus 1 per exercise, up to 12 a day), **improvement** against your own starting point, **best level** per exercise and, in a fourth tab, the **challenges** played (how many and with how many people, not how many won: winner and loser earn the same points), with optional age groups and a separate board for relaxed-pace players. It resets every Monday, shows the top 3 and the players near you, and works for everyone or in **private groups** joined with a link or a code. It uses a random nickname, and leaving at any time deletes all data. In the Android app it is not offered to people under 18 when Google Play reports their age (mandatory in some places, such as California and Brazil from 2027).
- **⚔️ Challenges & Duels** (optional): challenge a friend to one game or to a series of three (best of three) with a link: you play first, they have 24 hours and need no sign-up; the list says when the link has not been opened yet, and a one-game challenge can be put on the board for someone of a similar level. Both play the same trials (drawn from a shared seed) at the level the challenger picks, and the results are revealed trial by trial only once both have played. Winner and loser get the same XP, the training level never changes and there is no ranking of wins. Anyone who plays online can also keep up to five **Open challenges** waiting at a time on a board, each taken by the first player at a similar level who accepts it (within one level, two after 8 hours); if nobody does within 24 hours, a real **ghost** answers when there is one (someone's earlier play on the same trials, always declared as such, never a bot). The Home shows at the top the challenges waiting for you, at most one for Sudoku and one for Train your mind, and has a **Challenges** box in two columns, one per kind, to post one; each has its own page, with what waits for you on top, then a new challenge, then yours; every day there is the **Duel of the day**: the same game for everyone, against someone at your level. The **Couch challenge** works on one phone, even offline, with almost every game. In the five fast games whoever plays second sees the first player's progress live, trial by trial; five social achievements reward taking part and bringing friends, never winning. After two duels with the same person a **private rivalry** appears: the tally of the last 10 duels and how many were close, seen only by the two of you, with no prizes, and it can be hidden in Settings; from there you can ask for a **direct rematch** on a game the app picks among those you have not played lately, which the other finds when they open the app, with no notification. A **Team challenge** pits two teams of 2 to 5 people against each other (family against family), with each team's right answers added up, and a **Group challenge** is a team challenge posted in a private leaderboard group, seen only by its members. In the seven fast and logic games whose trials can be rebuilt from the seed, the server recomputes every result from the answers instead of trusting the phone. In the Android app online duels are not offered to people under 18 (the couch stays).
- **🧩 Synapse Sudoku Dojo**: a section of its own, with belts from White (4×4 and 6×6 grids with every aid) to Black and the dans. Difficulty is measured by the techniques a grid needs, never guessing; 28 short lessons on a real grid, in all 25 languages, a three-step hint, belt exams and a placement test. Online and optional: the daily sudoku of your belt with the person just ahead of you, challenges on the same grid (a mistake +20 s, a hint +60 s), open ones seen within one belt (two after 8 hours), with the replay of the other's game, a championship open to every belt (weekly groups of 20, a goal that takes anyone up a division, nobody goes down, four-week seasons that start again from Bronze and leave a badge), Killer and diagonal variants, and optional reminders, at most one a day, at the time and on the days you choose. From 24 December to 6 January the **Holiday Sudoku** hangs an ornament on a little tree for each daily sudoku solved. On the Home screen it has a card of its own at the top, apart from «Train your mind», with the belt, the progress and the one thing to do now: resume the grid, today's sudoku or the next step of the path. A grid left halfway can also be deleted, without losing the belt, the lessons or the grids solved (rationale in [docs/scientific-foundations.md](docs/scientific-foundations.md), §2.12).
- **🔓 Daily Challenge**: one Crack the code lock a day, the same for every player (drawn from the date), easier on Monday and hardest on Saturday. The result is saved once a day and can be shared as a line of squares (🟥 wrong, 🟩 right) with the time and a link, and nothing about the player. It has its own public page, [`/daily`](https://synapsedojo.com/daily).

### The 9 Domains and 40 Exercises

| Domain | Exercises & Core Scientific Paradigms |
|---|---|
| **⚡ Speed** | 👁️ **Glance** (Useful Field of View / UFOV, inspired by the task used in the ACTIVE trial), ⚡ **Choice Reflex** (Choice reaction time + Go/No-Go), 🔢 **Number Path** (Trail Making Test A/B), ⏱️ **Reaction Time** (Simple visual reaction time) |
| **🎯 Attention** | 🏎️ **Pilot** (Continuous visuo-motor multitasking, inspired by NeuroRacer), 📡 **Radar** (Multiple Object Tracking / MOT), 🎯 **Flanker Test** (Selective attention & flanker distractor inhibition), 🚦 **Go / No-Go** (Motor response inhibition), 🔠 **Multi-Source Interference** (Inspired by the MSIT: conflict between several sources of interference), 💠 **Color and Shape** (Visual feature binding) |
| **🎛️ Executive Control** | 🎨 **Color Clash** (Stroop effect & cognitive interference), 🔀 **Dual Rule** (Task switching & switch cost reduction), 🃏 **Card Sorting** (Wisconsin Card Sorting Test - inductive rule deduction & set-shifting) |
| **🧠 Working Memory** | 🔁 **Echo** (Single and dual auditory-visual N-Back with speech synthesis), 💡 **Light Grid** (Corsi block-tapping forward and backward), 🔟 **Last Digits** (Running memory span & continuous updating), 🧮 **Digit Span** (Verbal forward & backward digit span) |
| **🔐 Episodic Memory** | 🔐 **Word Vault** (Old/new recognition memory), 🔗 **Pairs** (Symbol-word paired associates learning), 🎴 **Memory Match** (Pelmanism / Visuospatial What-Where binding), 📜 **Story Memory** (Inspired by logical memory for short stories) |
| **🧊 Spatial Cognition** | 🧊 **Rotations** (Mental rotation of 2D chiral figures), 📐 **Spatial Matrix** (Mental rotation of matrix coordinates at 90°, 180°, and 270°), 🖼️ **Nonogram** (Visuospatial deduction, 2D constraint satisfaction & Gestalt pixel-art closure), 🧩 **Tangram** (Part-whole decomposition, mental rotation & geometric assembly) |
| **🧩 Reasoning & Planning** | 🗼 **Towers** (Tower of London - advance strategic lookahead), 🔍 **Odd One Out** (Inductive reasoning & feature matching), 🧺 **Market Stall** (Knapsack problem: costs and earnings within a budget), 🧱 **2048** (Sequential planning, merge cascades & inhibitory control), 🔓 **Crack the Code** (Deductive reasoning, constraint satisfaction & insight) |
| **➗ Math & Reading** | ➗ **Math Sprint** (Rapid mental arithmetic - Kawashima learning therapy), 📖 **Speed Reading** (reading aloud with an adaptive target pace & comprehension check), 🔴 **Dot Calculation** (Approximate Number System: comparing quantities without counting), 🔤 **Anagrams** (Orthographic working memory & lexical retrieval), 💬 **Word Sprint** (fast orthographic classification by initial letter) |
| **👐 Bilateral Coordination** | 👆 **Bilateral Tap** (left/right bimanual tap sequences), 👋 **Bilateral Swipe** (Asymmetric bimanual spatial decoupling), 🎵 **Bilateral Rhythm** (Sensorimotor synchronization to an audio-visual metronome), 🔄 **Cross Moves** (Stimulus-response compatibility: same side or opposite side), 🤹 **Bilateral Dual-Task** (Asymmetric divided attention: motor holding + cognitive decision) |

---

## ✨ Key Features & Design Principles

- **Adaptive Difficulty**: Uses the *weighted up-down* psychophysical staircase (Kaernbach, 1991) and targets 70–85% accuracy depending on the exercise, a range consistent with *The Eighty Five Percent Rule* (Wilson et al., *Nature Communications* 2019), a theoretical result about learning algorithms. Includes warm-up buffers and frustration brakes.
- **Scientific Transparency**: Every exercise includes a card (labelled "What it’s based on" in the app) naming the paradigm that inspired it and the reference study. The exercises are short, playful versions, not clinical tests, and improvements mostly concern the trained tasks or very similar ones. What the evidence does and does not show, with the full bibliography, is in [docs/scientific-foundations.md](docs/scientific-foundations.md) (Italian: [docs/basi-scientifiche.md](docs/basi-scientifiche.md)).
- **Clear Instructions, Guided Trials & Illustrated Examples**: Every exercise has a "How to play" box with 3–4 numbered steps (what appears, what to do, what counts as a mistake, how difficulty changes) in all 25 languages, an illustrated example and a preliminary practice trial that does not affect your score or level.
- **Rewards That Motivate, Within Clear Limits**: XP, levels, 50+ badges and combos, plus a **streak multiplier** (+10% XP per day in a row, up to +50%, with a weekly rest day), a **welcome-back bonus** for the first exercise of the day, the **Golden synapse** (a 15–50 XP surprise bonus about one time in five) and a "points from your record" nudge. XP has no monetary value, there is nothing to buy, no ads and no notifications about the streak (the only reminders are optional, at most one a day, for the daily challenge or daily sudoku and for your sudoku challenge being played), and breaking a streak takes away nothing already earned. You don't need to train every day: two or three sessions a week are enough. Rewards honor effort, never talent (rationale in [`docs/scientific-foundations.md`](docs/scientific-foundations.md)).
- **Radical Privacy & Zero Cookies**: No accounts, no passwords, no email sign-ups, no cookies and no profiling tools; visits are counted in aggregate, anonymously, with cookieless Cloudflare Web Analytics. All progress stays in your browser's local storage (`localStorage`). You can export/import full JSON backups (saving all games, levels, badges, nicknames, group memberships, duel identity and challenges in progress, and the recently seen puzzles) or migrate across devices with a temporary 8-character cloud transfer code (valid for 24 hours, automatically deleted immediately upon import or by nightly cleanup for radical privacy). The other exceptions are optional: the **weekly leaderboard** (only a weekly summary under a random nickname), **online duels** (the results, deleted 7 days after they end), the **online Synapse Sudoku Dojo** (solved grids, only if the device already has an online identity) and the **reminders** (the push address and the chosen times). The Cloudflare Turnstile anti-bot check is loaded only when joining the leaderboard or playing a first online duel. Unless it is turned off in Settings, at most once every 24 hours the game also sends only the date for an **anonymous count of people who trained in the last 24 hours**, shown on the home screen (no identifier; to limit abuse a keyed hash of the network, tied to the day, is kept for 2 weeks). The same option counts, only as daily numbers, the steps from a game's page to a round and the use of the Synapse Sudoku Dojo, the reminders and the appearance choices.
- **A Leaderboard Designed Not to Discourage**: it rewards effort and improvement rather than talent, shows players in the lower half how many points move them up instead of their rank, never penalises coming back after a break, and never appears during exercises (scientific rationale in [docs/scientific-foundations.md](docs/scientific-foundations.md), §2.6).
- **Duels Between Friends, Not a Ranking**: always two people or two teams, the other's result hidden until both have played, the same XP for winning and losing, time counting only when the right answers are equal, no notifications (except the optional reminder that your sudoku challenge has been played) and no manufactured near-wins; the leaderboard's Challenges tab counts taking part, and the only tally of wins is the private rivalry between two people (rationale in [docs/scientific-foundations.md](docs/scientific-foundations.md), §2.11).
- **Optional Milestone Sharing**: an image drawn on the device for sharing your training days this week and your consistency and exploration badges. It holds no name, scores or age, and the Neuro Score stays private (rationale in [docs/scientific-foundations.md](docs/scientific-foundations.md), §2.7).
- **Native Localization (25 Languages)**: English, Spanish, Chinese (Simplified and Traditional), Hindi, Arabic, Urdu and Persian (with native RTL mirroring), Bengali, Portuguese, French, Russian, German, Japanese, Indonesian, Italian, Turkish, Vietnamese, Korean, Thai, Polish, Ukrainian, Marathi, Telugu and Tamil. The word games use each language's own letters (Hangul syllables and initial consonants in Korean, grapheme clusters in Indic scripts and Thai, Turkish dotted and dotless i). Language files are split and loaded asynchronously on-demand.
- **Accessibility & Wellbeing**: Relaxed pace mode (adds 40% more time), light, sepia, dark and high-contrast themes, adjustable brightness, full screen on Android, large and very large text, vibration separate from sounds, big digits in the sudoku, which also works with screen readers, and offline **Progressive Web App (PWA)** installation.
- **Standalone Static Pages**:
  - [`index.html`](index.html): The complete interactive PWA game. The build writes it once per language, `/` in English and `/<lang>/` in the other 24, each with its own title and description for search engines; on a first visit the address sets the language, afterwards the saved one wins.
  - [`guide.html`](guide.html): Comprehensive illustrated guide to all 40 games, paradigms, and FAQs.
  - [`privacy.html`](privacy.html): Privacy policy, local data terms, and zero-cookie statement.
  - [`license.html`](license.html): Official PolyForm Noncommercial 1.0.0 license terms and copyright notices.
  - **Game pages** (`/games/<slug>` in English, `/<lang>/games/<slug>` in the other 24 languages, plus an index at `/games/` and `/<lang>/games/`): one plain-HTML page per exercise with its rules, the study behind it and a button that opens it in the game (`/?play=<id>`). They are written after `vite build` by [`scripts/build-seo-pages.mjs`](scripts/build-seo-pages.mjs) from the app's own texts and the [`game.html`](game.html) template, and added to the sitemap; the slugs are in [`src/seoPages.ts`](src/seoPages.ts).
  - **Challenges page** (`/challenge`, `/<lang>/challenge`): the two ways to challenge a friend (by link or on the couch), the rules and a button that opens the Challenges tab (`/?challenge`); the challenge videos lead here, and its link preview shows the two rival brains of the videos (an AI-generated illustration).
  - **Daily challenge page** (`/daily`, `/<lang>/daily`) and **press kit** (`/press` in English, `/it/press` in Italian): description, fact sheet, images and contacts for journalists, with every image in one ZIP at `/press-kit/download` (the Cloudflare firewall blocks paths ending in `.zip`, so `public/_headers` gives the file its type and name).

---

## 🛠️ Technical Architecture

Built purely with **TypeScript** and **Vite**, with **zero UI framework dependencies** (no React, Vue, or Angular bloat). This guarantees instant startup times, native DOM rendering performance, and a tiny gzipped bundle size (~99 KB for the interface, styles and English texts, ~236 KB with all 40 games; other languages and the sudoku grids are downloaded only when needed).

```
synapse-dojo/
├── public/                 PWA manifest, SVG and PNG icons, Nunito font (OFL), robots.txt, sitemap.xml, _headers, service worker, .well-known/assetlinks.json
├── android/                twa-manifest.json: Bubblewrap configuration of the Android app
├── functions/api/          Leaderboard, duels & transfer API (Cloudflare Pages Functions): join, submit, board, me, groups, duels, transfer, stats, ping, funnel, push and sudoku/ (belts, daily, league, solved)
├── server/board.ts         Code shared by the API: authentication, validation, ISO weeks, points, groups
├── server/duels.ts         Duel API code: codes, guests, result checks, deadlines, open challenges, ghosts, what each player may see
├── server/teams.ts         Team and group challenges: seats, status, what each player and group member may see
├── server/duelStats.ts     Anonymous daily counts of the challenges, the game pages' funnel and the Synapse Sudoku Dojo (funnel, modes, belts, K factor; read by scripts/duel-stats.mjs)
├── server/apiErrors.ts    Keeps the text of the API's unexpected errors for 30 days, with nothing about who was asking (read by scripts/api-errors.mjs)
├── server/duelPoints.ts   Challenges leaderboard points and private rivalries, settled when a duel closes
├── server/rematch.ts      direct rematch from a rivalry: neutral game picked by the server, limits, delivery and muting
├── server/verify.ts        Recomputes a duel game's result from its answers and the trials rebuilt from the seed
├── server/sudoku.ts        Synapse Sudoku Dojo API: checks solved grids, daily sudoku, championship and the belt roll
├── server/push.ts          Optional reminders: encrypted Web Push (RFC 8291) signed with VAPID (RFC 8292), sent by the cron Worker
├── server/pushTexts.ts     Reminder texts in the 25 languages
├── migrations/             D1 database schema for the leaderboard and duels (applied automatically on deploy)
├── cleanup/                Cron Worker: every night it applies the leaderboard, duel and sudoku retention rules; every 5 minutes it sends the reminders that are due
├── scripts/                Build & deploy (deploy-web.mjs), dictionary checks (check-anagrams.mjs), i18n verify (verify-i18n.mjs), public pages (build-seo-pages.mjs), offline cache file list (build-sw.mjs), sudoku banks (sudoku-generate.mjs, sudoku-variants.mjs), PNG icons (make-icons.mjs) & tests (test-*.mjs)
├── src/
│   ├── exercises/          40 exercise implementations, index.ts (catalog & battery), types.ts, puzzle datasets
│   ├── screens/            App views: home, onboarding, training, play, daily, progress, settings, board, boardJoin, groups, duels, challengeParts (the boxes both pages of challenges share), linkSent (unopened links and the board), guide, privacy, license, look (appearance), remind (the reminder offer) and the Synapse Sudoku Dojo (sudoku, sudokuGame, sudokuBoards, sudokuChallenge, sudokuFeste)
│   ├── sudoku/             Sudoku engine: grids, technique-based logical solver, generator, belt banks, variants, lessons in 25 languages, save data and API client
│   ├── push.ts             Subscribes to the optional reminders from the browser or the Android app
│   ├── community.ts        Home line with the people who trained in the last 24 hours (anonymous signal)
│   ├── locales/            25 standalone locale bundles (en.ts is the type-safe blueprint)
│   ├── adaptive.ts         Continuous adaptive difficulty staircase engine (weighted up-down)
│   ├── ageSignal.ts        Age signal from the Android app: it stays on the device
│   ├── audio.ts            Procedural Web Audio API sound synthesis & native SpeechSynthesis
│   ├── board.ts            Leaderboard client: weekly summary, background upload, groups and invites
│   ├── trials.ts           Trials of the verified duel games, drawn from a seed: shared by the games, the server and the tests
│   ├── duel.ts             Duels: game list and metrics, seeds per game, scoring, share text, duel API client
│   ├── duelCompare.ts      Compares two players' results, shared by the app and the server
│   ├── duelMatch.ts        Who meets whom in open challenges and the game of the duel of the day, shared by the app and the server
│   ├── config.ts           Global application constants, site URLs, versioning and repository metadata
│   ├── ctx.ts              Exercise runtime context (timed inputs, feedback loops, cleanup)
│   ├── daily.ts            Daily challenge: the lock everyone shares and its share text
│   ├── dom.ts              Lightweight virtual-less DOM builder (h()), math utilities, the game's random source (seedable, so a duel deals the same trials to both players), flash animations
│   ├── examples.ts         Procedural visual scene generation for illustrated instructions
│   ├── gamePage.ts         Entrypoint of the public game pages
│   ├── guide.ts            Standalone guide page entrypoint
│   ├── i18n.ts             Asynchronous localization loader with type-safe fallbacks
│   ├── license.ts          Standalone license page entrypoint
│   ├── look.ts             The chosen theme and text size, applied to the page
│   ├── main.ts             Main application entrypoint
│   ├── nav.ts              Phone Back button and navigation between screens
│   ├── privacy.ts          Standalone privacy page entrypoint
│   ├── rewards.ts          XP calculation, player levels, and streak/achievement badges
│   ├── seoPages.ts         Addresses of the public pages in the 25 languages, also used by the build script
│   ├── share.ts            Shareable milestone card, drawn on the device
│   ├── stats.ts            Domain capacity computation & daily workout selector
│   ├── storage.ts          Local storage persistence, schema validation, and full profile export/import
│   ├── style.css           Master stylesheet (responsive layout, light, sepia, dark and high-contrast themes, text sizes, RTL support, game styling)
│   ├── textRules.ts        Letter rules of each language, also used by the checks in scripts/
│   ├── transfer.ts         Temporary cloud progress transfer across devices, codes, copy/share, and import dialogs
│   ├── ui.ts               UI page layouts, navigation bars, modals, toasts and settings sync
│   ├── update.ts           Automatic update detection across deploys and graceful reload
│   └── widgets.ts          Shared components (HTML5 canvas, numeric keypads, sparklines)
├── index.html              Primary single-page application (PWA)
├── game.html               Template of the public game pages
├── guide.html              Standalone guide view
├── privacy.html            Standalone privacy view
├── license.html            Standalone license view
├── vite.config.ts          Multi-page build configuration, /api proxy in development & Cloudflare Web Analytics hook
├── wrangler.toml           Cloudflare Pages project and D1 database binding
├── tsconfig.json           Client application TypeScript configuration (src/)
├── tsconfig.api.json       Server, functions/ and cleanup cron Worker TypeScript configuration
└── package.json
```

---

## 💻 Local Development

Requirements: **Node.js 22.12+** and **npm** (needed by Vite 8 and Wrangler 4).

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:5173)
npm run dev

# TypeScript type-check (app and API) and production build into dist/
npm run build
```

To try the leaderboard or duels locally, use two terminals: `npm run dev:api` starts the API with a local D1 database on `http://127.0.0.1:8788` (it serves the build in `dist/`, so run it after `npm run build`), and `npm run dev` reaches it through the `/api` proxy. The anti-bot check is skipped locally. To play a duel against yourself, open the app on `http://localhost:8788` and `http://127.0.0.1:8788`: the two addresses keep separate data, so they act as two players. `npm run check:api` only type-checks the server code.

### Tests and checks

They need no extra dependencies and no server: the API runs on an in-memory SQLite database with every migration applied.

```bash
npm run test:app           # app screens: one check for each bug already fixed
npm run test:regressions   # the same for the server
npm run test:api           # database reads and API protections
npm run test:sudoku        # sudoku engine
npm run test:sudoku-api    # sudoku API and reminders
npm run test:community     # anonymous count of the last 24 hours
npm run test:transfers     # backups and transfers
npm run check:i18n         # consistency of the 25 languages
npm run check:anagrams     # anagram dictionaries
```

The end-to-end tests of open challenges, teams, points and rematches (`scripts/test-open-duels.mjs`, `test-teams.mjs`, `test-duel-points.mjs`, `test-rematch.mjs`) do need the local API; the instructions are at the top of each file.

### Adding a new exercise

1. Create `src/exercises/myExercise.ts` exporting an `Exercise` object with its cognitive domain, levels, and `run(ctx)` implementation.
2. Leverage the runtime context: `ctx.stage` for layout/canvas rendering, `ctx.input()` / `ctx.timed()` for user interactions, and `ctx.wait()` for cancellable pauses.
3. Add the title, description, step-by-step instructions (`ex.<id>.how`, one step per line), example sentence, and "why it works" explanation in `src/locales/en.ts` and language files, create the visual example scene in `src/examples.ts`, and register the exercise in `src/exercises/index.ts`.

---

## 🚀 Production Deployment

The project is hosted live on **[https://synapsedojo.com](https://synapsedojo.com)** via Cloudflare Pages edge network.

To build and deploy updates to production:

```bash
npm run deploy
```

The script `scripts/deploy-web.mjs` executes an optimized production build (`npm run build:web`), applies pending migrations to the remote D1 database and deploys `dist/` together with the `functions/` API and the `cleanup/` cron Worker via [Wrangler](https://developers.cloudflare.com/workers/wrangler/). The `public/_headers` file enforces strict HTTP security headers (CSP, Permissions-Policy, HSTS) and immutable caching on hashed static assets. Around the upload, `scripts/indexnow.mjs` compares every page with the ones online and tells Bing and the other [IndexNow](https://www.indexnow.org) search engines which were added, changed or removed.

One-time setup for the leaderboard and duels:

1. `npx wrangler d1 create synapse-board`, then copy the id it prints into `wrangler.toml`.
2. Create a **Turnstile** widget (Managed mode) for the site's domains in the Cloudflare dashboard.
3. Add the site key to `.env.web.local` (git-ignored) as `VITE_TURNSTILE_SITE_KEY=…`.
4. Set the secret key with `npx wrangler pages secret put TURNSTILE_SECRET --project-name synapse-gym`.
5. For the reminders, create a VAPID key pair (P-256): the public key in base64url (65 bytes) and the private key as a JWK in JSON. Set them as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` both on the Pages project (`npx wrangler pages secret put … --project-name synapse-gym`) and on the cleanup Worker (`npx wrangler secret put … --config cleanup/wrangler.toml`). Without the keys the app does not offer reminders and everything else works.

Everything fits in Cloudflare's free plan (Pages, Functions, Workers cron, D1 and Turnstile).

### Android app

The same app can be published on Google Play as a **Trusted Web Activity**: an Android shell generated with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) that opens the site full screen. Its configuration lives in `android/twa-manifest.json` and the domain verification file in `public/.well-known/assetlinks.json`. Every `npm run deploy` also updates the app; a new `.aab` package is needed only when the shell changes (name, icon, colours, package, minimum Android version or its native code). Since 0.46.0 (version code 7) the shell has notifications on: the reminders go through Chrome's notification delegation, and in the WebView without Chrome they are not offered. On phones without Chrome (for example Huawei phones without Google services) the same shell shows the site in its own WebView screen, whose sources are in `scripts/android-webview/` (`npm run android:patch` adds them to the generated project). The same folder holds the code that asks Google Play for the user's age range before opening the site and passes the page only whether the user is a minor; the information never leaves the device.

---

## ☕ Support

Synapse Dojo is free, with no ads and nothing to buy. If you enjoy it, you can [buy me a coffee on Ko-fi](https://ko-fi.com/N3B82BXOJ1): a voluntary tip that helps pay for hosting and development, with nothing given in return. The link is on the website only, never inside the Android app.

---

## ⚖️ License

Copyright (c) 2026 **Sergio Dogliani**.  
Distributed under the **[PolyForm Noncommercial License 1.0.0](LICENSE)**.

- **Permitted Use**: You are free to view, run, study, and modify the source code for personal, educational, research, and noncommercial purposes.
- **Commercial Restrictions**: Any unauthorized commercial use, monetization, advertising, resale, or distribution of this software for commercial advantage is strictly prohibited without a written commercial license from the author.
- The psychological exercise paradigms and cognitive models used are in the public domain.
- The Nunito font in `public/fonts/` is licensed under the [SIL Open Font License 1.1](public/fonts/OFL.txt).
