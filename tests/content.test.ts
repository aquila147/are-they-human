import { describe, expect, it } from 'vitest';
import {
  CONTENT,
  contentFor,
  contentIndex,
  GLUE,
  isGlue,
  MAX_BANK,
} from '../src/shared/content';
import { SEED_DAYS } from '../src/shared/seed-lines.generated';
import { dayNumber, EPOCH_DAY, specialFor } from '../src/shared/rules';

describe('content integrity', () => {
  it('has 14 days and the index wraps', () => {
    expect(CONTENT).toHaveLength(14);
    expect(contentIndex(EPOCH_DAY)).toBe(0);
    expect(contentIndex(EPOCH_DAY + 14)).toBe(0);
    expect(contentFor(dayNumber(Date.UTC(2026, 11, 8))).index).toBe(1);
  });

  it('prompts match the human seed file exactly', () => {
    expect(SEED_DAYS).toHaveLength(14);
    for (const s of SEED_DAYS) expect(CONTENT[s.day]!.prompt).toBe(s.prompt);
  });

  it('every AI and seed line uses only its own day tiles', () => {
    for (const c of CONTENT) {
      const bank = new Set(c.tiles);
      for (const line of [...c.aiLines, ...c.seedLines]) {
        for (const t of line)
          expect(bank.has(t), `day ${c.index}: "${t}" missing`).toBe(true);
      }
    }
  });

  it('tile banks are unique, always carry every connector, and cap content words', () => {
    for (const c of CONTENT) {
      expect(new Set(c.tiles).size).toBe(c.tiles.length);
      for (const g of GLUE)
        expect(c.tiles, `day ${c.index} missing "${g}"`).toContain(g);
      const content = c.tiles.filter((t) => !isGlue(t));
      const required = new Set(
        [...c.aiLines.flat(), ...c.seedLines.flat()].filter((t) => !isGlue(t))
      ).size;
      expect(content.length).toBeLessThanOrEqual(Math.max(MAX_BANK, required));
      expect(content.length).toBeGreaterThanOrEqual(20);
    }
  });

  it('has 4 AI lines per day, at least 2 short enough for Telegram, all short on Saturdays', () => {
    for (const c of CONTENT) {
      expect(c.aiLines).toHaveLength(4);
      for (const l of c.aiLines) {
        expect(l.length).toBeGreaterThanOrEqual(2);
        expect(l.length).toBeLessThanOrEqual(12);
      }
      expect(
        c.aiLines.filter((l) => l.length <= 4).length
      ).toBeGreaterThanOrEqual(2);
      const day = EPOCH_DAY + c.index;
      if (specialFor(day) !== 'none' || c.index === 5 || c.index === 12) {
        for (const l of c.aiLines) expect(l.length).toBeLessThanOrEqual(4);
      }
    }
  });
});
