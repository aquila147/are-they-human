# Devpost submission draft: Are They Human?

**App name:** are-they-human (display name "Are They Human?")
**Demo subreddit:** r/PlayImposterSyndrome
**Repo:** (your public GitHub URL)
**App listing:** https://developers.reddit.com/apps/are-they-human

## For judges: what to expect each day

A new case file posts itself in r/PlayImposterSyndrome every day at **00:00 UTC (08:00 SGT, 4 pm PT the day before)**. Play the newest post: write today's line, then judge yesterday's lineup. Your rank badge appears as your user flair after your first verdict.

| Date (UTC) | Case file | What happens |
|---|---|---|
| Wed 9 Dec | #3 | Judge the lines players wrote on #2 |
| Fri 11 Dec | #5 | The reveal teases *"Tomorrow: sealed orders."* |
| **Sat 12 Dec** | **#6** | **Special Assignment: Sealed Orders.** A normal-looking writing day |
| **Sun 13 Dec** | **#7** | Judge Saturday's lineup. It secretly has **zero bots**; the reveal says how many of you accused an innocent human. The first weekly **Bot Bloopers** post goes up at 00:05 UTC |
| Sat 19 Dec | #13 | Special Assignment: **Telegram** (4 tiles max) |
| Sat 26 Dec | #20 | Special Assignment: **Reverse Turing** (write like a bot) |

Come back on consecutive days to build a streak and get promoted (Inspector at 3 days, Senior Inspector at 7 days with 60% accuracy).

## Tagline

A daily game about sounding human. Write one line from today's tiles, then stamp yesterday's lineup HUMAN or BOT and catch the AI imposters hiding among real Redditors.

## What it is

Are They Human? turns Reddit's favourite argument ("this reads like a bot wrote it") into a daily ritual. You're an Inspector at the *Human Verification Office*, a cozy late-night pixel-art office. Every day has two halves:

1. **Write.** Today's prompt plus ~40 word tiles. Build one line that proves you're human. A bot got the same tiles.
2. **Judge.** Yesterday's lineup arrives as 8 paper case files: real players' lines plus 1–3 hidden AI lines (never told how many). Swipe or slam a HUMAN (orange, like an upvote) or BOT (indigo, like a downvote) stamp on each, review your desk, and file your verdict.

Then the **reveal**: a receipt (+3 catch, +1 clear, −2 false accusation), your rank of the day, the bot that fooled you, the human you accused, and how your own line from yesterday is doing ("312 inspectors judged it · 71% VERIFIED HUMAN").

## Why it fits the judging criteria

**Delightful UX.** The stamp is the game: a 260 ms slam with ink flecks, a desk shake, the file flying off, and the next one dropping in. The card follows your finger when you swipe. Everything is tiles and taps, no typing, mobile first, and it also works with keyboard arrows. Reduced-motion users get the same game without the slams.

**Polish.** Pixel-faithful to our designs, with self-hosted pixel fonts, loading skeletons, a quiet-office empty state, error toasts, a how-to sheet, an "already filed" path straight to your reveal, light and dark themes that follow Reddit's light/dark toggle, and a settings sheet with *Forget my lines*. Tested with unit tests, a 30-player / 3-day integration sim over an in-memory Redis, and Playwright screenshots of every screen at phone and desktop sizes. Devvit Rules: no free text (predefined tile dictionaries only), an off-topic flag on every case file at the review desk (3 flags remove a line), no auto-posting (score sharing is an explicit button), no runtime LLM or external fetches, and no Reddit trademarks in the branding.

**Reddit-y.** Upvote orange vs downvote indigo stamps. Usernames only when you opt in. A pinned prompt comment where **Comment my score** replies for you ("Case file #3 · 8 pts · caught 2/2 bots · Senior Inspector"). Feed-card crowns for *Most Human* and *Robot in Disguise* (the real human everyone called a bot). Your rank becomes your **user flair** in the subreddit ("Senior Inspector · 7 days"), updated on every promotion. A weekly **Bot Bloopers** post of the AI lines the community caught most often.

**Daily content.** A new case file posts itself every day at 00:00 UTC. Today's writers become tomorrow's lineup, so the community makes the content. Ranks (Trainee → Director of Verification), streaks, and a leaderboard that locks at midnight UTC bring people back. Every Saturday is a **Special Assignment** with a rotating twist: *Sealed Orders* (zero bots, and nobody is told), *Telegram* (4 tiles max), *Reverse Turing* (write like a bot; the real humans are the imposters) and *Blackout* (half the tiles face-down).

## How we built it

Devvit Web: a React 19 + Vite client and a Hono server. Features used:

- **Direct Launch** (`_direct_launch` entrypoint) and inline feed card → expanded mode
- **Redis** for lines, lineups, ratings, leaderboards and streaks
- **Realtime** for the live "verdicts filed today" counter
- **Scheduler** for the daily post and the weekly Bot Bloopers post
- **User actions** (`runAs: 'USER'`) for the score reply
- Menu items, forms, triggers, pinned and distinguished comments, post and user flair

The game logic runs against a small Redis interface, so the same code runs on Devvit Redis in production and on an in-memory fake in tests and the dev UI harness.

## About the AI lines

The AI lines were written ahead of time by an AI model (Claude) from the same tiles players get. Some are polished and hard to catch, others are whacky AI-speak. They are static content; nothing is generated at runtime. The human seed lines that fill lineups while the player count is small were written by people.

## What's next

More prompts and tile banks, community-voted prompts, weekly Inspector titles, and seasonal Special Assignments.
