import { context, reddit, redis } from '@devvit/web/server';
import { contentFor } from '../../shared/content';
import { caseNumber, dayNumber, SPECIAL_INFO, type Special } from '../../shared/rules';
import { keys, LIVE, type PostInfo } from '../../shared/game/game';

export const PIN_TEXT =
  'Inspectors: share your verdict scores as replies here. (Use **Comment my score** on the reveal screen.)';

const subredditName = () => {
  const name = context.subredditName;
  if (!name) throw new Error('subredditName missing from context');
  return name;
};

/** Pinned, distinguished prompt comment that score shares reply to. */
export const ensurePinned = async (postId: string): Promise<string> => {
  const existing = await redis.get(keys.pinned(postId));
  if (existing) return existing;
  const comment = await reddit.submitComment({ id: postId as `t3_${string}`, text: PIN_TEXT });
  try {
    await comment.distinguish(true);
  } catch (e) {
    console.error('could not distinguish pinned comment', e);
  }
  await redis.set(keys.pinned(postId), comment.id);
  await redis.set(`pinnedrev:${comment.id}`, postId);
  return comment.id;
};

export const createDailyPost = async (day: number = dayNumber()) => {
  const existing = await redis.get(keys.post(day));
  if (existing) return { id: existing, created: false };
  const prompt = contentFor(day).prompt;
  const post = await reddit.submitCustomPost({
    subredditName: subredditName(),
    title: `Case file #${caseNumber(day)} · ${prompt}`,
    entry: 'default',
    postData: { ns: LIVE, day },
    textFallback: { text: `Today's prompt: ${prompt} Open the Human Verification Office to play.` },
  });
  await redis.set(keys.post(day), post.id);
  await redis.set(keys.postDay(post.id), String(day));
  await ensurePinned(post.id);
  return { id: post.id, created: true };
};

export const createDemoPost = async (special: Special) => {
  const day = dayNumber();
  const ns = `demo_${Date.now().toString(36)}`;
  const prompt = contentFor(day).prompt;
  const post = await reddit.submitCustomPost({
    subredditName: subredditName(),
    title: `${SPECIAL_INFO[special].name} (demo) · ${prompt}`,
    entry: 'default',
    postData: { ns, day, special },
    textFallback: { text: `Demo of ${SPECIAL_INFO[special].name}. Today's prompt: ${prompt}` },
  });
  await redis.set(`postinfo:${post.id}`, JSON.stringify({ ns, day, forced: special }));
  await ensurePinned(post.id);
  return post;
};

const SPECIALS: Special[] = ['none', 'paranoia', 'tiny', 'reverse', 'blackout'];

/** Works out which day/namespace a request's post belongs to. */
export const resolvePost = async (): Promise<PostInfo> => {
  const postId = context.postId;
  const data = context.postData as { ns?: unknown; day?: unknown; special?: unknown } | undefined;
  if (data && typeof data.day === 'number') {
    const ns = typeof data.ns === 'string' ? data.ns : LIVE;
    const forced = SPECIALS.find((s) => s === data.special);
    return { ns, day: data.day, forced: ns === LIVE ? undefined : forced, postId };
  }
  if (postId) {
    const info = await redis.get(`postinfo:${postId}`);
    if (info) return { ...(JSON.parse(info) as PostInfo), postId };
    const d = await redis.get(keys.postDay(postId));
    if (d) return { ns: LIVE, day: Number(d), postId };
  }
  return { ns: LIVE, day: dayNumber(), postId };
};
