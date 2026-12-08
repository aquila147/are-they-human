import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import type { Special } from '../../shared/rules';
import { createDemoPost } from '../core/post';

export const forms = new Hono();

const TWISTS: Special[] = ['paranoia', 'tiny', 'reverse', 'blackout'];

forms.post('/demo-special-submit', async (c) => {
  try {
    const body = await c.req.json<{ special?: string[] | string }>();
    const raw = Array.isArray(body.special) ? body.special[0] : body.special;
    const special = TWISTS.find((t) => t === raw);
    if (!special) return c.json<UiResponse>({ showToast: 'Pick a twist first.' }, 200);
    const post = await createDemoPost(special);
    return c.json<UiResponse>(
      { navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id.replace(/^t3_/, '')}` },
      200
    );
  } catch (e) {
    console.error('demo post failed', e);
    return c.json<UiResponse>({ showToast: 'Could not create the demo post.' }, 200);
  }
});
