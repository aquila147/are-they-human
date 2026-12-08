import { useEffect, useState } from 'react';
import type { LeaderboardResponse } from '../../shared/api';
import { getJson } from '../lib/api';
import { C, fmt } from '../ui';

const placeColor = (p: number) => (p === 1 ? C.gold : p === 2 ? '#c9d6d9' : p === 3 ? '#d98b4e' : C.panel2);

const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 4 4" shapeRendering="crispEdges" style={{ flex: 'none' }}>
    {open ? (
      <>
        <rect x="0" y="0" width="4" height="1" fill="#a3b8bf" />
        <rect x="1" y="1" width="2" height="1" fill="#a3b8bf" />
      </>
    ) : (
      <>
        <rect x="0" y="1" width="1" height="1" fill="#a3b8bf" />
        <rect x="1" y="0" width="1" height="4" fill="#a3b8bf" />
      </>
    )}
  </svg>
);

export const lockLabel = () => {
  const next = new Date();
  next.setUTCHours(24, 0, 0, 0);
  const t = next.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `Locks at ${t}`;
};

export const BoardScreen = ({ onBack, onError }: { onBack: () => void; onError: (m: string) => void }) => {
  const [tab, setTab] = useState<'inspectors' | 'human'>('inspectors');
  const [data, setData] = useState<Record<string, LeaderboardResponse>>({});
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => {
    if (data[tab]) return;
    getJson<LeaderboardResponse>(`/api/leaderboard?tab=${tab}`)
      .then((d) => setData((x) => ({ ...x, [tab]: d })))
      .catch((e: Error) => onError(e.message));
  }, [tab, data, onError]);

  const d = data[tab];
  return (
    <>
      <h1 style={{ margin: 0, fontSize: 24, lineHeight: '28px', fontWeight: 700 }}>Today's leaderboard</h1>
      <div role="tablist" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {(['inspectors', 'human'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setOpen(0);
            }}
            style={{
              fontWeight: tab === t ? 700 : 600,
              fontSize: 16,
              color: tab === t ? '#fff' : C.muted,
              background: tab === t ? '#d93900' : C.panel,
              border: 0,
              padding: '10px 0',
              minHeight: 44,
              boxShadow: `0 0 0 3px ${tab === t ? C.ink : C.ink2}`,
            }}
          >
            {t === 'inspectors' ? 'Inspectors' : 'Most Human'}
          </button>
        ))}
      </div>

      {!d && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skel" style={{ height: 44 }} />
          ))}
        </div>
      )}

      {d && tab === 'inspectors' && d.me && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: C.panel2, padding: '8px 10px', boxShadow: `0 0 0 3px ${C.orange}` }}>
          <span style={{ fontWeight: 700, fontSize: 16, minWidth: 44 }}>#{fmt(d.me.place)}</span>
          <span style={{ flex: '1 1 auto', fontSize: 16 }}>You · {d.me.title}</span>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{d.me.points} pts</span>
        </div>
      )}

      {d && d.rows.length === 0 && (
        <div className="panel" style={{ padding: '14px 12px', fontSize: 15, color: '#dbe4e7' }}>
          {tab === 'inspectors'
            ? 'No verdicts filed yet today. Be the first on the board.'
            : 'No line has enough votes yet. Check back after a few more inspectors clock in.'}
        </div>
      )}

      {d && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {d.rows.map((r, i) => {
            const isOpen = open === i;
            return (
              <button
                key={`${tab}-${r.place}-${r.name}`}
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  color: C.paper,
                  background: C.panel,
                  border: 0,
                  padding: '8px 10px',
                  boxShadow: `0 0 0 3px ${r.isMe ? C.orange : C.ink2}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  minHeight: 44,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      flex: 'none',
                      background: placeColor(r.place),
                      color: r.place <= 3 ? C.ink : C.paper,
                      fontWeight: 700,
                      fontSize: 15,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: `0 0 0 2px ${C.ink2}`,
                    }}
                  >
                    {r.place}
                  </span>
                  <span style={{ flex: '1 1 auto', fontSize: 16, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {tab === 'human' && r.line ? `"${r.line.text}"` : r.name}
                  </span>
                  <span style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {r.points !== null ? `${r.points} pts` : r.line ? `${r.line.pct}%` : ''}
                  </span>
                  <Chevron open={isOpen} />
                </span>
                {isOpen && (
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, background: C.paper, color: C.ink, padding: '8px 10px', boxShadow: `0 0 0 2px ${C.ink2}` }}>
                    <span className="mono" style={{ fontSize: 9, color: C.mutedInk }}>
                      {tab === 'inspectors' ? `Their line · ${d.lineupAbout}` : `${r.name} · ${d.lineupAbout}`}
                    </span>
                    {r.line ? (
                      <>
                        <span style={{ fontSize: 15, lineHeight: '19px' }}>"{r.line.text}"</span>
                        <span style={{ fontSize: 12, color: C.orange3, fontWeight: 700 }}>
                          {r.line.votes === 0 ? 'Not judged yet' : `${r.line.pct}% ${r.line.label} · ${fmt(r.line.votes)} votes`}
                        </span>
                      </>
                    ) : (
                      <span style={{ fontSize: 14 }}>No line filed for yesterday's prompt.</span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {d?.robot && (
        <div className="paper" style={{ padding: '10px 12px', display: 'flex', gap: 12, alignItems: 'center', boxShadow: `0 0 0 3px ${C.ink}` }}>
          <svg aria-hidden="true" width="40" height="40" viewBox="0 0 10 10" shapeRendering="crispEdges" style={{ flex: 'none' }}>
            <rect x="4" y="0" width="2" height="2" fill="#182a30" />
            <rect x="2" y="2" width="6" height="5" fill="#9aaeb4" />
            <rect x="3" y="3" width="1" height="2" fill="#4a63c9" />
            <rect x="6" y="3" width="1" height="2" fill="#4a63c9" />
            <rect x="3" y="6" width="4" height="1" fill="#0c171a" />
            <rect x="1" y="7" width="8" height="3" fill="#6d858c" />
            <rect x="1" y="1" width="8" height="1" fill="#0c171a" />
            <rect x="2" y="0" width="6" height="1" fill="#0c171a" />
          </svg>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="mono" style={{ fontSize: 10, color: C.indigo }}>
              Robot in Disguise so far
            </span>
            <span style={{ fontSize: 15, lineHeight: '19px' }}>"{d.robot.text}"</span>
            <span style={{ fontSize: 12, color: C.mutedInk }}>
              {d.robot.author} · a real human · {100 - d.robot.pct}% called it a bot
            </span>
          </span>
        </div>
      )}
      {d && <p style={{ margin: 0, textAlign: 'center', fontSize: 14, color: C.muted }}>All-time: {fmt(d.allTime)} pts</p>}
      <button type="button" className="linkish" style={{ marginTop: 'auto' }} onClick={onBack}>
        Back to the office
      </button>
    </>
  );
};
