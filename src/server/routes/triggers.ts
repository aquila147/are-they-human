import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { redis } from '@devvit/web/server';
import { keys } from '../../shared/game/game';
import { createDailyPost } from '../core/post';
import { ensureFlairTemplates } from '../core/flair';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    try {
      const ids = await ensureFlairTemplates();
      console.log(`[trigger] rank flair templates ready: ${Object.keys(ids).length}`);
    } catch (err) {
      console.error('[trigger] flair templates failed', err);
    }
    const { id, created } = await createDailyPost();
    console.log(`[trigger] daily post ${created ? 'created' : 'exists'}: ${id}`);
    return c.json<TriggerResponse>({ status: 'success', message: `Case file posted: ${id}` }, 200);
  } catch (error) {
    console.error(`[trigger] Error creating post: ${error instanceof Error ? error.stack : String(error)}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});

type DeleteEvent = { postId?: string; commentId?: string; post?: { id?: string }; comment?: { id?: string } };

triggers.post('/on-post-delete', async (c) => {
  try {
    const ev = await c.req.json<DeleteEvent>();
    const postId = ev.postId ?? ev.post?.id;
    if (postId) {
      const day = await redis.get(keys.postDay(postId));
      if (day && (await redis.get(keys.post(Number(day)))) === postId) await redis.del(keys.post(Number(day)));
      await redis.del(keys.postDay(postId), keys.pinned(postId), `postinfo:${postId}`);
    }
    return c.json<TriggerResponse>({ status: 'success', message: 'cleaned up' }, 200);
  } catch (e) {
    console.error('post delete cleanup failed', e);
    return c.json<TriggerResponse>({ status: 'error', message: 'cleanup failed' }, 400);
  }
});

triggers.post('/on-comment-delete', async (c) => {
  try {
    const ev = await c.req.json<DeleteEvent>();
    const commentId = ev.commentId ?? ev.comment?.id;
    if (commentId) {
      const postId = await redis.get(`pinnedrev:${commentId}`);
      if (postId) await redis.del(keys.pinned(postId), `pinnedrev:${commentId}`);
    }
    return c.json<TriggerResponse>({ status: 'success', message: 'cleaned up' }, 200);
  } catch (e) {
    console.error('comment delete cleanup failed', e);
    return c.json<TriggerResponse>({ status: 'error', message: 'cleanup failed' }, 400);
  }
});
