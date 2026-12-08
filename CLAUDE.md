# CLAUDE.md — build brief for **Are They Human?** (Reddit Devvit daily game)

You are building a complete, submission-ready Reddit Devvit Web game for the **Reddit "Game of the Day" 2026 hackathon**, with little help from the human. Read this whole file before writing code.

## 0. Hard facts and deadline

- **Submission deadline: Wed 9 Dec 2026, 10:00 SGT (Tue 8 Dec, 18:00 PT).** Aim to finish code by **07:00 SGT** so the human has time to record a video and submit. Check the clock (`date`) at every milestone and cut scope only in the order in §12.
- App name: **`are-they-human`** (display name "Are They Human?"; renamed from `imposter-syndrome`, which was taken) (already set in package.json and devvit.json). Demo subreddit: **r/PlayImposterSyndrome** (public).
- Stack: this folder is Reddit's official `devvit-template-react` (Devvit **0.15.4**, Devvit Web, React 19, Vite, Hono-style server, Tailwind). Keep that stack.
- Judging criteria, equal weight: **Delightful UX**, **Polish** ("as close to publishable as possible and compliant with Devvit Rules"), **Reddit-y**, **Daily Content**.
- **NEVER run `npm run launch` or `devvit publish`.** The rules say do not submit the app for publishing. `devvit upload` and `devvit playtest` are fine.

## 1. Who does what

**The human (once, when asked):**
1. `npx devvit login` (it opens a browser; they click approve). Do this as the very first step and wait.
2. Create r/PlayImposterSyndrome if it doesn't exist (public) and tell you when it's done.
3. Write the human seed lines in `content/human-seed-lines.md`. **You must never write, edit, invent, or "improve" human seed lines.** The game promises players these were written by people. If the file is still blank when you need it, keep building and use an empty seed list; never fill it yourself.

**You:** everything else. Write the code, write the AI lines (you are an AI, so those are honest), build tile banks, test, upload, and create the demo post. Ask the human only for the three items above, or to confirm the `devvit upload` / first install if a prompt needs them.

## 2. The game (final, locked design — don't redesign)

**Theme:** the *Human Verification Office*: a cozy, late-night pixel-art office. Players are Inspectors. Lines arrive as paper **case files**. You stamp **HUMAN** (Reddit orange, like an upvote) or **BOT** (indigo, like a downvote).

**Daily loop.** One post per day at 00:00 UTC (= 08:00 SGT). Each day's post has two parts:
1. **Write.** Today's prompt plus today's **tile bank** (about 30–40 word tiles). The player taps tiles to build one line (min 2, max 12 tiles; tiles reusable) that proves they're human. One line per player per day. No free text anywhere (Devvit In-App Content Rules: "predefined, safe dictionaries").
2. **Judge yesterday's lineup.** A lineup of **8 anonymous lines from yesterday's prompt**: real players' lines and seed lines, plus **1–3 hidden AI lines** (the "imposters"). The count is random per player and **never shown**. The player swipes or stamps each file HUMAN/BOT one at a time with the **stamp animation** (§8). Then the **Review desk** shows all 8 to flip before pressing **File verdict**. Your own line never appears in your lineup.
3. **Reveal** (after filing): score receipt, rank, promotion, "the bot that fooled you", "the human you accused", and **your own line's verdict so far** ("312 inspectors judged it · 71% VERIFIED HUMAN").

**Scoring** (`src/shared/rules.ts` already implements this; keep it and add tests):

| Stamp | Truth | Points |
|---|---|---|
| imposter stamp (BOT) | imposter | **+3** catch |
| regular stamp (HUMAN) | regular | **+1** clear |
| BOT | regular (a human) | **−2** false accusation |
| HUMAN | imposter | **0** miss |

- **Human Rating / blend rate** of a line = clears / (clears + accusations). Shown as "Verified Human %".
- **Most Human** = highest smoothed rating among *regular* lines of a day (min 3 votes). **Robot in Disguise** = the regular (human) line most often accused (lowest smoothed rating, min 3 votes). Both are computed for lineup day D−1 once judging day D ends. On the feed card show the **final** winners from day D−2 (crowns) and "so far" values elsewhere.
- Usernames are shown **only if the author opted in** (toggle on the write screen, default off; label "Credit me by username if my line wins something"). Otherwise show "Inspector #N".

**Ranks** (essential): days on duty (days you filed a verdict) plus accuracy (correct calls / all calls). Ladder in `rules.ts`: Trainee 1d · Inspector 3d · Senior Inspector 7d + 60% · Chief Inspector 14d + 70% · Director of Verification 30d + 75%. Show the rank badge on the top bar and on the reveal; a **"PROMOTED: <rank>" stamp moment** on the reveal when the rank rises.

**Streak:** "Days on duty" and the current consecutive-day streak, using one Redis key per user per UTC day (Reddit's Syllo recipe: key off the post's UTC date, not the device clock).

**Leaderboards** (two tabs):
- **Inspectors:** today's score (sorted set). Your own rank shows **instantly** after filing ("#142 of 1,204 so far"; locks at 00:00 UTC = 08:00 SGT). Tap any of the top 10 to open **their line from yesterday's prompt** (already judged) with its rating so far, never today's line, which would spoil tomorrow's lineup.
- **Most Human:** the writers' board for yesterday's prompt, by smoothed rating; tap to open the line.
- Plus an all-time total line ("All-time: 412 pts").

**Live verdict counter:** "1,204 verdicts filed today" ticking in real time via Devvit **realtime** (server `realtime.send`, client `connectRealtime` from `@devvit/web/client`). Fall back to the value fetched on load if realtime fails.

**Special Assignment (weekly twist):** every **Saturday (UTC)** the writing day is special, rotating weekly through `paranoia → tiny → reverse → blackout` (`specialFor()` in rules.ts; Sat 12 Dec = paranoia, 19 Dec = tiny, …). The judging day after inherits the twist. A teaser on Friday's reveal reads "Tomorrow: sealed orders."
- **Paranoia (Sealed Orders):** lineups have **zero** imposters, and players aren't told. The reveal says "There were no bots today. X% of you accused an innocent human."
- **Tiny (Telegram):** max **4** tiles. AI lines and seed lines used that day must be ≤4 tiles.
- **Reverse Turing:** players write like a bot. Imposters are **real human seed lines** (use other days' seed lines whose word count suits). Stamps flip meaning (`imposterStamp('reverse') === 'human'`); a writer's rating = % who stamped them BOT ("CERTIFIED BOT 71%").
- **Blackout:** half the tile bank is face-down until placed (client-only; deterministic per user + day).
- **Judges must be able to see the twists** during judging week (Dec 9–16 contains only one Saturday): add a mod-only menu item **"Create demo post: Special Assignment…"** with a form to pick a twist. It creates a post that forces that special for writing and judging, using a separate demo day key so it never pollutes the real daily data.

**Bot Bloopers:** a weekly scheduled **text post** (Sundays 00:05 UTC) by the app account in the game's subreddit, flair "Bot Bloopers", listing the 5 AI lines with the **highest catch rate** that week ("caught by 93% of inspectors"). AI lines are our own content, so posting them is fine. **Never include a player's line.**

**Score sharing** (follow the Dec 7 2026 Devvit "Game score comments" guide exactly):
- The daily post gets **one pinned (stickied, distinguished) prompt comment** from the app: "Inspectors: share your verdict scores as replies here."
- A separate **"Comment my score"** button on the reveal, an explicit choice, never automatic and never merged with another button. It posts a **reply to that pinned comment** with `runAs: 'USER'`, e.g. "Case file #3 · 8 pts · caught 2/2 bots · Senior Inspector". Requires `SUBMIT_COMMENT` user-action permission in devvit.json.
- In an unapproved app (ours during judging) user actions post from the app account except for the app owner. That's expected; don't try to work around it.

## 3. Day model

- `dayNumber(ms)` = UTC day index; `EPOCH_DAY` = Mon 7 Dec 2026 = case file #1 (see rules.ts).
- **Content index** = `(day - EPOCH_DAY) mod 14`. Content day 0 = Mon 7 Dec. So 0–13 covers 7–20 Dec, then it repeats.
- On writing day W the post shows prompt(W) and tiles(W); the lineup is built from day W−1's lines with special(W−1).
- Daily post title: `Case file #N · <prompt>` (e.g. "Case file #3 · What's the most useless thing you're weirdly good at?").

## 4. Content (`src/shared/content.ts`)

Per content day: `{ prompt, tiles: string[], aiLines: string[][], seedLines: string[][] }`, where lines are arrays of tiles.
- **Prompts** are fixed in `content/human-seed-lines.md`. Copy them exactly.
- **Seed lines:** parse `content/human-seed-lines.md` at build time (a small script `tools/build-content.ts` that writes `src/shared/seed-lines.generated.ts`). Empty bullets = no seed. Tokenize each line into words; each tile is one word (a few multi-word tiles like "my nan's" are fine but optional).
- **AI lines** (you write them; 4 per day; ≤4 tiles on Saturdays): a mix of **polished** ("my grandad's shed after rain") and **whacky** lines that misuse human slang or overdo AI-speak ("certainly a warm tapestry of comfort lol"). Aim for a catch rate of about 30–60%, so some must be genuinely hard.
- **Tile banks:** for each day, the union of: every word in that day's seed lines and AI lines; 8–10 topic nouns; ~6 human-flavour tiles (lol, idk, ngl, honestly, anyway, my nan's); ~6 AI-flavour tiles (certainly, delve, tapestry, evokes, nostalgic, it's worth noting, profound); ~10 glue words (the, my, a, of, and, that, was, like, i, it's, so, when). Cap at 44 tiles. Glue words get the lighter tile style. **Don't visually mark AI-flavour tiles.**
- Add a unit test: every AI and seed line uses only its day's tiles; Saturday lines ≤4 tiles where needed; prompts match the seed file.
- Rebuild the content when the human updates the seed file (they may add lines while you work: re-run the script before each upload).

## 5. Data model (Redis; `@devvit/web/server` `redis`)

No `zRevRank` exists: rank = `zCard − zRank − 1` (ascending sets). Verify exact method names in `node_modules/@devvit/redis/RedisClient.d.ts` before use. Key ideas (name freely):
- `line:{id}` hash: day, kind (`player|ai|seed`), tiles JSON, userId, username, credit flag, clears, accusations, reports.
- `day:{D}:players` set of player line ids; `day:{D}:user:{uid}:line` → line id.
- `day:{D}:votes` zset line id → vote count (to favour lines with the fewest votes in lineups); `day:{D}:rating` zset line id → smoothed rating.
- `lineup:{D}:{uid}` JSON of the 8 assigned line ids plus the imposter flags (stable on reload; built once).
- `verdict:{D}:{uid}` filed result (blocks re-filing).
- `lb:{D}` zset uid → points; `lb:all` zset; `user:{uid}` hash: daysOnDuty, lastDutyDay, streak, correct, total, rankTitle.
- `count:{D}` verdict counter; `post:{D}` → postId; `pinned:{D}` → comment id.
- Lineup algorithm: deterministic seed = `hashString(uid + D)`; imposter count from `imposterCount(special, seed)`; take regular candidates (player lines of D−1, not your own, reports < 3, preferring fewest votes; then seed lines), shuffle with `seededShuffle`, insert imposters, 8 total (fewer if not enough lines, minimum 4; if still short, show a friendly "The office is quiet today" state).
- **Deletion hygiene (Polish):** handle `onPostDelete` / `onCommentDelete` triggers. Offer a "Forget my lines" option in a small settings sheet that removes the user's line hashes and leaderboard entries.

## 6. Server endpoints (Hono, `src/server/routes`)

Public API (`/api/...`), all typed in `src/shared/api.ts`:
- `GET /api/state` — today's case number, prompt, tiles (blackout mask if relevant), special info plus Friday teaser, whether you've written today (and your line), your lineup (with no truth flags!) or your filed result, your line's verdict so far, your rank/streak/days, crowns for D−2, verdict count, all-time points.
- `POST /api/line` `{ tiles: number[], credit: boolean }` — validate indices, length, one per day.
- `POST /api/verdict` `{ calls: { lineId, stamp }[] }` — validate against the stored lineup, score, update line counters, ratings, leaderboards, user stats, streak and promotion, and the counter + `realtime.send`. Return the full reveal payload (truth per line, community % per line, points breakdown, rank, promotion).
- `GET /api/leaderboard?tab=inspectors|human` — top 10, your rank, tap-to-open line payloads.
- `POST /api/share-score` — reply to the pinned comment with `runAs: 'USER'`.
- `POST /api/report` `{ lineId }`, `POST /api/forget-me`.

Internal: scheduler tasks (daily post 00:00 UTC; Bloopers Sunday 00:05 UTC), menu items (create today's post now; create demo Special Assignment post), triggers (`onAppInstall`: create today's post; delete triggers). Check exact devvit.json shapes for scheduler/menu/forms/permissions/realtime in the installed `@devvit/web` types and the Devvit docs (https://developers.reddit.com/docs; source: github.com/reddit/devvit-docs `docs/capabilities/...`). Remove the template's example menu and form.

## 7. Client screens (`src/client`) — match `design/*.dc.html` exactly

The six files in `design/` are the approved designs (`.dc.html` is a design-tool format: read them as HTML/CSS; ignore `<x-dc>`, `<helmet>`, `{{holes}}`, `<sc-for>`/`<sc-if>`, and the `DCLogic` script). Port their look **pixel-faithfully** into React + Tailwind/CSS. Same palette, fonts (Google Fonts **Pixelify Sans** + **Silkscreen**; if CSP blocks Google Fonts in the webview, self-host the font files under `public/`), pixel borders (stacked `box-shadow`), and copy.
- `Main.dc.html` → **inline splash/feed card** (`splash.html`, 390×520 target; inline view must not scroll): pixel office scene, case-file chip and date, today's prompt, Most Human + Robot in Disguise crowns (D−2), live counter, rank, **Clock in** → `requestExpandedMode` into the game.
- `Write.dc.html` → write screen (tile composer; tap placed tile to remove; Clear; File my line; credit opt-in toggle; Blackout + Telegram variants).
- `Judge.dc.html` → judge screen, **including the working stamp animation** already implemented there (copy its CSS keyframes and timing; see §8). Add real **swipe** (pointer events, threshold ~90px, card follows the finger, release → same stamp + slide-out).
- `Review.dc.html` → review desk (tap a card to flip its stamp, with a small stamp re-slam).
- `Reveal.dc.html` → reveal (stamp on your line, receipt, rank, promotion stamp, fooled/accused cards, **Comment my score** and **Leaderboard**; Paranoia/Reverse copy variants; Friday teaser).
- `Board.dc.html` → leaderboard (tabs, pinned "you" row, expandable rows, Robot in Disguise card).
- Also needed: loading skeleton, an empty/quiet-office state, error toast, an "already filed today" path straight to Reveal, and a How-to-play sheet (3 short steps, pixel style). The first screen after Clock in: Write if you haven't written today, else Judge, else Reveal.
- Mobile first (390 px wide); must also look right at desktop widths in Reddit's expanded view. Touch targets ≥44 px. `prefers-reduced-motion` disables slams, shakes and slides.
- Add **`_direct_launch`** entrypoint in devvit.json pointing at the game screen (Devvit 0.15.4 Direct Launch; the game must support expanded mode).
- Sound: optional short stamp "thunk" via a tiny bundled WAV, off by default, toggle in settings. Skip if behind schedule.

## 8. Stamp animation spec (from `design/Judge.dc.html`)

Click/swipe → stamp mounts with `tt-slam` (260 ms: scale 2.8 → 0.9 → 1.05 → 1, rotated −12°) plus `tt-ink` flecks, card `tt-shake` (240 ms, 120 ms delay, steps(4)) → at 760 ms the card slides out (`tt-out-left` for BOT, `tt-out-right` for HUMAN, 380 ms) → at 1150 ms the next card drops in (`tt-in`, 340 ms overshoot). Buttons are disabled while animating. Progress pips fill with the stamp colour; the current pip is white.

## 9. Devvit Rules / Polish checklist (judged!)

- No free text; tiles only. Report button on every case file (3 reports hides a line).
- No auto-posting as the user; score sharing is an explicit button replying to the pinned comment.
- No LLM or external fetch at runtime (AI lines are static content). Disclose in the How-to-play sheet and README: "The AI lines were written ahead of time by an AI model from the same tiles."
- No Reddit logo, Snoo, or Reddit trademarks in the app's branding; Reddit colours are fine.
- Inline splash: no scrolling, a compelling first screen that changes daily (crowns plus prompt).
- Clean on mobile and desktop; no console errors.

## 10. Testing — you must verify everything yourself

1. **Unit tests (vitest; add it as a devDependency):** rules.ts (scoring, ranks, specials calendar: Sat 12 Dec = paranoia, Sat 19 Dec = tiny; imposterCount bounds; blendRate), content integrity (§4), the lineup builder (stable per user/day, never includes own line, imposter counts, paranoia = 0, reverse uses seed humans), verdict scoring end-to-end against an **in-memory Redis fake** implementing the methods you use.
2. **Server integration:** run the Hono app with the Redis fake and simulate 30 users writing and judging across 3 days (including a Saturday). Assert leaderboards, crowns, streaks, promotions and counters.
3. **UI:** run the client with a mock API (a `?mock=1` mode in dev only, stripped from production builds) and use **Playwright** to screenshot every screen at 390×844 and 1280×800; open the screenshots and compare them to `design/*.dc.html` rendered the same way. Fix visual drift. Check the stamp animation runs and no console errors appear.
4. **Real Reddit:** `npm run dev` (= `devvit playtest`) against the human's test subreddit (it creates a private playtest subreddit if needed). Play through with the app owner account; check the post, pinned comment, scheduler, realtime counter and share-score reply. Note anything that only works after approval.
5. `npm run type-check` (or `test:types`), `npm run lint`, `npm run build` must pass with zero errors.

## 11. Milestones (SGT) — print the time and a one-line status at each

| By | Milestone |
|---|---|
| +0:15 | Human has logged in; `npm install`; template builds |
| +1:00 | rules + content + generator + unit tests green |
| +2:15 | Server API + Redis fake + integration sim green |
| +3:45 | All screens ported + stamp/swipe + mock-mode screenshots reviewed |
| +4:30 | Realtime, scheduler, Bloopers, specials menu, share-score; playtest on Reddit |
| **07:00** | **Code freeze.** `devvit upload`; install on r/PlayImposterSyndrome; create today's post and one demo Special Assignment post; final screenshots |
| 07:30 | README.md (what it is, how to play, how the AI lines were made, features list, Devvit features used: Direct Launch, realtime, scheduler, user actions, Redis), Devpost text draft in `SUBMISSION.md` |

## 12. If behind schedule — cut in this order (the human wants everything, so cut only if truly needed and tell them)

1. Stamp sound 2. Blackout twist 3. Bot Bloopers post 4. Realtime (fall back to the on-load count). **Never cut:** the core loop, the stamp animation, ranks/promotions, both leaderboards, crowns, Paranoia/Telegram/Reverse twists, the pinned score thread, Direct Launch.

## 13. Repo hygiene

- `git init`, commit at every milestone with clear messages. Don't commit secrets or `.devvit` tokens. Keep `design/` and `content/` in the repo.
- The human will push it to a public GitHub repo; prepare `README.md` accordingly (screenshots in `docs/`).
