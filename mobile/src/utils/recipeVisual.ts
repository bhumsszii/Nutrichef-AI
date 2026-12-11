/** Until real food images exist (a later phase), every dish gets a gradient + emoji "visual". */
const EMOJI_RULES: [RegExp, string][] = [
  [/wrap|roll|burrito/i, '🌯'],
  [/roti|chapati|paratha|naan/i, '🫓'],
  [/bowl|rice|pulao|biryani/i, '🍚'],
  [/stir.?fry|noodle/i, '🥡'],
  [/curry|masala|sabzi|gravy|palak|dal/i, '🍛'],
  [/soup|stew/i, '🍲'],
  [/salad/i, '🥗'],
  [/sandwich|toast/i, '🥪'],
  [/pasta|spaghetti/i, '🍝'],
  [/omelette|omelet|egg|bhurji/i, '🍳'],
];

export function dishEmoji(name: string): string {
  return EMOJI_RULES.find(([re]) => re.test(name))?.[1] ?? '🍽️';
}

const PALETTES: [string, string][] = [
  ['#1E7B57', '#3FC38C'],
  ['#E2552B', '#F2A23A'],
  ['#C0356A', '#F08A5D'],
  ['#6552CC', '#B07CF0'],
  ['#C98A0B', '#F2C14E'],
  ['#2E9B6F', '#A3D977'],
];

export function dishGradient(name: string): [string, string] {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTES[h % PALETTES.length];
}

export const fmtNum = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
