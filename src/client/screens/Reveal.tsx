import { useState } from 'react';
import type {
  MyLineVerdict,
  RankInfo,
  RevealPayload,
  StateResponse,
} from '../../shared/api';
import { C, fmt, plural, stampColor } from '../ui';

const Row = ({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) => (
  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
    <span>{label}</span>
    <span style={{ fontWeight: 700, color }}>{value}</span>
  </div>
);

const signed = (n: number) =>
  n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';

export const RevealScreen = ({
  state,
  reveal,
  rank,
  yesterdayLine,
  allTime,
  sharing,
  onShare,
  onBoard,
}: {
  state: StateResponse;
  reveal: RevealPayload;
  rank: RankInfo;
  yesterdayLine: MyLineVerdict | null;
  allTime: number;
  sharing: boolean;
  onShare: () => void;
  onBoard: () => void;
}) => {
  const [showAll, setShowAll] = useState(false);
  const reverse = reveal.special === 'reverse';
  const paranoia = reveal.special === 'paranoia';
  const impWord = reverse ? ['human', 'humans'] : ['bot', 'bots'];
  const regWord = reverse ? ['bot', 'bots'] : ['human', 'humans'];
  const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
  const myStampColor =
    yesterdayLine?.special === 'reverse' ? C.indigo : C.orange3;

  return (
    <>
      {yesterdayLine ? (
        <div
          className="paper"
          style={{
            position: 'relative',
            padding: '14px 14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <p className="label" style={{ color: C.mutedInk }}>
            Your line from yesterday
          </p>
          <h1
            style={{
              margin: 0,
              fontSize: 20,
              lineHeight: '24px',
              fontWeight: 600,
              maxWidth: 'calc(100% - 120px)',
              overflowWrap: 'anywhere',
            }}
          >
            "{yesterdayLine.text}"
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: C.mutedInk }}>
            {yesterdayLine.judged === 0
              ? 'No inspector has judged it yet'
              : `${plural(yesterdayLine.judged, 'inspector', 'inspectors')} judged it so far`}
          </p>
          <div
            className="tt-promo"
            style={{
              position: 'absolute',
              right: 10,
              top: 30,
              width: 104,
              padding: '6px 0',
              textAlign: 'center',
              color: myStampColor,
              boxShadow: `0 0 0 3px ${myStampColor}, inset 0 0 0 2px ${C.paper}, inset 0 0 0 4px ${myStampColor}`,
              transform: 'rotate(-8deg)',
              background: 'rgba(238,243,244,0.85)',
              animationDelay: '150ms',
            }}
          >
            <p
              className="mono"
              style={{ margin: 0, fontSize: 10, lineHeight: '12px' }}
            >
              {yesterdayLine.label.split(' ')[0]}
              <br />
              {yesterdayLine.label.split(' ')[1]}
            </p>
            <p
              style={{
                margin: 0,
                fontSize: 28,
                lineHeight: '30px',
                fontWeight: 700,
              }}
            >
              {yesterdayLine.judged === 0 ? '—' : `${yesterdayLine.pct}%`}
            </p>
          </div>
        </div>
      ) : state.myLine ? (
        <div
          className="paper"
          style={{
            padding: '14px 14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <p className="label" style={{ color: C.mutedInk }}>
            Your line today
          </p>
          <h1
            style={{
              margin: 0,
              fontSize: 20,
              lineHeight: '24px',
              fontWeight: 600,
            }}
          >
            "{state.myLine.text}"
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: C.mutedInk }}>
            Goes into tomorrow's lineup. Come back to see your verdict.
          </p>
        </div>
      ) : null}

      {paranoia && (
        <div
          className="tt-rise"
          style={{
            background: C.gold,
            color: C.ink,
            padding: '10px 12px',
            boxShadow: `0 0 0 3px ${C.ink}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <span className="mono" style={{ fontSize: 10 }}>
            Special Assignment: Sealed Orders
          </span>
          <span style={{ fontSize: 19, lineHeight: '22px', fontWeight: 700 }}>
            There were no bots today.
          </span>
          <span style={{ fontSize: 14 }}>
            {reveal.paranoiaPct ?? 0}% of you accused an innocent human.
          </span>
        </div>
      )}

      <div
        style={{
          background: '#f6f9f9',
          color: C.ink,
          padding: '12px 14px',
          boxShadow: `0 0 0 3px ${C.ink}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          fontSize: 15,
        }}
      >
        <p className="label" style={{ margin: '0 0 2px', color: C.mutedInk }}>
          Inspector's receipt
        </p>
        {!paranoia && (
          <Row
            label={`${cap(reverse ? 'humans found' : 'bots caught')} · ${reveal.catches}`}
            value={signed(reveal.catches * 3)}
          />
        )}
        <Row
          label={`${cap(regWord[1]!)} cleared · ${reveal.clears}`}
          value={signed(reveal.clears)}
        />
        {!paranoia && (
          <Row
            label={`${cap(reveal.misses === 1 ? impWord[0]! : impWord[1]!)} missed · ${reveal.misses}`}
            value="0"
          />
        )}
        <Row
          label={`${cap(reveal.falseAccusations === 1 ? regWord[0]! : regWord[1]!)} accused · ${reveal.falseAccusations}`}
          value={signed(reveal.falseAccusations * -2)}
          {...(reveal.falseAccusations ? { color: C.indigo } : {})}
        />
        <span
          style={{
            height: 2,
            backgroundImage: `linear-gradient(90deg, ${C.ink} 50%, transparent 50%)`,
            backgroundSize: '8px 2px',
          }}
        />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          <span>Today</span>
          <span>{reveal.points} pts</span>
        </div>
      </div>

      {reveal.promotedTo && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div
            className="promo-banner tt-promo"
            role="status"
            style={{ animationDelay: '700ms' }}
          >
            Promoted: {reveal.promotedTo}
          </div>
          {state.flairOn && !state.demo && state.subreddit && (
            <span
              className="tt-rise"
              style={{ fontSize: 13, color: C.soft, animationDelay: '1100ms' }}
            >
              Your badge is now on r/{state.subreddit}
            </span>
          )}
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
        <div
          className="panel"
          style={{
            flex: '1 1 0',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <span className="label">Your rank</span>
          <span style={{ fontSize: 24, fontWeight: 700 }}>
            #{fmt(reveal.place)}
          </span>
          <span style={{ fontSize: 13, color: C.soft }}>
            of {fmt(reveal.of)} so far
          </span>
        </div>
        {reveal.promotedTo ? (
          <div
            style={{
              position: 'relative',
              flex: '1.3 1 0',
              background: C.gold,
              color: C.ink,
              padding: '10px 12px',
              boxShadow: `0 0 0 3px ${C.ink}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <span className="mono" style={{ fontSize: 10 }}>
              Promoted!
            </span>
            <span style={{ fontSize: 19, lineHeight: '22px', fontWeight: 700 }}>
              {reveal.promotedTo}
            </span>
            <span style={{ fontSize: 13 }}>
              {plural(rank.daysOnDuty, 'day', 'days')} · {rank.accuracy}%
              correct
            </span>
          </div>
        ) : (
          <div
            className="panel"
            style={{
              flex: '1.3 1 0',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            <span className="label">Rank</span>
            <span style={{ fontSize: 19, lineHeight: '22px', fontWeight: 700 }}>
              {rank.title}
            </span>
            <span style={{ fontSize: 13, color: C.soft }}>
              {plural(rank.daysOnDuty, 'day', 'days')} · {rank.accuracy}%
              correct
              {rank.streak > 1 ? ` · ${rank.streak}-day streak` : ''}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {reveal.fooled && (
          <div
            className="panel"
            style={{
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <span
              className="label"
              style={{ color: reverse ? C.orangeLight : C.indigoLight }}
            >
              {reverse
                ? 'The human that fooled you'
                : 'The bot that fooled you'}
            </span>
            <span style={{ fontSize: 15, lineHeight: '19px' }}>
              "{reveal.fooled.text}"
            </span>
            <span style={{ fontSize: 12, color: C.muted }}>
              {reveal.fooled.clearedPct}% of inspectors cleared it too
            </span>
          </div>
        )}
        {reveal.accused && (
          <div
            className="panel"
            style={{
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <span
              className="label"
              style={{ color: reverse ? C.indigoLight : C.orangeLight }}
            >
              {reverse ? 'The bot-writer you accused' : 'The human you accused'}
            </span>
            <span style={{ fontSize: 15, lineHeight: '19px' }}>
              "{reveal.accused.text}"
            </span>
            <span style={{ fontSize: 12, color: C.muted }}>
              {reveal.accused.isRobotSoFar
                ? 'Robot in Disguise so far'
                : `${reveal.accused.accusedPct}% accused it`}{' '}
              · {reveal.accused.author}
            </span>
          </div>
        )}
        {!reveal.fooled && !reveal.accused && (
          <div className="panel" style={{ padding: '10px 12px', fontSize: 15 }}>
            Flawless shift. Every call was right.
          </div>
        )}
        {state.teaser && (
          <div
            className="mono"
            style={{
              textAlign: 'center',
              fontSize: 11,
              color: C.gold,
              padding: '6px 0',
              boxShadow: `0 0 0 2px ${C.gold}`,
            }}
          >
            {state.teaser}
          </div>
        )}
      </div>

      <div
        style={{
          marginTop: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        }}
      >
        <button
          type="button"
          className="btn btn-dark"
          style={{ fontSize: 16 }}
          disabled={sharing || reveal.shared}
          onClick={onShare}
        >
          {reveal.shared
            ? 'Score posted ✓'
            : sharing
              ? 'Posting…'
              : 'Comment my score'}
        </button>
        <button type="button" className="btn btn-primary" onClick={onBoard}>
          Leaderboard
        </button>
      </div>

      <button
        type="button"
        className="linkish"
        onClick={() => setShowAll((s) => !s)}
        aria-expanded={showAll}
      >
        {showAll ? 'Hide the unmasked lineup' : 'Unmask the whole lineup'}
      </button>
      {showAll && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {reveal.lines.map((l) => {
            const truth = l.isImposter
              ? reverse
                ? 'human'
                : 'bot'
              : reverse
                ? 'bot'
                : 'human';
            const right = l.outcome === 'catch' || l.outcome === 'clear';
            return (
              <div
                key={l.id}
                className="panel"
                style={{
                  padding: '8px 10px',
                  display: 'flex',
                  gap: 10,
                  alignItems: 'center',
                }}
              >
                <span
                  className="mono"
                  style={{
                    flex: 'none',
                    fontSize: 10,
                    color: stampColor(truth),
                    boxShadow: `0 0 0 2px ${stampColor(truth)}`,
                    padding: '2px 5px',
                    background: C.paper,
                  }}
                >
                  {truth === 'bot' ? 'Bot' : 'Human'}
                </span>
                <span
                  style={{ flex: '1 1 auto', fontSize: 14, lineHeight: '17px' }}
                >
                  "{l.text}"
                  <span
                    style={{ display: 'block', fontSize: 11, color: C.muted }}
                  >
                    {l.author} · {l.accusedPct}% accused
                  </span>
                </span>
                <span
                  style={{
                    flex: 'none',
                    fontWeight: 700,
                    color: right ? C.good : C.orangeLight,
                  }}
                >
                  {right ? '✓' : '✗'}
                </span>
              </div>
            );
          })}
          <p
            style={{
              margin: 0,
              textAlign: 'center',
              fontSize: 14,
              color: C.muted,
            }}
          >
            All-time: {fmt(allTime)} pts
          </p>
        </div>
      )}
    </>
  );
};
