// Unlockable ability buttons. Hero gets a choice of two every 3 levels.

export type AbilityId =
  | "whirlwind"
  | "arrowstorm"
  | "dash"
  | "nova"
  | "mend"
  | "chain"
  | "meteor"
  | "firewall"
  | "prismbeam"
  | "voidrift"
  | "thunderclap"
  | "blight"
  | "tempest"
  | "judgment"
  | "rimespikes"
  | "lifedrain"
  | "quake"
  | "mirrorblades"
  | "emberbomb"
  | "timewarp"
  | "starfall"
  | "gravitywell"
  | "sanctuary"
  | "solarflare"
  | "phantomstrike"
  | "abyssmaw"
  | "spiritwolves"
  | "runechains"
  | "cometlance"
  | "eclipse"
  | "tidalwrath"
  | "seraphwings"
  | "stormcall"
  | "obsidianspire"
  | "wyrmbreath"
  | "hexcircle"
  // mythic set — only offered once you have culled enough monsters
  | "ragnarok"
  | "singularity"
  | "dragonfall"
  | "aegisruin"
  | "soulharvest"
  | "chronosever"
  | "celestialrain"
  | "oblivionrift";


export interface AbilityDef {
  id: AbilityId;
  name: string;
  desc: string;
  icon: string;
  /** Sprite key for the painted ability art (see sprites.ts). */
  art: string;
  cooldown: number; // seconds
  color: string;
  /** mythic attack form — rarer, stronger, unlocked by a kill count */
  mythic?: boolean;
  /** monsters that must be slain in the run before this can be offered */
  killReq?: number;
}


export const ABILITIES: AbilityDef[] = [
  {
    id: "whirlwind",
    name: "Whirlwind",
    desc: "Spin for heavy damage all around you",
    icon: "🌀",
    art: "ability-whirlwind",
    cooldown: 8,
    color: "#c08bff",
  },
  {
    id: "arrowstorm",
    name: "Storm Volley",
    desc: "Fire projectiles in every direction",
    icon: "✳",
    art: "ability-arrowstorm",
    cooldown: 10,
    color: "#9fd8ff",
  },
  {
    id: "dash",
    name: "Shadow Dash",
    desc: "Blink forward, hurting everything you cross",
    icon: "»",
    art: "ability-dash",
    cooldown: 6,
    color: "#ffd479",
  },
  {
    id: "nova",
    name: "Frost Nova",
    desc: "Chill nearby monsters, slowing them",
    icon: "❄",
    art: "ability-nova",
    cooldown: 12,
    color: "#8fe6ff",
  },
  {
    id: "mend",
    name: "Mend",
    desc: "Restore 35 health instantly",
    icon: "✚",
    art: "ability-mend",
    cooldown: 22,
    color: "#7ee0a8",
  },
  {
    id: "chain",
    name: "Chain Bolt",
    desc: "Lightning strikes up to 5 monsters",
    icon: "⚡",
    art: "ability-chain",
    cooldown: 9,
    color: "#ffe066",
  },
  {
    id: "meteor",
    name: "Meteor Fall",
    desc: "Three meteors crash down around you",
    icon: "☄",
    art: "ability-meteor",
    cooldown: 14,
    color: "#ff7043",
  },
  {
    id: "firewall",
    name: "Cinder Wall",
    desc: "A burning wall that scorches anything crossing it",
    icon: "🔥",
    art: "ability-firewall",
    cooldown: 13,
    color: "#ff9f43",
  },
  {
    id: "prismbeam",
    name: "Prism Beam",
    desc: "A piercing beam of light through everything ahead",
    icon: "☀",
    art: "ability-prismbeam",
    cooldown: 11,
    color: "#fff1a8",
  },
  {
    id: "voidrift",
    name: "Void Rift",
    desc: "Tears a rift that drags monsters in and crushes them",
    icon: "◉",
    art: "ability-voidrift",
    cooldown: 16,
    color: "#ff4fd8",
  },
  {
    id: "thunderclap",
    name: "Thunderclap",
    desc: "A shockwave that stuns and blasts everything near",
    icon: "☇",
    art: "ability-thunderclap",
    cooldown: 12,
    color: "#e8e2ff",
  },
  {
    id: "blight",
    name: "Blight Cloud",
    desc: "A poison cloud that rots monsters over time",
    icon: "☠",
    art: "ability-blight",
    cooldown: 15,
    color: "#8ddb5a",
  },
  {
    id: "tempest",
    name: "Tempest Cyclone",
    desc: "A roaming cyclone drags monsters in and shreds them",
    icon: "🌪",
    art: "ability-tempest",
    cooldown: 14,
    color: "#4fd98b",
  },
  {
    id: "judgment",
    name: "Sky Judgment",
    desc: "Pillars of holy light smash the five nearest monsters",
    icon: "†",
    art: "ability-judgment",
    cooldown: 15,
    color: "#ffe14f",
  },
  {
    id: "rimespikes",
    name: "Rime Spikes",
    desc: "A line of ice spikes erupts ahead, freezing what it hits",
    icon: "❆",
    art: "ability-rimespikes",
    cooldown: 12,
    color: "#63c6ff",
  },
  {
    id: "lifedrain",
    name: "Life Drain",
    desc: "Siphon health from every monster around you",
    icon: "❥",
    art: "ability-lifedrain",
    cooldown: 18,
    color: "#ff5a7a",
  },
  {
    id: "quake",
    name: "Seismic Quake",
    desc: "Shockwave rings hurl monsters back and crack the ground",
    icon: "⛰",
    art: "ability-quake",
    cooldown: 13,
    color: "#ff8c3a",
  },
  {
    id: "mirrorblades",
    name: "Mirror Blades",
    desc: "Twelve spectral blades burst outward and return",
    icon: "✧",
    art: "ability-mirrorblades",
    cooldown: 12,
    color: "#c9b8ff",
  },
  {
    id: "emberbomb",
    name: "Ember Bomb",
    desc: "Lob a bomb that detonates in a huge burning blast",
    icon: "💣",
    art: "ability-emberbomb",
    cooldown: 11,
    color: "#ff6b2c",
  },
  {
    id: "timewarp",
    name: "Time Warp",
    desc: "Freeze the flow of time — monsters crawl for 5 seconds",
    icon: "⏳",
    art: "ability-timewarp",
    cooldown: 20,
    color: "#57d8ff",
  },
  {
    id: "starfall",
    name: "Starfall",
    desc: "Six falling stars smash the field around you",
    icon: "★",
    art: "ability-starfall",
    cooldown: 14,
    color: "#ffd84f",
  },
  {
    id: "gravitywell",
    name: "Gravity Well",
    desc: "Drags every nearby monster into a crushing singularity",
    icon: "◍",
    art: "ability-gravitywell",
    cooldown: 16,
    color: "#a06bff",
  },
  {
    id: "sanctuary",
    name: "Sanctuary",
    desc: "Heal 45 health and become untouchable for 3 seconds",
    icon: "⛨",
    art: "ability-sanctuary",
    cooldown: 24,
    color: "#ffe9a8",
  },
  {
    id: "solarflare",
    name: "Solar Flare",
    desc: "A blinding sun burst that scorches and burns the ground",
    icon: "☼",
    art: "ability-solarflare",
    cooldown: 13,
    color: "#ffb03a",
  },
  {
    id: "phantomstrike",
    name: "Phantom Strike",
    desc: "Spectral daggers hunt down the eight nearest monsters",
    icon: "†",
    art: "ability-phantomstrike",
    cooldown: 11,
    color: "#7fdcff",
  },
  {
    id: "abyssmaw",
    name: "Abyss Maw",
    desc: "A shadow maw erupts ahead, dragging monsters into its teeth",
    icon: "◗",
    art: "ability-abyssmaw",
    cooldown: 15,
    color: "#b14dff",
  },
  {
    id: "spiritwolves",
    name: "Spirit Wolves",
    desc: "Three spectral wolves charge out and tear back through the pack",
    icon: "🐺",
    art: "ability-spiritwolves",
    cooldown: 12,
    color: "#4fc9ff",
  },
  {
    id: "runechains",
    name: "Rune Chains",
    desc: "Golden chains bind and shock the six nearest monsters",
    icon: "⛓",
    art: "ability-runechains",
    cooldown: 13,
    color: "#ffc247",
  },
  {
    id: "cometlance",
    name: "Comet Lance",
    desc: "Hurl a burning lance that pierces the entire field",
    icon: "➤",
    art: "ability-cometlance",
    cooldown: 12,
    color: "#8ff0ff",
  },
  {
    id: "eclipse",
    name: "Eclipse",
    desc: "The sun goes dark — everything near is scorched and slowed",
    icon: "◑",
    art: "ability-eclipse",
    cooldown: 18,
    color: "#a24dff",
  },
  {
    id: "tidalwrath",
    name: "Tidal Wrath",
    desc: "A crashing wave rolls ahead, drowning and shoving everything it hits",
    icon: "🌊",
    art: "ability-tidalwrath",
    cooldown: 12,
    color: "#3fb8ff",
  },
  {
    id: "seraphwings",
    name: "Seraph Wings",
    desc: "Feather blades scatter outward while you heal and soar untouched",
    icon: "🕊",
    art: "ability-seraphwings",
    cooldown: 17,
    color: "#ffd9a8",
  },
  {
    id: "stormcall",
    name: "Storm Call",
    desc: "Ten lightning bolts hammer random points across the field",
    icon: "⚡",
    art: "ability-stormcall",
    cooldown: 14,
    color: "#7fb8ff",
  },
  {
    id: "obsidianspire",
    name: "Obsidian Spires",
    desc: "Black spires erupt in a ring, impaling and stunning what they catch",
    icon: "▲",
    art: "ability-obsidianspire",
    cooldown: 13,
    color: "#b06bff",
  },
  {
    id: "wyrmbreath",
    name: "Wyrm Breath",
    desc: "A cone of dragonfire that scorches the ground ahead of you",
    icon: "🐲",
    art: "ability-wyrmbreath",
    cooldown: 11,
    color: "#ff8a2c",
  },
  {
    id: "hexcircle",
    name: "Hex Circle",
    desc: "A cursed sigil that saps, slows and steadily rots everything inside",
    icon: "☾",
    art: "ability-hexcircle",
    cooldown: 15,
    color: "#ff4fb0",
  },
  /* ---------------- mythic set ----------------
     Rarer attack forms. They only enter the choice pool once the run's kill
     count clears their threshold, so they have to be earned in the field. */
  {
    id: "ragnarok",
    name: "Ragnarok Beam",
    desc: "A world-splitting golden beam that erases everything in a line",
    icon: "⟶",
    art: "ability-ragnarok",
    cooldown: 16,
    color: "#ffd479",
    mythic: true,
    killReq: 150,
  },
  {
    id: "singularity",
    name: "Void Singularity",
    desc: "Collapse a black star that drags monsters in, then detonates",
    icon: "⊙",
    art: "ability-singularity",
    cooldown: 18,
    color: "#a24dff",
    mythic: true,
    killReq: 250,
  },
  {
    id: "dragonfall",
    name: "Dragon Cataclysm",
    desc: "A spectral dragon rains twelve burning meteors across the field",
    icon: "🐉",
    art: "ability-dragonfall",
    cooldown: 22,
    color: "#ff7a3c",
    mythic: true,
    killReq: 400,
  },
  {
    id: "aegisruin",
    name: "Aegis of Ruin",
    desc: "Unbreakable for 5s while a searing ruin ring burns all around you",
    icon: "✹",
    art: "ability-aegisruin",
    cooldown: 24,
    color: "#f0c14b",
    mythic: true,
    killReq: 600,
  },
  {
    id: "soulharvest",
    name: "Soul Harvest",
    desc: "Reap every soul on screen — heavy damage that heals you per kill",
    icon: "☾",
    art: "ability-soulharvest",
    cooldown: 20,
    color: "#c08bff",
    mythic: true,
    killReq: 850,
  },
  {
    id: "chronosever",
    name: "Chrono Sever",
    desc: "Time snaps: everything freezes for 4s and takes a colossal strike",
    icon: "⧗",
    art: "ability-chronosever",
    cooldown: 26,
    color: "#8ff0ff",
    mythic: true,
    killReq: 1200,
  },
  {
    id: "celestialrain",
    name: "Celestial Rain",
    desc: "Twenty golden stars pour from the sky and heal you for every strike",
    icon: "✵",
    art: "ability-celestialrain",
    cooldown: 21,
    color: "#ffd479",
    mythic: true,
    killReq: 500,
  },
  {
    id: "oblivionrift",
    name: "Oblivion Rift",
    desc: "A rift devours the field, pulling monsters in and erasing the weak",
    icon: "◈",
    art: "ability-oblivionrift",
    cooldown: 25,
    color: "#8a3cff",
    mythic: true,
    killReq: 1000,
  },
];

/** Mythic attack forms, in unlock order. */
export const MYTHIC_ABILITIES = () => ABILITIES.filter((a) => a.mythic);



export const abilityById = (id: AbilityId) => ABILITIES.find((a) => a.id === id)!;

/* ---------------- ability tiers ----------------
   Every special attack can be upgraded twice (Lv 1-3). Each level transforms
   the move: new name, shifted colour, bigger blast and extra projections. */

export interface AbilityTier {
  level: number;
  name: string;
  color: string;
  /** damage multiplier */
  dmg: number;
  /** radius / reach multiplier */
  scale: number;
  /** cooldown multiplier */
  cd: number;
  /** extra copies of the pattern (rotated arcs / spread shots) */
  extra: number;
}

const hex = (c: string) => {
  const s = c.replace("#", "");
  const n = parseInt(s.length === 3 ? s.split("").map((x) => x + x).join("") : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const to = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${to(r1, r2)}${to(g1, g2)}${to(b1, b2)}`;
};

export const ABILITY_MAX_LEVEL = 3;

export function abilityTier(def: AbilityDef, level: number): AbilityTier {
  const lvl = Math.max(1, Math.min(ABILITY_MAX_LEVEL, level || 1));
  if (lvl === 1)
    return { level: 1, name: def.name, color: def.color, dmg: 1, scale: 1, cd: 1, extra: 0 };
  if (lvl === 2)
    return {
      level: 2,
      name: `Greater ${def.name}`,
      color: mix(def.color, "#ffffff", 0.28),
      dmg: 1.6,
      scale: 1.25,
      cd: 0.85,
      extra: 1,
    };
  return {
    level: 3,
    name: `${def.name} Ascendant`,
    color: mix(def.color, "#ffd479", 0.45),
    dmg: 2.4,
    scale: 1.55,
    cd: 0.7,
    extra: 2,
  };
}
