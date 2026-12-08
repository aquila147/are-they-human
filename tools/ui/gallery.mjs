// Composes 3:2 (1500x1000) Devpost gallery images from the screenshot harness output.
// Usage: node tools/ui/shots.mjs && THEME=light node tools/ui/shots.mjs docs/screens-tmp/light && node tools/ui/gallery.mjs
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';

const T = 'docs/screens-tmp';
const img = (p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
const fonts = [
  'node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2',
  'node_modules/@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2',
].map((p) => `data:font/woff2;base64,${readFileSync(p).toString('base64')}`);

const slides = [
  { name: '1-daily-loop', kicker: 'A NEW CASE FILE EVERY DAY', title: 'Write a line that proves you’re human.', sub: 'Then catch the AI imposters in yesterday’s lineup.', shots: [`${T}/m-main.png`, `${T}/m-write.png`, `${T}/m-judge-stamp.png`] },
  { name: '2-stamp', kicker: 'JUDGE', title: 'Swipe or slam the stamp.', sub: 'HUMAN in upvote orange, BOT in downvote indigo. 1–3 bots per lineup, never told how many.', shots: [`${T}/m-judge.png`, `${T}/m-judge-stamp.png`, `${T}/m-review.png`] },
  { name: '3-reveal', kicker: 'REVEAL', title: 'Score, rank, promotion.', sub: 'The bot that fooled you, the human you accused, and how your own line did.', shots: [`${T}/m-promo.png`, `${T}/m-board.png`, `${T}/m-board-human.png`] },
  { name: '4-special', kicker: 'EVERY SATURDAY', title: 'Special Assignments change the rules.', sub: 'Sealed Orders · Telegram · Reverse Turing · Blackout', shots: [`${T}/m-paranoia.png`, `${T}/m-tiny-write.png`, `${T}/m-blackout-write.png`] },
  { name: '5-day-shift', kicker: 'DAY SHIFT / NIGHT SHIFT', title: 'Follows Reddit’s light and dark mode.', sub: 'Plus reduced motion, keyboard play, and your rank as subreddit flair.', shots: [`${T}/light/m-write.png`, `${T}/light/m-judge.png`, `${T}/light/m-reveal.png`], light: true },
];

const html = (s) => `<!doctype html><html><head><style>
@font-face{font-family:P;src:url(${fonts[0]})}@font-face{font-family:S;src:url(${fonts[1]})}
*{box-sizing:border-box}body{margin:0;width:1500px;height:1000px;overflow:hidden;font-family:P;
background:${s.light ? '#dfe7e9' : '#0f1b1f'};color:${s.light ? '#0c171a' : '#eef3f4'};-webkit-font-smoothing:none}
.top{padding:54px 70px 0}.k{font-family:S;font-size:22px;color:#ff4500;letter-spacing:1px}
h1{margin:12px 0 8px;font-size:58px;line-height:62px}p{margin:0;font-size:26px;color:${s.light ? '#4b636a' : '#a3b8bf'}}
.row{position:absolute;left:0;right:0;bottom:-40px;display:flex;justify-content:center;align-items:flex-start;gap:46px}
.row img{width:330px;height:auto;max-height:714px;object-fit:cover;object-position:top;box-shadow:0 0 0 5px #081114,12px 12px 0 5px ${s.light ? '#a9bcc1' : '#081114'}}
</style></head><body><div class="top"><div class="k">${s.kicker}</div><h1>${s.title}</h1><p>${s.sub}</p></div>
<div class="row">${s.shots.map((x) => `<img src="${img(x)}">`).join('')}</div></body></html>`;

mkdirSync('docs/gallery', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
for (const s of slides) {
  await p.setContent(html(s));
  await p.waitForTimeout(150);
  await p.screenshot({ path: `docs/gallery/${s.name}.png` });
}
await b.close();
console.log('gallery done');
