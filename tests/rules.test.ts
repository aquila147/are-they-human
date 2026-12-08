import { describe, expect, it } from 'vitest';
import {
  blendRate,
  caseNumber,
  dayNumber,
  EPOCH_DAY,
  imposterCount,
  imposterStamp,
  judgeCall,
  rankFor,
  regularStamp,
  scoreCalls,
  smoothedRating,
  specialFor,
  weekday,
} from '../src/shared/rules';

const day = (y: number, m: number, d: number) => dayNumber(Date.UTC(y, m - 1, d));

describe('day model', () => {
  it('Mon 7 Dec 2026 is case file #1', () => {
    expect(EPOCH_DAY).toBe(day(2026, 12, 7));
    expect(caseNumber(day(2026, 12, 9))).toBe(3);
    expect(weekday(day(2026, 12, 7))).toBe(1);
    expect(weekday(day(2026, 12, 12))).toBe(6);
  });
  it('specials calendar rotates every Saturday', () => {
    expect(specialFor(day(2026, 12, 12))).toBe('paranoia');
    expect(specialFor(day(2026, 12, 19))).toBe('tiny');
    expect(specialFor(day(2026, 12, 26))).toBe('reverse');
    expect(specialFor(day(2027, 1, 2))).toBe('blackout');
    expect(specialFor(day(2027, 1, 9))).toBe('paranoia');
    for (const d of [7, 8, 9, 10, 11, 13]) expect(specialFor(day(2026, 12, d))).toBe('none');
  });
});

describe('scoring', () => {
  it('awards +3 catch, +1 clear, -2 false accusation, 0 miss', () => {
    expect(judgeCall(true, 'bot', 'none')).toBe('catch');
    expect(judgeCall(false, 'human', 'none')).toBe('clear');
    expect(judgeCall(false, 'bot', 'none')).toBe('falseAccusation');
    expect(judgeCall(true, 'human', 'none')).toBe('miss');
    const r = scoreCalls(
      [
        { isImposter: true, stamp: 'bot' },
        { isImposter: false, stamp: 'human' },
        { isImposter: false, stamp: 'bot' },
        { isImposter: true, stamp: 'human' },
      ],
      'none'
    );
    expect(r.points).toBe(3 + 1 - 2 + 0);
    expect(r.correct).toBe(2);
  });
  it('flips stamps on Reverse Turing days', () => {
    expect(imposterStamp('reverse')).toBe('human');
    expect(regularStamp('reverse')).toBe('bot');
    expect(judgeCall(true, 'human', 'reverse')).toBe('catch');
    expect(judgeCall(false, 'human', 'reverse')).toBe('falseAccusation');
  });
});

describe('imposterCount', () => {
  it('is 1-3 normally, 0 on paranoia, 1-2 on reverse', () => {
    const seen = new Set<number>();
    for (let s = 0; s < 100; s++) {
      const n = imposterCount('none', s);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(3);
      seen.add(n);
      expect(imposterCount('paranoia', s)).toBe(0);
      const r = imposterCount('reverse', s);
      expect(r === 1 || r === 2).toBe(true);
    }
    expect(seen.size).toBe(3);
  });
});

describe('ratings', () => {
  it('blendRate is clears / votes', () => {
    expect(blendRate(0, 0)).toBe(0);
    expect(blendRate(3, 1)).toBe(75);
    expect(blendRate(1, 2)).toBe(33);
  });
  it('smoothing keeps a single vote off the top', () => {
    expect(smoothedRating(1, 0)).toBeLessThan(smoothedRating(9, 1));
  });
});

describe('ranks', () => {
  it('climbs the ladder on days and accuracy', () => {
    expect(rankFor(0, 0, 0).title).toBe('Visitor');
    expect(rankFor(1, 0, 8).title).toBe('Trainee');
    expect(rankFor(3, 4, 8).title).toBe('Inspector');
    expect(rankFor(7, 5, 8).title).toBe('Senior Inspector');
    expect(rankFor(7, 4, 8).title).toBe('Inspector');
    expect(rankFor(14, 6, 8).title).toBe('Chief Inspector');
    expect(rankFor(30, 7, 8).title).toBe('Director of Verification');
  });
});
