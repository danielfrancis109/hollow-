// Environment props (trees, bushes, rocks, ruins...) and per-map biome sets.

import { getSprite } from "./sprites";

export type PropLoot = "none" | "common" | "rich" | "huge";

export interface PropDef {
  id: string;
  name: string;
  radius: number;
  hp: number; // 0 = indestructible
  solid: boolean; // blocks movement
  loot: PropLoot;
  tall?: boolean; // drawn with a trunk/canopy offset
}

export const PROPS: Record<string, PropDef> = {
  // forest
  tree: { id: "tree", name: "Tree", radius: 20, hp: 0, solid: true, loot: "none", tall: true },
  pine: { id: "pine", name: "Pine", radius: 19, hp: 0, solid: true, loot: "none", tall: true },
  deadtree: { id: "deadtree", name: "Dead Tree", radius: 17, hp: 3, solid: true, loot: "common", tall: true },
  bush: { id: "bush", name: "Bush", radius: 15, hp: 1, solid: false, loot: "common" },
  thornbush: { id: "thornbush", name: "Thorn Bush", radius: 16, hp: 2, solid: false, loot: "common" },
  flowers: { id: "flowers", name: "Wildflowers", radius: 11, hp: 1, solid: false, loot: "none" },
  mushroom: { id: "mushroom", name: "Glow Mushroom", radius: 12, hp: 1, solid: false, loot: "common" },
  stump: { id: "stump", name: "Stump", radius: 14, hp: 2, solid: true, loot: "common" },
  // rock / cave
  rock: { id: "rock", name: "Boulder", radius: 20, hp: 0, solid: true, loot: "none" },
  pebbles: { id: "pebbles", name: "Rubble", radius: 12, hp: 1, solid: false, loot: "none" },
  crystal: { id: "crystal", name: "Crystal", radius: 15, hp: 3, solid: true, loot: "rich" },
  // containers
  crate: { id: "crate", name: "Crate", radius: 16, hp: 1, solid: true, loot: "common" },
  barrel: { id: "barrel", name: "Barrel", radius: 15, hp: 1, solid: true, loot: "common" },
  urn: { id: "urn", name: "Burial Urn", radius: 14, hp: 1, solid: true, loot: "common" },
  cache: { id: "cache", name: "Hidden Cache", radius: 20, hp: 2, solid: true, loot: "rich" },
  // ruins / graves
  pillar: { id: "pillar", name: "Broken Pillar", radius: 18, hp: 0, solid: true, loot: "none", tall: true },
  statue: { id: "statue", name: "Statue", radius: 18, hp: 4, solid: true, loot: "rich", tall: true },
  grave: { id: "grave", name: "Gravestone", radius: 15, hp: 2, solid: true, loot: "common" },
  bones: { id: "bones", name: "Bone Pile", radius: 14, hp: 1, solid: false, loot: "common" },
  brazier: { id: "brazier", name: "Brazier", radius: 13, hp: 2, solid: true, loot: "common", tall: true },
  // ash / ember
  charred: { id: "charred", name: "Charred Trunk", radius: 16, hp: 2, solid: true, loot: "common", tall: true },
  emberrock: { id: "emberrock", name: "Ember Rock", radius: 18, hp: 3, solid: true, loot: "rich" },
  // frost / marsh
  iceshard: { id: "iceshard", name: "Ice Shard", radius: 15, hp: 2, solid: true, loot: "rich" },
  snowrock: { id: "snowrock", name: "Snow Boulder", radius: 19, hp: 0, solid: true, loot: "none" },
  reeds: { id: "reeds", name: "Reeds", radius: 13, hp: 1, solid: false, loot: "none" },
  lilypad: { id: "lilypad", name: "Lily Pad", radius: 14, hp: 1, solid: false, loot: "common" },
  // late-game props
  obelisk: { id: "obelisk", name: "Void Obelisk", radius: 18, hp: 5, solid: true, loot: "rich", tall: true },
  runestone: { id: "runestone", name: "Rune Stone", radius: 16, hp: 3, solid: true, loot: "rich" },
  warbanner: { id: "warbanner", name: "War Banner", radius: 13, hp: 2, solid: false, loot: "common", tall: true },
  ashvent: { id: "ashvent", name: "Ash Vent", radius: 15, hp: 2, solid: false, loot: "common" },
  frostpillar: { id: "frostpillar", name: "Frost Pillar", radius: 17, hp: 4, solid: true, loot: "rich", tall: true },
  glowpod: { id: "glowpod", name: "Glow Pod", radius: 12, hp: 1, solid: false, loot: "rich" },
  webnest: { id: "webnest", name: "Web Nest", radius: 16, hp: 2, solid: false, loot: "common" },
  ruinedcart: { id: "ruinedcart", name: "Ruined Cart", radius: 19, hp: 3, solid: true, loot: "rich" },
  // --- expanded biome scenery ---
  mirestone: { id: "mirestone", name: "Mire Stone", radius: 17, hp: 2, solid: true, loot: "common" },
  bogpod: { id: "bogpod", name: "Bog Pod", radius: 13, hp: 1, solid: false, loot: "common" },
  glasspike: { id: "glasspike", name: "Glass Pike", radius: 15, hp: 3, solid: true, loot: "rich", tall: true },
  skullpile: { id: "skullpile", name: "Skull Pile", radius: 15, hp: 2, solid: false, loot: "common" },
  sandspire: { id: "sandspire", name: "Sand Spire", radius: 16, hp: 2, solid: true, loot: "common", tall: true },
  cactus: { id: "cactus", name: "Bloom Cactus", radius: 14, hp: 2, solid: true, loot: "common", tall: true },
  fernclump: { id: "fernclump", name: "Fern Clump", radius: 15, hp: 1, solid: false, loot: "common" },
  vinecoil: { id: "vinecoil", name: "Vine Coil", radius: 16, hp: 2, solid: false, loot: "common" },
  sporecap: { id: "sporecap", name: "Spore Cap", radius: 14, hp: 1, solid: false, loot: "rich" },
  stormrod: { id: "stormrod", name: "Storm Rod", radius: 13, hp: 3, solid: true, loot: "rich", tall: true },
  thundercrystal: { id: "thundercrystal", name: "Thunder Crystal", radius: 15, hp: 3, solid: true, loot: "rich" },
  saltpillar: { id: "saltpillar", name: "Salt Pillar", radius: 16, hp: 2, solid: true, loot: "common", tall: true },
  coralfan: { id: "coralfan", name: "Coral Fan", radius: 16, hp: 2, solid: false, loot: "common" },
  reefpod: { id: "reefpod", name: "Reef Pod", radius: 13, hp: 1, solid: false, loot: "rich" },
  magmavent: { id: "magmavent", name: "Magma Vent", radius: 15, hp: 2, solid: false, loot: "common" },
  shadowmonolith: { id: "shadowmonolith", name: "Shadow Monolith", radius: 18, hp: 5, solid: true, loot: "rich", tall: true },
  starshard: { id: "starshard", name: "Star Shard", radius: 14, hp: 3, solid: true, loot: "rich" },
  goldidol: { id: "goldidol", name: "Gilded Idol", radius: 17, hp: 4, solid: true, loot: "rich", tall: true },
  tundraspike: { id: "tundraspike", name: "Tundra Spike", radius: 15, hp: 2, solid: true, loot: "common", tall: true },
  bloodthorn: { id: "bloodthorn", name: "Blood Thorn", radius: 15, hp: 2, solid: false, loot: "common" },
  // --- juggernaut props: many hits, huge payout ---
  greatvault: { id: "greatvault", name: "Warded Vault", radius: 30, hp: 14, solid: true, loot: "huge" },
  titangeode: { id: "titangeode", name: "Titan Geode", radius: 32, hp: 18, solid: true, loot: "huge" },
};

export interface Biome {
  id: string;
  name: string;
  ground: string;
  groundAlt: string;
  grid: string;
  accent: string;
  /** prop id -> relative weight */
  set: Record<string, number>;
  /** painted ground tile key (see sprites.ts) */
  tile?: string;
  /** how strongly the painted tile shows through (0-1) */
  tileAlpha?: number;
}

export const BIOMES: Record<string, Biome> = {
  hollowwood: {
    id: "hollowwood",
    name: "Hollowwood",
    ground: "#141b18",
    groundAlt: "#18211c",
    grid: "rgba(150,255,190,0.05)",
    accent: "#7ee0a8",
    set: { tree: 8, bush: 7, flowers: 4, mushroom: 3, stump: 3, rock: 2, crate: 3, barrel: 2 },
    tile: "tile-forest",
    tileAlpha: 0.85,
  },
  barrowfields: {
    id: "barrowfields",
    name: "Barrow Fields",
    ground: "#161320",
    groundAlt: "#1c1729",
    grid: "rgba(200,150,255,0.055)",
    accent: "#c08bff",
    set: { grave: 7, bones: 5, deadtree: 5, urn: 4, pillar: 3, statue: 1, bush: 3, crate: 2 },
    tile: "tile-arcane",
    tileAlpha: 0.5,
  },
  emberwaste: {
    id: "emberwaste",
    name: "Ember Waste",
    ground: "#1d1512",
    groundAlt: "#241813",
    grid: "rgba(255,160,110,0.06)",
    accent: "#ff7a59",
    set: { charred: 7, emberrock: 5, pebbles: 5, brazier: 3, rock: 3, barrel: 2, crate: 2 },
    tile: "tile-ember",
    tileAlpha: 0.6,
  },
  frosthollow: {
    id: "frosthollow",
    name: "Frost Hollow",
    ground: "#121a22",
    groundAlt: "#16212b",
    grid: "rgba(160,220,255,0.07)",
    accent: "#9fd8ff",
    set: { pine: 8, snowrock: 5, iceshard: 4, stump: 3, crate: 2, crystal: 2 },
    tile: "tile-frost",
    tileAlpha: 0.45,
  },
  thornmarsh: {
    id: "thornmarsh",
    name: "Thorn Marsh",
    ground: "#131a15",
    groundAlt: "#172018",
    grid: "rgba(180,255,150,0.05)",
    accent: "#c9e37a",
    set: { thornbush: 8, reeds: 6, lilypad: 4, deadtree: 4, bush: 4, barrel: 2, bones: 2 },
    tile: "tile-forest",
    tileAlpha: 0.6,
  },
  sunkenruins: {
    id: "sunkenruins",
    name: "Sunken Ruins",
    ground: "#12161f",
    groundAlt: "#161c26",
    grid: "rgba(255,220,140,0.05)",
    accent: "#f0c14b",
    set: { pillar: 7, statue: 3, pebbles: 5, crystal: 3, urn: 3, crate: 3, brazier: 2, rock: 3 },
    tile: "tile-arcane",
    tileAlpha: 0.4,
  },
  crystalcaves: {
    id: "crystalcaves",
    name: "Crystal Caves",
    ground: "#141222",
    groundAlt: "#191529",
    grid: "rgba(190,170,255,0.07)",
    accent: "#a98cff",
    set: { crystal: 7, rock: 6, pebbles: 5, mushroom: 4, iceshard: 3, crate: 2 },
    tile: "tile-arcane",
    tileAlpha: 0.6,
  },
  voidreach: {
    id: "voidreach",
    name: "Void Reach",
    ground: "#0f0d1a",
    groundAlt: "#141024",
    grid: "rgba(180,110,255,0.07)",
    accent: "#b14dff",
    set: { obelisk: 6, runestone: 5, pebbles: 4, bones: 4, crystal: 3, glowpod: 3, cache: 2 },
    tile: "tile-arcane",
    tileAlpha: 0.7,
  },
  goldsanctum: {
    id: "goldsanctum",
    name: "Gilded Sanctum",
    ground: "#1a1610",
    groundAlt: "#221c13",
    grid: "rgba(255,210,120,0.06)",
    accent: "#ffd479",
    set: { pillar: 6, statue: 4, warbanner: 5, runestone: 4, brazier: 3, ruinedcart: 3, cache: 2 },
    tile: "tile-ember",
    tileAlpha: 0.35,
  },
  cinderdepths: {
    id: "cinderdepths",
    name: "Cinder Depths",
    ground: "#1c110e",
    groundAlt: "#241410",
    grid: "rgba(255,130,80,0.07)",
    accent: "#ff8a3a",
    set: { ashvent: 7, emberrock: 5, charred: 4, ruinedcart: 3, pebbles: 4, brazier: 3 },
    tile: "tile-ember",
    tileAlpha: 0.75,
  },
  glacierspire: {
    id: "glacierspire",
    name: "Glacier Spire",
    ground: "#101822",
    groundAlt: "#14202c",
    grid: "rgba(150,220,255,0.08)",
    accent: "#9fd8ff",
    set: { frostpillar: 6, iceshard: 6, snowrock: 5, pine: 4, crystal: 3, webnest: 2 },
    tile: "tile-frost",
    tileAlpha: 0.6,
  },
  // ---- expanded stage set: 20 new textured biomes ----
  sunkenmire: {
    id: "sunkenmire", name: "Sunken Mire", ground: "#121a17", groundAlt: "#16211c",
    grid: "rgba(140,220,180,0.05)", accent: "#79d3a6",
    set: { mirestone: 6, bogpod: 6, reeds: 5, lilypad: 4, deadtree: 3, crate: 2, greatvault: 1 },
    tile: "tile-mire", tileAlpha: 0.75,
  },
  obsidianreach: {
    id: "obsidianreach", name: "Obsidian Reach", ground: "#100f14", groundAlt: "#15141b",
    grid: "rgba(200,190,255,0.05)", accent: "#b6a8ff",
    set: { glasspike: 7, rock: 5, pebbles: 5, crystal: 3, cache: 2, titangeode: 1 },
    tile: "tile-obsidian", tileAlpha: 0.8,
  },
  bonefields: {
    id: "bonefields", name: "Bone Fields", ground: "#191712", groundAlt: "#201d17",
    grid: "rgba(255,240,200,0.05)", accent: "#e8dcae",
    set: { skullpile: 7, bones: 6, grave: 4, urn: 3, deadtree: 3, greatvault: 1 },
    tile: "tile-bone", tileAlpha: 0.7,
  },
  duneexpanse: {
    id: "duneexpanse", name: "Dune Expanse", ground: "#1e1810", groundAlt: "#261f15",
    grid: "rgba(255,210,140,0.05)", accent: "#ffcb7a",
    set: { sandspire: 6, cactus: 5, pebbles: 5, bones: 3, ruinedcart: 2, cache: 2 },
    tile: "tile-dune", tileAlpha: 0.7,
  },
  verdanthollow: {
    id: "verdanthollow", name: "Verdant Hollow", ground: "#101a13", groundAlt: "#142017",
    grid: "rgba(160,255,190,0.05)", accent: "#8ff0b0",
    set: { fernclump: 7, tree: 5, flowers: 4, mushroom: 3, bush: 4, crate: 2 },
    tile: "tile-verdant", tileAlpha: 0.8,
  },
  abyssdeep: {
    id: "abyssdeep", name: "Abyssal Deep", ground: "#0c0d16", groundAlt: "#10111d",
    grid: "rgba(120,140,255,0.06)", accent: "#7f9bff",
    set: { obelisk: 6, glowpod: 5, pebbles: 4, bones: 3, runestone: 3, titangeode: 1 },
    tile: "tile-abyss", tileAlpha: 0.85,
  },
  stormplateau: {
    id: "stormplateau", name: "Storm Plateau", ground: "#121623", groundAlt: "#161b2c",
    grid: "rgba(160,200,255,0.06)", accent: "#9ec8ff",
    set: { stormrod: 6, thundercrystal: 5, rock: 4, pebbles: 4, warbanner: 3, cache: 2 },
    tile: "tile-storm", tileAlpha: 0.7,
  },
  fungalwarren: {
    id: "fungalwarren", name: "Fungal Warren", ground: "#151122", groundAlt: "#1a1529",
    grid: "rgba(200,160,255,0.06)", accent: "#c78dff",
    set: { sporecap: 7, mushroom: 6, glowpod: 4, webnest: 3, pebbles: 3, greatvault: 1 },
    tile: "tile-fungal", tileAlpha: 0.8,
  },
  gildedvault: {
    id: "gildedvault", name: "Gilded Vault", ground: "#1b1710", groundAlt: "#231d14",
    grid: "rgba(255,215,130,0.06)", accent: "#ffd479",
    set: { goldidol: 6, pillar: 5, statue: 3, warbanner: 4, cache: 3, greatvault: 2 },
    tile: "tile-gilded", tileAlpha: 0.7,
  },
  fallenruin: {
    id: "fallenruin", name: "Fallen Ruin", ground: "#14161c", groundAlt: "#191c23",
    grid: "rgba(220,220,240,0.05)", accent: "#c9cfe6",
    set: { pillar: 6, statue: 3, pebbles: 5, ruinedcart: 3, urn: 3, crate: 3 },
    tile: "tile-ruin", tileAlpha: 0.75,
  },
  bloodmoor: {
    id: "bloodmoor", name: "Blood Moor", ground: "#1a0f11", groundAlt: "#221315",
    grid: "rgba(255,120,120,0.06)", accent: "#ff6b6b",
    set: { bloodthorn: 7, skullpile: 5, deadtree: 4, bones: 4, thornbush: 3, greatvault: 1 },
    tile: "tile-blood", tileAlpha: 0.7,
  },
  crystalvault: {
    id: "crystalvault", name: "Crystal Vault", ground: "#101722", groundAlt: "#141c2b",
    grid: "rgba(140,220,255,0.07)", accent: "#7fd7ff",
    set: { crystal: 7, thundercrystal: 4, rock: 5, pebbles: 4, iceshard: 3, titangeode: 1 },
    tile: "tile-crystalfloor", tileAlpha: 0.8,
  },
  ashenreach: {
    id: "ashenreach", name: "Ashen Reach", ground: "#171514", groundAlt: "#1d1a18",
    grid: "rgba(255,160,120,0.05)", accent: "#ff9a6a",
    set: { ashvent: 6, charred: 5, emberrock: 4, pebbles: 5, brazier: 3, cache: 2 },
    tile: "tile-ash", tileAlpha: 0.8,
  },
  tundrawaste: {
    id: "tundrawaste", name: "Tundra Waste", ground: "#121a20", groundAlt: "#16212a",
    grid: "rgba(180,225,255,0.06)", accent: "#a8dcff",
    set: { tundraspike: 6, snowrock: 5, iceshard: 4, pine: 4, frostpillar: 3, greatvault: 1 },
    tile: "tile-tundra", tileAlpha: 0.6,
  },
  jungledepths: {
    id: "jungledepths", name: "Jungle Depths", ground: "#0f1a12", groundAlt: "#132016",
    grid: "rgba(150,255,170,0.05)", accent: "#7fe08a",
    set: { vinecoil: 6, fernclump: 5, tree: 5, sporecap: 3, thornbush: 3, cache: 2 },
    tile: "tile-jungle", tileAlpha: 0.8,
  },
  saltflats: {
    id: "saltflats", name: "Salt Flats", ground: "#1b1c1e", groundAlt: "#222325",
    grid: "rgba(255,255,255,0.05)", accent: "#e6ecf2",
    set: { saltpillar: 7, pebbles: 5, bones: 4, ruinedcart: 3, crate: 3, titangeode: 1 },
    tile: "tile-salt", tileAlpha: 0.55,
  },
  coralsunken: {
    id: "coralsunken", name: "Coral Shallows", ground: "#0f1c1e", groundAlt: "#132326",
    grid: "rgba(140,255,240,0.06)", accent: "#5fe3d0",
    set: { coralfan: 7, reefpod: 5, pebbles: 4, pillar: 3, urn: 3, cache: 2 },
    tile: "tile-coral", tileAlpha: 0.75,
  },
  magmacore: {
    id: "magmacore", name: "Magma Core", ground: "#1c0e0a", groundAlt: "#24120c",
    grid: "rgba(255,120,60,0.07)", accent: "#ff7a3a",
    set: { magmavent: 7, emberrock: 5, charred: 4, ashvent: 4, brazier: 2, titangeode: 1 },
    tile: "tile-magma", tileAlpha: 0.85,
  },
  shadowveil: {
    id: "shadowveil", name: "Shadow Veil", ground: "#0d0d11", groundAlt: "#111118",
    grid: "rgba(180,180,220,0.05)", accent: "#a9a9d6",
    set: { shadowmonolith: 6, obelisk: 4, bones: 4, pebbles: 5, runestone: 3, greatvault: 1 },
    tile: "tile-shadow", tileAlpha: 0.85,
  },
  celestialspan: {
    id: "celestialspan", name: "Celestial Span", ground: "#191720", groundAlt: "#201d29",
    grid: "rgba(255,235,180,0.06)", accent: "#ffe6a3",
    set: { starshard: 6, pillar: 5, statue: 3, runestone: 4, glowpod: 3, greatvault: 1 },
    tile: "tile-celestial", tileAlpha: 0.6,
  },
};

export const BIOME_IDS = Object.keys(BIOMES);

/** Campaign levels each declare a theme; this resolves it (with a safe fallback). */
export function biomeForLevel(index: number, theme?: string): Biome {
  if (theme && BIOMES[theme]) return BIOMES[theme];
  const order = [
    "hollowwood",
    "hollowwood",
    "sunkenruins",
    "thornmarsh",
    "barrowfields",
    "emberwaste",
    "sunkenruins",
    "thornmarsh",
    "barrowfields",
    "crystalcaves",
    "emberwaste",
    "frosthollow",
  ];
  return BIOMES[order[(index - 1 + order.length) % order.length]] ?? BIOMES.hollowwood;
}

export function weightedPropId(set: Record<string, number>, rng: () => number) {
  let total = 0;
  for (const k in set) total += set[k];
  let r = rng() * total;
  for (const k in set) {
    r -= set[k];
    if (r <= 0) return k;
  }
  return Object.keys(set)[0];
}

/** Deterministic RNG so streamed survival chunks stay stable. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number, seed = 1) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Which biome a survival region belongs to (regions are 4x4 chunks). */
export function biomeForRegion(rx: number, ry: number, seed: number): Biome {
  const id = BIOME_IDS[hash2(rx, ry, seed) % BIOME_IDS.length];
  return BIOMES[id];
}

// ---------------- drawing ----------------

/** Props that render from painted artwork instead of canvas shapes. */
const PROP_ART: Record<string, string> = {
  crate: "prop-crate",
  barrel: "prop-crate",
  cache: "prop-chest",
  urn: "prop-chest",
  rock: "prop-rocks",
  emberrock: "prop-rocks",
  snowrock: "prop-rocks",
  crystal: "prop-rocks",
  tree: "prop-tree",
  pine: "prop-tree",
  brazier: "prop-lamp",
  pillar: "prop-lamp",
  greatvault: "prop-greatvault",
  titangeode: "prop-titangeode",
};

/** Width as a multiple of the prop radius — deliberately modest. */
const PROP_ART_SCALE: Record<string, number> = {
  crate: 2.0,
  barrel: 1.9,
  cache: 2.2,
  urn: 1.7,
  rock: 2.1,
  emberrock: 2.1,
  snowrock: 2.1,
  crystal: 1.8,
  tree: 2.4,
  pine: 2.3,
  brazier: 1.6,
  pillar: 1.7,
  greatvault: 2.6,
  titangeode: 2.6,
};

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke: string) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function trunk(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.fillRect(x - w / 2, y - h, w, h);
}

/** Draws a prop in screen space. `t` animates gentle sway. */
function drawPropBody(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  radius: number,
  accent: string,
  t: number,
) {
  const sway = Math.sin(t * 1.2 + x * 0.02) * 1.2;
  shadow(ctx, x, y, radius);
  // painted art for the props that have it — kept small so the arena stays readable
  const artKey = PROP_ART[kind];
  if (artKey) {
    const img = getSprite(artKey);
    if (img) {
      const scale = PROP_ART_SCALE[kind] ?? 2.1;
      const w = radius * scale;
      const h = (w * img.naturalHeight) / img.naturalWidth;
      ctx.drawImage(img, x - w / 2 + sway * 0.4, y - h + radius * 0.22, w, h);
      return;
    }
  }
  ctx.save();
  switch (kind) {
    case "tree": {
      trunk(ctx, x, y, 8, 18, "#5a4029");
      blob(ctx, x + sway, y - 30, radius * 1.05, "#2f6b45", "#1c4029");
      blob(ctx, x - radius * 0.55 + sway, y - 20, radius * 0.65, "#357a4d", "#1c4029");
      blob(ctx, x + radius * 0.55 + sway, y - 22, radius * 0.6, "#2b6140", "#1c4029");
      break;
    }
    case "pine": {
      trunk(ctx, x, y, 7, 14, "#4a3626");
      ctx.fillStyle = "#2b5f57";
      ctx.strokeStyle = "#17352f";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const cy = y - 12 - i * 13;
        const cr = radius * (1 - i * 0.22);
        ctx.beginPath();
        ctx.moveTo(x + sway, cy - 20);
        ctx.lineTo(x - cr + sway, cy);
        ctx.lineTo(x + cr + sway, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(230,245,255,0.5)";
      ctx.beginPath();
      ctx.arc(x + sway, y - 50, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "deadtree":
    case "charred": {
      const col = kind === "charred" ? "#2b2320" : "#4a3a2c";
      trunk(ctx, x, y, 9, 34, col);
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x - 16 + sway, y - 40);
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x + 15 + sway, y - 34);
      ctx.stroke();
      if (kind === "charred") {
        ctx.fillStyle = "rgba(255,120,60,0.7)";
        ctx.beginPath();
        ctx.arc(x + 2, y - 8 + Math.sin(t * 3) * 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "bush":
      blob(ctx, x - 6 + sway, y - 6, radius * 0.72, "#2f6b45", "#1c4029");
      blob(ctx, x + 7 + sway, y - 8, radius * 0.66, "#357a4d", "#1c4029");
      blob(ctx, x + sway, y - 14, radius * 0.6, "#3d8a58", "#1c4029");
      break;
    case "thornbush":
      blob(ctx, x + sway, y - 8, radius * 0.85, "#3b4a26", "#212d15");
      ctx.strokeStyle = "#c9e37a";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 0.2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 6, y - 8 + Math.sin(a) * 6);
        ctx.lineTo(x + Math.cos(a) * radius, y - 8 + Math.sin(a) * radius);
        ctx.stroke();
      }
      break;
    case "flowers":
      ctx.strokeStyle = "#3d8a58";
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 7, y);
        ctx.lineTo(x + i * 7 + sway, y - 12);
        ctx.stroke();
        ctx.fillStyle = i === 0 ? "#ffd479" : i < 0 ? "#ff9ecb" : "#9fd8ff";
        ctx.beginPath();
        ctx.arc(x + i * 7 + sway, y - 14, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "mushroom":
      for (let i = -1; i <= 1; i += 2) {
        ctx.fillStyle = "#e8e2c8";
        ctx.fillRect(x + i * 6 - 2, y - 12, 4, 12);
        ctx.fillStyle = i < 0 ? "#a98cff" : "#7cd6ff";
        ctx.beginPath();
        ctx.ellipse(x + i * 6, y - 13, 8, 6, 0, Math.PI, 0);
        ctx.fill();
      }
      ctx.globalAlpha = 0.25;
      blob(ctx, x, y - 12, radius, accent, "transparent");
      ctx.globalAlpha = 1;
      break;
    case "stump":
      ctx.fillStyle = "#5a4029";
      ctx.strokeStyle = "#3a2718";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 6, radius * 0.8, radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7a5a3a";
      ctx.beginPath();
      ctx.ellipse(x, y - 9, radius * 0.5, radius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "rock":
    case "snowrock": {
      const fill = kind === "snowrock" ? "#c7d8e6" : "#4d4a5c";
      const stroke = kind === "snowrock" ? "#8fa6bb" : "#332f40";
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius, y);
      ctx.lineTo(x - radius * 0.6, y - radius * 0.9);
      ctx.lineTo(x + radius * 0.2, y - radius * 1.05);
      ctx.lineTo(x + radius, y - radius * 0.3);
      ctx.lineTo(x + radius * 0.7, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "emberrock":
      ctx.fillStyle = "#3a2420";
      ctx.strokeStyle = "#ff7a59";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius, y);
      ctx.lineTo(x - radius * 0.4, y - radius);
      ctx.lineTo(x + radius * 0.7, y - radius * 0.6);
      ctx.lineTo(x + radius * 0.8, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(255,150,80,${0.5 + Math.sin(t * 4) * 0.25})`;
      ctx.beginPath();
      ctx.arc(x, y - radius * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "pebbles":
      for (let i = -1; i <= 1; i++) blob(ctx, x + i * 9, y - 3 - (i === 0 ? 4 : 0), 5, "#4d4a5c", "#332f40");
      break;
    case "crystal":
    case "iceshard": {
      const fill = kind === "crystal" ? "#a98cff" : "#9fd8ff";
      ctx.fillStyle = fill;
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.9;
      for (const off of [-7, 4]) {
        ctx.beginPath();
        ctx.moveTo(x + off, y);
        ctx.lineTo(x + off - 6, y - radius * 0.7);
        ctx.lineTo(x + off, y - radius * 1.5);
        ctx.lineTo(x + off + 6, y - radius * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "crate":
      ctx.fillStyle = "#6b4f30";
      ctx.strokeStyle = "#a37a48";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(x - radius, y - radius * 1.6, radius * 2, radius * 1.7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - radius, y - radius * 1.6);
      ctx.lineTo(x + radius, y);
      ctx.moveTo(x + radius, y - radius * 1.6);
      ctx.lineTo(x - radius, y);
      ctx.stroke();
      break;
    case "barrel":
      ctx.fillStyle = "#6b4f30";
      ctx.strokeStyle = "#a37a48";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - radius, radius * 0.9, radius * 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.85, y - radius * 1.2);
      ctx.lineTo(x + radius * 0.85, y - radius * 1.2);
      ctx.moveTo(x - radius * 0.85, y - radius * 0.7);
      ctx.lineTo(x + radius * 0.85, y - radius * 0.7);
      ctx.stroke();
      break;
    case "urn":
      ctx.fillStyle = "#5b4a63";
      ctx.strokeStyle = "#c08bff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.9, radius * 0.8, radius * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x - radius * 0.5, y - radius * 2.1, radius, radius * 0.5);
      break;
    case "cache":
      ctx.fillStyle = "#4b3a63";
      ctx.strokeStyle = "#c08bff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.rect(x - radius, y - radius * 1.5, radius * 2, radius * 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(200,140,255,${0.35 + Math.sin(t * 3) * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y - radius * 0.7, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "pillar":
      ctx.fillStyle = "#7d7a8c";
      ctx.strokeStyle = "#4a4757";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(x - radius * 0.6, y - radius * 2.4, radius * 1.2, radius * 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case "statue":
      ctx.fillStyle = "#8d8a9c";
      ctx.strokeStyle = "#4a4757";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(x - radius * 0.8, y - radius * 0.6, radius * 1.6, radius * 0.6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(x - radius * 0.45, y - radius * 2.2, radius * 0.9, radius * 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - radius * 2.5, radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case "grave":
      ctx.fillStyle = "#6f6b7e";
      ctx.strokeStyle = "#413d4e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.7, y);
      ctx.lineTo(x - radius * 0.7, y - radius);
      ctx.arc(x, y - radius, radius * 0.7, Math.PI, 0);
      ctx.lineTo(x + radius * 0.7, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case "bones":
      ctx.strokeStyle = "#e8e2c8";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const a = i * 1.1 + 0.3;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 10, y - 4 - Math.sin(a) * 5);
        ctx.lineTo(x + Math.cos(a) * 10, y - 4 + Math.sin(a) * 5);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      break;
    case "brazier":
      ctx.fillStyle = "#4a4757";
      ctx.fillRect(x - 3, y - 18, 6, 18);
      ctx.fillStyle = "#6f6b7e";
      ctx.beginPath();
      ctx.ellipse(x, y - 20, radius * 0.7, radius * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,170,80,${0.7 + Math.sin(t * 6) * 0.2})`;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 22);
      ctx.lineTo(x, y - 34 - Math.sin(t * 6) * 4);
      ctx.lineTo(x + 6, y - 22);
      ctx.closePath();
      ctx.fill();
      break;
    case "reeds":
      ctx.strokeStyle = "#7fa84f";
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 5, y);
        ctx.quadraticCurveTo(x + i * 5 + sway, y - 14, x + i * 5 + sway * 2, y - 24);
        ctx.stroke();
      }
      break;
    case "lilypad":
      ctx.fillStyle = "#2f6b45";
      ctx.strokeStyle = "#1c4029";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 2, radius, radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff9ecb";
      ctx.beginPath();
      ctx.arc(x + 4, y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "obelisk": {
      ctx.fillStyle = "#2a1f3d";
      ctx.strokeStyle = "#b14dff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.5, y);
      ctx.lineTo(x - radius * 0.32, y - 54);
      ctx.lineTo(x, y - 66);
      ctx.lineTo(x + radius * 0.32, y - 54);
      ctx.lineTo(x + radius * 0.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(200,110,255,${0.5 + Math.sin(t * 3) * 0.25})`;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x, y - 18 - i * 15, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "runestone": {
      ctx.fillStyle = "#3b3550";
      ctx.strokeStyle = "#ffd479";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.6, radius * 0.85, radius * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,212,121,${0.6 + Math.sin(t * 2.5) * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - radius * 0.95);
      ctx.lineTo(x + 5, y - radius * 0.7);
      ctx.lineTo(x - 5, y - radius * 0.45);
      ctx.stroke();
      break;
    }
    case "warbanner": {
      ctx.strokeStyle = "#6b5a3a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 44);
      ctx.stroke();
      ctx.fillStyle = "#7a2f4a";
      ctx.beginPath();
      ctx.moveTo(x, y - 42);
      ctx.lineTo(x + 20 + sway, y - 38);
      ctx.lineTo(x + 16 + sway, y - 24);
      ctx.lineTo(x, y - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd479";
      ctx.beginPath();
      ctx.arc(x, y - 46, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "ashvent": {
      ctx.fillStyle = "#2b1d18";
      ctx.strokeStyle = "#5a382a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 4, radius * 0.9, radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.6 + i / 3) % 1;
        ctx.fillStyle = `rgba(255,150,80,${0.5 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(x + Math.sin(t * 2 + i) * 5, y - 6 - p * 28, 4 - p * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "frostpillar": {
      ctx.fillStyle = "rgba(180,225,255,0.85)";
      ctx.strokeStyle = "#7fb8dd";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.55, y);
      ctx.lineTo(x - radius * 0.3, y - 46);
      ctx.lineTo(x + 2, y - 58);
      ctx.lineTo(x + radius * 0.35, y - 40);
      ctx.lineTo(x + radius * 0.55, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(x - 4, y - 44, 3, 34);
      break;
    }
    case "glowpod": {
      ctx.strokeStyle = "#3d8a58";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + sway, y - 12, x + sway * 1.5, y - 20);
      ctx.stroke();
      const pulse = 0.6 + Math.sin(t * 4) * 0.3;
      ctx.globalAlpha = pulse;
      blob(ctx, x + sway * 1.5, y - 24, radius * 0.65, accent, "rgba(255,255,255,0.5)");
      ctx.globalAlpha = 1;
      break;
    }
    case "webnest": {
      ctx.strokeStyle = "rgba(225,230,245,0.6)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 8);
        ctx.lineTo(x + Math.cos(a) * radius, y - 8 + Math.sin(a) * radius * 0.7);
        ctx.stroke();
      }
      for (let r = 5; r < radius; r += 5) {
        ctx.beginPath();
        ctx.ellipse(x, y - 8, r, r * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "ruinedcart": {
      ctx.fillStyle = "#4a3526";
      ctx.strokeStyle = "#2c1e14";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius, y - 6);
      ctx.lineTo(x + radius * 0.8, y - 10);
      ctx.lineTo(x + radius * 0.7, y - 26);
      ctx.lineTo(x - radius * 0.9, y - 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#6b5136";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x - radius * 0.55, y - 2, 8, 0, Math.PI * 2);
      ctx.moveTo(x + radius * 0.5, y - 2);
      ctx.arc(x + radius * 0.42, y - 2, 8, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    default:
      if (NEW_STYLE[kind]) drawStyled(ctx, kind, x, y, radius, t);
      else blob(ctx, x, y - 8, radius * 0.8, "#4a3b2b", "#8a6b45");
  }
  ctx.restore();
}

// ---------------- expanded scenery + hit reactions ----------------

type StyleShape = "spire" | "pillar" | "cluster" | "pile" | "pod" | "fan" | "vault";

const NEW_STYLE: Record<string, { shape: StyleShape; a: string; b: string; glow?: boolean }> = {
  mirestone: { shape: "pile", a: "#3d4a3f", b: "#6d8474" },
  bogpod: { shape: "pod", a: "#3f6a4c", b: "#8ff0b0", glow: true },
  glasspike: { shape: "spire", a: "#2a2740", b: "#b6a8ff", glow: true },
  skullpile: { shape: "pile", a: "#cfc6a6", b: "#8a8168" },
  sandspire: { shape: "spire", a: "#8a6a3c", b: "#ffcb7a" },
  cactus: { shape: "pillar", a: "#2f6b45", b: "#7ee0a8" },
  fernclump: { shape: "cluster", a: "#265c39", b: "#7fe08a" },
  vinecoil: { shape: "cluster", a: "#1f4a2c", b: "#5cc46f" },
  sporecap: { shape: "pod", a: "#5a3b78", b: "#c78dff", glow: true },
  stormrod: { shape: "spire", a: "#2b3550", b: "#9ec8ff", glow: true },
  thundercrystal: { shape: "spire", a: "#25406a", b: "#7fd7ff", glow: true },
  saltpillar: { shape: "pillar", a: "#b9bfc6", b: "#eef3f7" },
  coralfan: { shape: "fan", a: "#b8465c", b: "#ff8fa3" },
  reefpod: { shape: "pod", a: "#1d6b6b", b: "#5fe3d0", glow: true },
  magmavent: { shape: "pod", a: "#3a1a12", b: "#ff7a3a", glow: true },
  shadowmonolith: { shape: "pillar", a: "#15151d", b: "#a9a9d6" },
  starshard: { shape: "spire", a: "#6a5a2a", b: "#ffe6a3", glow: true },
  goldidol: { shape: "pillar", a: "#7a5c1e", b: "#ffd479" },
  tundraspike: { shape: "spire", a: "#3d5566", b: "#cfeaff" },
  bloodthorn: { shape: "cluster", a: "#4a1416", b: "#ff6b6b" },
  greatvault: { shape: "vault", a: "#3a2f22", b: "#ffd479" },
  titangeode: { shape: "vault", a: "#2a2740", b: "#7fd7ff" },
};

function drawStyled(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  radius: number,
  t: number,
) {
  const s = NEW_STYLE[kind];
  const pulse = 0.5 + 0.5 * Math.sin(t * 2 + x * 0.03);
  ctx.lineWidth = 2;
  ctx.strokeStyle = s.a;
  ctx.fillStyle = s.b;
  if (s.glow) {
    ctx.shadowColor = s.b;
    ctx.shadowBlur = 8 + pulse * 8;
  }
  switch (s.shape) {
    case "spire": {
      ctx.beginPath();
      ctx.moveTo(x, y - radius * 2.1);
      ctx.lineTo(x + radius * 0.62, y - radius * 0.1);
      ctx.lineTo(x - radius * 0.55, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "pillar": {
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.6, y);
      ctx.lineTo(x - radius * 0.42, y - radius * 1.9);
      ctx.lineTo(x + radius * 0.42, y - radius * 1.9);
      ctx.lineTo(x + radius * 0.6, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.a;
      ctx.fillRect(x - radius * 0.5, y - radius * 1.2, radius, radius * 0.16);
      break;
    }
    case "cluster": {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.9 + (i / 4) * Math.PI * 0.8;
        blob(ctx, x + Math.cos(a) * radius * 0.55, y - radius * 0.5 + Math.sin(a) * radius * 0.4, radius * 0.45, s.b, s.a);
      }
      break;
    }
    case "pile": {
      for (let i = 0; i < 4; i++) {
        blob(ctx, x + (i - 1.5) * radius * 0.42, y - radius * 0.25 - (i % 2) * radius * 0.35, radius * 0.4, s.b, s.a);
      }
      break;
    }
    case "pod": {
      blob(ctx, x, y - radius * 0.7, radius * 0.8, s.b, s.a);
      ctx.fillStyle = s.a;
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.7, radius * 0.3, radius * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "fan": {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.32;
        ctx.beginPath();
        ctx.lineWidth = 4;
        ctx.strokeStyle = i % 2 ? s.b : s.a;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * radius * 1.5, y + Math.sin(a) * radius * 1.5);
        ctx.stroke();
      }
      break;
    }
    case "vault": {
      ctx.fillStyle = s.a;
      ctx.strokeStyle = s.b;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - radius * 0.9, y - radius * 1.6, radius * 1.8, radius * 1.6, 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = s.b;
      ctx.globalAlpha = 0.6 + pulse * 0.4;
      ctx.beginPath();
      ctx.arc(x, y - radius * 0.8, radius * 0.5, 0, Math.PI * 2);
      ctx.moveTo(x - radius * 0.5, y - radius * 0.8);
      ctx.lineTo(x + radius * 0.5, y - radius * 0.8);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.shadowBlur = 0;
}

/**
 * Draws a prop with damage feedback: a short shake and a red flash whenever it
 * was just hit, plus a damage bar for juggernaut props.
 * `hit` is the remaining hit-reaction time in seconds, `hpFrac` is hp/maxHp.
 */
export function drawProp(
  ctx: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  radius: number,
  accent: string,
  t: number,
  hit = 0,
  hpFrac = 1,
) {
  const k = Math.max(0, Math.min(1, hit / 0.18));
  const dx = k > 0 ? Math.sin(t * 90 + x) * 3.5 * k : 0;
  const dy = k > 0 ? Math.cos(t * 76 + y) * 1.6 * k : 0;
  const px = x + dx;
  const py = y + dy;

  if (k > 0) {
    ctx.save();
    ctx.scale(1, 1);
  }
  drawPropBody(ctx, kind, px, py, radius, accent, t);

  if (k > 0) {
    // red impact flash over the prop silhouette
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.45 * k;
    const g = ctx.createRadialGradient(px, py - radius * 0.7, 2, px, py - radius * 0.7, radius * 1.5);
    g.addColorStop(0, "rgba(255,90,70,1)");
    g.addColorStop(1, "rgba(255,60,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py - radius * 0.7, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }

  // juggernaut damage bar
  if (PROPS[kind]?.loot === "huge" && hpFrac < 1) {
    const w = radius * 1.8;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(px - w / 2, py - radius * 2.1, w, 5);
    ctx.fillStyle = "#ffd479";
    ctx.fillRect(px - w / 2, py - radius * 2.1, w * Math.max(0, hpFrac), 5);
  }
}
