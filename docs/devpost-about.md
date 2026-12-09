## Inspiration

Every comment section now has someone asking *"is this a bot?"* We wanted to turn that suspicion into a daily ritual, and make it fun instead of paranoid. What if proving you're human was the game, and catching the bots was the reward?

## What it does

**Are They Human?** puts you behind the desk of the *Human Verification Office*, a cozy late-night pixel-art office where you work as an Inspector. Every day there's a new case file with two halves:

1. **Write.** Today's prompt (e.g. *"What's a smell that instantly takes you back?"*) and a bank of word tiles. Tap tiles to build one line that proves you're human. A bot got the same tiles.
2. **Judge.** Yesterday's lineup arrives as 8 paper case files: real players' lines plus **1–3 hidden AI lines**. You're never told how many. Swipe each file or slam a **HUMAN** (orange, like an upvote) or **BOT** (indigo, like a downvote) stamp on it, check the review desk, and file your verdict.

Then the **reveal**: a score receipt (**+3** catch a bot, **+1** clear a human, **−2** accuse a human, **0** miss), your rank for the day, *the bot that fooled you*, *the human you accused*, and how your own line from yesterday is doing (*"312 inspectors judged it · 71% VERIFIED HUMAN"*).

Around that loop:

- **Ranks and promotions:** Trainee → Inspector → Senior Inspector → Chief Inspector → Director of Verification, based on days on duty and accuracy, with a **PROMOTED** stamp moment. Your rank becomes your **user flair** in the subreddit.
- **Two leaderboards:** *Inspectors* (today's score, your rank shown instantly) and *Most Human* (the writers whose lines blended in best).
- **Crowns on the feed card:** *Most Human* and *Robot in Disguise* (the real human everyone called a bot).
- **Community score thread:** each daily post has a pinned comment, and **Comment my score** replies to it for you, only when you press it.
- **Special Assignments every Saturday:** *Sealed Orders* (the lineup secretly has zero bots), *Telegram* (four tiles max), *Reverse Turing* (write like a bot; the real humans are the imposters) and *Blackout* (half the tiles face-down).
- **Bot Bloopers:** a weekly post of the AI lines the community caught most often.
- **Live counter** of verdicts filed today, streaks, light and dark themes that follow Reddit's toggle, and a reduced-motion mode.

## How we built it

It's built on **Devvit Web**: a React 19 + Vite client with Tailwind, and a Hono server.

- **Inline feed card + Direct Launch** into the expanded game view
- **Redis** for lines, lineups, ratings, leaderboards, streaks and ranks
- **Realtime** for the live verdict counter
- **Scheduler** for the daily case file at 00:00 UTC and the weekly Bot Bloopers post
- **User actions** (`runAs: 'USER'`) for the opt-in score reply
- **Menu items, forms and triggers**, pinned and distinguished comments, and post and user flair

All game logic is written against a small Redis-shaped interface. The same code runs on Devvit Redis in production and on an in-memory fake in tests and in a mock-data UI harness. That let us simulate 30 players across three days, including a Saturday twist, and screenshot every screen at phone and desktop sizes before touching Reddit.

**The lines:** human seed lines were written by people, to fill lineups while the player count is small. The AI "imposter" lines were written ahead of time by an AI model (Claude) from the same tiles players get. Some are polished and hard to spot, others are gloriously wrong AI-speak (*"certainly a warm bath evokes profound comfort lol"*). Nothing is generated at runtime.

## Challenges we ran into

- **No free text, but still expressive.** Devvit's rules call for predefined, safe input, so writing is tile-only. Each day's tile bank had to contain every word in that day's human and AI lines, plus enough human-flavour (*ngl, honestly, my nan's*) and AI-flavour (*delve, tapestry, profound*) tiles to make both styles possible, without visually tipping off which is which.
- **Keeping the game cheat-proof.** Line ids sent to the client are opaque per player, so you can't inspect the page to see which lines are AI.
- **The cold start.** A lineup needs lines before anyone has played, so lineups prefer real players' lines (fewest votes first, never your own) and fall back to human seed lines.
- **Calibrating difficulty.** We aimed for AI lines that get caught 30–60% of the time, so some are deliberately hard.
- **Making Saturday twists judgeable.** A secret twist like Sealed Orders has to feel like a normal day until the reveal.

## Accomplishments that we're proud of

- The **stamp**: a 260 ms slam with ink flecks, a desk shake, the file flying off and the next one dropping in. The card follows your finger when you swipe.
- A daily loop where **today's players become tomorrow's content**.
- Reddit-native touches that feel earned: upvote/downvote stamp colours, rank flair, a pinned score thread, and the *Robot in Disguise* crown.
- Polish: loading skeletons, a quiet-office empty state, off-topic flags on the review desk (three flags hide a line), always-available connecting words, *Forget my lines*, light and dark themes, and reduced motion.

## What we learned

- Devvit Web's building blocks (scheduler, realtime, user actions, flair, triggers) combine into something that feels like part of the subreddit, not a game dropped into it.
- Designing around Redis primitives, such as computing ranks from ascending sorted sets, keeps the daily load cheap.
- Testing against a fake store first made the real-Reddit playtests short and uneventful.

## What's next for Are They Human?

- More prompts and tile banks, and community-voted prompts
- Seasonal Special Assignments and new twists
- Weekly Inspector titles and longer-running streak rewards
- Letting the best human lines become future seed lines (with credit)
