import { useState } from 'react';
import type { LineView, StateResponse } from '../../shared/api';
import type { Stamp } from '../../shared/rules';
import { C, plural, stampColor, thunk } from '../ui';

const ROT = [-6, 6, 3, -3, 6, -6, -3, 3];

export const ReviewScreen = ({
  state,
  lineup,
  stamps,
  setStamps,
  busy,
  onFile,
  onFlag,
}: {
  state: StateResponse;
  lineup: LineView[];
  stamps: Stamp[];
  setStamps: (s: Stamp[]) => void;
  busy: boolean;
  onFile: () => void;
  /** Flag a line as off-topic (or otherwise reportable). Resolves true on success. */
  onFlag: (id: string) => Promise<boolean>;
}) => {
  const [slam, setSlam] = useState<Record<number, number>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const flag = async (id: string) => {
    if (flagged.has(id)) return;
    if (await onFlag(id)) setFlagged((f) => new Set(f).add(id));
  };
  const bots = stamps.filter((s) => s === 'bot').length;
  const flip = (i: number) => {
    if (busy) return;
    const next = [...stamps];
    next[i] = next[i] === 'bot' ? 'human' : 'bot';
    setStamps(next);
    setSlam((s) => ({ ...s, [i]: (s[i] ?? 0) + 1 }));
    thunk();
  };
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1
          style={{
            margin: 0,
            fontSize: 24,
            lineHeight: '28px',
            fontWeight: 700,
          }}
        >
          Review desk
        </h1>
        <p
          style={{ margin: 0, fontSize: 14, lineHeight: '18px', color: C.soft }}
        >
          Tap a file to flip its stamp. Nothing counts until you file. Something
          off-topic or not OK? Flag it: three flags take a line out of
          everyone's lineup.
        </p>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 14,
          padding: '4px 3px',
        }}
      >
        {lineup.map((l, i) => {
          const s = stamps[i] ?? 'human';
          const isFlagged = flagged.has(l.id);
          return (
            <div key={l.id} style={{ position: 'relative', display: 'flex' }}>
              <button
                type="button"
                onClick={() => flip(i)}
                aria-label={`Case ${i + 1}: ${l.text}. Stamped ${s}. Tap to flip.`}
                style={{
                  position: 'relative',
                  flex: '1 1 auto',
                  height: 128,
                  textAlign: 'left',
                  color: C.ink,
                  background: C.paper,
                  border: 0,
                  padding: 10,
                  boxShadow: `0 0 0 3px ${C.ink}, 3px 3px 0 3px ${C.ink2}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  overflow: 'hidden',
                }}
              >
                <span
                  className="mono"
                  style={{ fontSize: 9, color: C.mutedInk }}
                >
                  Case {state.lineupCaseNo}-0{i + 1}
                </span>
                <span
                  style={{
                    fontSize: 14,
                    lineHeight: '17px',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {l.text}
                </span>
                <span
                  key={slam[i] ?? 0}
                  className={slam[i] ? 'mono tt-reslam' : 'mono'}
                  style={{
                    position: 'absolute',
                    right: 8,
                    bottom: 8,
                    fontSize: 12,
                    color: stampColor(s),
                    padding: '2px 6px',
                    boxShadow: `0 0 0 2px ${stampColor(s)}`,
                    transform: `rotate(${ROT[i % 8]}deg)`,
                    ['--rot' as string]: `${ROT[i % 8]}deg`,
                    background: C.paper,
                  }}
                >
                  {s === 'bot' ? 'Bot' : 'Human'}
                </span>
              </button>
              <button
                type="button"
                className="flag-btn"
                aria-pressed={isFlagged}
                aria-label={
                  isFlagged
                    ? `Case ${i + 1} flagged`
                    : `Flag case ${i + 1} as off-topic`
                }
                disabled={busy || isFlagged}
                onClick={() => void flag(l.id)}
              >
                {isFlagged ? '⚑ Flagged' : '⚐ Off-topic'}
              </button>
            </div>
          );
        })}
      </div>
      <p
        style={{ margin: 0, textAlign: 'center', fontSize: 14, color: C.muted }}
      >
        You stamped{' '}
        <span style={{ color: C.indigoLight }}>
          {plural(bots, 'bot', 'bots')}
        </span>{' '}
        and{' '}
        <span style={{ color: C.orangeLight }}>
          {plural(lineup.length - bots, 'human', 'humans')}
        </span>
      </p>
      <button
        type="button"
        className="btn btn-primary"
        style={{ marginTop: 'auto', fontSize: 20, padding: '13px 0' }}
        disabled={busy}
        onClick={onFile}
      >
        {busy ? 'Filing…' : 'File verdict'}
      </button>
    </>
  );
};
