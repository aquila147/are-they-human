import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/post';

export const menu = new Hono();

const postUrl = (id: string) => `https://reddit.com/r/${context.subredditName}/comments/${id.replace(/^t3_/, '')}`;

menu.post('/post-create', async (c) => {
  try {
    const { id, created } = await createDailyPost();
    return c.json<UiResponse>(
      created ? { navigateTo: postUrl(id) } : { showToast: "Today's case file already exists.", navigateTo: postUrl(id) },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create the case file' }, 400);
  }
});

menu.post('/demo-special', async (c) => {
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'demoSpecialForm',
        form: {
          title: 'Create demo post: Special Assignment',
          description:
            'Creates a separate demo post that forces a twist for writing and judging. Its data never touches the real daily game.',
          acceptLabel: 'Create demo post',
          fields: [
            {
              name: 'special',
              label: 'Twist',
              type: 'select',
              required: true,
              defaultValue: ['paranoia'],
              options: [
                { label: 'Sealed Orders (Paranoia: no bots at all)', value: 'paranoia' },
                { label: 'Telegram (max 4 tiles)', value: 'tiny' },
                { label: 'Reverse Turing (write like a bot)', value: 'reverse' },
                { label: 'Blackout (half the tiles face-down)', value: 'blackout' },
              ],
            },
          ],
        },
      },
    },
    200
  );
});
