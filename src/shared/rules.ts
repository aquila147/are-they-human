// Pure game rules shared by client and server. No Devvit imports here.

export type Special = 'none' | 'paranoia' | 'tiny' | 'reverse' | 'blackout';
export type Stamp = 'human' | 'bot';

/** UTC day index (days since 1970-01-01). The day boundary is 00:00 UTC. */
export const dayNumber = (ms: number = Date.now()): number => Math.floor(ms / 86_400_000);

/** Monday 2026-12-07 UTC: case file #1. */
export const EPOCH_DAY = dayNumber(Date.UTC(2026, 11, 7));

export const caseNumber = (day: number): number => day - EPOCH_DAY + 1;

/** 0 = Sunday … 6 = Saturday (UTC). */
export const weekday = (day: number): number => (day + 4) % 7;

const SPECIAL_POOL: Special[] = ['paranoia', 'tiny', 'reverse', 'blackout'];

/** Every Saturday (UTC) is a Special Assignment; the twist rotates week by week. */
export const specialFor = (day: number): Special => {
  if (weekday(day) !== 6) return 'none';
  const week = Math.floor((day - EPOCH_DAY) / 7);
  return SPECIAL_POOL[((week % SPECIAL_POOL.length) + SPECIAL_POOL.length) % SPECIAL_POOL.length]!;
};

export const SPECIAL_INFO: Record<Special, { name: string; brief: string }> = {
  none: { name: 'Regular shift', brief: 'Write a line that proves you are human.' },
  paranoia: {
    name: 'Special Assignment: Sealed Orders',
    brief: 'Business as usual. Write a line that proves you are human.',
  },
  tiny: { name: 'Special Assignment: Telegram', brief: 'Four tiles. No more. Still sound human.' },
  reverse: {
    name: 'Special Assignment: Reverse Turing',
    brief: 'Today you are the bot. Write the most machine-sounding line you can.',
  },
  blackout: {
    name: 'Special Assignment: Blackout',
    brief: 'Half the tiles are face-down until you place them.',
  },
};

export const maxTiles = (s: Special): number => (s === 'tiny' ? 4 : 12);
export const MIN_TILES = 2;

/**
 * Which stamp catches the planted lines ("imposters") in a lineup.
 * Normal days: AI lines hide among humans, so BOT catches them.
 * Reverse day: players write like bots, real human lines hide among them, so HUMAN catches them.
 */
export const imposterStamp = (s: Special): Stamp => (s === 'reverse' ? 'human' : 'bot');
export const regularStamp = (s: Special): Stamp => (s === 'reverse' ? 'bot' : 'human');

/** Points for one call. Catch +3, correct clear +1, false accusation −2, miss 0. */
export const POINTS = { catch: 3, clear: 1, falseAccusation: -2, miss: 0 } as const;

export type CallOutcome = keyof typeof POINTS;

export const judgeCall = (isImposter: boolean, stamp: Stamp, special: Special): CallOutcome => {
  const accused = stamp === imposterStamp(special);
  if (isImposter) return accused ? 'catch' : 'miss';
  return accused ? 'falseAccusation' : 'clear';
};

export const scoreCalls = (
  calls: { isImposter: boolean; stamp: Stamp }[],
  special: Special
): { points: number; correct: number; outcomes: CallOutcome[] } => {
  const outcomes = calls.map((c) => judgeCall(c.isImposter, c.stamp, special));
  const points = outcomes.reduce((s, o) => s + POINTS[o], 0);
  const correct = outcomes.filter((o) => o === 'catch' || o === 'clear').length;
  return { points, correct, outcomes };
};

/** How many imposters a lineup of 8 hides. Hidden from the player. */
export const imposterCount = (special: Special, seed: number): number => {
  if (special === 'paranoia') return 0;
  if (special === 'reverse') return 1 + (seed % 2);
  return 1 + (seed % 3);
};

export const LINEUP_SIZE = 8;

/**
 * Blend-in rate: share of judges who did NOT accuse the line.
 * Normal day = "Verified Human %", reverse day = "Certified Bot %".
 */
export const blendRate = (clears: number, accusations: number): number => {
  const n = clears + accusations;
  return n === 0 ? 0 : Math.round((clears / n) * 100);
};

/** Smoothed rating used to rank lines so a single vote can't top the board. */
export const smoothedRating = (clears: number, accusations: number): number =>
  (clears + 2) / (clears + accusations + 4);

export type Rank = { title: string; minDays: number; minAccuracy: number };

export const RANKS: Rank[] = [
  { title: 'Trainee', minDays: 1, minAccuracy: 0 },
  { title: 'Inspector', minDays: 3, minAccuracy: 0 },
  { title: 'Senior Inspector', minDays: 7, minAccuracy: 0.6 },
  { title: 'Chief Inspector', minDays: 14, minAccuracy: 0.7 },
  { title: 'Director of Verification', minDays: 30, minAccuracy: 0.75 },
];

export const rankFor = (daysOnDuty: number, correct: number, total: number): Rank => {
  const acc = total === 0 ? 0 : correct / total;
  let best: Rank = { title: 'Visitor', minDays: 0, minAccuracy: 0 };
  for (const r of RANKS) if (daysOnDuty >= r.minDays && acc >= r.minAccuracy) best = r;
  return best;
};

export const nextRank = (current: Rank): Rank | undefined => {
  const i = RANKS.findIndex((r) => r.title === current.title);
  return RANKS[i + 1];
};

/** Deterministic PRNG so a player's lineup is stable across reloads. */
export const hashString = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const seededShuffle = <T>(items: T[], seed: number): T[] => {
  const a = [...items];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
