import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { context, createServer, getServerPort, realtime, reddit, redis } from '@devvit/web/server';
import { createApi } from '../shared/game/router';
import { forms } from './routes/forms';
import { menu } from './routes/menu';
import { scheduler } from './routes/scheduler';
import { triggers } from './routes/triggers';
import { ensurePinned, resolvePost } from './core/post';

const app = new Hono();
const internal = new Hono();

internal.route('/menu', menu);
internal.route('/form', forms);
internal.route('/triggers', triggers);
internal.route('/scheduler', scheduler);

const api = createApi({
  ctx: async () => {
    const post = await resolvePost();
    const uid = context.userId;
    let username: string | undefined = context.username;
    if (uid && !username) username = (await reddit.getCurrentUsername()) ?? undefined;
    return { store: redis, post, uid, username, now: Date.now() };
  },
  broadcast: async (channel, count) => {
    await realtime.send(channel, { count });
  },
  shareComment: async (ctx, text) => {
    const postId = ctx.post.postId;
    if (!postId) throw new Error('No post for this score.');
    const pinned = await ensurePinned(postId);
    await reddit.submitComment({ id: pinned as `t1_${string}`, text, runAs: 'USER' });
  },
});

app.route('/api', api);
app.route('/internal', internal);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
