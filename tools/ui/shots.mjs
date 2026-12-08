// UI check: screenshots every screen in ?mock=1 mode at phone and desktop sizes, plays the stamp
// animation and swipe, and fails on console errors. Usage: [THEME=light] node tools/ui/shots.mjs [outDir]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'docs/screens-tmp';
mkdirSync(out, { recursive: true });
const BASE = 'http://localhost:5199';
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];

const page = async (w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: process.env.THEME === 'light' ? 'light' : 'dark' });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`${p.url()}: ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`));
  return p;
};

const sizes = [
  ['m', 390, 844],
  ['d', 1280, 800],
];
for (const [tag, w, h] of sizes) {
  const p = await page(w, h);
  // splash
  await p.setViewportSize({ width: tag === 'm' ? 390 : 560, height: 520 });
  await p.goto(`${BASE}/splash.html?mock=1`);
  await p.waitForSelector('text=Clock in');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${tag}-main.png` });
  await p.setViewportSize({ width: w, height: h });
  // write
  await p.goto(`${BASE}/game.html?mock=1`);
  await p.waitForSelector('text=File my line');
  for (const i of [3, 8, 1, 12, 5]) await p.locator('.tile').nth(i).click();
  await p.screenshot({ path: `${out}/${tag}-write.png` });
  await p.click('text=File my line');
  // judge: stamp one with button, check mid-animation, swipe one
  await p.waitForSelector('text=Swipe the file');
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/${tag}-judge.png` });
  await p.click('button:has-text("Bot")');
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${tag}-judge-stamp.png` });
  await p.waitForTimeout(1000);
  const card = p.locator('text=Author: Inspector #???').first();
  const box = await card.boundingBox();
  await p.mouse.move(box.x + 100, box.y - 100);
  await p.mouse.down();
  for (let dx = 0; dx <= 160; dx += 20) await p.mouse.move(box.x + 100 + dx, box.y - 100);
  await p.screenshot({ path: `${out}/${tag}-judge-swipe.png` });
  await p.mouse.up();
  await p.waitForTimeout(1300);
  for (let i = 2; i < 8; i++) {
    const done = await p.locator('text=To the review desk').count();
    if (done) break;
    await p.click(i % 2 ? 'button:has-text("Human")' : 'button:has-text("Bot")');
    await p.waitForTimeout(1250);
  }
  await p.click('text=To the review desk');
  await p.waitForSelector('text=Review desk');
  await p.locator('button[aria-label^="Case 3"]').click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${tag}-review.png` });
  await p.click('text=File verdict');
  await p.waitForSelector("text=Inspector's receipt");
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}/${tag}-reveal.png`, fullPage: true });
  await p.click('text=Comment my score');
  await p.waitForTimeout(300);
  await p.click('button:has-text("Leaderboard")');
  await p.waitForSelector('text=Today\'s leaderboard');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/${tag}-board.png`, fullPage: true });
  await p.click('role=tab[name="Most Human"]');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/${tag}-board-human.png`, fullPage: true });
  await p.context().close();
}

// variants (phone only)
const variants = [
  ['promo', 'screen=reveal&filed=1&days=6&correct=40'],
  ['paranoia', 'special=paranoia&filed=1'],
  ['reverse-write', 'special=reverse'],
  ['reverse-reveal', 'special=reverse&filed=1'],
  ['tiny-write', 'special=tiny'],
  ['blackout-write', 'special=blackout'],
];
for (const [name, q] of variants) {
  const p = await page(390, 844);
  await p.goto(`${BASE}/game.html?mock=1&${q}`);
  await p.waitForSelector('.screen >> nth=0');
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `${out}/m-${name}.png`, fullPage: true });
  await p.context().close();
}
// loading skeleton + how-to + settings
{
  const p = await page(390, 844);
  await p.goto(`${BASE}/game.html?mock=1`);
  await p.screenshot({ path: `${out}/m-loading.png` });
  await p.waitForSelector('text=File my line');
  await p.click('[aria-label="How to play"]');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/m-howto.png` });
  await p.keyboard.press('Escape');
  await p.click('[aria-label="Settings"]');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/m-settings.png` });
  await p.context().close();
}
// reduced motion still works
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}/game.html?mock=1&wrote=1&screen=judge`);
  await p.waitForSelector('text=Swipe the file');
  await p.click('button:has-text("Human")');
  await p.waitForTimeout(600);
  const t = await p.locator('text=/Case 2 of/').count();
  if (!t) errors.push('reduced motion: did not advance');
  await ctx.close();
}
await browser.close();
const real = errors.filter((e) => !/favicon/.test(e));
console.log(real.length ? `ERRORS:\n${real.join('\n')}` : 'no console errors');
process.exit(real.length ? 1 : 0);
