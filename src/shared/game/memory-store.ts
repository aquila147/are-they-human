// In-memory Redis fake implementing the Store subset. Used by unit and integration tests.
import type { Store, ZMember } from './store';

export const createMemoryStore = (): Store & {
  dump(): Map<string, unknown>;
} => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();

  const sorted = (key: string): ZMember[] =>
    [...(zsets.get(key) ?? new Map<string, number>()).entries()]
      .map(([member, score]) => ({ member, score }))
      .sort(
        (a, b) =>
          a.score - b.score ||
          (a.member < b.member ? -1 : a.member > b.member ? 1 : 0)
      );

  const z = (key: string): Map<string, number> => {
    let m = zsets.get(key);
    if (!m) {
      m = new Map();
      zsets.set(key, m);
    }
    return m;
  };
  const h = (key: string): Map<string, string> => {
    let m = hashes.get(key);
    if (!m) {
      m = new Map();
      hashes.set(key, m);
    }
    return m;
  };

  return {
    dump: () => new Map<string, unknown>([...strings, ...hashes, ...zsets]),
    get: async (key) => strings.get(key),
    set: async (key, value) => {
      strings.set(key, value);
      return 'OK';
    },
    del: async (...keys) => {
      for (const k of keys) {
        strings.delete(k);
        hashes.delete(k);
        zsets.delete(k);
      }
    },
    incrBy: async (key, value) => {
      const n = Number(strings.get(key) ?? '0') + value;
      strings.set(key, String(n));
      return n;
    },
    hGet: async (key, field) => hashes.get(key)?.get(field),
    hGetAll: async (key) => Object.fromEntries(hashes.get(key) ?? new Map()),
    hSet: async (key, fv) => {
      const m = h(key);
      let added = 0;
      for (const [f, v] of Object.entries(fv)) {
        if (!m.has(f)) added++;
        m.set(f, v);
      }
      return added;
    },
    hIncrBy: async (key, field, value) => {
      const m = h(key);
      const n = Number(m.get(field) ?? '0') + value;
      m.set(field, String(n));
      return n;
    },
    zAdd: async (key, ...members) => {
      const m = z(key);
      let added = 0;
      for (const { member, score } of members) {
        if (!m.has(member)) added++;
        m.set(member, score);
      }
      return added;
    },
    zRange: async (key, start, stop, options) => {
      let list = sorted(key);
      if (options?.reverse) list = list.reverse();
      const s = Number(start);
      let e = Number(stop);
      if (e < 0) e = list.length + e;
      return list.slice(s, e + 1);
    },
    zRank: async (key, member) => {
      const i = sorted(key).findIndex((x) => x.member === member);
      return i < 0 ? undefined : i;
    },
    zScore: async (key, member) => zsets.get(key)?.get(member),
    zCard: async (key) => zsets.get(key)?.size ?? 0,
    zIncrBy: async (key, member, value) => {
      const m = z(key);
      const n = (m.get(member) ?? 0) + value;
      m.set(member, n);
      return n;
    },
    zRem: async (key, members) => {
      const m = zsets.get(key);
      if (!m) return 0;
      let n = 0;
      for (const x of members) if (m.delete(x)) n++;
      return n;
    },
  };
};
