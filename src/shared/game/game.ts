// All game logic, written against the small Store interface so it runs on Devvit Redis
// in production and on the in-memory fake in tests.
import type {
  BoardRow,
  Crown,
  LeaderboardResponse,
  LineView,
  MyLineVerdict,
  RankInfo,
  RevealLine,
  RevealPayload,
  SplashResponse,
  StateResponse,
} from '../api';
import {
  contentFor,
  contentIndex,
  CONTENT,
  isGlue,
  lineText,
} from '../content';
import {
  blendRate,
  caseNumber,
  dayNumber,
  hashString,
  imposterCount,
  imposterStamp,
  judgeCall,
  LINEUP_SIZE,
  maxTiles,
  MIN_TILES,
  nextRank,
  POINTS,
  rankFor,
  RANKS,
  seededShuffle,
  smoothedRating,
  SPECIAL_INFO,
  specialFor,
  weekday,
  type CallOutcome,
  type Special,
  type Stamp,
} from '../rules';
import type { Store } from './store';

export const LIVE = 'live';
export const MIN_LINEUP = 4;
export const REPORT_HIDE = 3;
export const MIN_CROWN_VOTES = 3;

/** Which post (and which data namespace) a request is about. */
export type PostInfo = {
  /** 'live' for the real daily game, 'demo_xxx' for a mod-created Special Assignment demo. */
  ns: string;
  /** Writing day W (UTC day number) of the post. */
  day: number;
  /** Forced special for demo posts (applies to writing day and its lineup). */
  forced?: Special | undefined;
  postId?: string | undefined;
};

export type Ctx = {
  store: Store;
  post: PostInfo;
  uid: string | undefined;
  username: string | undefined;
  now: number;
  /** Subreddit the post lives in (for copy like "your badge is now on r/..."). */
  subreddit?: string;
};

export class GameError extends Error {
  constructor(
    message: string,
    public code = 400
  ) {
    super(message);
  }
}

// ---------- keys ----------
const dk = (ns: string, day: number, ...rest: string[]) =>
  [ns, String(day), ...rest].join(':');
export const keys = {
  line: (id: string) => `line:${id}`,
  players: (ns: string, d: number) => dk(ns, d, 'players'),
  votes: (ns: string, d: number) => dk(ns, d, 'votes'),
  rating: (ns: string, d: number) => dk(ns, d, 'rating'),
  lineup: (ns: string, d: number, uid: string) => dk(ns, d, 'lineup', uid),
  verdict: (ns: string, d: number, uid: string) => dk(ns, d, 'verdict', uid),
  verdictLock: (ns: string, d: number, uid: string) =>
    dk(ns, d, 'verdictlock', uid),
  lb: (ns: string, d: number) => dk(ns, d, 'lb'),
  count: (ns: string, d: number) => dk(ns, d, 'count'),
  accusedAny: (ns: string, d: number) => dk(ns, d, 'accusedAny'),
  crowns: (ns: string, d: number) => dk(ns, d, 'crowns'),
  writerSeq: () => 'seq:inspector',
  user: (uid: string) => `user:${uid}`,
  userLines: (uid: string) => `user:${uid}:lines`,
  userBoards: (uid: string) => `user:${uid}:boards`,
  duty: (uid: string, d: number) => `duty:${uid}:${d}`,
  lbAll: () => 'lb:all',
  post: (d: number) => `post:${d}`,
  postDay: (postId: string) => `postday:${postId}`,
  pinned: (postId: string) => `pinned:${postId}`,
  report: (lineId: string, uid: string) => `report:${lineId}:${uid}`,
};

export const playerLineId = (ns: string, d: number, uid: string) =>
  dk(ns, d, 'p', uid);
const staticLineId = (
  ns: string,
  d: number,
  kind: 'ai' | 'seed',
  cday: number,
  i: number
) => dk(ns, d, kind, String(cday), String(i));

export const specialOf = (post: PostInfo, day: number): Special =>
  post.forced ?? specialFor(day);

export const channelFor = (post: PostInfo) =>
  `count_${post.ns.replace(/[^a-zA-Z0-9]/g, '')}_${post.day}`;

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export const dateLabel = (day: number) => {
  const d = new Date(day * 86_400_000);
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};

// ---------- lines ----------
type LineHash = {
  id: string;
  kind: 'player' | 'ai' | 'seed';
  tiles: string[];
  uid: string;
  username: string;
  credit: boolean;
  badge: string;
  clears: number;
  accusations: number;
  reports: number;
};

const readLine = async (
  store: Store,
  id: string
): Promise<LineHash | undefined> => {
  const h = await store.hGetAll(keys.line(id));
  if (!h || !h.kind) return undefined;
  const kind = h.kind === 'ai' || h.kind === 'seed' ? h.kind : 'player';
  return {
    id,
    kind,
    tiles: JSON.parse(h.tiles ?? '[]') as string[],
    uid: h.uid ?? '',
    username: h.username ?? '',
    credit: h.credit === '1',
    badge: h.badge ?? '',
    clears: Number(h.clears ?? 0),
    accusations: Number(h.accusations ?? 0),
    reports: Number(h.reports ?? 0),
  };
};

const ensureStaticLine = async (
  store: Store,
  id: string,
  kind: 'ai' | 'seed',
  tiles: string[]
) => {
  const existing = await store.hGet(keys.line(id), 'kind');
  if (!existing)
    await store.hSet(keys.line(id), { kind, tiles: JSON.stringify(tiles) });
};

export const authorLabel = (l: LineHash): string => {
  if (l.kind === 'seed') return 'Office archive';
  if (l.kind === 'ai') return 'AI model';
  if (l.credit && l.username) return `u/${l.username}`;
  return `Inspector #${l.badge || '?'}`;
};

const badgeFor = async (store: Store, uid: string): Promise<string> => {
  const b = await store.hGet(keys.user(uid), 'badge');
  if (b) return b;
  const n = await store.incrBy(keys.writerSeq(), 1);
  const badge = String(n);
  await store.hSet(keys.user(uid), { badge });
  return badge;
};

// ---------- users / ranks ----------
type UserStats = {
  daysOnDuty: number;
  lastDutyDay: number;
  streak: number;
  correct: number;
  total: number;
  credit: boolean;
  badge: string;
  /** Player turned "Show my rank as flair" off. */
  flairOff: boolean;
};

const readUser = async (
  store: Store,
  uid: string | undefined
): Promise<UserStats> => {
  const h = uid ? await store.hGetAll(keys.user(uid)) : {};
  return {
    daysOnDuty: Number(h.daysOnDuty ?? 0),
    lastDutyDay: Number(h.lastDutyDay ?? -1),
    streak: Number(h.streak ?? 0),
    correct: Number(h.correct ?? 0),
    total: Number(h.total ?? 0),
    credit: h.credit === '1',
    badge: h.badge ?? '',
    flairOff: h.flairOff === '1',
  };
};

export const rankInfo = (u: UserStats, today: number): RankInfo => {
  const r = rankFor(u.daysOnDuty, u.correct, u.total);
  const next = r.title === 'Visitor' ? RANKS[0] : nextRank(r);
  // A streak is only "current" if you were on duty today or yesterday.
  const streak = u.lastDutyDay >= today - 1 ? u.streak : 0;
  return {
    title: r.title,
    daysOnDuty: u.daysOnDuty,
    streak,
    accuracy: u.total === 0 ? 0 : Math.round((u.correct / u.total) * 100),
    nextTitle: next?.title ?? null,
  };
};

// ---------- lineups ----------
type StoredLineup = { ids: string[]; imp: boolean[]; special: Special };

const lineupDayOf = (W: number) => W - 1;

/** Seed lines for a reverse day: this day's seeds first, then other days' short-enough seeds. */
const reverseSeedPool = (D: number, maxLen: number) => {
  const cday = contentIndex(D);
  const pool: { cday: number; i: number; tiles: string[] }[] = [];
  const order = [
    cday,
    ...CONTENT.map((c) => c.index).filter((i) => i !== cday),
  ];
  for (const c of order) {
    CONTENT[c]!.seedLines.forEach((tiles, i) => {
      if (tiles.length <= maxLen) pool.push({ cday: c, i, tiles });
    });
  }
  return pool;
};

export const getOrBuildLineup = async (
  c: Ctx,
  W: number
): Promise<StoredLineup | null> => {
  const { store, post } = c;
  const uid = c.uid;
  if (!uid) return null;
  const key = keys.lineup(post.ns, W, uid);
  const saved = await store.get(key);
  if (saved) return JSON.parse(saved) as StoredLineup;

  const D = lineupDayOf(W);
  const special = specialOf(post, D);
  const seed = hashString(`${uid}:${post.ns}:${W}`);
  const wantImp = imposterCount(special, seed);
  const cd = contentFor(D);
  const maxLen = maxTiles(special);
  const own = playerLineId(post.ns, D, uid);

  // Player lines from D, fewest votes first, never your own, never hidden by reports.
  const players = (
    await store.zRange(keys.players(post.ns, D), 0, -1, { by: 'rank' })
  )
    .map((m) => m.member)
    .filter((id) => id !== own);
  const playerInfo: { id: string; votes: number }[] = [];
  for (const id of players) {
    const l = await readLine(store, id);
    if (!l || l.reports >= REPORT_HIDE) continue;
    playerInfo.push({ id, votes: l.clears + l.accusations });
  }
  const shuffledPlayers = seededShuffle(playerInfo, seed ^ 0x5bd1e995).sort(
    (a, b) => a.votes - b.votes
  );

  type Cand = { id: string; kind: 'ai' | 'seed'; tiles: string[] };
  let impPool: Cand[];
  let fillPool: Cand[];
  if (special === 'reverse') {
    impPool = reverseSeedPool(D, maxLen).map((s) => ({
      id: staticLineId(post.ns, D, 'seed', s.cday, s.i),
      kind: 'seed',
      tiles: s.tiles,
    }));
    fillPool = cd.aiLines
      .map((tiles, i) => ({
        id: staticLineId(post.ns, D, 'ai', cd.index, i),
        kind: 'ai' as const,
        tiles,
      }))
      .filter((x) => x.tiles.length <= maxLen);
  } else {
    impPool = cd.aiLines
      .map((tiles, i) => ({
        id: staticLineId(post.ns, D, 'ai', cd.index, i),
        kind: 'ai' as const,
        tiles,
      }))
      .filter((x) => x.tiles.length <= maxLen);
    fillPool = cd.seedLines
      .map((tiles, i) => ({
        id: staticLineId(post.ns, D, 'seed', cd.index, i),
        kind: 'seed' as const,
        tiles,
      }))
      .filter((x) => x.tiles.length <= maxLen);
  }
  const nImp = Math.min(wantImp, impPool.length);
  const imposters = seededShuffle(impPool, seed).slice(0, nImp);
  const regNeeded = LINEUP_SIZE - nImp;
  const regulars: string[] = shuffledPlayers
    .slice(0, regNeeded)
    .map((p) => p.id);
  const fill = seededShuffle(fillPool, seed ^ 0x9e3779b9).slice(
    0,
    regNeeded - regulars.length
  );
  for (const f of [...imposters, ...fill])
    await ensureStaticLine(store, f.id, f.kind, f.tiles);

  const all = [
    ...regulars.map((id) => ({ id, imp: false })),
    ...fill.map((f) => ({ id: f.id, imp: false })),
    ...imposters.map((f) => ({ id: f.id, imp: true })),
  ];
  if (all.length < MIN_LINEUP) return null; // quiet office; not stored so it can fill later
  const mixed = seededShuffle(all, seed ^ 0x2545f491);
  const lineup: StoredLineup = {
    ids: mixed.map((x) => x.id),
    imp: mixed.map((x) => x.imp),
    special,
  };
  await store.set(key, JSON.stringify(lineup));
  return lineup;
};

/** Ids sent to the client are opaque per user so they never reveal a line's kind. */
export const opaqueId = (id: string, uid: string) =>
  hashString(`${id}|${uid}`).toString(36);

const lineupViews = async (
  store: Store,
  lu: StoredLineup,
  uid: string
): Promise<LineView[]> => {
  const out: LineView[] = [];
  for (const id of lu.ids) {
    const l = await readLine(store, id);
    out.push({ id: opaqueId(id, uid), text: l ? lineText(l.tiles) : '…' });
  }
  return out;
};

// ---------- writing ----------
export const writeLine = async (c: Ctx, tileIdx: number[], credit: boolean) => {
  const { store, post } = c;
  const uid = c.uid;
  if (!uid) throw new GameError('Log in to clock in.', 401);
  const W = post.day;
  if (!post.forced && post.ns === LIVE && W < dayNumber(c.now))
    throw new GameError('This case file is closed.');
  const id = playerLineId(post.ns, W, uid);
  if (await store.hGet(keys.line(id), 'kind'))
    throw new GameError('You already filed a line today.');
  const special = specialOf(post, W);
  const bank = contentFor(W).tiles;
  if (!Array.isArray(tileIdx)) throw new GameError('Bad tiles.');
  if (tileIdx.length < MIN_TILES || tileIdx.length > maxTiles(special))
    throw new GameError(`Use ${MIN_TILES} to ${maxTiles(special)} tiles.`);
  const tiles: string[] = [];
  for (const i of tileIdx) {
    if (!Number.isInteger(i) || i < 0 || i >= bank.length)
      throw new GameError('Unknown tile.');
    tiles.push(bank[i]!);
  }
  const badge = await badgeFor(store, uid);
  await store.hSet(keys.line(id), {
    kind: 'player',
    tiles: JSON.stringify(tiles),
    uid,
    username: c.username ?? '',
    credit: credit ? '1' : '0',
    badge,
    clears: '0',
    accusations: '0',
    reports: '0',
  });
  await store.zAdd(keys.players(post.ns, W), { member: id, score: c.now });
  await store.zAdd(keys.votes(post.ns, W), { member: id, score: 0 });
  await store.zAdd(keys.userLines(uid), { member: id, score: W });
  await store.hSet(keys.user(uid), { credit: credit ? '1' : '0' });
  const lu = await getOrBuildLineup(c, W);
  return {
    text: lineText(tiles),
    lineup: lu ? await lineupViews(store, lu, uid) : null,
  };
};

// ---------- crowns ----------
/**
 * Feed-card crowns: the final crowns for W−2; if both are empty, yesterday's lines
 * (being judged today) as "Leading so far". The fallback is never cached.
 */
export const feedCrowns = async (store: Store, ns: string, W: number) => {
  const final = await crownsFor(store, ns, W - 2, true);
  if (final.mostHuman || final.robot)
    return { ...final, day: W - 2, live: false };
  const live = await crownsFor(store, ns, W - 1, false);
  if (live.mostHuman || live.robot) return { ...live, day: W - 1, live: true };
  return { ...final, day: W - 2, live: false };
};

const lineCrown = (l: LineHash): Crown => ({
  text: lineText(l.tiles),
  author: authorLabel(l),
  pct: blendRate(l.clears, l.accusations),
  votes: l.clears + l.accusations,
  isSeed: l.kind === 'seed',
});

export const crownsFor = async (
  store: Store,
  ns: string,
  D: number,
  final: boolean
): Promise<{ mostHuman: Crown | null; robot: Crown | null }> => {
  if (final) {
    const cached = await store.get(keys.crowns(ns, D));
    if (cached)
      return JSON.parse(cached) as {
        mostHuman: Crown | null;
        robot: Crown | null;
      };
  }
  const pick = async (reverse: boolean) => {
    const list = await store.zRange(keys.rating(ns, D), 0, 49, {
      by: 'rank',
      reverse,
    });
    for (const m of list) {
      const l = await readLine(store, m.member);
      if (
        l &&
        l.reports < REPORT_HIDE &&
        l.clears + l.accusations >= MIN_CROWN_VOTES
      )
        return lineCrown(l);
    }
    return null;
  };
  const mostHuman = await pick(true);
  const robot = await pick(false);
  const res = {
    mostHuman,
    robot: robot && mostHuman && robot.text === mostHuman.text ? null : robot,
  };
  if (final) await store.set(keys.crowns(ns, D), JSON.stringify(res));
  return res;
};

// ---------- verdicts ----------
type StoredVerdict = {
  calls: { lineId: string; stamp: Stamp }[];
  outcomes: CallOutcome[];
  points: number;
  correct: number;
  promotedTo: string | null;
  shared: boolean;
};

const placeOf = async (store: Store, key: string, member: string) => {
  const of = await store.zCard(key);
  const r = await store.zRank(key, member);
  return { place: r === undefined ? of : of - r, of };
};

const buildReveal = async (
  c: Ctx,
  W: number,
  v: StoredVerdict,
  lu: StoredLineup
): Promise<RevealPayload> => {
  const { store, post } = c;
  const D = lineupDayOf(W);
  const special = lu.special;
  const lines: RevealLine[] = [];
  const hashes: (LineHash | undefined)[] = [];
  for (let i = 0; i < lu.ids.length; i++) {
    const l = await readLine(store, lu.ids[i]!);
    hashes.push(l);
    const n = l ? l.clears + l.accusations : 0;
    lines.push({
      id: opaqueId(lu.ids[i]!, c.uid ?? ''),
      text: l ? lineText(l.tiles) : '…',
      stamp: v.calls[i]?.stamp ?? 'human',
      isImposter: lu.imp[i] ?? false,
      outcome: v.outcomes[i] ?? 'miss',
      accusedPct: l && n > 0 ? Math.round((l.accusations / n) * 100) : 0,
      author: l ? authorLabel(l) : '',
    });
  }
  const count = (o: CallOutcome) => v.outcomes.filter((x) => x === o).length;
  const { place, of } = await placeOf(store, keys.lb(post.ns, W), c.uid ?? '');
  const missed = lines
    .filter((l) => l.outcome === 'miss')
    .sort((a, b) => a.accusedPct - b.accusedPct)[0];
  const accusedLine = lines
    .filter((l) => l.outcome === 'falseAccusation')
    .sort((a, b) => b.accusedPct - a.accusedPct)[0];
  let isRobotSoFar = false;
  if (accusedLine) {
    const crowns = await crownsFor(store, post.ns, D, false);
    isRobotSoFar = !!crowns.robot && crowns.robot.text === accusedLine.text;
  }
  let paranoiaPct: number | null = null;
  if (special === 'paranoia') {
    const total = Number((await store.get(keys.count(post.ns, W))) ?? 0);
    const accusedAny = Number(
      (await store.get(keys.accusedAny(post.ns, W))) ?? 0
    );
    paranoiaPct = total === 0 ? 0 : Math.round((accusedAny / total) * 100);
  }
  return {
    points: v.points,
    correct: v.correct,
    total: v.outcomes.length,
    catches: count('catch'),
    clears: count('clear'),
    misses: count('miss'),
    falseAccusations: count('falseAccusation'),
    imposters: lu.imp.filter(Boolean).length,
    lines,
    special,
    place,
    of,
    promotedTo: v.promotedTo,
    fooled: missed
      ? { text: missed.text, clearedPct: 100 - missed.accusedPct }
      : null,
    accused: accusedLine
      ? {
          text: accusedLine.text,
          author: accusedLine.author,
          accusedPct: accusedLine.accusedPct,
          isRobotSoFar,
        }
      : null,
    paranoiaPct,
    shared: v.shared,
  };
};

export const fileVerdict = async (
  c: Ctx,
  calls: { lineId: string; stamp: Stamp }[]
) => {
  const { store, post } = c;
  const uid = c.uid;
  if (!uid) throw new GameError('Log in to clock in.', 401);
  const W = post.day;
  const today = dayNumber(c.now);
  if (!post.forced && post.ns === LIVE && W < today)
    throw new GameError('This case file is closed.');
  const lu = await getOrBuildLineup(c, W);
  if (!lu)
    throw new GameError('The office is quiet today. No lineup to judge.');
  if (!Array.isArray(calls) || calls.length !== lu.ids.length)
    throw new GameError('Stamp every file first.');
  for (let i = 0; i < calls.length; i++) {
    const call = calls[i]!;
    if (call.lineId !== opaqueId(lu.ids[i]!, uid))
      throw new GameError('Those files are not in your lineup.');
    if (call.stamp !== 'human' && call.stamp !== 'bot')
      throw new GameError('Bad stamp.');
  }
  const lock = await store.incrBy(keys.verdictLock(post.ns, W, uid), 1);
  if (lock > 1) throw new GameError('You already filed today’s verdict.', 409);

  const special = lu.special;
  const D = lineupDayOf(W);
  const outcomes = calls.map((call, i) =>
    judgeCall(lu.imp[i]!, call.stamp, special)
  );
  const points = outcomes.reduce((s, o) => s + POINTS[o], 0);
  const correct = outcomes.filter((o) => o === 'catch' || o === 'clear').length;

  // Line counters and ratings. "accusation" = stamped as the imposter stamp.
  for (let i = 0; i < calls.length; i++) {
    const id = lu.ids[i]!;
    const accused = calls[i]!.stamp === imposterStamp(special);
    const field = accused ? 'accusations' : 'clears';
    await store.hIncrBy(keys.line(id), field, 1);
    await store.zIncrBy(keys.votes(post.ns, D), id, 1);
    if (!lu.imp[i]) {
      const l = await readLine(store, id);
      if (l)
        await store.zAdd(keys.rating(post.ns, D), {
          member: id,
          score: smoothedRating(l.clears, l.accusations),
        });
    }
  }

  await store.zAdd(keys.lb(post.ns, W), { member: uid, score: points });
  await store.zAdd(keys.userBoards(uid), {
    member: keys.lb(post.ns, W),
    score: W,
  });
  const count = await store.incrBy(keys.count(post.ns, W), 1);
  if (outcomes.includes('falseAccusation'))
    await store.incrBy(keys.accusedAny(post.ns, W), 1);

  let promotedTo: string | null = null;
  let flairChanged = false;
  if (post.ns === LIVE) {
    const before = await readUser(store, uid);
    const oldRank = rankFor(before.daysOnDuty, before.correct, before.total);
    const newDay = before.lastDutyDay !== W;
    const after: UserStats = {
      ...before,
      daysOnDuty: before.daysOnDuty + (newDay ? 1 : 0),
      streak: newDay
        ? before.lastDutyDay === W - 1
          ? before.streak + 1
          : 1
        : before.streak,
      lastDutyDay: newDay ? W : before.lastDutyDay,
      correct: before.correct + correct,
      total: before.total + outcomes.length,
    };
    const newRank = rankFor(after.daysOnDuty, after.correct, after.total);
    const idx = (t: string) => RANKS.findIndex((r) => r.title === t);
    if (idx(newRank.title) > idx(oldRank.title)) promotedTo = newRank.title;
    // Flair goes up on the first filed verdict and on every promotion.
    flairChanged =
      (before.total === 0 || promotedTo !== null) && !before.flairOff;
    await store.hSet(keys.user(uid), {
      daysOnDuty: String(after.daysOnDuty),
      streak: String(after.streak),
      lastDutyDay: String(after.lastDutyDay),
      correct: String(after.correct),
      total: String(after.total),
      rankTitle: newRank.title,
    });
    await store.set(keys.duty(uid, W), '1');
    await store.zIncrBy(keys.lbAll(), uid, points);
  }

  const v: StoredVerdict = {
    calls: calls.map((x, i) => ({ lineId: lu.ids[i]!, stamp: x.stamp })),
    outcomes,
    points,
    correct,
    promotedTo,
    shared: false,
  };
  await store.set(keys.verdict(post.ns, W, uid), JSON.stringify(v));
  const reveal = await buildReveal(c, W, v, lu);
  const user = await readUser(store, uid);
  return {
    reveal,
    rank: rankInfo(user, today),
    count,
    allTime: (await store.zScore(keys.lbAll(), uid)) ?? 0,
    yesterdayLine: await myLineVerdict(c, D),
    flairChanged,
  };
};

/** Friday's reveal names tomorrow's Special Assignment (Sealed Orders stays vague on purpose). */
export const fridayTeaser = (s: Special): string | null =>
  s === 'paranoia'
    ? 'Tomorrow: sealed orders.'
    : s === 'tiny'
      ? 'Tomorrow: Telegram. Four tiles, no more.'
      : s === 'reverse'
        ? 'Tomorrow: Reverse Turing. You are the bot.'
        : s === 'blackout'
          ? 'Tomorrow: Blackout. Half the tiles go dark.'
          : null;

// ---------- rank flair ----------
/** The flair a player should wear now, or null (opted out, or no rank yet). */
export const flairFor = async (
  c: Ctx
): Promise<{ title: string; days: number } | null> => {
  if (!c.uid) return null;
  const u = await readUser(c.store, c.uid);
  if (u.flairOff) return null;
  const r = rankFor(u.daysOnDuty, u.correct, u.total);
  if (r.title === 'Visitor') return null;
  return { title: r.title, days: u.daysOnDuty };
};

export const flairText = (title: string, days: number) =>
  `${title} · ${days} ${days === 1 ? 'day' : 'days'}`;

export const setFlairPref = async (c: Ctx, on: boolean) => {
  if (!c.uid) throw new GameError('Log in to change your flair.', 401);
  await c.store.hSet(keys.user(c.uid), { flairOff: on ? '0' : '1' });
};

const readVerdict = async (
  c: Ctx,
  W: number
): Promise<StoredVerdict | null> => {
  if (!c.uid) return null;
  const raw = await c.store.get(keys.verdict(c.post.ns, W, c.uid));
  return raw ? (JSON.parse(raw) as StoredVerdict) : null;
};

export const myLineVerdict = async (
  c: Ctx,
  D: number
): Promise<MyLineVerdict | null> => {
  if (!c.uid) return null;
  const l = await readLine(c.store, playerLineId(c.post.ns, D, c.uid));
  if (!l) return null;
  const special = specialOf(c.post, D);
  return {
    text: lineText(l.tiles),
    judged: l.clears + l.accusations,
    pct: blendRate(l.clears, l.accusations),
    label: special === 'reverse' ? 'Certified bot' : 'Verified human',
    special,
  };
};

// ---------- state ----------
const blackoutMask = (n: number, uid: string, W: number): number[] =>
  seededShuffle(
    Array.from({ length: n }, (_, i) => i),
    hashString(`blackout:${uid}:${W}`)
  )
    .slice(0, Math.floor(n / 2))
    .sort((a, b) => a - b);

export const getState = async (c: Ctx): Promise<StateResponse> => {
  const { store, post } = c;
  const W = post.day;
  const today = dayNumber(c.now);
  const demo = post.ns !== LIVE;
  const special = specialOf(post, W);
  const D = lineupDayOf(W);
  const lineupSpecial = specialOf(post, D);
  const cd = contentFor(W);
  const uid = c.uid;
  const user = await readUser(store, uid);
  const closed = !demo && W < today;
  const todayPostId = closed
    ? ((await store.get(keys.post(today))) ?? null)
    : null;

  let myLine: StateResponse['myLine'] = null;
  let lineup: LineView[] | null = null;
  let reveal: RevealPayload | null = null;
  if (uid) {
    const l = await readLine(store, playerLineId(post.ns, W, uid));
    if (l) myLine = { text: lineText(l.tiles), credit: l.credit };
    const v = await readVerdict(c, W);
    const lu = myLine || v ? await getOrBuildLineup(c, W) : null;
    if (v && lu) reveal = await buildReveal(c, W, v, lu);
    else if (lu) lineup = await lineupViews(store, lu, uid);
  }
  const count = Number((await store.get(keys.count(post.ns, W))) ?? 0);
  const crowns = await feedCrowns(store, post.ns, W);
  const lbPoints = uid
    ? await store.zScore(keys.lb(post.ns, W), uid)
    : undefined;
  return {
    status: 'ok',
    loggedIn: !!uid,
    username: c.username ?? null,
    demo,
    day: W,
    caseNo: caseNumber(W),
    dateLabel: dateLabel(W),
    closed,
    todayPostId,
    prompt: cd.prompt,
    about: cd.about,
    tiles: cd.tiles,
    glue: cd.tiles.map(isGlue),
    blackout:
      special === 'blackout'
        ? blackoutMask(cd.tiles.length, uid ?? 'anon', W).filter(
            (i) => !isGlue(cd.tiles[i]!)
          ) // connectors stay face-up
        : [],
    maxTiles: maxTiles(special),
    minTiles: MIN_TILES,
    special,
    specialName: SPECIAL_INFO[special].name,
    specialBrief: SPECIAL_INFO[special].brief,
    lineupSpecial,
    lineupAbout: contentFor(D).about,
    lineupCaseNo: caseNumber(D),
    teaser: !demo && weekday(W) === 5 ? fridayTeaser(specialFor(W + 1)) : null,
    myLine,
    creditDefault: user.credit,
    flairOn: !user.flairOff,
    subreddit: c.subreddit ?? null,
    lineup,
    reveal,
    yesterdayLine: await myLineVerdict(c, D),
    rank: rankInfo(user, today),
    allTime: uid ? ((await store.zScore(keys.lbAll(), uid)) ?? 0) : 0,
    todayPoints: lbPoints ?? null,
    count,
    crowns: {
      mostHuman: crowns.mostHuman,
      robot: crowns.robot,
      caseNo: caseNumber(crowns.day),
      live: crowns.live,
    },
    channel: channelFor(post),
  };
};

export const getSplash = async (c: Ctx): Promise<SplashResponse> => {
  const { store, post } = c;
  const W = post.day;
  const today = dayNumber(c.now);
  const special = specialOf(post, W);
  const user = c.uid ? await readUser(store, c.uid) : null;
  const crowns = await feedCrowns(store, post.ns, W);
  return {
    status: 'ok',
    caseNo: caseNumber(W),
    dateLabel: dateLabel(W),
    prompt: contentFor(W).prompt,
    special,
    specialName: SPECIAL_INFO[special].name,
    crowns: {
      mostHuman: crowns.mostHuman,
      robot: crowns.robot,
      caseNo: caseNumber(crowns.day),
      live: crowns.live,
    },
    count: Number((await store.get(keys.count(post.ns, W))) ?? 0),
    rank: user ? rankInfo(user, today) : null,
    wrote: c.uid
      ? !!(await store.hGet(keys.line(playerLineId(post.ns, W, c.uid)), 'kind'))
      : false,
    filed: c.uid ? !!(await readVerdict(c, W)) : false,
    closed: post.ns === LIVE && W < today,
    channel: channelFor(post),
  };
};

// ---------- leaderboards ----------
const nameFor = async (store: Store, uid: string): Promise<string> => {
  const h = await store.hGetAll(keys.user(uid));
  const line = await store.zRange(keys.userLines(uid), -1, -1, { by: 'rank' });
  let username = '';
  if (line[0])
    username = (await store.hGet(keys.line(line[0].member), 'username')) ?? '';
  if (h.credit === '1' && username) return `u/${username}`;
  return `Inspector #${h.badge || '?'}`;
};

export const getLeaderboard = async (
  c: Ctx,
  tab: 'inspectors' | 'human'
): Promise<LeaderboardResponse> => {
  const { store, post } = c;
  const W = post.day;
  const D = lineupDayOf(W);
  const special = specialOf(post, D);
  const label = special === 'reverse' ? 'certified bot' : 'verified human';
  const rows: BoardRow[] = [];
  let me: LeaderboardResponse['me'] = null;
  const user = await readUser(store, c.uid);
  if (tab === 'inspectors') {
    const top = await store.zRange(keys.lb(post.ns, W), 0, 9, {
      by: 'rank',
      reverse: true,
    });
    let place = 0;
    for (const m of top) {
      place++;
      const l = await readLine(store, playerLineId(post.ns, D, m.member));
      rows.push({
        place,
        name: await nameFor(store, m.member),
        isMe: m.member === c.uid,
        points: m.score,
        line: l
          ? {
              text: lineText(l.tiles),
              pct: blendRate(l.clears, l.accusations),
              label,
              votes: l.clears + l.accusations,
            }
          : null,
      });
    }
    if (c.uid) {
      const pts = await store.zScore(keys.lb(post.ns, W), c.uid);
      if (pts !== undefined) {
        const { place: p, of } = await placeOf(
          store,
          keys.lb(post.ns, W),
          c.uid
        );
        me = {
          place: p,
          of,
          points: pts,
          title: rankInfo(user, dayNumber(c.now)).title,
        };
      }
    }
  } else {
    const top = await store.zRange(keys.rating(post.ns, D), 0, 30, {
      by: 'rank',
      reverse: true,
    });
    let place = 0;
    for (const m of top) {
      const l = await readLine(store, m.member);
      if (!l || l.reports >= REPORT_HIDE) continue;
      place++;
      rows.push({
        place,
        name: authorLabel(l),
        isMe: l.uid !== '' && l.uid === c.uid,
        points: null,
        line: {
          text: lineText(l.tiles),
          pct: blendRate(l.clears, l.accusations),
          label,
          votes: l.clears + l.accusations,
        },
      });
      if (place >= 10) break;
    }
  }
  const crowns = await crownsFor(store, post.ns, D, false);
  return {
    status: 'ok',
    tab,
    caseNo: caseNumber(W),
    rows,
    me,
    allTime: c.uid ? ((await store.zScore(keys.lbAll(), c.uid)) ?? 0) : 0,
    robot: crowns.robot,
    lineupAbout: contentFor(D).about,
  };
};

// ---------- sharing, reports, forget ----------
export const shareText = async (c: Ctx): Promise<string> => {
  const W = c.post.day;
  const v = await readVerdict(c, W);
  const lu = await getOrBuildLineup(c, W);
  if (!v || !lu) throw new GameError('File your verdict first.');
  const user = await readUser(c.store, c.uid);
  const title = rankInfo(user, dayNumber(c.now)).title;
  const imps = lu.imp.filter(Boolean).length;
  const catches = v.outcomes.filter((o) => o === 'catch').length;
  const accused = v.outcomes.filter((o) => o === 'falseAccusation').length;
  let middle: string;
  if (lu.special === 'paranoia')
    middle =
      accused === 0
        ? 'accused nobody'
        : `accused ${accused} innocent ${accused === 1 ? 'human' : 'humans'}`;
  else if (lu.special === 'reverse')
    middle = `found ${catches}/${imps} real humans`;
  else middle = `caught ${catches}/${imps} ${imps === 1 ? 'bot' : 'bots'}`;
  return `Case file #${caseNumber(W)} · ${v.points} pts · ${middle} · ${title}`;
};

export const markShared = async (c: Ctx) => {
  if (!c.uid) return;
  const key = keys.verdict(c.post.ns, c.post.day, c.uid);
  const raw = await c.store.get(key);
  if (!raw) return;
  const v = JSON.parse(raw) as StoredVerdict;
  v.shared = true;
  await c.store.set(key, JSON.stringify(v));
};

export const reportLine = async (c: Ctx, opaque: string) => {
  if (!c.uid) throw new GameError('Log in to report.', 401);
  const lu = await getOrBuildLineup(c, c.post.day);
  const lineId = lu?.ids.find((id) => opaqueId(id, c.uid!) === opaque);
  if (!lineId) throw new GameError('Unknown line.');
  const n = await c.store.incrBy(keys.report(lineId, c.uid), 1);
  if (n === 1) await c.store.hIncrBy(keys.line(lineId), 'reports', 1);
};

const parseLineId = (id: string) => {
  const [ns, day] = id.split(':');
  return { ns: ns ?? LIVE, day: Number(day) };
};

export const forgetMe = async (c: Ctx) => {
  const { store } = c;
  const uid = c.uid;
  if (!uid) throw new GameError('Log in first.', 401);
  const lines = await store.zRange(keys.userLines(uid), 0, -1, { by: 'rank' });
  for (const { member: id } of lines) {
    const { ns, day } = parseLineId(id);
    await store.del(keys.line(id));
    await store.zRem(keys.players(ns, day), [id]);
    await store.zRem(keys.votes(ns, day), [id]);
    await store.zRem(keys.rating(ns, day), [id]);
  }
  const boards = await store.zRange(keys.userBoards(uid), 0, -1, {
    by: 'rank',
  });
  for (const { member } of boards) await store.zRem(member, [uid]);
  await store.zRem(keys.lbAll(), [uid]);
  await store.del(keys.userLines(uid), keys.userBoards(uid), keys.user(uid));
  return lines.length;
};

// ---------- bloopers ----------
export const bloopers = async (store: Store, endDay: number) => {
  const found: {
    text: string;
    caught: number;
    votes: number;
    caseNo: number;
  }[] = [];
  for (let D = endDay - 7; D < endDay; D++) {
    if (specialFor(D) === 'reverse') continue; // AI lines are not the imposters on Reverse days
    const cd = contentFor(D);
    for (let i = 0; i < cd.aiLines.length; i++) {
      const l = await readLine(store, staticLineId(LIVE, D, 'ai', cd.index, i));
      if (!l) continue;
      const votes = l.clears + l.accusations;
      if (votes < 1) continue;
      found.push({
        text: lineText(l.tiles),
        caught: Math.round((l.accusations / votes) * 100),
        votes,
        caseNo: caseNumber(D),
      });
    }
  }
  return found
    .sort((a, b) => b.caught - a.caught || b.votes - a.votes)
    .slice(0, 5);
};

export const bloopersPost = (
  list: { text: string; caught: number; caseNo: number }[],
  weekEnd: number
) => {
  const title = `Bot Bloopers · week ending ${dateLabel(weekEnd - 1)}`;
  const body = [
    'The five AI lines our inspectors caught most often this week.',
    '',
    ...list.map(
      (b, i) =>
        `${i + 1}. "${b.text}" (case file #${b.caseNo}): caught by ${b.caught}% of inspectors`
    ),
    '',
    '*Every line here was written ahead of time by an AI model from the same tiles players get. No player lines are ever posted.*',
  ].join('\n');
  return { title, body };
};
