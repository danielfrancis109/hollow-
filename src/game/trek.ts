// "The Long Trek" — a left-to-right journey mode. You march east across a
// stage, cracking chests along the road, while the roster grows meaner the
// closer you get to the far end. Every level finishes with a boss; every fifth
// level finishes with a Mega Boss and a very large purse of gold.

export interface TrekLevel {
  index: number;
  name: string;
  /** world distance to the finish line, in pixels */
  distance: number;
  /** monsters that roam this stage, easiest first */
  roster: string[];
  /** guardian waiting at the finish line */
  boss: string;
  /** true when the guardian is a Mega Boss (every 5th level) */
  mega: boolean;
  /** chests placed along the road */
  chests: number;
  /** base difficulty multiplier at the start of the run */
  difficulty: number;
  /** gold purse awarded for clearing the level */
  gold: [number, number];
}

const MINIONS = [
  ["slime", "rat", "mite"],
  ["slime", "rat", "mite", "gnat"],
  ["rat", "mite", "spitter", "gnat"],
  ["spitter", "archer", "ghoul", "bomber"],
  ["archer", "ghoul", "bomber", "harrier"],
  ["ghoul", "harrier", "stalker", "wisp"],
  ["wisp", "sniper", "stalker", "brute"],
  ["brute", "hexer", "warlock", "sniper"],
  ["warlock", "mortar", "hexer", "knight"],
  ["knight", "frostshade", "mortar", "brute"],
  ["frostshade", "voidling", "knight", "warlock"],
  ["voidling", "golem", "frostshade", "mortar"],
  ["golem", "bulwark", "voidling", "knight"],
  ["bulwark", "golem", "warden", "voidling"],
  ["bulwark", "warden", "golem", "revenant"],
];

const BOSSES = [
  "mosswarden",
  "verminking",
  "bonechoir",
  "marshfang",
  "behemoth",
  "vaultbreaker",
  "thornqueen",
  "ossuary",
  "emberchampion",
  "overlord",
  "prismarchon",
  "cinderfiend",
  "wastetitan",
  "voidherald",
  "leviathan",
];

const NAMES = [
  "The Ashen Road",
  "Verminhollow Pass",
  "Bonechoir Marches",
  "Fangmire Crossing",
  "The Broken Causeway",
  "Vaultbreaker Deeps",
  "Thornwild Gauntlet",
  "The Ossuary Mile",
  "Emberfall Run",
  "Overlord's Highway",
  "Prismfract Expanse",
  "Cinderwaste Trail",
  "The Wasted March",
  "Voidherald Reach",
  "The Last Horizon",
];

function goldFor(index: number): [number, number] {
  if (index === 5) return [2000, 5000];
  if (index === 10) return [2000, 7000];
  if (index === 15) return [5000, 10000];
  return [120 + index * 90, 260 + index * 180];
}

export const TREK_LEVELS: TrekLevel[] = NAMES.map((name, i) => {
  const index = i + 1;
  const mega = index % 5 === 0;
  return {
    index,
    name,
    distance: 3200 + i * 480,
    roster: MINIONS[i],
    boss: BOSSES[i],
    mega,
    chests: 3 + Math.floor(i / 2),
    difficulty: 1 + i * 0.16,
    gold: goldFor(index),
  };
});

export function trekLevel(index: number): TrekLevel {
  return TREK_LEVELS[Math.max(0, Math.min(TREK_LEVELS.length - 1, index - 1))];
}

/** Rolls the gold purse for a cleared trek level. */
export function trekReward(index: number) {
  const [lo, hi] = trekLevel(index).gold;
  return Math.round(lo + Math.random() * (hi - lo));
}
