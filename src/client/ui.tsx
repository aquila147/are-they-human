import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { RankInfo } from '../shared/api';

export const fmt = (n: number) => n.toLocaleString('en-US');
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const C = {
  ink: '#0c171a',
  ink2: '#081114',
  panel: 'var(--panel)',
  panel2: 'var(--panel-2)',
  panel3: 'var(--panel-3)',
  paper: 'var(--paper)',
  text: 'var(--text)',
  soft: 'var(--soft)',
  muted: 'var(--muted)',
  muted2: 'var(--muted-2)',
  good: 'var(--good)',
  mutedInk: '#4b636a',
  orange: '#ff4500',
  orange3: '#c43500',
  indigo: '#4a63c9',
  indigoLight: 'var(--indigo-light)',
  orangeLight: 'var(--orange-light)',
  gold: '#e5a93a',
};

export const stampColor = (s: 'human' | 'bot') => (s === 'bot' ? C.indigo : C.orange3);

// ---------- preferences (per-viewer convenience only) ----------
const readPref = (k: string): string | null => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writePref = (k: string, v: string) => {
  try {
    window.localStorage.setItem(k, v);
  } catch {
    /* storage unavailable: fine */
  }
};
export const soundPref = {
  get: () => readPref('is-sound') === '1',
  set: (on: boolean) => writePref('is-sound', on ? '1' : '0'),
};
export const seenHowTo = {
  get: () => readPref('is-howto') === '1',
  set: () => writePref('is-howto', '1'),
};

// ---------- stamp thunk (WebAudio, no asset; off by default) ----------
let audio: AudioContext | null = null;
export const thunk = () => {
  if (!soundPref.get()) return;
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.17);
  } catch {
    /* audio blocked */
  }
};

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------- toast ----------
export type ToastFn = (text: string, err?: boolean) => void;
export const useToast = (): [ReactNode, ToastFn] => {
  const [t, setT] = useState<{ text: string; err: boolean; id: number } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback<ToastFn>((text, err = false) => {
    window.clearTimeout(timer.current);
    setT({ text, err, id: Date.now() });
    timer.current = window.setTimeout(() => setT(null), 2600);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const node = t ? (
    <div key={t.id} role="status" className={`toast${t.err ? ' err' : ''}`}>
      {t.text}
    </div>
  ) : null;
  return [node, show];
};

// ---------- small pieces ----------
export const Steps = ({ at }: { at: 1 | 2 | 3 }) => (
  <div className="steps" aria-label={`Step ${at} of 3`}>
    <span className={at === 1 ? 'now' : 'done'}>1 Write{at > 1 ? ' ✓' : ''}</span>
    <span className={at === 2 ? 'now' : at > 2 ? 'done' : ''}>2 Judge{at > 2 ? ' ✓' : ''}</span>
    <span className={at === 3 ? 'now' : ''}>3 Reveal</span>
  </div>
);

export const BadgeIcon = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 7 7" shapeRendering="crispEdges">
    <rect x="1" y="0" width="5" height="5" fill="#ff4500" />
    <rect x="0" y="1" width="7" height="3" fill="#ff4500" />
    <rect x="2" y="5" width="3" height="2" fill="#e5a93a" />
    <rect x="3" y="2" width="1" height="1" fill="#0c171a" />
  </svg>
);

export const StampIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 6 6" shapeRendering="crispEdges">
    <rect x="1" y="0" width="4" height="1" fill="#ffffff" />
    <rect x="2" y="1" width="2" height="3" fill="#ffffff" />
    <rect x="0" y="4" width="6" height="2" fill="#ffffff" />
  </svg>
);

export const CrownIcon = () => (
  <svg aria-hidden="true" width="14" height="12" viewBox="0 0 7 6" shapeRendering="crispEdges" style={{ flex: 'none' }}>
    <rect x="0" y="2" width="7" height="4" fill="#e5a93a" />
    <rect x="0" y="0" width="1" height="2" fill="#e5a93a" />
    <rect x="3" y="0" width="1" height="2" fill="#e5a93a" />
    <rect x="6" y="0" width="1" height="2" fill="#e5a93a" />
  </svg>
);

export const BotIcon = () => (
  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 7 7" shapeRendering="crispEdges" style={{ flex: 'none' }}>
    <rect x="3" y="0" width="1" height="1" fill="#4a63c9" />
    <rect x="1" y="1" width="5" height="4" fill="#4a63c9" />
    <rect x="2" y="2" width="1" height="1" fill="#eef3f4" />
    <rect x="4" y="2" width="1" height="1" fill="#eef3f4" />
    <rect x="2" y="4" width="3" height="1" fill="#0c171a" />
    <rect x="0" y="5" width="7" height="2" fill="#2c3d85" />
  </svg>
);

const HelpIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges">
    <rect x="2" y="0" width="4" height="1" fill="currentColor" />
    <rect x="1" y="1" width="1" height="2" fill="currentColor" />
    <rect x="6" y="1" width="1" height="2" fill="currentColor" />
    <rect x="5" y="3" width="1" height="1" fill="currentColor" />
    <rect x="3" y="4" width="2" height="1" fill="currentColor" />
    <rect x="3" y="5" width="2" height="1" fill="currentColor" />
    <rect x="3" y="7" width="2" height="1" fill="currentColor" />
  </svg>
);
const GearIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges">
    <rect x="3" y="0" width="2" height="8" fill="currentColor" />
    <rect x="0" y="3" width="8" height="2" fill="currentColor" />
    <rect x="1" y="1" width="6" height="6" fill="currentColor" />
    <rect x="3" y="3" width="2" height="2" style={{ fill: 'var(--bg)' }} />
  </svg>
);

export const TopBar = ({
  left,
  right,
  onHelp,
  onSettings,
}: {
  left: ReactNode;
  right?: ReactNode;
  onHelp: () => void;
  onSettings: () => void;
}) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
    <span className="chip">{left}</span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: C.muted, minWidth: 0 }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{right}</span>
      <button type="button" className="icon-btn" aria-label="How to play" onClick={onHelp}>
        <HelpIcon />
      </button>
      <button type="button" className="icon-btn" aria-label="Settings" onClick={onSettings}>
        <GearIcon />
      </button>
    </span>
  </div>
);

export const RankChip = ({ rank }: { rank: RankInfo }) => (
  <span style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
    <BadgeIcon />
    {rank.title} · {plural(rank.daysOnDuty, 'day', 'days')}<span className="hide-narrow"> on duty</span>
  </span>
);

export const Sheet = ({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
};

export const HowTo = ({ onClose }: { onClose: () => void }) => (
  <Sheet onClose={onClose} label="How to play">
    <p className="label" style={{ color: C.orange }}>
      Human Verification Office · orientation
    </p>
    <h2 style={{ margin: 0, fontSize: 24, lineHeight: '28px' }}>How to play</h2>
    {[
      ['1', 'Write', "Build one line from today's tiles that proves you're human. A bot got the same tiles."],
      [
        '2',
        'Judge',
        "Stamp yesterday's 8 case files HUMAN or BOT. Swipe right for human, left for bot. 1–3 are AI imposters (we never say how many).",
      ],
      ['3', 'Reveal', 'Catch a bot +3 · clear a human +1 · accuse a human −2 · miss a bot 0. Climb the ranks daily.'],
    ].map(([n, t, d]) => (
      <div key={n} className="panel" style={{ display: 'flex', gap: 12, padding: '10px 12px', alignItems: 'flex-start' }}>
        <span
          style={{
            flex: 'none',
            width: 28,
            height: 28,
            background: C.orange,
            color: C.ink,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 0 0 2px ${C.ink2}`,
          }}
        >
          {n}
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontWeight: 700, fontSize: 17 }}>{t}</span>
          <span style={{ fontSize: 14, lineHeight: '18px', color: C.soft }}>{d}</span>
        </span>
      </div>
    ))}
    <p style={{ margin: 0, fontSize: 13, lineHeight: '17px', color: C.muted }}>
      Saturdays bring a Special Assignment with a twist. The AI lines were written ahead of time by an AI model from the
      same tiles. Human lines come from players and from people who wrote the office archive. Nothing here is generated
      live, and there is no free text, only tiles.
    </p>
    <button type="button" className="btn btn-primary" onClick={onClose}>
      Got it, clock me in
    </button>
  </Sheet>
);
