import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react';
import type { LineView, StateResponse } from '../../shared/api';
import type { Stamp } from '../../shared/rules';
import { C, reducedMotion, StampIcon, stampColor, thunk } from '../ui';

type Phase = 'in' | 'shake' | 'out-left' | 'out-right';
const SWIPE = 90;

export const JudgeScreen = ({
  state,
  lineup,
  stamps,
  setStamps,
  onDone,
}: {
  state: StateResponse;
  lineup: LineView[];
  stamps: Stamp[];
  setStamps: (s: Stamp[]) => void;
  onDone: () => void;
}) => {
  const total = lineup.length;
  const [idx, setIdx] = useState(Math.min(stamps.length, total));
  const [stamp, setStamp] = useState<Stamp | null>(null);
  const [phase, setPhase] = useState<Phase>('in');
  const [drag, setDrag] = useState<{ x: number; active: boolean }>({
    x: 0,
    active: false,
  });
  const startX = useRef<number | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    []
  );
  const later = (fn: () => void, ms: number) =>
    timers.current.push(window.setTimeout(fn, ms));

  const done = idx >= total;
  const busy = !!stamp || done;

  const press = (kind: Stamp) => {
    if (stamp || idx >= total) return;
    const base = stamps.slice(0, idx);
    setStamp(kind);
    setPhase('shake');
    thunk();
    const fast = reducedMotion();
    later(
      () => setPhase(kind === 'bot' ? 'out-left' : 'out-right'),
      fast ? 250 : 760
    );
    later(
      () => {
        const next = [...base, kind];
        setStamps(next);
        setIdx(idx + 1);
        setStamp(null);
        setPhase('in');
        setDrag({ x: 0, active: false });
      },
      fast ? 400 : 1150
    );
  };

  // keyboard: ← bot, → human
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') press('bot');
      if (e.key === 'ArrowRight') press('human');
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (busy) return;
    if ((e.target as HTMLElement).closest('button')) return;
    startX.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: 0, active: true });
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (startX.current === null) return;
    setDrag({ x: e.clientX - startX.current, active: true });
  };
  const onUp = () => {
    if (startX.current === null) return;
    startX.current = null;
    if (drag.x <= -SWIPE) press('bot');
    else if (drag.x >= SWIPE) press('human');
    else setDrag({ x: 0, active: false });
  };

  const line = lineup[Math.min(idx, total - 1)]!;
  const n = Math.min(idx + 1, total);
  const color = stamp ? stampColor(stamp) : C.orange3;
  const hint =
    drag.active && Math.abs(drag.x) > 30
      ? drag.x < 0
        ? 'bot'
        : 'human'
      : null;

  return (
    <>
      <div
        aria-label={`Progress: ${stamps.length} of ${total} stamped`}
        role="img"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`,
          gap: 6,
        }}
      >
        {lineup.map((l, i) => (
          <span
            key={l.id}
            style={{
              height: 12,
              background:
                i < stamps.length && i < idx
                  ? stampColor(stamps[i]!)
                  : i === idx
                    ? C.text
                    : C.panel,
              boxShadow: `0 0 0 2px ${C.ink2}`,
            }}
          />
        ))}
      </div>

      <div
        style={{
          flex: '1 1 auto',
          minHeight: 400,
          position: 'relative',
          background: C.panel2,
          boxShadow: `0 0 0 3px ${C.panel}, inset 0 4px 0 ${C.panel3}`,
          overflow: 'hidden',
          touchAction: 'pan-y',
        }}
      >
        {idx < total - 1 && (
          <>
            <div
              aria-hidden="true"
              style={{
                ...behind,
                left: 'calc(50% - 123px)',
                top: 38,
                background: '#c9d6d9',
                transform: 'rotate(4deg)',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                ...behind,
                left: 'calc(50% - 135px)',
                top: 34,
                background: '#dfe8ea',
                transform: 'rotate(-3deg)',
              }}
            />
          </>
        )}
        {!done && (
          <div
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{
              position: 'absolute',
              left: 'calc(50% - 145px)',
              top: 34,
              width: 288,
              height: 'calc(100% - 60px)',
              maxHeight: 410,
              transform: drag.x
                ? `translateX(${drag.x}px) rotate(${drag.x / 24}deg)`
                : undefined,
              transition: drag.active ? 'none' : 'transform 180ms ease-out',
              cursor: busy ? 'default' : 'grab',
              userSelect: 'none',
            }}
          >
            <div
              key={idx}
              className={`tt-card tt-${phase}`}
              style={{ position: 'absolute', inset: 0 }}
            >
              <div
                className="mono"
                style={{
                  position: 'absolute',
                  left: 14,
                  top: -16,
                  width: 104,
                  height: 22,
                  background: C.paper,
                  boxShadow: `0 0 0 3px ${C.ink}`,
                  fontSize: 10,
                  color: C.ink,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                Case {state.lineupCaseNo}-0{n}
              </div>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: C.paper,
                  boxShadow: `0 0 0 3px ${C.ink}, 6px 6px 0 3px ${C.panel}`,
                  color: C.ink,
                  padding: '26px 22px 14px',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="36"
                  viewBox="0 0 6 12"
                  shapeRendering="crispEdges"
                  style={{ position: 'absolute', right: 22, top: -10 }}
                >
                  <rect x="0" y="0" width="6" height="1" fill="#9aaeb4" />
                  <rect x="0" y="0" width="1" height="11" fill="#9aaeb4" />
                  <rect x="5" y="0" width="1" height="9" fill="#9aaeb4" />
                  <rect x="2" y="2" width="1" height="9" fill="#9aaeb4" />
                  <rect x="0" y="11" width="3" height="1" fill="#9aaeb4" />
                </svg>
                <p
                  className="mono"
                  style={{ margin: 0, fontSize: 10, color: C.mutedInk }}
                >
                  Re: {state.lineupAbout}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 28,
                    lineHeight: '34px',
                    fontWeight: 600,
                    overflowWrap: 'anywhere',
                  }}
                >
                  "{line.text}"
                </p>
                <div
                  style={{
                    marginTop: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <span style={{ height: 2, background: '#c9d6d9' }} />
                  <span
                    style={{ height: 2, background: '#c9d6d9', width: '70%' }}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13,
                        color: C.mutedInk,
                        lineHeight: '44px',
                      }}
                    >
                      Author: Inspector #???
                    </p>
                  </div>
                </div>
                {hint && !stamp && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '52%',
                      transform: 'translate(-50%,-50%) rotate(-12deg)',
                      opacity: Math.min(1, (Math.abs(drag.x) - 30) / 60) * 0.6,
                      color: stampColor(hint),
                      boxShadow: `0 0 0 4px ${stampColor(hint)}`,
                      padding: '8px 16px',
                    }}
                  >
                    <span
                      className="mono"
                      style={{ fontSize: 30, lineHeight: '34px' }}
                    >
                      {hint === 'bot' ? 'Bot' : 'Human'}
                    </span>
                  </div>
                )}
                {stamp && (
                  <>
                    <div
                      aria-hidden="true"
                      className="tt-ink"
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '52%',
                        width: 0,
                        height: 0,
                      }}
                    >
                      {[
                        [-96, -46, 8],
                        [88, -38, 6],
                        [-84, 40, 6],
                        [92, 34, 8],
                        [4, -62, 4],
                      ].map(([x, y, s]) => (
                        <span
                          key={`${x}`}
                          style={{
                            position: 'absolute',
                            left: x,
                            top: y,
                            width: s,
                            height: s,
                            background: color,
                          }}
                        />
                      ))}
                    </div>
                    <div
                      role="status"
                      className="tt-stamp"
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '52%',
                        padding: '8px 16px',
                        color,
                        boxShadow: `0 0 0 4px ${color}, inset 0 0 0 3px ${C.paper}, inset 0 0 0 6px ${color}`,
                        background: 'rgba(238,243,244,0.82)',
                        textAlign: 'center',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span
                        className="mono"
                        style={{
                          display: 'block',
                          fontSize: 30,
                          lineHeight: '34px',
                        }}
                      >
                        {stamp === 'bot' ? 'Bot' : 'Human'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        {done && (
          <div
            className="tt-card tt-in"
            style={{
              position: 'absolute',
              left: 'calc(50% - 145px)',
              top: 120,
              width: 288,
              boxSizing: 'border-box',
              background: C.paper,
              color: C.ink,
              padding: 22,
              boxShadow: `0 0 0 3px ${C.ink}, 6px 6px 0 3px ${C.panel}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              textAlign: 'center',
            }}
          >
            <p
              className="mono"
              style={{ margin: 0, fontSize: 12, color: C.mutedInk }}
            >
              All {total} files stamped
            </p>
            <p
              style={{
                margin: 0,
                fontSize: 22,
                lineHeight: '26px',
                fontWeight: 700,
              }}
            >
              Check your calls before you file.
            </p>
            <button type="button" className="btn btn-primary" onClick={onDone}>
              To the review desk
            </button>
            <button
              type="button"
              onClick={() => {
                setStamps([]);
                setIdx(0);
              }}
              style={{
                fontSize: 15,
                color: C.mutedInk,
                background: 'transparent',
                border: 0,
                padding: '8px 0',
                textDecoration: 'underline',
                minHeight: 44,
              }}
            >
              Restamp the whole stack
            </button>
          </div>
        )}
        <div
          aria-hidden="true"
          className="mono"
          style={{
            position: 'absolute',
            left: 8,
            top: '50%',
            fontSize: 10,
            color: C.text,
            writingMode: 'vertical-rl',
            transform: 'translateY(-50%) rotate(180deg)',
          }}
        >
          ◀ Bot
        </div>
        <div
          aria-hidden="true"
          className="mono"
          style={{
            position: 'absolute',
            right: 8,
            top: '50%',
            fontSize: 10,
            color: C.text,
            writingMode: 'vertical-rl',
            transform: 'translateY(-50%)',
          }}
        >
          Human ▶
        </div>
      </div>

      <p
        style={{ margin: 0, textAlign: 'center', fontSize: 14, color: C.muted }}
      >
        Swipe the file, or stamp it below
      </p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 14,
        }}
      >
        <button
          type="button"
          className="btn btn-stamp btn-bot"
          disabled={busy}
          onClick={() => press('bot')}
        >
          <StampIcon />
          <span>Bot</span>
        </button>
        <button
          type="button"
          className="btn btn-stamp btn-human"
          disabled={busy}
          onClick={() => press('human')}
        >
          <StampIcon />
          <span>Human</span>
        </button>
      </div>
      <p
        style={{
          margin: 0,
          textAlign: 'center',
          fontSize: 13,
          color: C.muted2,
        }}
      >
        {state.lineupSpecial === 'reverse'
          ? 'Reverse Turing: yesterday everyone wrote like a bot. Find the real humans hiding in the stack.'
          : 'The Office never says how many bots are in a lineup.'}
      </p>
    </>
  );
};

const behind = {
  position: 'absolute' as const,
  width: 270,
  height: 'calc(100% - 80px)',
  maxHeight: 390,
  boxShadow: `0 0 0 3px ${C.ink}`,
};
