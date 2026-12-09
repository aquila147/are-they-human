import './index.css';
import './theme';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { connectRealtime, requestExpandedMode } from '@devvit/web/client';
import type { Crown, RealtimeCount, SplashResponse } from '../shared/api';
import { getJson, isMock } from './lib/api';
import { BotIcon, C, CrownIcon, fmt, plural } from './ui';

const Scene = () => (
  <svg
    aria-hidden="true"
    width="390"
    height="236"
    viewBox="0 0 130 79"
    shapeRendering="crispEdges"
    style={{ position: 'absolute', left: 0, top: 0, display: 'block' }}
  >
    <rect x="0" y="0" width="130" height="79" fill="#182a30" />
    <rect x="0" y="0" width="130" height="2" fill="#13262c" />
    <rect x="10" y="8" width="34" height="26" fill="#0f1b1f" />
    <rect x="11" y="9" width="32" height="24" fill="#1b3540" />
    <rect x="26" y="9" width="1" height="24" fill="#0f1b1f" />
    <rect x="11" y="20" width="32" height="1" fill="#0f1b1f" />
    <rect x="34" y="12" width="4" height="4" fill="#eef3f4" />
    <rect x="35" y="11" width="2" height="1" fill="#eef3f4" />
    <rect x="14" y="13" width="1" height="1" fill="#eef3f4" />
    <rect x="20" y="24" width="1" height="1" fill="#eef3f4" />
    <rect x="30" y="27" width="1" height="1" fill="#eef3f4" />
    <rect x="9" y="34" width="36" height="2" fill="#182a30" />
    <rect x="84" y="6" width="38" height="11" fill="#182a30" />
    <rect x="85" y="7" width="36" height="9" fill="#22383f" />
    <rect x="88" y="10" width="30" height="1" fill="#eef3f4" />
    <rect x="88" y="12" width="22" height="1" fill="#eef3f4" />
    <rect x="102" y="17" width="2" height="4" fill="#182a30" />
    <rect x="0" y="54" width="130" height="25" fill="#22383f" />
    <rect x="0" y="54" width="130" height="2" fill="#2f4a52" />
    <rect x="0" y="76" width="130" height="3" fill="#182a30" />
    <rect x="8" y="60" width="2" height="2" fill="#182a30" />
    <rect x="60" y="66" width="3" height="1" fill="#182a30" />
    <rect x="100" y="62" width="2" height="1" fill="#182a30" />
    <rect x="92" y="34" width="4" height="20" fill="#0c171a" />
    <rect x="86" y="52" width="16" height="3" fill="#0c171a" />
    <rect x="93" y="34" width="14" height="3" fill="#0c171a" />
    <rect x="104" y="30" width="12" height="7" fill="#ff4500" />
    <rect x="104" y="30" width="12" height="1" fill="#ff8b60" />
    <rect x="103" y="37" width="14" height="1" fill="#0c171a" />
    <rect
      x="99"
      y="38"
      width="22"
      height="16"
      fill="#ff4500"
      fillOpacity="0.18"
    />
    <rect
      x="102"
      y="38"
      width="16"
      height="16"
      fill="#ff4500"
      fillOpacity="0.18"
    />
    <rect x="22" y="46" width="22" height="9" fill="#dfe8ea" />
    <rect x="21" y="44" width="22" height="9" fill="#eef3f4" />
    <rect x="21" y="44" width="8" height="2" fill="#dfe8ea" />
    <rect x="20" y="42" width="22" height="9" fill="#eef3f4" />
    <rect x="20" y="42" width="7" height="2" fill="#c9d6d9" />
    <rect x="23" y="46" width="14" height="1" fill="#0c171a" />
    <rect x="23" y="48" width="10" height="1" fill="#0c171a" />
    <rect x="54" y="45" width="8" height="10" fill="#c43500" />
    <rect x="55" y="46" width="6" height="2" fill="#8aa0f0" />
    <rect x="56" y="40" width="4" height="5" fill="#182a30" />
    <rect x="55" y="39" width="6" height="2" fill="#22383f" />
    <rect x="70" y="47" width="7" height="8" fill="#eef3f4" />
    <rect x="77" y="49" width="2" height="4" fill="#eef3f4" />
    <rect x="71" y="48" width="5" height="2" fill="#182a30" />
    <rect x="72" y="43" width="1" height="2" fill="#dfe8ea" />
    <rect x="74" y="41" width="1" height="3" fill="#dfe8ea" />
    <rect x="118" y="40" width="8" height="15" fill="#182a30" />
    <rect x="117" y="36" width="3" height="5" fill="#4f8a4b" />
    <rect x="121" y="32" width="3" height="9" fill="#6aa85f" />
    <rect x="124" y="37" width="3" height="4" fill="#4f8a4b" />
  </svg>
);

const CrownCard = ({
  kind,
  crown,
  live,
}: {
  kind: 'human' | 'robot';
  crown: Crown | null;
  live: boolean;
}) => (
  <div
    className="paper"
    style={{
      padding: '8px 10px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      minWidth: 0,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      {kind === 'human' ? <CrownIcon /> : <BotIcon />}
      <span
        className="mono"
        style={{ fontSize: 9, lineHeight: '10px', color: C.mutedInk }}
      >
        {live && crown
          ? 'Leading so far'
          : kind === 'human'
            ? 'Most Human'
            : 'Robot in Disguise'}
        {crown ? ` · ${kind === 'human' ? crown.pct : 100 - crown.pct}%` : ''}
      </span>
    </div>
    {crown ? (
      <>
        <p
          style={{
            margin: 0,
            fontSize: 13,
            lineHeight: '16px',
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 3,
            WebkitBoxOrient: 'vertical',
          }}
        >
          "{crown.text}"
        </p>
        <p
          style={{
            margin: 0,
            fontSize: 11,
            color: C.mutedInk,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {crown.author}
          {kind === 'robot' ? ' · human' : ''}
        </p>
      </>
    ) : (
      <p
        style={{
          margin: 0,
          fontSize: 13,
          lineHeight: '16px',
          color: C.mutedInk,
        }}
      >
        {kind === 'human'
          ? 'No crown yet. Your line could take it.'
          : 'Nobody has been mistaken for a bot. Yet.'}
      </p>
    )}
  </div>
);

export const Splash = () => {
  const [d, setD] = useState<SplashResponse | null>(null);
  const [count, setCount] = useState(0);
  const [err, setErr] = useState(false);

  useEffect(() => {
    getJson<SplashResponse>('/api/splash')
      .then((s) => {
        setD(s);
        setCount(s.count);
      })
      .catch(() => setErr(true));
  }, []);

  useEffect(() => {
    if (!d || isMock()) return;
    try {
      const conn = connectRealtime<RealtimeCount>({
        channel: d.channel,
        onMessage: (m) => setCount((c) => Math.max(c, m.count)),
      });
      return () => {
        void conn.disconnect();
      };
    } catch {
      return undefined;
    }
  }, [d]);

  const cta = !d
    ? 'Clock in'
    : d.closed
      ? 'Open the archive'
      : d.filed
        ? 'See your verdict'
        : d.wrote
          ? 'Back to judging'
          : 'Clock in';

  return (
    <div
      style={{
        height: '100%',
        maxHeight: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        maxWidth: 560,
        margin: '0 auto',
      }}
    >
      <div
        style={{
          height: 206,
          position: 'relative',
          background: '#182a30',
          flex: 'none',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            width: 390,
            height: 236,
            marginLeft: -195,
          }}
        >
          <Scene />
          <div
            className="mono"
            style={{
              position: 'absolute',
              left: 252,
              top: 22,
              width: 114,
              textAlign: 'center',
              fontSize: 8,
              lineHeight: '8px',
              color: C.paper,
            }}
          >
            Human
            <br />
            Verification
            <br />
            Office
          </div>
        </div>
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 14,
            display: 'flex',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <span
            className="mono"
            style={{
              fontSize: 10,
              background: C.ink,
              color: C.orange,
              padding: '4px 8px',
            }}
          >
            Case file #{d?.caseNo ?? '…'}
          </span>
          <span
            className="mono"
            style={{
              fontSize: 10,
              background: C.ink,
              color: C.paper,
              padding: '4px 8px',
            }}
          >
            {d?.dateLabel ?? '…'}
          </span>
          {d && d.special !== 'none' && d.special !== 'paranoia' && (
            <span
              className="mono"
              style={{
                fontSize: 10,
                background: C.gold,
                color: C.ink,
                padding: '4px 8px',
              }}
            >
              Special Assignment
            </span>
          )}
        </div>
      </div>
      <div
        style={{
          flex: '1 1 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: 16,
          boxSizing: 'border-box',
          minHeight: 0,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <p className="label">Today's prompt</p>
          {d ? (
            <h1
              style={{
                margin: 0,
                fontSize: 21,
                lineHeight: '25px',
                fontWeight: 700,
              }}
            >
              {d.prompt}
            </h1>
          ) : err ? (
            <h1
              style={{
                margin: 0,
                fontSize: 21,
                lineHeight: '25px',
                fontWeight: 700,
              }}
            >
              The office is open. Clock in to play.
            </h1>
          ) : (
            <div className="skel" style={{ height: 50 }} />
          )}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 12,
            padding: '0 4px 4px 0',
          }}
        >
          {d ? (
            <>
              <CrownCard
                kind="human"
                crown={d.crowns.mostHuman}
                live={d.crowns.live}
              />
              <CrownCard
                kind="robot"
                crown={d.crowns.robot}
                live={d.crowns.live}
              />
            </>
          ) : (
            <>
              <div className="skel" style={{ height: 88 }} />
              <div className="skel" style={{ height: 88 }} />
            </>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 14,
            gap: 8,
          }}
        >
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                background: C.orange,
                display: 'inline-block',
              }}
            />
            {fmt(count)} verdicts filed today
          </span>
          {d?.rank && d.rank.daysOnDuty > 0 && (
            <span
              style={{
                color: C.muted,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {d.rank.title} · {plural(d.rank.daysOnDuty, 'day', 'days')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
          style={{
            marginTop: 'auto',
            background: C.orange,
            color: C.ink,
            fontWeight: 700,
            fontSize: 20,
            padding: '12px 0',
            boxShadow: `0 0 0 3px ${C.ink}, 0 5px 0 3px #8f2a06`,
          }}
        >
          {cta}
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
