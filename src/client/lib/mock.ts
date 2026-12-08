// DEV ONLY (?mock=1). Never bundled into production: imported behind import.meta.env.DEV.
// Runs the real Hono API and game core in the browser over an in-memory Redis fake,
// pre-filled with placeholder players so every screen can be exercised.
import { createMemoryStore } from '../../shared/game/memory-store';
import { createApi } from '../../shared/game/router';
import * as game from '../../shared/game/game';
import { contentFor } from '../../shared/content';
import { dayNumber, hashString, type Special } from '../../shared/rules';

const params = new URLSearchParams(window.location.search);
const store = createMemoryStore();
const today = params.has('day') ? Number(params.get('day')) : dayNumber();
const forced = params.get('special') as Special | null;
const ns = forced ? 'demo_mock' : 'live';
const ME = 't2_me';

const ctxFor = (uid: string, day: number) => ({
  store,
  uid,
  username: `player_${uid.slice(-3)}`,
  now: day * 86_400_000 + 3_600_000,
  post: { ns, day, forced: forced ?? undefined, postId: 't3_mock' },
  subreddit: 'PlayImposterSyndrome',
});

// Sample data only: placeholder players reuse variations of the day's sample phrases.
const randTiles = (uid: string, day: number) => {
  const c = contentFor(day);
  const h = hashString(uid + day);
  const base = c.aiLines[h % c.aiLines.length]!;
  const extra = ['honestly', 'lol', 'idk', 'ngl', 'anyway'].filter((t) => c.tiles.includes(t));
  const line = h % 3 === 0 ? [...base, extra[h % extra.length]!] : h % 3 === 1 ? base.slice(0, Math.max(2, base.length - 1)) : base;
  return line
    .map((t) => c.tiles.indexOf(t))
    .filter((i) => i >= 0)
    .slice(0, forced === 'tiny' ? 4 : 12);
};

const play = async (uid: string, day: number, skill: number) => {
  const c = ctxFor(uid, day);
  const lu = await game.getOrBuildLineup(c, day);
  if (!lu) return;
  const calls = lu.ids.map((id, i) => {
    const right = hashString(uid + id) % 100 < skill;
    const accuse = lu.imp[i] ? right : !right;
    const stamp: 'human' | 'bot' = accuse === (lu.special !== 'reverse') ? 'bot' : 'human';
    return { lineId: game.opaqueId(id, uid), stamp };
  });
  await game.fileVerdict(c, calls);
};

const ready = (async () => {
  const players = Array.from({ length: 40 }, (_, i) => `t2_p${String(i).padStart(3, '0')}`);
  for (const d of [today - 2, today - 1, today]) {
    const writers = d === today ? players.slice(0, 18) : players;
    for (const [i, u] of writers.entries()) {
      await game.writeLine(ctxFor(u, d), randTiles(u, d), i % 3 === 0);
      if (d > today - 2) await play(u, d, 55 + (i % 40));
    }
  }
  // a history for "you" so ranks/streaks show
  await store.hSet(`user:${ME}`, {
    daysOnDuty: params.get('days') ?? '6',
    lastDutyDay: String(today - 1),
    streak: '6',
    correct: params.get('correct') ?? '30',
    total: '48',
    badge: '417',
  });
  if (params.has('wrote') || params.has('filed')) await game.writeLine(ctxFor(ME, today), randTiles(ME, today), false);
  if (params.has('filed')) await play(ME, today, 70);
})();

const api = createApi({
  ctx: async () => ({ ...ctxFor(ME, today), now: Date.now() < today * 86_400_000 ? today * 86_400_000 + 3_600_000 : Math.min(Date.now(), (today + 1) * 86_400_000 - 1) }),
  broadcast: async () => {},
  shareComment: async () => {},
  flair: { set: async () => {}, clear: async () => {} },
});

export const mockFetch = async (path: string, init?: RequestInit): Promise<Response> => {
  await ready;
  await new Promise((r) => setTimeout(r, 150));
  return api.request(path.replace(/^\/api/, ''), init);
};
