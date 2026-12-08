import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import { dayNumber } from '../../shared/rules';
import { bloopers, bloopersPost } from '../../shared/game/game';
import { createDailyPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    const res = await createDailyPost(dayNumber());
    return c.json({ status: 'ok', ...res }, 200);
  } catch (e) {
    console.error('daily post failed', e);
    return c.json({ status: 'error' }, 500);
  }
});

const flairId = async (subredditName: string): Promise<string | undefined> => {
  try {
    const templates = await reddit.getPostFlairTemplates(subredditName);
    const found = templates.find((t) => t.text === 'Bot Bloopers');
    if (found) return found.id;
    const created = await reddit.createPostFlairTemplate({
      subredditName,
      text: 'Bot Bloopers',
      backgroundColor: '#4a63c9',
      textColor: 'light',
      modOnly: true,
    });
    return created.id;
  } catch (e) {
    console.error('flair lookup failed', e);
    return undefined;
  }
};

scheduler.post('/bloopers', async (c) => {
  try {
    const today = dayNumber();
    const key = `bloopers:${today}`;
    if (await redis.get(key)) return c.json({ status: 'ok', skipped: 'already posted' }, 200);
    const list = await bloopers(redis, today);
    if (list.length === 0) return c.json({ status: 'ok', skipped: 'no data' }, 200);
    const subredditName = context.subredditName;
    if (!subredditName) throw new Error('no subreddit');
    const { title, body } = bloopersPost(list, today);
    const fid = await flairId(subredditName);
    const post = await reddit.submitPost({ subredditName, title, text: body, ...(fid ? { flairId: fid } : {}) });
    await redis.set(key, post.id);
    return c.json({ status: 'ok', id: post.id }, 200);
  } catch (e) {
    console.error('bloopers failed', e);
    return c.json({ status: 'error' }, 500);
  }
});
