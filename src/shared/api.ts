import type { Special, Stamp } from './rules';

export type ErrorResponse = { status: 'error'; message: string };

export type LineView = { id: string; text: string };

export type Crown = {
  text: string;
  author: string;
  /** Verified-human % (or certified-bot % on Reverse days). */
  pct: number;
  votes: number;
  isSeed: boolean;
};

export type RankInfo = {
  title: string;
  daysOnDuty: number;
  streak: number;
  accuracy: number;
  nextTitle: string | null;
};

export type MyLineVerdict = {
  text: string;
  judged: number;
  pct: number;
  label: string;
  special: Special;
};

export type RevealLine = {
  id: string;
  text: string;
  stamp: Stamp;
  isImposter: boolean;
  outcome: 'catch' | 'clear' | 'falseAccusation' | 'miss';
  /** Share of inspectors so far who stamped this line as an imposter. */
  accusedPct: number;
  author: string;
};

export type RevealPayload = {
  points: number;
  correct: number;
  total: number;
  catches: number;
  clears: number;
  misses: number;
  falseAccusations: number;
  imposters: number;
  lines: RevealLine[];
  special: Special;
  place: number;
  of: number;
  promotedTo: string | null;
  fooled: { text: string; clearedPct: number } | null;
  accused: { text: string; author: string; accusedPct: number; isRobotSoFar: boolean } | null;
  /** Paranoia day: share of verdicts so far that accused at least one innocent human. */
  paranoiaPct: number | null;
  shared: boolean;
};

export type StateResponse = {
  status: 'ok';
  loggedIn: boolean;
  username: string | null;
  demo: boolean;
  day: number;
  caseNo: number;
  dateLabel: string;
  /** This post is an old case file; today's lives elsewhere. */
  closed: boolean;
  todayPostId: string | null;
  prompt: string;
  about: string;
  tiles: string[];
  glue: boolean[];
  /** Tile indices that are face-down (Blackout). */
  blackout: number[];
  maxTiles: number;
  minTiles: number;
  special: Special;
  specialName: string;
  specialBrief: string;
  lineupSpecial: Special;
  lineupAbout: string;
  lineupCaseNo: number;
  teaser: string | null;
  myLine: { text: string; credit: boolean } | null;
  creditDefault: boolean;
  /** "Show my rank as flair" (default on). */
  flairOn: boolean;
  subreddit: string | null;
  lineup: LineView[] | null;
  reveal: RevealPayload | null;
  yesterdayLine: MyLineVerdict | null;
  rank: RankInfo;
  allTime: number;
  todayPoints: number | null;
  count: number;
  /** live: crowns are yesterday's "Leading so far" fallback, not final. */
  crowns: { mostHuman: Crown | null; robot: Crown | null; caseNo: number; live: boolean };
  channel: string;
};

export type SplashResponse = {
  status: 'ok';
  caseNo: number;
  dateLabel: string;
  prompt: string;
  special: Special;
  specialName: string;
  /** live: crowns are yesterday's "Leading so far" fallback, not final. */
  crowns: { mostHuman: Crown | null; robot: Crown | null; caseNo: number; live: boolean };
  count: number;
  rank: RankInfo | null;
  wrote: boolean;
  filed: boolean;
  closed: boolean;
  channel: string;
};

export type LineRequest = { tiles: number[]; credit: boolean };
export type LineResponse = { status: 'ok'; text: string; lineup: LineView[] | null };

export type VerdictRequest = { calls: { lineId: string; stamp: Stamp }[] };
export type VerdictResponse = {
  status: 'ok';
  reveal: RevealPayload;
  rank: RankInfo;
  count: number;
  allTime: number;
  yesterdayLine: MyLineVerdict | null;
};

export type FlairRequest = { on: boolean };
export type FlairResponse = { status: 'ok'; on: boolean; text: string | null };

export type BoardRow = {
  place: number;
  name: string;
  isMe: boolean;
  points: number | null;
  line: { text: string; pct: number; label: string; votes: number } | null;
};

export type LeaderboardResponse = {
  status: 'ok';
  tab: 'inspectors' | 'human';
  caseNo: number;
  rows: BoardRow[];
  me: { place: number; of: number; points: number; title: string } | null;
  allTime: number;
  robot: Crown | null;
  lineupAbout: string;
};

export type ShareResponse = { status: 'ok'; text: string };
export type SimpleOk = { status: 'ok'; message: string };

export type RealtimeCount = { count: number };
