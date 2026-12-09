# Are They Human?

**A daily Reddit game about sounding human.** Welcome to the *Human Verification Office*, a cozy late-night pixel-art office where you work as an Inspector. Every day you write one line from a bank of word tiles, then judge yesterday's case files: was each line written by a person, or is it one of the AI imposters hiding in the stack?

Built with [Devvit Web](https://developers.reddit.com/docs) for the Reddit *Game of the Day* hackathon. Play it on **r/PlayImposterSyndrome**.

![Feed card, writing, judging and the reveal](docs/hero.png)

*Screenshots from the dev harness with sample data.*

## How to play

1. **Write.** Today's prompt (say, *"What's a smell that instantly takes you back?"*) comes with about 40 word tiles. Tap tiles to build one line (2–12 tiles, reuse allowed) that proves you're human. A bot got exactly the same tiles.
2. **Judge.** Yesterday's lineup arrives as 8 paper case files: real players' lines, plus 1–3 hidden AI lines. The Office never tells you how many. Swipe or stamp each file **HUMAN** (orange, like an upvote) or **BOT** (indigo, like a downvote). The stamp slams, the paper shakes, the file flies off the desk. Then check your calls at the **Review desk** and file your verdict.
3. **Reveal.** Get your receipt (catch a bot **+3**, clear a human **+1**, accuse a human **−2**, miss a bot **0**), your rank for the day, "the bot that fooled you", "the human you accused", and how *your own* line is doing ("312 inspectors judged it · 71% VERIFIED HUMAN").

Come back tomorrow: your line goes into tomorrow's lineup, and the ranks only climb if you keep showing up.

## Features

- **A new case file every day** at 00:00 UTC (08:00 SGT), posted automatically with 14 days of prompts and tile banks on rotation.
- **Stamp animation and swipe**: slam, ink flecks, desk shake, slide-out, next file drops in. Swipe the card (it follows your finger) or tap the stamps. Keyboard arrows work too. Respects `prefers-reduced-motion`.
- **Rank badges as user flair**: your rank shows next to your name in the subreddit ("Senior Inspector · 7 days"), set on your first verdict and on every promotion. Opt out in Settings.
- **Day shift / Night shift**: a light and a dark theme that follow Reddit's light/dark toggle, with an Auto / Day shift / Night shift choice in Settings.
- **Ranks and promotions**: Trainee → Inspector → Senior Inspector → Chief Inspector → Director of Verification, based on days on duty and accuracy, with a *PROMOTED* stamp moment.
- **Streaks**: days on duty and your current streak, keyed off the post's UTC day.
- **Two leaderboards**: *Inspectors* (today's score, your rank shows instantly and locks at 00:00 UTC; tap a top inspector to read their line from yesterday's prompt) and *Most Human* (the writers' board).
- **Crowns on the feed card**: *Most Human* and *Robot in Disguise* (the real human most often called a bot), final for two days ago, so the inline card changes every day.
- **Live verdict counter** ("1,204 verdicts filed today") over Devvit realtime.
- **Special Assignments every Saturday**, rotating weekly:
  - *Sealed Orders (Paranoia)*: zero bots in the lineup, and nobody is told. "There were no bots today. 38% of you accused an innocent human."
  - *Telegram*: 4 tiles max.
  - *Reverse Turing*: everyone writes like a bot; the imposters are real human lines and the stamps flip meaning ("CERTIFIED BOT 71%").
  - *Blackout*: half the tile bank is face-down until you place it.
  - Mods can create a demo post for any twist (*Create demo post: Special Assignment…*), which uses its own data so it never touches the real daily game.
- **Score sharing, Reddit style**: each daily post gets one pinned prompt comment; **Comment my score** (an explicit button, never automatic) replies to it as you: `Case file #3 · 8 pts · caught 2/2 bots · Senior Inspector`.
- **Bot Bloopers**: every Sunday the app posts the 5 AI lines inspectors caught most often that week. Only AI lines, never a player's line.
- **Safe by design**: no free text anywhere, only predefined tiles. Every case file can be flagged as off-topic from the review desk (3 flags hide a line). Every day's bank includes a set of connecting words, in their own collapsible section, so lines are easy to build. Usernames are only shown if the author opts in. *Forget my lines* deletes your lines and leaderboard entries.

## How the AI lines were made

The AI lines were written ahead of time by an AI model (Claude) from the same tiles players get. They are static content in [`src/shared/content.ts`](src/shared/content.ts): some polished and genuinely hard to catch ("my grandad's shed after rain"), some whacky AI-speak that misuses human slang ("certainly a warm bath evokes profound comfort lol"). Nothing is generated at runtime, and the app makes no external requests.

The human seed lines in [`content/human-seed-lines.md`](content/human-seed-lines.md) were written by people. They fill lineups while there are few players, and on Reverse Turing days they are the imposters.

## Devvit features used

| Feature | Where |
|---|---|
| Devvit Web (React 19 + Vite client, Hono server) | `src/client`, `src/server` |
| Inline feed card + expanded mode (`requestExpandedMode`) | `src/client/splash.tsx` → `game.html` |
| **Direct Launch** (`_direct_launch` entrypoint) | `devvit.json` |
| **Redis** (hashes and sorted sets for lines, lineups, ratings, leaderboards, streaks) | `src/shared/game/game.ts` |
| **Realtime** (live verdict counter) | `realtime.send` on the server, `connectRealtime` on the client |
| **Scheduler** (daily post at 00:00 UTC, Bot Bloopers on Sundays) | `devvit.json`, `src/server/routes/scheduler.ts` |
| **User actions** (`runAs: 'USER'` score reply, `SUBMIT_COMMENT`) | `src/server/index.ts` |
| Menu items + forms (create today's post, demo Special Assignment) | `src/server/routes/menu.ts`, `forms.ts` |
| Triggers (`onAppInstall`, `onPostDelete`, `onCommentDelete`) | `src/server/routes/triggers.ts` |
| Pinned, distinguished comments; flair; text posts | `src/server/core/post.ts`, `scheduler.ts` |
| User flair (rank badges, mod-only templates) | `src/server/core/flair.ts` |

## Project layout

```
src/shared/rules.ts            scoring, ranks, specials calendar, seeded PRNG
src/shared/content.ts          prompts, AI lines, tile banks (14-day rotation)
src/shared/seed-lines.generated.ts  built from content/human-seed-lines.md
src/shared/game/game.ts        all game logic over a small Redis interface
src/shared/game/router.ts      the /api routes (Hono), injectable for tests
src/shared/game/memory-store.ts in-memory Redis fake for tests and the dev mock
src/server/                    Devvit wiring: posts, pinned comments, menus, scheduler, triggers
src/client/                    feed card (splash) and the game screens
tests/                         vitest: rules, content integrity, lineups, verdicts, 30-player sim
tools/build-content.ts         seed-line parser
tools/ui/shots.mjs             Playwright UI check over the ?mock=1 dev harness
```

## Development

Requires Node 24.

```bash
npm install
npm run content      # rebuild seed lines from content/human-seed-lines.md
npm test             # unit + integration tests (in-memory Redis)
npm run type-check
npm run lint
npm run build
npm run ui:mock      # dev-only UI harness at http://localhost:5199/game.html?mock=1
npm run ui:shots     # Playwright screenshots of every screen + console-error check
npm run dev          # devvit playtest
```

The `?mock=1` harness runs the real API and game logic in the browser over the in-memory store. It is only reachable in Vite dev mode and is stripped from production builds.

## License

BSD-3-Clause
