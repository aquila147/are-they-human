import { useMemo, useState } from 'react';
import type { StateResponse } from '../../shared/api';
import { C } from '../ui';

const SUBCOPY: Record<string, string> = {
  none: "Build one line that proves you're human. A bot got these same tiles.",
  paranoia:
    "Build one line that proves you're human. A bot got these same tiles.",
  tiny: 'Telegram: four tiles, no more. Still sound human.',
  reverse:
    'Reverse Turing: today you are the bot. Build the most machine-sounding line you can.',
  blackout:
    "Blackout: half the tiles are face-down until you place them. Still prove you're human.",
};

export const WriteScreen = ({
  state,
  busy,
  onFile,
}: {
  state: StateResponse;
  busy: boolean;
  onFile: (tiles: number[], credit: boolean) => void;
}) => {
  const [placed, setPlaced] = useState<number[]>([]);
  const [credit, setCredit] = useState(state.creditDefault);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const facedown = useMemo(() => new Set(state.blackout), [state.blackout]);
  const full = placed.length >= state.maxTiles;
  const special = state.special;
  const glueIdx = useMemo(
    () => state.tiles.map((_, i) => i).filter((i) => state.glue[i]),
    [state.tiles, state.glue]
  );
  const wordIdx = useMemo(
    () => state.tiles.map((_, i) => i).filter((i) => !state.glue[i]),
    [state.tiles, state.glue]
  );
  const [open, setOpen] = useState({ glue: true, words: true });

  const place = (i: number) => {
    if (full) return;
    setPlaced((p) => [...p, i]);
    if (facedown.has(i)) setRevealed((r) => new Set(r).add(i));
  };

  return (
    <>
      <div
        className="panel"
        style={{
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <p
          className="label"
          style={
            special !== 'none' && special !== 'paranoia'
              ? { color: C.orange }
              : undefined
          }
        >
          {special !== 'none' && special !== 'paranoia'
            ? state.specialName
            : "Today's prompt"}
        </p>
        <h1
          style={{
            margin: 0,
            fontSize: 21,
            lineHeight: '25px',
            fontWeight: 700,
          }}
        >
          {state.prompt}
        </h1>
        <p
          style={{ margin: 0, fontSize: 14, lineHeight: '18px', color: C.soft }}
        >
          {SUBCOPY[special]}
        </p>
      </div>

      <div
        className="paper"
        style={{
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span className="label" style={{ color: C.mutedInk }}>
            Your line
          </span>
          <span style={{ fontSize: 13, color: full ? C.orange3 : C.mutedInk }}>
            {placed.length} / {state.maxTiles} tiles
          </span>
        </div>
        <div
          aria-live="polite"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            minHeight: 76,
            alignContent: 'flex-start',
            padding: 8,
            background: '#dfe8ea',
            boxShadow: 'inset 0 0 0 2px #c9d6d9',
            boxSizing: 'border-box',
          }}
        >
          {placed.map((ti, pos) => (
            <button
              key={`${pos}-${ti}`}
              type="button"
              className="placed pop"
              aria-label={`Remove ${state.tiles[ti]}`}
              onClick={() => setPlaced((p) => p.filter((_, j) => j !== pos))}
            >
              {state.tiles[ti]}
            </button>
          ))}
          {placed.length === 0 ? (
            <span
              style={{
                fontSize: 14,
                color: C.mutedInk,
                alignSelf: 'center',
                padding: '0 4px',
              }}
            >
              Tap tiles below to build your line. Tap a placed tile to remove
              it.
            </span>
          ) : (
            !full && <span aria-hidden="true" className="caret" />
          )}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={credit}
        className="toggle"
        style={{ marginTop: -6, marginBottom: -6 }}
        onClick={() => setCredit((c) => !c)}
      >
        <span className="box" aria-hidden="true">
          {credit && (
            <svg
              width="12"
              height="12"
              viewBox="0 0 6 6"
              shapeRendering="crispEdges"
            >
              <rect x="0" y="3" width="1" height="1" fill="#0c171a" />
              <rect x="1" y="4" width="1" height="1" fill="#0c171a" />
              <rect x="2" y="3" width="1" height="1" fill="#0c171a" />
              <rect x="3" y="2" width="1" height="1" fill="#0c171a" />
              <rect x="4" y="1" width="1" height="1" fill="#0c171a" />
              <rect x="5" y="0" width="1" height="1" fill="#0c171a" />
            </svg>
          )}
        </span>
        Credit me by username if my line wins something
      </button>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          flex: '1 1 auto',
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 12,
            color: C.muted2,
            textAlign: 'right',
          }}
        >
          Tap to place · reuse freely
        </p>
        {(
          [
            ['glue', 'Connecting words', glueIdx],
            ['words', "Today's words", wordIdx],
          ] as const
        ).map(([key, label, idx]) => {
          const isOpen = open[key];
          return (
            <section
              key={key}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <button
                type="button"
                className="section-toggle"
                aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}
              >
                <span className="label" style={{ color: 'inherit' }}>
                  {label} · {idx.length}
                </span>
                <span aria-hidden="true">{isOpen ? '▾ Hide' : '▸ Show'}</span>
              </button>
              {isOpen && (
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '7px 5px' }}
                >
                  {idx.map((i) => {
                    const t = state.tiles[i]!;
                    const down = facedown.has(i) && !revealed.has(i);
                    return (
                      <button
                        key={t}
                        type="button"
                        className={`tile${state.glue[i] ? ' glue' : ''}${down ? ' facedown' : ''}`}
                        aria-label={down ? 'Face-down tile' : `Place ${t}`}
                        disabled={full}
                        onClick={() => place(i)}
                      >
                        {down ? '????' : t}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div
        className="sticky-actions"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        <button
          type="button"
          className="btn btn-dark"
          disabled={placed.length === 0 || busy}
          onClick={() => setPlaced([])}
        >
          Clear
        </button>
        <button
          type="button"
          className="btn btn-primary"
          style={{ gridColumn: 'span 2' }}
          disabled={placed.length < state.minTiles || busy}
          onClick={() => onFile(placed, credit)}
        >
          {busy ? 'Filing…' : 'File my line'}
        </button>
      </div>
    </>
  );
};
