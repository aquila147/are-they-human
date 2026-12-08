// Composes docs/hero.png from phone screenshots. Usage: node tools/ui/hero.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const img = (f) => `data:image/png;base64,${readFileSync(`docs/${f}.png`).toString('base64')}`;
const shots = ['main', 'write', 'judge-stamp', 'reveal'];
const html = `<body style="margin:0;background:#0f1b1f;display:flex;gap:24px;padding:24px;align-items:flex-start">${shots
  .map((s) => `<img src="${img(s)}" style="width:300px;box-shadow:0 0 0 3px #22383f">`)
  .join('')}</body>`;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 24 * 5 + 300 * 4, height: 700 } });
await p.setContent(html);
await p.screenshot({ path: 'docs/hero.png', fullPage: true });
await b.close();
