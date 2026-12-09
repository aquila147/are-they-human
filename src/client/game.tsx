import './index.css';
import { themePref, type ThemePref } from './theme';

import {
  StrictMode,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import {
  connectRealtime,
  navigateTo,
  showLoginPrompt,
} from '@devvit/web/client';
import type {
  FlairResponse,
  LineResponse,
  RankInfo,
  RealtimeCount,
  ShareResponse,
  SimpleOk,
  StateResponse,
  VerdictResponse,
} from '../shared/api';
import type { Stamp } from '../shared/rules';
import { getJson, isMock, postJson } from './lib/api';
import { BoardScreen, lockLabel } from './screens/Board';
import { JudgeScreen } from './screens/Judge';
import { RevealScreen } from './screens/Reveal';
import { ReviewScreen } from './screens/Review';
import { WriteScreen } from './screens/Write';
import {
  C,
  fmt,
  HowTo,
  RankChip,
  seenHowTo,
  Sheet,
  soundPref,
  Steps,
  TopBar,
  useToast,
} from './ui';

type Screen = 'write' | 'judge' | 'review' | 'reveal' | 'board' | 'quiet';

const firstScreen = (s: StateResponse): Screen => {
  if (s.reveal) return 'reveal';
  if (!s.myLine) return 'write';
  return s.lineup ? 'judge' : 'quiet';
};

const Counter = ({ count, short }: { count: number; short?: boolean }) => (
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
    {fmt(count)} {short ? 'verdicts today' : 'verdicts filed today'}
  </span>
);

const Loading = () => (
  <div className="screen" aria-busy="true" aria-label="Loading the office">
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <div className="skel" style={{ width: 110, height: 24 }} />
      <div className="skel" style={{ width: 150, height: 20 }} />
    </div>
    <div className="skel" style={{ height: 24 }} />
    <div className="skel" style={{ height: 100 }} />
    <div className="skel" style={{ height: 120 }} />
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {Array.from({ length: 18 }, (_, i) => (
        <div
          key={i}
          className="skel"
          style={{ width: 40 + ((i * 37) % 50), height: 32 }}
        />
      ))}
    </div>
    <p
      className="mono"
      style={{
        textAlign: 'center',
        color: C.muted,
        fontSize: 11,
        marginTop: 'auto',
      }}
    >
      Unlocking the filing cabinet…
    </p>
  </div>
);

const Message = ({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) => (
  <div
    className="paper tt-rise"
    style={{
      padding: 22,
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      textAlign: 'center',
      margin: 'auto 0',
    }}
  >
    <p style={{ margin: 0, fontSize: 22, lineHeight: '26px', fontWeight: 700 }}>
      {title}
    </p>
    <p
      style={{ margin: 0, fontSize: 15, lineHeight: '19px', color: C.mutedInk }}
    >
      {body}
    </p>
    {action}
  </div>
);

export const App = () => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('write');
  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [rank, setRank] = useState<RankInfo | null>(null);
  const [sheet, setSheet] = useState<'howto' | 'settings' | null>(null);
  const [toast, showToast] = useToast();

  const apply = useCallback((s: StateResponse) => {
    {
      setState(s);
      setCount(s.count);
      setRank(s.rank);
      const params = new URLSearchParams(window.location.search);
      const forced = isMock() ? (params.get('screen') as Screen | null) : null;
      setScreen(forced ?? firstScreen(s));
      if (s.loggedIn && !seenHowTo.get() && !s.myLine && !isMock())
        setSheet('howto');
    }
  }, []);

  const load = useCallback(() => {
    getJson<StateResponse>('/api/state')
      .then(apply)
      .catch((e: unknown) =>
        setLoadError(
          e instanceof Error ? e.message : 'Could not reach the office.'
        )
      );
  }, [apply]);

  useEffect(() => {
    let alive = true;
    getJson<StateResponse>('/api/state')
      .then((s) => alive && apply(s))
      .catch(
        (e: unknown) =>
          alive &&
          setLoadError(
            e instanceof Error ? e.message : 'Could not reach the office.'
          )
      );
    return () => {
      alive = false;
    };
  }, [apply]);

  // Live verdict counter. Falls back to the value fetched on load if realtime is unavailable.
  useEffect(() => {
    if (!state || isMock()) return;
    try {
      const conn = connectRealtime<RealtimeCount>({
        channel: state.channel,
        onMessage: (m) => setCount((c) => Math.max(c, m.count)),
      });
      return () => {
        void conn.disconnect();
      };
    } catch {
      return undefined;
    }
  }, [state]);

  const onError = useCallback((m: string) => showToast(m, true), [showToast]);

  if (loadError)
    return (
      <div className="screen">
        <Message
          title="The office is locked"
          body={loadError}
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setLoadError(null);
                load();
              }}
            >
              Try again
            </button>
          }
        />
      </div>
    );
  if (!state || !rank) return <Loading />;

  const fileLine = async (tiles: number[], credit: boolean) => {
    setBusy(true);
    try {
      const res = await postJson<LineResponse>('/api/line', { tiles, credit });
      setState({
        ...state,
        myLine: { text: res.text, credit },
        lineup: res.lineup,
      });
      setStamps([]);
      setScreen(res.lineup ? 'judge' : 'quiet');
      showToast('Line filed. Now judge yesterday’s lineup.');
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not file your line.');
    } finally {
      setBusy(false);
    }
  };

  const fileVerdict = async () => {
    if (!state.lineup) return;
    setBusy(true);
    try {
      const res = await postJson<VerdictResponse>('/api/verdict', {
        calls: state.lineup.map((l, i) => ({
          lineId: l.id,
          stamp: stamps[i] ?? 'human',
        })),
      });
      setState({
        ...state,
        reveal: res.reveal,
        lineup: null,
        yesterdayLine: res.yesterdayLine,
        allTime: res.allTime,
      });
      setRank(res.rank);
      setCount((c) => Math.max(c, res.count));
      setScreen('reveal');
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not file your verdict.');
      if (e instanceof Error && /already/.test(e.message)) load();
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!state.reveal) return;
    setBusy(true);
    try {
      const res = await postJson<ShareResponse>('/api/share-score', {});
      setState({ ...state, reveal: { ...state.reveal, shared: true } });
      showToast(`Posted to the pinned thread: ${res.text}`);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not post your score.');
    } finally {
      setBusy(false);
    }
  };

  const toggleFlair = async (on: boolean) => {
    const prev = state.flairOn;
    setState({ ...state, flairOn: on });
    try {
      const r = await postJson<FlairResponse>('/api/flair', { on });
      showToast(
        on
          ? r.text
            ? `Flair on: ${r.text}`
            : 'Flair on. It appears once you file a verdict.'
          : 'Flair removed.'
      );
    } catch (e) {
      setState({ ...state, flairOn: prev });
      onError(e instanceof Error ? e.message : 'Could not change your flair.');
    }
  };

  const report = async (id: string): Promise<boolean> => {
    try {
      const r = await postJson<SimpleOk>('/api/report', { lineId: id });
      showToast(r.message);
      return true;
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not flag that line.');
      return false;
    }
  };

  const forget = async () => {
    try {
      const r = await postJson<SimpleOk>('/api/forget-me', {});
      setSheet(null);
      showToast(r.message);
      load();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not forget you.');
    }
  };

  const help = () => setSheet('howto');
  const settings = () => setSheet('settings');
  const lineup = state.lineup;

  let header: ReactNode;
  let body: ReactNode;
  if (!state.loggedIn) {
    header = (
      <TopBar
        left={`Case file #${state.caseNo}`}
        onHelp={help}
        onSettings={settings}
      />
    );
    body = (
      <Message
        title="Inspectors only"
        body="Log in to Reddit to clock in, write today's line and judge yesterday's lineup."
        action={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => showLoginPrompt()}
          >
            Log in to clock in
          </button>
        }
      />
    );
  } else if (state.closed && !state.myLine && !state.reveal) {
    header = (
      <TopBar
        left={`Case file #${state.caseNo}`}
        onHelp={help}
        onSettings={settings}
      />
    );
    body = (
      <Message
        title="This case file is closed"
        body={`Case file #${state.caseNo} was ${state.dateLabel}. Today's shift is open in a new post.`}
        action={
          state.todayPostId ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                navigateTo(
                  `https://www.reddit.com/comments/${state.todayPostId!.replace(/^t3_/, '')}`
                )
              }
            >
              Go to today's case file
            </button>
          ) : undefined
        }
      />
    );
  } else if (screen === 'write') {
    header = (
      <>
        <TopBar
          left={`Case file #${state.caseNo}${state.demo ? ' · demo' : ''}`}
          right={<RankChip rank={rank} />}
          onHelp={help}
          onSettings={settings}
        />
        <Steps at={1} />
      </>
    );
    body = (
      <WriteScreen
        state={state}
        busy={busy}
        onFile={(t, c) => void fileLine(t, c)}
      />
    );
  } else if (
    screen === 'quiet' ||
    ((screen === 'judge' || screen === 'review') && !lineup)
  ) {
    header = (
      <>
        <TopBar
          left="Yesterday's lineup"
          right={<Counter count={count} short />}
          onHelp={help}
          onSettings={settings}
        />
        <Steps at={2} />
      </>
    );
    body = (
      <Message
        title="The office is quiet today"
        body="Not enough case files came in yesterday to build a lineup. Your line is filed and goes into tomorrow's stack. Come back tomorrow, Inspector."
      />
    );
  } else if (screen === 'judge' && lineup) {
    header = (
      <>
        <TopBar
          left="Yesterday's lineup"
          right={
            stamps.length >= lineup.length
              ? `All ${lineup.length} stamped`
              : `Case ${Math.min(stamps.length + 1, lineup.length)} of ${lineup.length}`
          }
          onHelp={help}
          onSettings={settings}
        />
        <Steps at={2} />
      </>
    );
    body = (
      <JudgeScreen
        state={state}
        lineup={lineup}
        stamps={stamps}
        setStamps={setStamps}
        onDone={() => setScreen('review')}
      />
    );
  } else if (screen === 'review' && lineup) {
    header = (
      <>
        <TopBar
          left="Yesterday's lineup"
          right={`${stamps.length} of ${lineup.length} stamped`}
          onHelp={help}
          onSettings={settings}
        />
        <Steps at={2} />
      </>
    );
    body = (
      <ReviewScreen
        state={state}
        lineup={lineup}
        stamps={stamps}
        setStamps={setStamps}
        busy={busy}
        onFile={() => void fileVerdict()}
        onFlag={(id) => report(id)}
      />
    );
  } else if (screen === 'board') {
    header = (
      <TopBar
        left={`Case file #${state.caseNo}`}
        right={state.demo ? 'Demo board' : lockLabel()}
        onHelp={help}
        onSettings={settings}
      />
    );
    body = (
      <BoardScreen
        onBack={() => setScreen(state.reveal ? 'reveal' : firstScreen(state))}
        onError={onError}
      />
    );
  } else if (state.reveal) {
    header = (
      <>
        <TopBar
          left="Verdict filed"
          right={<Counter count={count} short />}
          onHelp={help}
          onSettings={settings}
        />
        <Steps at={3} />
      </>
    );
    body = (
      <RevealScreen
        state={state}
        reveal={state.reveal}
        rank={rank}
        yesterdayLine={state.yesterdayLine}
        allTime={state.allTime}
        sharing={busy}
        onShare={() => void share()}
        onBoard={() => setScreen('board')}
      />
    );
  } else {
    header = (
      <TopBar
        left={`Case file #${state.caseNo}`}
        onHelp={help}
        onSettings={settings}
      />
    );
    body = (
      <Message
        title="Back to your desk"
        body="Something got misfiled."
        action={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setScreen(firstScreen(state))}
          >
            Continue
          </button>
        }
      />
    );
  }

  return (
    <div className="screen">
      {header}
      {body}
      {sheet === 'howto' && (
        <HowTo
          onClose={() => {
            seenHowTo.set();
            setSheet(null);
          }}
        />
      )}
      {sheet === 'settings' && (
        <Settings
          onClose={() => setSheet(null)}
          onForget={() => void forget()}
          onHelp={help}
          flair={
            state && state.loggedIn && !state.demo
              ? { on: state.flairOn, sub: state.subreddit }
              : null
          }
          onFlair={(on) => void toggleFlair(on)}
        />
      )}
      {toast}
    </div>
  );
};

const Settings = ({
  onClose,
  onForget,
  onHelp,
  flair,
  onFlair,
}: {
  onClose: () => void;
  onForget: () => void;
  onHelp: () => void;
  flair: { on: boolean; sub: string | null } | null;
  onFlair: (on: boolean) => void;
}) => {
  const [sound, setSound] = useState(soundPref.get());
  const [confirm, setConfirm] = useState(false);
  const [theme, setTheme] = useState<ThemePref>(themePref.get());
  return (
    <Sheet onClose={onClose} label="Settings">
      <h2 style={{ margin: 0, fontSize: 22 }}>Office settings</h2>
      <p className="label">Office lights</p>
      <div
        role="radiogroup"
        aria-label="Office lights"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        {(
          [
            ['auto', 'Auto'],
            ['light', 'Day shift'],
            ['dark', 'Night shift'],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={theme === v}
            className="btn"
            style={{
              fontSize: 15,
              color: theme === v ? '#fff' : C.text,
              background: theme === v ? 'var(--orange-2)' : C.panel,
              boxShadow: `0 0 0 3px ${C.ink2}`,
            }}
            onClick={() => {
              themePref.set(v);
              setTheme(v);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={sound}
        className="toggle"
        onClick={() => {
          soundPref.set(!sound);
          setSound(!sound);
        }}
      >
        <span className="box" aria-hidden="true" />
        Stamp sound (thunk)
      </button>
      {flair && (
        <button
          type="button"
          role="switch"
          aria-checked={flair.on}
          className="toggle"
          onClick={() => onFlair(!flair.on)}
        >
          <span className="box" aria-hidden="true" />
          Show my rank as flair{flair.sub ? ` on r/${flair.sub}` : ''}
        </button>
      )}
      <button type="button" className="btn btn-dark" onClick={onHelp}>
        How to play
      </button>
      <div
        className="panel"
        style={{
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <span style={{ fontSize: 14, lineHeight: '18px', color: C.soft }}>
          Forget my lines removes every line you wrote and your leaderboard
          entries. It can't be undone.
        </span>
        <button
          type="button"
          className="btn btn-dark"
          style={{ color: 'var(--danger)' }}
          onClick={() => (confirm ? onForget() : setConfirm(true))}
        >
          {confirm ? 'Tap again to shred them' : 'Forget my lines'}
        </button>
      </div>
      <button type="button" className="btn btn-primary" onClick={onClose}>
        Done
      </button>
    </Sheet>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
