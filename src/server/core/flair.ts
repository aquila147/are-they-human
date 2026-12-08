import { context, reddit, redis } from '@devvit/web/server';
import { RANKS } from '../../shared/rules';

/** Rank badge colours (text-only, mod-only templates so players can't self-assign a rank). */
const STYLE: Record<
  string,
  { backgroundColor: string; textColor: 'light' | 'dark' }
> = {
  Trainee: { backgroundColor: '#22383f', textColor: 'light' },
  Inspector: { backgroundColor: '#22383f', textColor: 'light' },
  'Senior Inspector': { backgroundColor: '#d93900', textColor: 'light' },
  'Chief Inspector': { backgroundColor: '#e5a93a', textColor: 'dark' },
  'Director of Verification': { backgroundColor: '#e5a93a', textColor: 'dark' },
};

const key = (sub: string) => `flair:templates:${sub.toLowerCase()}`;

/** Creates any missing rank templates (reusing ones with matching text) and returns title → template id. */
export const ensureFlairTemplates = async (
  sub = context.subredditName
): Promise<Record<string, string>> => {
  if (!sub) throw new Error('No subreddit in context');
  const raw = await redis.get(key(sub));
  const ids: Record<string, string> = raw
    ? (JSON.parse(raw) as Record<string, string>)
    : {};
  const missing = RANKS.filter((r) => !ids[r.title]);
  if (missing.length === 0) return ids;
  const existing = await reddit.getUserFlairTemplates(sub);
  for (const r of missing) {
    const found = existing.find((t) => t.text === r.title);
    if (found) {
      ids[r.title] = found.id;
      continue;
    }
    const style = STYLE[r.title] ?? STYLE.Trainee!;
    const t = await reddit.createUserFlairTemplate({
      subredditName: sub,
      text: r.title,
      allowableContent: 'text',
      modOnly: true,
      allowUserEdits: false,
      ...style,
    });
    ids[r.title] = t.id;
  }
  await redis.set(key(sub), JSON.stringify(ids));
  return ids;
};

export const setRankFlair = async (
  username: string,
  title: string,
  text: string
) => {
  const sub = context.subredditName;
  if (!sub) throw new Error('No subreddit in context');
  let ids = await ensureFlairTemplates(sub);
  try {
    await reddit.setUserFlair({
      subredditName: sub,
      username,
      flairTemplateId: ids[title],
      text,
    });
  } catch (err) {
    // A mod may have deleted the template: rebuild once and retry.
    await redis.del(key(sub));
    ids = await ensureFlairTemplates(sub);
    console.warn('[flair] retrying after', err);
    await reddit.setUserFlair({
      subredditName: sub,
      username,
      flairTemplateId: ids[title],
      text,
    });
  }
  console.log(`[flair] set u/${username}: ${text}`);
};

export const clearRankFlair = async (username: string) => {
  const sub = context.subredditName;
  if (!sub) throw new Error('No subreddit in context');
  await reddit.removeUserFlair(sub, username);
  console.log(`[flair] cleared u/${username}`);
};
