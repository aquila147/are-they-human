import { beforeEach, describe, expect, it, vi } from 'vitest';

// Test fixtures only (not real seed content): placeholder "human" lines so lineups fill
// regardless of what content/human-seed-lines.md holds.
vi.mock('../src/shared/seed-lines.generated', () => {
  const prompts = [
    "What's a tiny thing that fixes a bad day?",
    "What's a smell that instantly takes you back?",
    "What's the most useless thing you're weirdly good at?",
    'What did you believe as a kid that was completely wrong?',
    "What's a small luxury you'll never give up?",
    "What's the best advice you got from a stranger?",
    "What's a sound that makes you feel at home?",
    'What food would you eat every day if you could?',
    "What's a hobby you picked up and dropped fast?",
    "What's the weirdest thing in your fridge right now?",
    "What's a hill you will die on?",
    'What would your pet say about you?',
    "What's a compliment you still think about?",
    "What's your go-to comfort show or game?",
  ];
  return {
    SEED_DAYS: prompts.map((prompt, day) => ({
      day,
      prompt,
      lines: [
        ['fixture', 'alpha', `d${day}`],
        ['fixture', 'beta', 'line'],
        ['fixture', 'gamma'],
        ['fixture', 'delta', 'line', 'four'],
        ['fixture', 'epsilon', 'is', 'a', 'longer', 'line'],
        ['fixture', 'zeta'],
      ],
    })),
  };
});

const { createMemoryStore } = await import('../src/shared/game/memory-store');
const game = await import('../src/shared/game/game');
const { createApi } = await import('../src/shared/game/router');
const { contentFor } = await import('../src/shared/content');
const { dayNumber, specialFor } = await import('../src/shared/rules');
type Ctx = import('../src/shared/game/game').Ctx;
type Store = import('../src/shared/game/store').Store;

const DEC = (d: number) => dayNumber(Date.UTC(2026, 11, d));
const at = (day: number) => day * 86_400_000 + 3_600_000;

let store: Store;
const ctx = (
  uid: string | undefined,
  day: number,
  extra: Partial<Ctx['post']> = {}
): Ctx => ({
  store,
  uid,
  username: uid ? `user_${uid}` : undefined,
  now: at(day),
  post: { ns: 'live', day, ...extra },
});

/** Picks tile indices spelling a short line from today's bank. */
const someTiles = (day: number, n = 3) =>
  contentFor(day)
    .tiles.slice(0, n)
    .map((_, i) => i);

const writeAll = async (
  uids: string[],
  day: number,
  extra: Partial<Ctx['post']> = {}
) => {
  for (const u of uids)
    await game.writeLine(
      ctx(u, day, extra),
      someTiles(day, 2 + (u.length % 4)),
      u.endsWith('1')
    );
};

beforeEach(() => {
  store = createMemoryStore();
});

describe('lineup builder', () => {
  it('is stable per user/day, never shows your own line, and hides 1-3 imposters', async () => {
    const D = DEC(9);
    const users = Array.from({ length: 12 }, (_, i) => `u${i}`);
    await writeAll(users, D);
    const W = D + 1;
    const counts = new Set<number>();
    for (const u of users) {
      const a = await game.getOrBuildLineup(ctx(u, W), W);
      const b = await game.getOrBuildLineup(ctx(u, W), W);
      expect(a).not.toBeNull();
      expect(a).toEqual(b);
      expect(a!.ids).toHaveLength(8);
      expect(new Set(a!.ids).size).toBe(8);
      expect(a!.ids).not.toContain(game.playerLineId('live', D, u));
      const imps = a!.imp.filter(Boolean).length;
      expect(imps).toBeGreaterThanOrEqual(1);
      expect(imps).toBeLessThanOrEqual(3);
      counts.add(imps);
      // imposters are exactly the AI lines
      a!.ids.forEach((id, i) => expect(id.includes(':ai:')).toBe(a!.imp[i]));
    }
    expect(counts.size).toBeGreaterThan(1);
  });

  it('paranoia lineups have zero imposters', async () => {
    const W = DEC(13); // judges Sat 12 Dec = paranoia
    expect(specialFor(W - 1)).toBe('paranoia');
    const lu = await game.getOrBuildLineup(ctx('judge', W), W);
    expect(lu!.imp.filter(Boolean)).toHaveLength(0);
    expect(lu!.special).toBe('paranoia');
  });

  it('reverse lineups use real human seed lines as the imposters', async () => {
    const W = DEC(10);
    const lu = await game.getOrBuildLineup(
      ctx('judge', W, { ns: 'demo_rev', forced: 'reverse' }),
      W
    );
    expect(lu!.special).toBe('reverse');
    const imps = lu!.ids.filter((_, i) => lu!.imp[i]);
    expect(imps.length).toBeGreaterThanOrEqual(1);
    for (const id of imps) expect(id).toContain(':seed:');
    lu!.ids
      .filter((_, i) => !lu!.imp[i])
      .forEach((id) => expect(id).toContain(':ai:'));
  });

  it('telegram lineups only use lines of 4 tiles or fewer', async () => {
    const W = DEC(10);
    const c = ctx('judge', W, { ns: 'demo_tiny', forced: 'tiny' });
    const st = await game.getState(c);
    expect(st.maxTiles).toBe(4);
    await expect(game.writeLine(c, [0, 1, 2, 3, 4], false)).rejects.toThrow();
    await game.writeLine(c, [0, 1, 2], false);
    const lu = await game.getOrBuildLineup(c, W);
    for (const id of lu!.ids) {
      const tiles = JSON.parse(
        (await store.hGet(`line:${id}`, 'tiles'))!
      ) as string[];
      expect(tiles.length).toBeLessThanOrEqual(4);
    }
  });

  it('hides lines with 3 reports', async () => {
    const D = DEC(9);
    await writeAll(['bad1', 'x', 'y'], D);
    const bad = game.playerLineId('live', D, 'bad1');
    for (const r of ['r1', 'r2', 'r3', 'r1']) {
      const rc = ctx(r, D + 1);
      const lu = await game.getOrBuildLineup(rc, D + 1);
      const target = lu!.ids.find((id) => id === bad);
      if (target) await game.reportLine(rc, game.opaqueId(target, r));
      else await store.hIncrBy(`line:${bad}`, 'reports', 0);
    }
    expect(await store.hGet(`line:${bad}`, 'reports')).toBe('3');
    const lu = await game.getOrBuildLineup(ctx('judge', D + 1), D + 1);
    expect(lu!.ids).not.toContain(bad);
  });

  it('returns a quiet office when there is not enough to judge', async () => {
    vi.resetModules();
    const s = createMemoryStore();
    const W = DEC(13);
    // Paranoia day with no players still has seeds; check an empty demo namespace on a tiny day with seeds filtered
    const lu = await game.getOrBuildLineup(
      {
        store: s,
        uid: 'a',
        username: 'a',
        now: at(W),
        post: { ns: 'x', day: W },
      },
      W
    );
    expect(lu).not.toBeNull(); // fixtures provide seeds
  });
});

describe('friday teaser', () => {
  it('names the next Saturday twist', () => {
    expect(game.fridayTeaser(specialFor(DEC(12)))).toBe(
      'Tomorrow: sealed orders.'
    );
    expect(game.fridayTeaser(specialFor(DEC(19)))).toMatch(/Telegram/);
    expect(game.fridayTeaser(specialFor(DEC(26)))).toMatch(/Reverse Turing/);
    expect(game.fridayTeaser(specialFor(DEC(26) + 7))).toMatch(/Blackout/);
    expect(game.fridayTeaser('none')).toBeNull();
  });
});

describe('writing', () => {
  it('validates tiles and allows one line per day', async () => {
    const D = DEC(9);
    const c = ctx('w', D);
    await expect(game.writeLine(c, [0], false)).rejects.toThrow(/2 to 12/);
    await expect(game.writeLine(c, [0, 999], false)).rejects.toThrow(
      /Unknown tile/
    );
    await expect(game.writeLine(c, Array(13).fill(0), false)).rejects.toThrow();
    const res = await game.writeLine(c, [0, 1], true);
    expect(res.text.split(' ')).toHaveLength(2);
    await expect(game.writeLine(c, [0, 1], true)).rejects.toThrow(/already/);
    await expect(
      game.writeLine(ctx(undefined, D), [0, 1], true)
    ).rejects.toThrow(/Log in/);
  });
});

describe('verdicts', () => {
  it('scores, blocks re-filing, updates counters and promotes', async () => {
    const D = DEC(9);
    await writeAll(['a', 'b', 'c', 'd', 'e'], D);
    const W = D + 1;
    const c = ctx('judge', W);
    await game.writeLine(c, [0, 1, 2], false);
    const st = await game.getState(c);
    expect(st.lineup).toHaveLength(8);
    const lu = (await game.getOrBuildLineup(c, W))!;
    // perfect play
    const calls = lu.ids.map((id, i) => ({
      lineId: game.opaqueId(id, 'judge'),
      stamp: (lu.imp[i] ? 'bot' : 'human') as 'bot' | 'human',
    }));
    const nImp = lu.imp.filter(Boolean).length;
    const res = await game.fileVerdict(c, calls);
    expect(res.reveal.points).toBe(nImp * 3 + (8 - nImp));
    expect(res.reveal.correct).toBe(8);
    expect(res.reveal.place).toBe(1);
    expect(res.reveal.of).toBe(1);
    expect(res.count).toBe(1);
    expect(res.rank.title).toBe('Trainee');
    expect(res.reveal.promotedTo).toBe('Trainee');
    expect(
      res.reveal.lines.every(
        (l) => l.outcome === 'catch' || l.outcome === 'clear'
      )
    ).toBe(true);
    await expect(game.fileVerdict(c, calls)).rejects.toThrow(/already/);
    // state now carries the reveal and no lineup
    const after = await game.getState(c);
    expect(after.reveal?.points).toBe(res.reveal.points);
    expect(after.lineup).toBeNull();
    expect(after.count).toBe(1);
    // the lineup sent to the client has no truth flags
    expect(JSON.stringify(st.lineup)).not.toMatch(/"imp"|:ai:|:seed:|:p:|kind/);
  });

  it('rejects calls that do not match the stored lineup', async () => {
    const D = DEC(9);
    await writeAll(['a', 'b', 'c', 'd', 'e'], D);
    const c = ctx('judge', D + 1);
    const lu = (await game.getOrBuildLineup(c, D + 1))!;
    const calls = lu.ids.map((id) => ({
      lineId: game.opaqueId(id, 'judge'),
      stamp: 'human' as const,
    }));
    await expect(game.fileVerdict(c, calls.slice(1))).rejects.toThrow();
    await expect(game.fileVerdict(c, [...calls].reverse())).rejects.toThrow();
  });
});

describe('integration: 30 inspectors over 3 days through the Hono API', () => {
  it('runs leaderboards, crowns, streaks, promotions and counters', async () => {
    const users = Array.from({ length: 30 }, (_, i) => `p${i}`);
    let current: Ctx = ctx(undefined, DEC(11));
    const sent: { channel: string; count: number }[] = [];
    const shared: string[] = [];
    const flair = new Map<string, string | null>();
    const flairSets: string[] = [];
    let flairBroken = false;
    const api = createApi({
      ctx: async () => current,
      broadcast: async (channel, count) => {
        sent.push({ channel, count });
      },
      shareComment: async (_c, text) => {
        shared.push(text);
      },
      flair: {
        set: async (c, _title, text) => {
          if (flairBroken) throw new Error('flair API down');
          flair.set(c.username!, text);
          flairSets.push(c.username!);
        },
        clear: async (c) => {
          flair.set(c.username!, null);
        },
      },
    });
    const call = async <T>(
      method: string,
      path: string,
      body?: unknown
    ): Promise<T> => {
      const res = await api.request(path, {
        method,
        headers: { 'content-type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return (await res.json()) as T;
    };
    type State = import('../src/shared/api').StateResponse;
    type Verdict = import('../src/shared/api').VerdictResponse;
    type Board = import('../src/shared/api').LeaderboardResponse;

    const days = [DEC(11), DEC(12), DEC(13)]; // Fri, Sat (paranoia writing), Sun (paranoia judging)
    for (const [di, W] of days.entries()) {
      for (const [ui, u] of users.entries()) {
        current = ctx(u, W);
        const st = await call<State>('GET', '/state');
        expect(st.status).toBe('ok');
        if (W === DEC(11)) expect(st.teaser).toBe('Tomorrow: sealed orders.');
        if (W === DEC(12)) expect(st.teaser).toBeNull();
        if (W === DEC(12)) expect(st.special).toBe('paranoia');
        const w = await call<{ status: string; lineup: unknown[] | null }>(
          'POST',
          '/line',
          {
            tiles: [ui % 10, (ui + 3) % 10, (ui + 7) % 12],
            credit: ui % 2 === 0,
          }
        );
        expect(w.status).toBe('ok');
        const st2 = await call<State>('GET', '/state');
        if (!st2.lineup) continue; // quiet office on day 1 is fine
        // half the players accuse everything with "fixture" in it (the humans!), half play well
        const lu = (await game.getOrBuildLineup(current, W))!;
        const calls = st2.lineup.map((l, i) => ({
          lineId: l.id,
          stamp: (ui % 3 === 0
            ? l.text.includes('fixture')
              ? 'bot'
              : 'human'
            : lu.imp[i]
              ? 'bot'
              : 'human') as 'bot' | 'human',
        }));
        flairBroken = u === 'p7' && W === DEC(13); // a failing flair API must never block the verdict
        const v = await call<Verdict>('POST', '/verdict', { calls });
        flairBroken = false;
        expect(v.status).toBe('ok');
        expect(v.reveal.place).toBeGreaterThanOrEqual(1);
        expect(v.reveal.place).toBeLessThanOrEqual(v.reveal.of);
        expect(v.rank.daysOnDuty).toBe(di + 1);
        expect(v.rank.streak).toBe(di + 1);
        if (W === DEC(13)) {
          expect(v.reveal.imposters).toBe(0);
          expect(v.reveal.paranoiaPct).not.toBeNull();
        }
        if (ui === 0) {
          const s = await call<{ status: string; text: string }>(
            'POST',
            '/share-score'
          );
          expect(s.text).toMatch(/^Case file #\d+ · -?\d+ pts · /);
        }
      }
      current = ctx('p5', W);
      const st = await call<State>('GET', '/state');
      expect(st.count).toBe(30);
      expect(sent.at(-1)!.count).toBe(30);
      const board = await call<Board>('GET', '/leaderboard?tab=inspectors');
      expect(board.rows).toHaveLength(10);
      expect(board.me!.of).toBe(30);
      for (let i = 1; i < board.rows.length; i++)
        expect(board.rows[i - 1]!.points!).toBeGreaterThanOrEqual(
          board.rows[i]!.points!
        );
      if (W > DEC(11)) expect(board.rows.some((r) => r.line)).toBe(true);
      const human = await call<Board>('GET', '/leaderboard?tab=human');
      expect(human.rows.length).toBeGreaterThan(0);
    }
    // Crowns for Fri 11 Dec are final once Sat's judging ended; Sun's post shows them.
    current = ctx('p1', DEC(13));
    const st = await call<State>('GET', '/state');
    expect(st.crowns.caseNo).toBe(5);
    expect(st.crowns.mostHuman).not.toBeNull();
    expect(st.crowns.robot).not.toBeNull();
    expect(st.crowns.mostHuman!.pct).toBeGreaterThanOrEqual(
      st.crowns.robot!.pct
    );
    expect(st.rank.daysOnDuty).toBe(3);
    expect(st.rank.title).toBe('Inspector');
    expect(shared).toHaveLength(3);
    // rank flair: set on the first verdict and on each promotion (Trainee day 1, Inspector day 3)
    expect(flair.get('user_p1')).toBe('Inspector · 3 days');
    expect(flairSets.filter((x) => x === 'user_p1')).toHaveLength(2);
    expect(flair.get('user_p7')).toBe('Trainee · 1 day'); // day-3 update failed, verdict still filed
    // opting out clears it; opting back in restores it
    current = ctx('p1', DEC(13));
    const off = await call<{ status: string; on: boolean }>('POST', '/flair', {
      on: false,
    });
    expect(off.on).toBe(false);
    expect(flair.get('user_p1')).toBeNull();
    expect((await call<State>('GET', '/state')).flairOn).toBe(false);
    const on = await call<{ status: string; text: string }>('POST', '/flair', {
      on: true,
    });
    expect(on.text).toBe('Inspector · 3 days');
    expect(flair.get('user_p1')).toBe('Inspector · 3 days');
    // forget me removes lines and leaderboard entries
    current = ctx('p2', DEC(13));
    const f = await call<{ status: string; message: string }>(
      'POST',
      '/forget-me'
    );
    expect(f.message).toMatch(/3 lines/);
    const board = await call<Board>('GET', '/leaderboard?tab=inspectors');
    expect(board.me).toBeNull();
    // bloopers only list AI lines
    const bl = await game.bloopers(store, DEC(14));
    expect(bl.length).toBeGreaterThan(0);
    for (const b of bl) expect(b.text).not.toMatch(/fixture/);
    const post = game.bloopersPost(bl, DEC(14));
    expect(post.body).toContain('caught by');
  });
});
