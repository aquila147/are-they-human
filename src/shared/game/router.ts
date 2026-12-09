import { Hono, type Context } from 'hono';
import type {
  ErrorResponse,
  FlairRequest,
  FlairResponse,
  LeaderboardResponse,
  LineRequest,
  LineResponse,
  ShareResponse,
  SimpleOk,
  SplashResponse,
  StateResponse,
  VerdictRequest,
  VerdictResponse,
} from '../api';
import {
  fileVerdict,
  flairFor,
  flairText,
  setFlairPref,
  forgetMe,
  GameError,
  getLeaderboard,
  getSplash,
  getState,
  markShared,
  reportLine,
  shareText,
  writeLine,
  channelFor,
  type Ctx,
} from './game';

/** Everything the API needs from Devvit, injectable so tests can run the same router. */
export type ApiDeps = {
  ctx: () => Promise<Ctx>;
  /** Reply to the pinned prompt comment as the user. Returns nothing; throws on failure. */
  shareComment: (ctx: Ctx, text: string) => Promise<void>;
  /** Broadcast the live verdict counter. */
  broadcast: (channel: string, count: number) => Promise<void>;
  /** Rank badge as subreddit user flair. Failures are logged, never surfaced to the game. */
  flair: {
    set: (ctx: Ctx, title: string, text: string) => Promise<void>;
    clear: (ctx: Ctx) => Promise<void>;
  };
};

const syncFlair = async (deps: ApiDeps, ctx: Ctx) => {
  try {
    const f = await flairFor(ctx);
    if (f) await deps.flair.set(ctx, f.title, flairText(f.title, f.days));
    else await deps.flair.clear(ctx);
  } catch (err) {
    console.error('[flair] update failed', err);
  }
};

const fail = (c: Context, e: unknown) => {
  if (e instanceof GameError) {
    const code = e.code === 401 ? 401 : e.code === 409 ? 409 : 400;
    return c.json<ErrorResponse>({ status: 'error', message: e.message }, code);
  }
  console.error('API error', e);
  return c.json<ErrorResponse>(
    { status: 'error', message: 'The office printer jammed. Try again.' },
    500
  );
};

export const createApi = (deps: ApiDeps) => {
  const api = new Hono();

  api.get('/state', async (c) => {
    try {
      return c.json<StateResponse>(await getState(await deps.ctx()));
    } catch (e) {
      return fail(c, e);
    }
  });

  api.get('/splash', async (c) => {
    try {
      return c.json<SplashResponse>(await getSplash(await deps.ctx()));
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/line', async (c) => {
    try {
      const body = await c.req.json<LineRequest>();
      const res = await writeLine(
        await deps.ctx(),
        body.tiles,
        body.credit === true
      );
      return c.json<LineResponse>({ status: 'ok', ...res });
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/verdict', async (c) => {
    try {
      const body = await c.req.json<VerdictRequest>();
      const ctx = await deps.ctx();
      const { flairChanged, ...res } = await fileVerdict(ctx, body.calls);
      try {
        await deps.broadcast(channelFor(ctx.post), res.count);
      } catch (err) {
        console.error('realtime send failed', err);
      }
      if (flairChanged) await syncFlair(deps, ctx);
      return c.json<VerdictResponse>({ status: 'ok', ...res });
    } catch (e) {
      return fail(c, e);
    }
  });

  api.get('/leaderboard', async (c) => {
    try {
      const tab = c.req.query('tab') === 'human' ? 'human' : 'inspectors';
      return c.json<LeaderboardResponse>(
        await getLeaderboard(await deps.ctx(), tab)
      );
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/share-score', async (c) => {
    try {
      const ctx = await deps.ctx();
      const text = await shareText(ctx);
      await deps.shareComment(ctx, text);
      await markShared(ctx);
      return c.json<ShareResponse>({ status: 'ok', text });
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/report', async (c) => {
    try {
      const body = await c.req.json<{ lineId: string }>();
      await reportLine(await deps.ctx(), body.lineId);
      return c.json<SimpleOk>({
        status: 'ok',
        message: 'Flagged as off-topic. Thanks, Inspector.',
      });
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/flair', async (c) => {
    try {
      const body = await c.req.json<FlairRequest>();
      const ctx = await deps.ctx();
      const on = body.on === true;
      await setFlairPref(ctx, on);
      await syncFlair(deps, ctx);
      const f = on ? await flairFor(ctx) : null;
      return c.json<FlairResponse>({
        status: 'ok',
        on,
        text: f ? flairText(f.title, f.days) : null,
      });
    } catch (e) {
      return fail(c, e);
    }
  });

  api.post('/forget-me', async (c) => {
    try {
      const n = await forgetMe(await deps.ctx());
      return c.json<SimpleOk>({
        status: 'ok',
        message: `Forgotten. ${n} line${n === 1 ? '' : 's'} shredded.`,
      });
    } catch (e) {
      return fail(c, e);
    }
  });

  return api;
};
