// Daily content: prompts, AI lines (written ahead of time by an AI model from the same tiles),
// human seed lines (generated from content/human-seed-lines.md) and the tile bank for each day.
import { EPOCH_DAY, hashString, seededShuffle } from './rules';
import { SEED_DAYS } from './seed-lines.generated';

export const CONTENT_DAYS = 14;

export const contentIndex = (day: number): number =>
  (((day - EPOCH_DAY) % CONTENT_DAYS) + CONTENT_DAYS) % CONTENT_DAYS;

/** Light "glue" tiles get the lighter tile style. */
/** Connecting words: in every day's bank, shown in their own section, always reusable. */
export const GLUE = [
  'the',
  'a',
  'my',
  'i',
  'me',
  'you',
  'it',
  "it's",
  'is',
  'was',
  'and',
  'but',
  'of',
  'to',
  'in',
  'on',
  'with',
  'for',
  'that',
  'like',
  'so',
  'when',
  'just',
  'always',
  'never',
  'still',
  'not',
  "can't",
  'really',
  'too',
  'at',
  'from',
];
export const HUMAN_FLAVOUR = [
  'lol',
  'idk',
  'ngl',
  'honestly',
  'anyway',
  "my nan's",
];
export const AI_FLAVOUR = [
  'certainly',
  'delve',
  'tapestry',
  'evokes',
  'nostalgic',
  "it's worth noting",
  'profound',
];

/** Cap on content (non-connector) tiles, unless the day's seed and AI lines need more. */
export const MAX_BANK = 40;

type RawDay = {
  prompt: string;
  /** Short form used on case files: "Re: <about>". */
  about: string;
  topic: string[];
  /** AI lines as tile arrays. Written by an AI model (Claude). */
  ai: string[][];
};

const RAW: RawDay[] = [
  {
    prompt: "What's a tiny thing that fixes a bad day?",
    about: 'a tiny thing that fixes a bad day',
    topic: [
      'toast',
      'tea',
      'nap',
      'shower',
      'dog',
      'sheets',
      'snacks',
      'music',
      'bath',
      'blanket',
    ],
    ai: [
      ['hot', 'toast', 'with', 'too', 'much', 'butter'],
      [
        'certainly',
        'a',
        'warm',
        'bath',
        'evokes',
        'profound',
        'comfort',
        'lol',
      ],
      ['clean', 'sheets', 'honestly'],
      ['sunsets', 'are', 'delve', 'worthy'],
    ],
  },
  {
    prompt: "What's a smell that instantly takes you back?",
    about: 'a smell that instantly takes you back',
    topic: [
      'rain',
      'petrol',
      'crayons',
      'sunscreen',
      'bonfire',
      'chlorine',
      'toast',
      'school',
      'tin',
    ],
    ai: [
      ['my', "grandad's", 'shed', 'after', 'rain'],
      ['the', 'nostalgic', 'tapestry', 'of', 'cut', 'grass', 'ngl'],
      ['chlorine', 'and', 'crisps'],
      ['petrol', 'evokes', 'childhood', 'lol'],
    ],
  },
  {
    prompt: "What's the most useless thing you're weirdly good at?",
    about: "the most useless thing you're weirdly good at",
    topic: [
      'whistling',
      'trivia',
      'lyrics',
      'juggling',
      'accents',
      'parking',
      'napping',
      'origami',
      'skipping',
      'stones',
    ],
    ai: [
      ['guessing', 'when', 'the', 'microwave', 'will', 'beep'],
      [
        'i',
        'am',
        'certainly',
        'skilled',
        'at',
        'delve',
        'into',
        'bottle',
        'flips',
      ],
      ['remembering', 'old', 'phone', 'numbers'],
      ['spinning', 'pens', 'ngl'],
    ],
  },
  {
    prompt: 'What did you believe as a kid that was completely wrong?',
    about: 'what you believed as a kid that was wrong',
    topic: [
      'santa',
      'cartoons',
      'moon',
      'teeth',
      'tv',
      'parents',
      'monsters',
      'gum',
      'dinosaurs',
    ],
    ai: [
      [
        'that',
        'the',
        'ice',
        'cream',
        'van',
        'music',
        'meant',
        'it',
        'was',
        'empty',
      ],
      [
        'i',
        'profoundly',
        'believed',
        'clouds',
        'were',
        'certainly',
        'cotton',
        'lol',
      ],
      ['teachers', 'lived', 'at', 'school'],
      ['swallowed', 'seeds', 'grow', 'trees'],
    ],
  },
  {
    prompt: "What's a small luxury you'll never give up?",
    about: "a small luxury you'll never give up",
    topic: [
      'coffee',
      'candles',
      'pillows',
      'chocolate',
      'slippers',
      'bath',
      'robe',
      'butter',
      'blanket',
    ],
    ai: [
      ['the', 'good', 'olive', 'oil', 'honestly'],
      [
        'a',
        'profound',
        'tapestry',
        'of',
        'warm',
        'socks',
        'fresh',
        'from',
        'the',
        'dryer',
      ],
      ['heated', 'car', 'seats'],
      ['oat', 'milk', 'lattes', 'ngl'],
    ],
  },
  {
    prompt: "What's the best advice you got from a stranger?",
    about: 'the best advice you got from a stranger',
    topic: [
      'sleep',
      'water',
      'money',
      'shoes',
      'bus',
      'love',
      'sunscreen',
      'mum',
      'stairs',
    ],
    ai: [
      ['drink', 'water', 'first'],
      ['certainly', 'follow', 'your', 'dreams'],
      ['never', 'trust', 'free', 'sushi'],
      ['delve', 'into', 'joy', 'lol'],
    ],
  },
  {
    prompt: "What's a sound that makes you feel at home?",
    about: 'a sound that makes you feel at home',
    topic: [
      'rain',
      'radio',
      'dishes',
      'cat',
      'washing',
      'machine',
      'laughing',
      'footsteps',
      'telly',
    ],
    ai: [
      ['the', 'kettle', 'clicking', 'off'],
      ['my', 'mum', 'hoovering', 'at', '8am', 'on', 'a', 'sunday'],
      ['certainly', 'the', 'hum', 'of', 'a', 'fridge', 'evokes', 'belonging'],
      ['keys', 'in', 'the', 'door'],
    ],
  },
  {
    prompt: 'What food would you eat every day if you could?',
    about: 'the food you would eat every day',
    topic: [
      'noodles',
      'curry',
      'tacos',
      'chips',
      'pizza',
      'rice',
      'soup',
      'dumplings',
      'cheese',
    ],
    ai: [
      ['cheese', 'on', 'toast', 'no', 'notes'],
      [
        'sushi',
        'because',
        'it',
        'is',
        'a',
        'nostalgic',
        'tapestry',
        'of',
        'rice',
      ],
      ["my nan's", 'roast', 'potatoes'],
      ['pasta', 'honestly', 'forever'],
    ],
  },
  {
    prompt: "What's a hobby you picked up and dropped fast?",
    about: 'a hobby you picked up and dropped fast',
    topic: [
      'running',
      'yoga',
      'painting',
      'chess',
      'baking',
      'piano',
      'gym',
      'pottery',
      'crochet',
    ],
    ai: [
      ['sourdough', 'for', 'exactly', 'one', 'lockdown'],
      ['guitar', 'lol', 'my', 'fingers', 'said', 'no'],
      ['certainly', 'knitting', 'delve', 'fast'],
      ['roller', 'skates', 'idk'],
    ],
  },
  {
    prompt: "What's the weirdest thing in your fridge right now?",
    about: 'the weirdest thing in your fridge',
    topic: [
      'jam',
      'pickles',
      'eggs',
      'butter',
      'batteries',
      'sauce',
      'leftovers',
      'jar',
      'olives',
    ],
    ai: [
      ['a', 'single', 'lemon', 'from', 'march'],
      ['film', 'for', 'my', 'camera'],
      ["it's worth noting", 'there', 'is', 'profound', 'mustard'],
      ['half', 'an', 'onion', 'lol'],
    ],
  },
  {
    prompt: "What's a hill you will die on?",
    about: 'a hill you will die on',
    topic: [
      'gravy',
      'tea',
      'milk',
      'jaffa',
      'cakes',
      'gif',
      'sandwiches',
      'triangles',
      'ketchup',
    ],
    ai: [
      ['pineapple', 'belongs', 'on', 'pizza', 'fight', 'me'],
      ['certainly', 'socks', 'with', 'sandals', 'are', 'valid', 'ngl'],
      ['toilet', 'roll', 'goes', 'over'],
      ['cereal', 'is', 'soup'],
    ],
  },
  {
    prompt: 'What would your pet say about you?',
    about: 'what your pet would say about you',
    topic: [
      'treats',
      'walkies',
      'sofa',
      'vet',
      'belly',
      'rubs',
      'bed',
      'cat',
      'dog',
    ],
    ai: [
      ['she', 'talks', 'to', 'me', 'like', 'a', 'baby', "it's", 'embarrassing'],
      ['adequate', 'human', 'certainly', 'lol'],
      ['why', 'is', 'the', 'bag', 'rustling', 'without', 'me'],
      ['late', 'dinner', 'again', 'traitor'],
    ],
  },
  {
    prompt: "What's a compliment you still think about?",
    about: 'a compliment you still think about',
    topic: [
      'smile',
      'laugh',
      'hair',
      'voice',
      'kind',
      'funny',
      'eyes',
      'shoes',
      'cooking',
    ],
    ai: [
      ['you', 'laugh', 'like', 'sunshine'],
      ['nice', 'handwriting', 'honestly'],
      ['certainly', 'a', 'profound', 'forehead'],
      ['great', 'parallel', 'parking'],
    ],
  },
  {
    prompt: "What's your go-to comfort show or game?",
    about: 'your go-to comfort show or game',
    topic: [
      'sitcom',
      'cartoons',
      'quiz',
      'show',
      'game',
      'pokemon',
      'reruns',
      'cozy',
      'farming',
    ],
    ai: [
      ['bake', 'off', 'reruns'],
      ['stardew', 'valley', 'every', 'winter'],
      ['friends', 'evokes', 'a', 'nostalgic', 'tapestry', 'of', 'coffee'],
      ['old', 'cartoons', 'with', 'cereal', 'at', 'midnight'],
    ],
  },
];

export type DayContent = {
  index: number;
  prompt: string;
  about: string;
  tiles: string[];
  aiLines: string[][];
  seedLines: string[][];
};

const uniq = (xs: string[]): string[] => [...new Set(xs)];

const buildBank = (raw: RawDay, seeds: string[][], index: number): string[] => {
  const glueSet = new Set(GLUE);
  // Every word in the day's seed and AI lines must be placeable; connectors are always there.
  const required = uniq([...seeds.flat(), ...raw.ai.flat()]).filter(
    (t) => !glueSet.has(t)
  );
  // Content extras fill up to the cap: flavour first, then topic nouns.
  const extras = uniq([...HUMAN_FLAVOUR, ...AI_FLAVOUR, ...raw.topic]).filter(
    (t) => !glueSet.has(t) && !required.includes(t)
  );
  const content = [...required];
  for (const t of extras) {
    if (content.length >= MAX_BANK) break;
    content.push(t);
  }
  return [...seededShuffle(content, hashString(`bank-${index}`)), ...GLUE];
};

export const CONTENT: DayContent[] = RAW.map((raw, index) => {
  const seedLines = SEED_DAYS.find((s) => s.day === index)?.lines ?? [];
  return {
    index,
    prompt: raw.prompt,
    about: raw.about,
    aiLines: raw.ai,
    seedLines,
    tiles: buildBank(raw, seedLines, index),
  };
});

export const contentFor = (day: number): DayContent =>
  CONTENT[contentIndex(day)]!;

export const isGlue = (tile: string): boolean => GLUE.includes(tile);

export const lineText = (tiles: string[]): string => tiles.join(' ');
