// Data-driven game content. Tune everything here.

export type WeaponId =
  | "shortsword"
  | "bow"
  | "crossbow"
  | "staff"
  | "axes"
  | "knives"
  | "prism"
  | "storm"
  | "pyre";

/** How a weapon delivers its attack — each id has bespoke behaviour in the engine. */
export type FireStyle =
  | "melee"
  | "arrow"
  | "bolt"
  | "orb"
  | "fan"
  | "knife"
  | "beam"
  | "spark"
  | "flame";


export interface WeaponDef {
  id: WeaponId;
  name: string;
  desc: string;
  price: number; // 0 = unlocked from start
  /** strength ranking 1-10, shown in the menu */
  power: number;
  damage: number;
  cooldown: number; // ms between attacks
  projectileSpeed: number;
  count: number;
  pierce: number;
  range: number;
  spread: number; // radians between multi projectiles
  color: string;
  fireStyle: FireStyle;
  /** true = throws on its own without holding the attack button */
  auto?: boolean;
  /** late-game power: flat crit chance added while wielded */
  critBonus?: number;
  /** heals this much per kill */
  lifesteal?: number;
  /** ignores this fraction of elite/boss toughness */
  armorPen?: number;
  /** every hit shakes the screen (heavy legendaries) */
  impact?: number;
  forms: string[]; // 5 form names
}



// Ordered weakest -> strongest, so the menu list reads with the strongest
// weapon at the bottom. `power` is the 1-10 strength ranking shown in the UI.
export const WEAPONS: WeaponDef[] = [
  {
    id: "bow",
    name: "Hunting Bow",
    desc: "Long range arrows, good all-rounder.",
    price: 0,
    power: 1,
    damage: 12,
    cooldown: 520,
    projectileSpeed: 520,
    count: 1,
    pierce: 1,
    range: 340,
    spread: 0.16,
    color: "#c9e37a",
    fireStyle: "arrow",
    forms: ["Bent Bow", "Hunter's Bow", "Twin Bow", "Gale Bow", "Wyrmbow"],
  },
  {
    id: "axes",
    name: "Throwing Axes",
    desc: "Spinning axes that fan out wide.",
    price: 4000,
    power: 2,
    damage: 16,
    cooldown: 560,
    projectileSpeed: 440,
    count: 2,
    pierce: 2,
    range: 260,
    spread: 0.28,
    color: "#9fd8ff",
    fireStyle: "fan",
    forms: ["Hatchets", "Twin Axes", "Whirl Axes", "Reaver Axes", "Titan Axes"],
  },
  {
    id: "staff",
    name: "Ember Staff",
    desc: "Slow orbs that explode on impact.",
    price: 7000,
    power: 3,
    damage: 24,
    cooldown: 700,
    projectileSpeed: 340,
    count: 1,
    pierce: 0,
    range: 300,
    spread: 0.2,
    color: "#ff7a59",
    fireStyle: "orb",
    forms: ["Ash Staff", "Ember Staff", "Flame Staff", "Pyre Staff", "Solar Staff"],
  },
  {
    id: "crossbow",
    name: "Heavy Crossbow",
    desc: "Slow but heavy bolts that punch through crowds.",
    price: 13000,
    power: 4,
    damage: 32,
    cooldown: 900,
    projectileSpeed: 640,
    count: 1,
    pierce: 3,
    range: 380,
    spread: 0.1,
    color: "#f0a35e",
    fireStyle: "bolt",
    forms: ["Field Crossbow", "Steel Crossbow", "Repeater", "Ballista", "Doomlance"],
  },
  {
    id: "knives",
    name: "Throwing Knives",
    desc: "Auto-throws on its own — knives fly at the nearest monster without holding attack.",
    price: 24000,
    power: 5,
    damage: 14,
    cooldown: 340,
    projectileSpeed: 620,
    count: 1,
    pierce: 1,
    range: 300,
    spread: 0.13,
    color: "#d7c7ff",
    fireStyle: "knife",
    auto: true,
    forms: ["Worn Knives", "Balanced Knives", "Twin Fangs", "Shadow Fangs", "Chrono Fangs"],
  },
  {
    id: "shortsword",
    name: "Short Sword",
    desc: "Devastating close-range slashes. Hits far harder than any bow.",
    price: 0,
    power: 6,
    damage: 34,
    cooldown: 330,
    projectileSpeed: 420,
    count: 1,
    pierce: 99,
    range: 110,
    spread: 0.3,
    color: "#e8e2c8",
    fireStyle: "melee",
    forms: ["Rusted Blade", "Honed Blade", "Runed Blade", "Storm Edge", "Sunsteel"],
  },
  {
    id: "prism",
    name: "Prism Lance",
    desc: "Legendary. Fires a piercing beam of light that skewers a whole line.",
    price: 44000,
    power: 7,
    damage: 58,
    cooldown: 420,
    projectileSpeed: 1100,
    count: 1,
    pierce: 10,
    range: 460,
    spread: 0.08,
    color: "#e6b3ff",
    fireStyle: "beam",
    critBonus: 0.12,
    armorPen: 0.3,
    impact: 0.35,
    forms: ["Glass Lance", "Light Lance", "Prism Lance", "Radiant Lance", "Sunlance"],
  },
  {
    id: "storm",
    name: "Storm Rod",
    desc: "Legendary. Lightning bolts that arc from monster to monster.",
    price: 68000,
    power: 8,
    damage: 62,
    cooldown: 360,
    projectileSpeed: 760,
    count: 2,
    pierce: 4,
    range: 400,
    spread: 0.14,
    color: "#8fe6ff",
    fireStyle: "spark",
    critBonus: 0.15,
    armorPen: 0.25,
    impact: 0.3,
    lifesteal: 1,
    forms: ["Spark Rod", "Storm Rod", "Tempest Rod", "Thunder Rod", "Skybreaker"],
  },
  {
    id: "pyre",
    name: "Infernal Censer",
    desc: "Legendary. Lobs fire that leaves burning ground behind.",
    price: 100000,
    power: 10,
    damage: 96,
    cooldown: 620,
    projectileSpeed: 380,
    count: 2,
    pierce: 0,
    range: 360,
    spread: 0.22,
    color: "#ff7a3c",
    fireStyle: "flame",
    critBonus: 0.1,
    armorPen: 0.4,
    impact: 0.8,
    lifesteal: 3,
    forms: ["Ember Censer", "Cinder Censer", "Pyre Censer", "Inferno Censer", "Hellmaw"],
  },
];


export const weaponById = (id: string) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];

/** Levels required between weapon form evolutions. */
export const FORM_STEP = 5;

/** Permanent weapon level -> form index (0-4) used in campaign. */
export const formFromWeaponLevel = (level: number) =>
  Math.max(0, Math.min(4, Math.floor((level - 1) / FORM_STEP)));

/** Survival run XP -> form index (0-4). Weapon always starts at Form 1. */
export const SURVIVAL_FORM_XP = [0, 60, 180, 420, 800];

/** In-run hero level -> weapon form index. The weapon evolves every 5 hero levels. */
export const formFromHeroLevel = (heroLevel: number) =>
  Math.max(0, Math.min(4, Math.floor((heroLevel - 1) / FORM_STEP)));

/** Hero level at which the next weapon form unlocks (null once maxed). */
export const nextFormLevel = (heroLevel: number) => {
  const f = formFromHeroLevel(heroLevel);
  return f >= 4 ? null : (f + 1) * FORM_STEP + 1;
};


export const weaponXpToNext = (level: number) => Math.round(40 * Math.pow(1.35, level - 1));

/** Permanent, gold-bought weapon upgrade paths. Two branches per weapon, three nodes each. */
export interface PathBonus {
  dmg?: number; // multiplier
  cd?: number; // multiplier (lower = faster)
  speed?: number; // projectile speed multiplier
  count?: number; // extra projectiles
  pierce?: number;
  crit?: number; // flat chance
  range?: number; // multiplier
}

export interface PathNode {
  id: string;
  name: string;
  desc: string;
  cost: number;
  bonus: PathBonus;
}

export interface WeaponPath {
  id: string;
  name: string;
  nodes: PathNode[];
}

const path = (
  weapon: WeaponId,
  branch: string,
  name: string,
  nodes: [string, string, number, PathBonus][],
): WeaponPath => ({
  id: `${weapon}:${branch}`,
  name,
  nodes: nodes.map(([n, desc, cost, bonus], i) => ({
    id: `${weapon}:${branch}:${i + 1}`,
    name: n,
    desc,
    cost,
    bonus,
  })),
});

export const WEAPON_PATHS: Record<WeaponId, WeaponPath[]> = {
  shortsword: [
    path("shortsword", "brutal", "Brutal Edge", [
      ["Heavy Grind", "+18% damage", 120, { dmg: 1.18 }],
      ["Cleaving Arc", "+22% swing reach", 260, { range: 1.22 }],
      ["Executioner", "+10% crit, +20% damage", 520, { crit: 0.1, dmg: 1.2 }],
    ]),
    path("shortsword", "swift", "Swift Blade", [
      ["Light Grip", "-12% swing time", 120, { cd: 0.88 }],
      ["Dual Slash", "+1 slash per swing", 280, { count: 1 }],
      ["Flurry", "-18% swing time", 540, { cd: 0.82 }],
    ]),
  ],
  bow: [
    path("bow", "hunter", "Hunter's Draw", [
      ["Taut String", "+20% arrow speed", 110, { speed: 1.2 }],
      ["Broadheads", "+20% damage", 250, { dmg: 1.2 }],
      ["Longshot", "+30% range, +1 pierce", 500, { range: 1.3, pierce: 1 }],
    ]),
    path("bow", "volley", "Volley Master", [
      ["Quick Nock", "-14% draw time", 130, { cd: 0.86 }],
      ["Split Arrow", "+1 arrow", 300, { count: 1 }],
      ["Storm Quiver", "+1 arrow, -10% draw time", 620, { count: 1, cd: 0.9 }],
    ]),
  ],
  crossbow: [
    path("crossbow", "siege", "Siege Bolts", [
      ["Hardened Bolts", "+25% damage", 150, { dmg: 1.25 }],
      ["Impaler", "+2 pierce", 320, { pierce: 2 }],
      ["Doomshot", "+35% damage, +25% speed", 700, { dmg: 1.35, speed: 1.25 }],
    ]),
    path("crossbow", "repeater", "Repeater", [
      ["Oiled Crank", "-15% reload", 150, { cd: 0.85 }],
      ["Twin Rails", "+1 bolt in the burst", 340, { count: 1 }],
      ["Autoloader", "-20% reload", 720, { cd: 0.8 }],
    ]),
  ],
  staff: [
    path("staff", "pyre", "Pyromancer", [
      ["Hot Core", "+20% damage", 160, { dmg: 1.2 }],
      ["Wide Blast", "+25% blast radius", 340, { range: 1.25 }],
      ["Solar Flare", "+35% damage", 700, { dmg: 1.35 }],
    ]),
    path("staff", "channel", "Channeler", [
      ["Focus", "-15% cast time", 160, { cd: 0.85 }],
      ["Twin Orbs", "+1 orb", 360, { count: 1 }],
      ["Surge", "+25% orb speed, -10% cast", 720, { speed: 1.25, cd: 0.9 }],
    ]),
  ],
  axes: [
    path("axes", "reaver", "Reaver", [
      ["Weighted Heads", "+20% damage", 170, { dmg: 1.2 }],
      ["Rending Edge", "+2 pierce", 360, { pierce: 2 }],
      ["Titan Throw", "+30% damage, +20% range", 740, { dmg: 1.3, range: 1.2 }],
    ]),
    path("axes", "whirl", "Whirlwind", [
      ["Fast Hands", "-15% throw time", 170, { cd: 0.85 }],
      ["Third Axe", "+1 axe", 380, { count: 1 }],
      ["Cyclone", "+1 axe, +15% speed", 760, { count: 1, speed: 1.15 }],
    ]),
  ],
  knives: [
    path("knives", "assassin", "Assassin", [
      ["Honed Points", "+20% damage", 130, { dmg: 1.2 }],
      ["Deep Cut", "+10% crit", 300, { crit: 0.1 }],
      ["Killing Edge", "+30% damage, +1 pierce", 620, { dmg: 1.3, pierce: 1 }],
    ]),
    path("knives", "flurry", "Knife Flurry", [
      ["Quick Draw", "-14% throw time", 140, { cd: 0.86 }],
      ["Twin Toss", "+1 knife", 320, { count: 1 }],
      ["Endless Fan", "+1 knife, +20% speed", 660, { count: 1, speed: 1.2 }],
    ]),
  ],
  prism: [
    path("prism", "focus", "Focused Light", [
      ["Tuned Crystal", "+25% damage", 900, { dmg: 1.25 }],
      ["Long Focus", "+35% beam range", 1800, { range: 1.35 }],
      ["Starcore", "+40% damage, +2 pierce", 3600, { dmg: 1.4, pierce: 2 }],
    ]),
    path("prism", "refract", "Refraction", [
      ["Split Lens", "+1 beam", 1200, { count: 1 }],
      ["Quick Charge", "-18% charge time", 2200, { cd: 0.82 }],
      ["Rainbow Array", "+1 beam, +20% speed", 4200, { count: 1, speed: 1.2 }],
    ]),
  ],
  storm: [
    path("storm", "conduct", "Conduction", [
      ["Copper Core", "+22% damage", 1000, { dmg: 1.22 }],
      ["Live Wire", "+2 arc jumps", 2100, { pierce: 2 }],
      ["Overcharge", "+35% damage, +12% crit", 4400, { dmg: 1.35, crit: 0.12 }],
    ]),
    path("storm", "tempest", "Tempest", [
      ["Fast Cast", "-16% cast time", 1100, { cd: 0.84 }],
      ["Forked Bolt", "+1 bolt", 2400, { count: 1 }],
      ["Skyfall", "+1 bolt, +25% speed", 4800, { count: 1, speed: 1.25 }],
    ]),
  ],
  pyre: [
    path("pyre", "inferno", "Inferno", [
      ["Hot Coals", "+25% damage", 1400, { dmg: 1.25 }],
      ["Wide Burn", "+30% blast size", 2800, { range: 1.3 }],
      ["Hellfire", "+45% damage", 5600, { dmg: 1.45 }],
    ]),
    path("pyre", "ash", "Ashwalker", [
      ["Light Censer", "-15% cast time", 1500, { cd: 0.85 }],
      ["Twin Flame", "+1 flame", 3000, { count: 1 }],
      ["Firestorm", "+1 flame, -12% cast", 6000, { count: 1, cd: 0.88 }],
    ]),
  ],
};


export function pathBonusFor(owned: string[]): PathBonus {
  const out: PathBonus = { dmg: 1, cd: 1, speed: 1, count: 0, pierce: 0, crit: 0, range: 1 };
  for (const paths of Object.values(WEAPON_PATHS))
    for (const p of paths)
      for (const n of p.nodes) {
        if (!owned.includes(n.id)) continue;
        out.dmg! *= n.bonus.dmg ?? 1;
        out.cd! *= n.bonus.cd ?? 1;
        out.speed! *= n.bonus.speed ?? 1;
        out.range! *= n.bonus.range ?? 1;
        out.count! += n.bonus.count ?? 0;
        out.pierce! += n.bonus.pierce ?? 0;
        out.crit! += n.bonus.crit ?? 0;
      }
  return out;
}

/** How a monster approaches and attacks the hero. Nobody ever runs away. */
export type EnemyBehavior =
  | "chaser"
  | "brawler"
  | "shooter"
  | "lunger"
  | "swarmer"
  | "blinker"
  | "bomber"
  | "support"
  | "artillery";


export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  color: string;
  xp: number;
  coins: number;
  ranged?: boolean;
  shootCooldown?: number;
  boss?: boolean;
  behavior?: EnemyBehavior;
  /** shooter: distance it settles at before firing. */
  standRange?: number;
  /** lunger: dash speed multiplier when it commits. */
  lungeMul?: number;
  /** raid-tier boss: multi-phase, invulnerability windows, cinematic entrance. */
  mega?: boolean;
  /** oversized elite minion — a mini-boss encounter. */
  large?: boolean;
  /** monster id summoned during the fight. */
  summon?: string;
  /** seconds between summon calls. */
  summonEvery?: number;
  /** seconds between ground-slam shockwaves. */
  slamEvery?: number;
  /** shockwave radius in px. */
  slamRadius?: number;
  /** seconds between telegraphed charge attacks. */
  chargeEvery?: number;
  /** seconds between sweeping energy beams. */
  beamEvery?: number;
  /** short blurb shown on the cinematic entrance card. */
  title?: string;
  /** swarmer: strength of the weaving zig-zag approach. */
  zigzag?: number;
  /** bomber: blast radius when it dies or reaches you. */
  explodeRadius?: number;
  /** bomber: blast damage. */
  explodeDamage?: number;
  /** blinker: seconds between short-range teleports. */
  blinkEvery?: number;
  /** support: seconds between pack heals. */
  healEvery?: number;
  /** support: health restored to each nearby monster. */
  healAmount?: number;
  /** support: radius of the pack heal. */
  healRadius?: number;
  /** chills the hero's movement briefly on contact. */
  chill?: boolean;
  /** monster id spawned when this one dies. */
  splitInto?: string;
  /** how many spawn on death. */
  splitCount?: number;
}




export const ENEMIES: Record<string, EnemyDef> = {
  slime: {
    id: "slime",
    name: "Bog Slime",
    hp: 26,
    speed: 42,
    damage: 8,
    radius: 12,
    color: "#7ee0a8",
    xp: 5,
    coins: 2,
    behavior: "brawler",
  },
  rat: {
    id: "rat",
    name: "Cave Rat",
    hp: 18,
    speed: 78,
    damage: 6,
    radius: 10,
    color: "#c9a17a",
    xp: 4,
    coins: 2,
    behavior: "chaser",
  },
  brute: {
    id: "brute",
    name: "Grave Brute",
    hp: 70,
    speed: 34,
    damage: 16,
    radius: 17,
    color: "#c06a8f",
    xp: 12,
    coins: 5,
    behavior: "brawler",
  },
  archer: {
    id: "archer",
    name: "Husk Archer",
    hp: 34,
    speed: 46,
    damage: 10,
    radius: 12,
    color: "#e5c15c",
    xp: 10,
    coins: 4,
    ranged: true,
    shootCooldown: 1500,
    behavior: "shooter",
    standRange: 250,
  },
  wisp: {
    id: "wisp",
    name: "Hex Wisp",
    hp: 24,
    speed: 96,
    damage: 9,
    radius: 10,
    color: "#a98cff",
    xp: 9,
    coins: 4,
    behavior: "lunger",
    lungeMul: 2.6,
  },
  warden: {
    id: "warden",
    name: "Barrow Warden",
    hp: 420,
    speed: 40,
    damage: 22,
    radius: 28,
    color: "#ff6b6b",
    xp: 90,
    coins: 60,
    ranged: true,
    shootCooldown: 1100,
    boss: true,
    behavior: "chaser",
    summon: "gnat",
    summonEvery: 11,
    title: "Calls the swarm",
  },
  // ---- wider roster: weak swarmers through armoured elites ----
  gnat: {
    id: "gnat",
    name: "Mire Gnat",
    hp: 10,
    speed: 118,
    damage: 4,
    radius: 8,
    color: "#b6f27a",
    xp: 3,
    coins: 1,
    behavior: "chaser",
  },
  ghoul: {
    id: "ghoul",
    name: "Pale Ghoul",
    hp: 52,
    speed: 88,
    damage: 13,
    radius: 13,
    color: "#dcd3ff",
    xp: 14,
    coins: 6,
    behavior: "lunger",
    lungeMul: 3,
  },
  sniper: {
    id: "sniper",
    name: "Bone Sniper",
    hp: 40,
    speed: 38,
    damage: 18,
    radius: 12,
    color: "#f5e6a8",
    xp: 16,
    coins: 7,
    ranged: true,
    shootCooldown: 2200,
    behavior: "shooter",
    standRange: 380,
  },
  hexer: {
    id: "hexer",
    name: "Hollow Hexer",
    hp: 64,
    speed: 52,
    damage: 14,
    radius: 13,
    color: "#c08bff",
    xp: 20,
    coins: 9,
    ranged: true,
    shootCooldown: 1300,
    behavior: "shooter",
    standRange: 260,
  },
  knight: {
    id: "knight",
    name: "Rusted Knight",
    hp: 180,
    speed: 40,
    damage: 24,
    radius: 18,
    color: "#9aa7b5",
    xp: 30,
    coins: 14,
    behavior: "brawler",
  },
  golem: {
    id: "golem",
    name: "Barrow Golem",
    hp: 320,
    speed: 28,
    damage: 32,
    radius: 24,
    color: "#8a6f52",
    xp: 48,
    coins: 24,
    behavior: "brawler",
  },
  revenant: {
    id: "revenant",
    name: "Revenant King",
    hp: 900,
    speed: 52,
    damage: 30,
    radius: 30,
    color: "#ff4fd8",
    xp: 160,
    coins: 120,
    ranged: true,
    shootCooldown: 900,
    boss: true,
    behavior: "lunger",
    lungeMul: 2.2,
    beamEvery: 8,
    title: "Death beams",
  },
  colossus: {
    id: "colossus",
    name: "Hollow Colossus",
    hp: 1800,
    speed: 34,
    damage: 44,
    radius: 38,
    color: "#ffa24b",
    xp: 320,
    coins: 260,
    ranged: true,
    shootCooldown: 1400,
    boss: true,
    behavior: "brawler",
    chargeEvery: 6.5,
    slamEvery: 7,
    slamRadius: 170,
    title: "Charges and quakes",
  },
  // ---- large elite minions: mini-boss encounters, much bigger than the rank and file ----
  juggernaut: {
    id: "juggernaut",
    name: "Juggernaut",
    hp: 1400,
    speed: 30,
    damage: 34,
    radius: 42,
    color: "#8fb4ff",
    xp: 180,
    coins: 140,
    behavior: "lunger",
    lungeMul: 3.2,
    large: true,
    slamEvery: 6,
    slamRadius: 120,
    chargeEvery: 5.5,
    title: "Shield Charge",
  },
  destroyer: {
    id: "destroyer",
    name: "Brute Destroyer",
    hp: 1700,
    speed: 44,
    damage: 46,
    radius: 44,
    color: "#ff8f5c",
    xp: 210,
    coins: 165,
    behavior: "brawler",
    large: true,
    slamEvery: 4.5,
    slamRadius: 150,
    chargeEvery: 8,
    title: "Ground Pound",
  },
  arcaneguardian: {
    id: "arcaneguardian",
    name: "Arcane Guardian",
    hp: 1200,
    speed: 52,
    damage: 30,
    radius: 40,
    color: "#c08bff",
    xp: 200,
    coins: 160,
    ranged: true,
    shootCooldown: 850,
    behavior: "shooter",
    standRange: 300,
    large: true,
    summon: "wisp",
    summonEvery: 9,
    beamEvery: 7,
    title: "Energy Blasts",
  },
  // ---- mega bosses: raid-tier, multi-phase, invulnerability windows ----
  behemoth: {
    id: "behemoth",
    name: "Titan Behemoth",
    hp: 9000,
    speed: 30,
    damage: 60,
    radius: 74,
    color: "#c9a06b",
    xp: 1200,
    coins: 900,
    boss: true,
    mega: true,
    behavior: "brawler",
    slamEvery: 5,
    slamRadius: 230,
    summon: "golem",
    summonEvery: 12,
    chargeEvery: 9,
    title: "Earthquakes & boulder throws",
    ranged: true,
    shootCooldown: 2200,
  },
  overlord: {
    id: "overlord",
    name: "Infernal Overlord",
    hp: 11000,
    speed: 40,
    damage: 68,
    radius: 70,
    color: "#ff5c2e",
    xp: 1500,
    coins: 1200,
    boss: true,
    mega: true,
    behavior: "chaser",
    ranged: true,
    shootCooldown: 900,
    slamEvery: 6.5,
    slamRadius: 200,
    summon: "ghoul",
    summonEvery: 10,
    beamEvery: 9,
    chargeEvery: 12,
    title: "Firestorms & meteors",
  },
  leviathan: {
    id: "leviathan",
    name: "Void Leviathan",
    hp: 14000,
    speed: 46,
    damage: 74,
    radius: 78,
    color: "#a24bff",
    xp: 2000,
    coins: 1600,
    boss: true,
    mega: true,
    behavior: "lunger",
    lungeMul: 2.6,
    ranged: true,
    shootCooldown: 700,
    slamEvery: 7,
    slamRadius: 260,
    summon: "revenant",
    summonEvery: 16,
    beamEvery: 6,
    chargeEvery: 10,
    title: "Teleports, beams & black holes",
  },
  glacierking: {
    id: "glacierking",
    name: "Glacier King",
    hp: 16000,
    speed: 34,
    damage: 78,
    radius: 80,
    color: "#8fe6ff",
    xp: 2200,
    coins: 1800,
    boss: true,
    mega: true,
    behavior: "brawler",
    slamEvery: 5.5,
    slamRadius: 280,
    summon: "frostshade",
    summonEvery: 11,
    chargeEvery: 10,
    ranged: true,
    shootCooldown: 1600,
    chill: true,
    title: "Frost slams that freeze the ground",
  },
  dreadreaper: {
    id: "dreadreaper",
    name: "Dread Reaper Sovereign",
    hp: 17500,
    speed: 52,
    damage: 82,
    radius: 76,
    color: "#a24bff",
    xp: 2400,
    coins: 2000,
    boss: true,
    mega: true,
    behavior: "blinker",
    ranged: true,
    shootCooldown: 750,
    beamEvery: 5.5,
    summon: "voidling",
    summonEvery: 9,
    slamEvery: 8,
    slamRadius: 240,
    title: "Blinking scythe arcs & soul beams",
  },
  magmaexecutioner: {
    id: "magmaexecutioner",
    name: "Magma Executioner",
    hp: 18500,
    speed: 44,
    damage: 88,
    radius: 78,
    color: "#ff5c2e",
    xp: 2600,
    coins: 2200,
    boss: true,
    mega: true,
    behavior: "lunger",
    lungeMul: 2.8,
    ranged: true,
    shootCooldown: 850,
    slamEvery: 6,
    slamRadius: 260,
    summon: "harrier",
    summonEvery: 10,
    chargeEvery: 8,
    title: "Cleaving lunges & lava eruptions",
  },
  broodqueen: {
    id: "broodqueen",
    name: "Venom Broodmother",
    hp: 19500,
    speed: 48,
    damage: 84,
    radius: 82,
    color: "#9ce03f",
    xp: 2800,
    coins: 2400,
    boss: true,
    mega: true,
    behavior: "chaser",
    ranged: true,
    shootCooldown: 620,
    summon: "mite",
    summonEvery: 5,
    beamEvery: 10,
    slamEvery: 7.5,
    slamRadius: 230,
    title: "Endless brood swarms & venom spray",
  },


  // ---- extra rank-and-file minions, gated to specific stages ----
  mite: {
    id: "mite",
    name: "Chitter Mite",
    hp: 14,
    speed: 96,
    damage: 5,
    radius: 9,
    color: "#b6ff7a",
    xp: 4,
    coins: 2,
    behavior: "swarmer",
    zigzag: 5,
  },
  spitter: {
    id: "spitter",
    name: "Bog Spitter",
    hp: 34,
    speed: 40,
    damage: 9,
    radius: 14,
    color: "#8ee0b0",
    xp: 9,
    coins: 4,
    ranged: true,
    shootCooldown: 900,
    behavior: "shooter",
    standRange: 190,
  },
  bomber: {
    id: "bomber",
    name: "Blight Bomber",
    hp: 40,
    speed: 88,
    damage: 10,
    radius: 15,
    color: "#ffb24b",
    xp: 12,
    coins: 6,
    behavior: "bomber",
    explodeRadius: 105,
    explodeDamage: 26,
  },
  stalker: {
    id: "stalker",
    name: "Shade Stalker",
    hp: 60,
    speed: 62,
    damage: 16,
    radius: 15,
    color: "#a37bff",
    xp: 16,
    coins: 8,
    behavior: "blinker",
    blinkEvery: 3.4,
  },
  harrier: {
    id: "harrier",
    name: "Ember Harrier",
    hp: 46,
    speed: 104,
    damage: 8,
    radius: 13,
    color: "#ff9a5c",
    xp: 15,
    coins: 7,
    ranged: true,
    shootCooldown: 620,
    behavior: "shooter",
    standRange: 230,
  },
  warlock: {
    id: "warlock",
    name: "Marsh Warlock",
    hp: 90,
    speed: 46,
    damage: 12,
    radius: 16,
    color: "#7ee0d0",
    xp: 26,
    coins: 14,
    behavior: "support",
    healEvery: 3.2,
    healAmount: 26,
    healRadius: 200,
  },
  mortar: {
    id: "mortar",
    name: "Bone Mortar",
    hp: 110,
    speed: 30,
    damage: 26,
    radius: 18,
    color: "#e0d2b0",
    xp: 30,
    coins: 16,
    ranged: true,
    shootCooldown: 2300,
    behavior: "artillery",
    standRange: 430,
  },
  frostshade: {
    id: "frostshade",
    name: "Frost Shade",
    hp: 130,
    speed: 68,
    damage: 20,
    radius: 17,
    color: "#9fe6ff",
    xp: 32,
    coins: 17,
    behavior: "lunger",
    lungeMul: 3.4,
    chill: true,
  },
  voidling: {
    id: "voidling",
    name: "Voidling",
    hp: 120,
    speed: 58,
    damage: 18,
    radius: 18,
    color: "#c08bff",
    xp: 34,
    coins: 18,
    behavior: "chaser",
    splitInto: "mite",
    splitCount: 3,
  },
  bulwark: {
    id: "bulwark",
    name: "Iron Bulwark",
    hp: 420,
    speed: 26,
    damage: 34,
    radius: 24,
    color: "#8fa8c8",
    xp: 55,
    coins: 30,
    behavior: "brawler",
    slamEvery: 6,
    slamRadius: 110,
  },
};

/** Clone an existing archetype into a named, level-specific boss. */
const mkBoss = (id: string, name: string, from: string, over: Partial<EnemyDef>): EnemyDef => ({
  ...ENEMIES[from],
  ...over,
  id,
  name,
  boss: true,
  mega: false,
});

/** One signature boss per campaign level — each with its own name and tricks. */
const LEVEL_BOSS_DEFS: EnemyDef[] = [
  mkBoss("mosswarden", "Mosswarden Grott", "warden", {
    hp: 340, damage: 20, radius: 30, color: "#7ee0a8", xp: 90, coins: 70,
    summon: "slime", summonEvery: 9, title: "Spawns bog slimes",
  }),
  mkBoss("verminking", "Vermin King Skarn", "warden", {
    hp: 460, speed: 52, damage: 22, radius: 30, color: "#c9a15a", xp: 110, coins: 85,
    summon: "mite", summonEvery: 7, behavior: "lunger", lungeMul: 2, title: "Endless vermin",
  }),
  mkBoss("bonechoir", "Bonechoir Prelate", "warden", {
    hp: 620, damage: 24, radius: 30, color: "#d8d0ff", xp: 140, coins: 100,
    ranged: true, shootCooldown: 800, summon: "archer", summonEvery: 12, title: "Bone hymn volleys",
  }),
  mkBoss("marshfang", "Marshfang Queen", "warden", {
    hp: 760, speed: 58, damage: 26, radius: 30, color: "#9be36a", xp: 170, coins: 120,
    behavior: "lunger", lungeMul: 2.6, blinkEvery: 6, title: "Lunges from the reeds",
  }),
  mkBoss("ashenhierarch", "Ashen Hierarch", "revenant", {
    hp: 1050, damage: 30, color: "#ff8a3d", xp: 200, coins: 150,
    beamEvery: 7, summon: "ghoul", summonEvery: 10, title: "Cinder beams",
  }),
  mkBoss("vaultbreaker", "Vault Breaker Ordo", "colossus", {
    hp: 1250, speed: 36, damage: 38, radius: 36, color: "#8fd0ff", xp: 230, coins: 180,
    slamEvery: 5.5, slamRadius: 180, title: "Shatters the floor",
  }),
  mkBoss("thornqueen", "Thornqueen Ysme", "revenant", {
    hp: 1400, speed: 56, damage: 32, color: "#c9e37a", xp: 260, coins: 200,
    shootCooldown: 750, title: "Thorn barrage",
  }),
  mkBoss("ossuary", "Ossuary Marshal", "colossus", {
    hp: 1650, damage: 40, color: "#e8e2ff", xp: 290, coins: 230,
    summon: "mortar", summonEvery: 13, chargeEvery: 7, title: "Calls the mortars",
  }),
  mkBoss("emberchampion", "Emberwatch Champion", "colossus", {
    hp: 2100, damage: 46, color: "#ff7043", xp: 340, coins: 280,
    chargeEvery: 5.5, slamEvery: 6, title: "Molten charge",
  }),
  mkBoss("rimetyrant", "Rimebound Tyrant", "colossus", {
    hp: 2350, speed: 30, damage: 48, color: "#8fe6ff", xp: 370, coins: 300,
    summon: "frostshade", summonEvery: 11, slamRadius: 200, title: "Freezing quake",
  }),
  mkBoss("prismarchon", "Prism Archon", "revenant", {
    hp: 2500, damage: 42, color: "#ffd479", xp: 400, coins: 330,
    beamEvery: 6, shootCooldown: 700, title: "Refracted beams",
  }),
  mkBoss("cinderfiend", "Cinderfiend Vaal", "colossus", {
    hp: 2800, damage: 52, color: "#ff5c2e", xp: 430, coins: 360,
    chargeEvery: 6, summon: "bomber", summonEvery: 8, title: "Burning ground",
  }),
  mkBoss("wastetitan", "Wastewalker Titan", "colossus", {
    hp: 3300, damage: 56, radius: 42, color: "#c9a15a", xp: 480, coins: 400,
    slamEvery: 5, slamRadius: 220, title: "Earthbreaker",
  }),
  mkBoss("voidherald", "Void Herald", "revenant", {
    hp: 3500, speed: 60, damage: 50, color: "#a24bff", xp: 520, coins: 440,
    blinkEvery: 4, beamEvery: 6, title: "Blinks through the void",
  }),
  mkBoss("rimewyrm", "Abyssal Rimewyrm", "colossus", {
    hp: 3900, damage: 58, radius: 44, color: "#63c6ff", xp: 560, coins: 480,
    summon: "frostshade", summonEvery: 9, chargeEvery: 6, title: "Glacial fury",
  }),
  mkBoss("spinesovereign", "Spine Sovereign", "colossus", {
    hp: 4400, damage: 62, radius: 46, color: "#ff4fd8", xp: 620, coins: 540,
    slamEvery: 5, chargeEvery: 6.5, summon: "voidling", summonEvery: 10, title: "Sovereign of bone",
  }),
];

for (const b of LEVEL_BOSS_DEFS) ENEMIES[b.id] = b;

/** Campaign level -> the boss that closes its final wave. Every 5th stage is a mega boss. */
export const LEVEL_BOSSES: Record<number, string> = {
  1: "mosswarden",
  2: "verminking",
  3: "bonechoir",
  4: "marshfang",
  5: "glacierking",
  6: "ashenhierarch",
  7: "vaultbreaker",
  8: "thornqueen",
  9: "ossuary",
  10: "behemoth",
  11: "emberchampion",
  12: "rimetyrant",
  13: "prismarchon",
  14: "cinderfiend",
  15: "overlord",
  16: "wastetitan",
  17: "voidherald",
  18: "rimewyrm",
  19: "spinesovereign",
  20: "leviathan",
  21: "wastetitan",
  22: "dreadreaper",
  23: "rimewyrm",
  24: "glacierking",
  25: "magmaexecutioner",
  26: "spinesovereign",
  27: "broodqueen",
  28: "leviathan",
};




/** Survival bosses, cycled on boss waves — each tougher than the last. */
export const SURVIVAL_BOSSES = [
  "mosswarden",
  "verminking",
  "bonechoir",
  "marshfang",
  "ashenhierarch",
  "vaultbreaker",
  "thornqueen",
  "ossuary",
  "emberchampion",
  "rimetyrant",
  "prismarchon",
  "cinderfiend",
  "wastetitan",
  "voidherald",
  "rimewyrm",
  "spinesovereign",
];

/** Oversized elite minions used in savage mode and late campaign levels. */
export const LARGE_ELITES = ["juggernaut", "destroyer", "arcaneguardian"];

/** Raid-tier bosses. */
export const MEGA_BOSSES = [
  "behemoth",
  "overlord",
  "leviathan",
  "glacierking",
  "dreadreaper",
  "magmaexecutioner",
  "broodqueen",
];



/** Elite modifiers rolled onto ordinary monsters as the run drags on. */
export interface EliteRank {
  name: string;
  hp: number;
  damage: number;
  speed: number;
  scale: number;
  tint: string;
  xp: number;
}

export const ELITE_RANKS: EliteRank[] = [
  { name: "Tough", hp: 2.2, damage: 1.25, speed: 0.95, scale: 1.2, tint: "#9fd8ff", xp: 2.2 },
  { name: "Elite", hp: 4, damage: 1.5, speed: 1.05, scale: 1.35, tint: "#ffd479", xp: 3.5 },
  { name: "Champion", hp: 7, damage: 1.9, speed: 1.12, scale: 1.55, tint: "#ff4fd8", xp: 6 },
];


export type AttackFormId =
  | "multishot"
  | "pierce"
  | "ricochet"
  | "orbit"
  | "poison"
  | "rapid"
  | "crit";

export interface AttackFormDef {
  id: AttackFormId;
  name: string;
  desc: string;
}

/** Hard stack caps so a build can't snowball into invincibility. */
export const FORM_CAPS: Record<AttackFormId, number> = {
  multishot: 5,
  pierce: 4,
  ricochet: 3,
  orbit: 3,
  poison: 3,
  rapid: 4,
  crit: 4,
};

export const ATTACK_FORMS: AttackFormDef[] = [
  { id: "multishot", name: "Multishot", desc: "+1 projectile per attack" },
  { id: "pierce", name: "Piercing", desc: "Projectiles pass through +1 enemy" },
  { id: "ricochet", name: "Ricochet", desc: "Projectiles bounce to a new target" },
  { id: "orbit", name: "Orbiting Blade", desc: "A blade circles you, cutting enemies" },
  { id: "poison", name: "Venom", desc: "Hits apply damage over time" },
  { id: "rapid", name: "Rapid Draw", desc: "-15% attack cooldown" },
  { id: "crit", name: "Keen Eye", desc: "+12% critical chance" },
];

export type EnemyUpgradeId = "shielded" | "ranged" | "swift" | "splitting" | "vicious";

export const ENEMY_UPGRADES: { id: EnemyUpgradeId; name: string }[] = [
  { id: "shielded", name: "Shielded" },
  { id: "ranged", name: "Spitters" },
  { id: "swift", name: "Swift" },
  { id: "splitting", name: "Splitting" },
  { id: "vicious", name: "Vicious" },
];

export type ChestTier = "wood" | "silver" | "gold" | "platinum";

/** Campaign boons — the only thing chests hand out. Shop gear stays survival-only. */
export type BoonId = "vigor" | "fury" | "swift" | "keen" | "seeker" | "phoenix";

export interface BoonDef {
  id: BoonId;
  name: string;
  desc: string;
  color: string;
  effect: {
    hpMul?: number;
    dmgMul?: number;
    speedMul?: number;
    critBonus?: number;
    pickup?: number;
    revives?: number;
  };
}

export const BOONS: BoonDef[] = [
  { id: "vigor", name: "Draught of Vigor", desc: "+25% max health this level", color: "#7ee0a8", effect: { hpMul: 1.25 } },
  { id: "fury", name: "Emberheart Fury", desc: "+20% attack power this level", color: "#ff7a59", effect: { dmgMul: 1.2 } },
  { id: "swift", name: "Windstep Charm", desc: "+15% move speed this level", color: "#9fd8ff", effect: { speedMul: 1.15 } },
  { id: "keen", name: "Keen Eye Sigil", desc: "+10% critical chance this level", color: "#ffd479", effect: { critBonus: 0.1 } },
  { id: "seeker", name: "Seeker's Lodestone", desc: "Much wider pickup range", color: "#c9e37a", effect: { pickup: 40 } },
  { id: "phoenix", name: "Phoenix Feather", desc: "Revive once when you fall", color: "#c08bff", effect: { revives: 1 } },
];

export const boonById = (id: string) => BOONS.find((b) => b.id === id) ?? BOONS[0];

export const CHEST_TIERS: Record<
  ChestTier,
  {
    name: string;
    color: string;
    coins: [number, number];
    /** hero experience awarded when the chest is opened. */
    xp: [number, number];
    /** how many reward rolls the chest makes. */
    rolls: [number, number];
    boons: BoonId[];
  }
> = {
  wood: {
    name: "Wood Chest",
    color: "#a4794b",
    coins: [60, 140],
    xp: [30, 70],
    rolls: [1, 2],
    boons: ["vigor", "swift"],
  },
  silver: {
    name: "Silver Chest",
    color: "#b8c0c8",
    coins: [140, 300],
    xp: [70, 150],
    rolls: [2, 3],
    boons: ["vigor", "swift", "seeker", "keen"],
  },
  gold: {
    name: "Gold Chest",
    color: "#f0c14b",
    coins: [320, 650],
    xp: [160, 320],
    rolls: [3, 4],
    boons: ["vigor", "fury", "swift", "keen", "seeker"],
  },
  platinum: {
    name: "Platinum Chest",
    color: "#c08bff",
    coins: [700, 1400],
    xp: [340, 700],
    rolls: [5, 6],
    boons: ["fury", "keen", "phoenix", "vigor", "seeker"],
  },
};

export const CHEST_ORDER: ChestTier[] = ["wood", "silver", "gold", "platinum"];



export interface LevelDef {
  index: number;
  name: string;
  arena: number; // arena size in px (square)
  crates: number;
  secrets: number;
  waves: { enemy: string; count: number }[][];
  parTime: number; // seconds for a 3-star clear
  /** biome id used to theme the arena. */
  theme: string;
  /** what this level introduces, shown on the map. */
  intro: string;
  /** unique reward granted the first time it is cleared. */
  reward: string;
}

const w = (enemy: string, count: number) => ({ enemy, count });

/** Every 5th wave of a campaign level is a boss wave. */
export const isBossWave = (wave: number) => wave % 5 === 0;

export const LEVELS: LevelDef[] = [
  { index: 1, name: "Mossy Gate", theme: "hollowwood", intro: "Bog slimes and cave rats", reward: "Wayfarer's Charm", arena: 1305, crates: 4, secrets: 1, parTime: 60,
    waves: [[w("slime", 4)], [w("slime", 5), w("rat", 2)], [w("rat", 7)], [w("slime", 6), w("rat", 4)], [w("warden", 1), w("slime", 4)]] },
  { index: 2, name: "Rat Warrens", theme: "hollowwood", intro: "Mire gnats swarm in packs", reward: "Warren Signet", arena: 1378, crates: 5, secrets: 1, parTime: 70,
    waves: [[w("rat", 6)], [w("gnat", 8), w("mite", 4)], [w("rat", 6), w("slime", 3)], [w("mite", 10), w("gnat", 8)], [w("warden", 1), w("rat", 6)]] },
  { index: 3, name: "Broken Chapel", theme: "sunkenruins", intro: "Bone archers open fire", reward: "Chapel Relicward", arena: 1450, crates: 5, secrets: 2, parTime: 80,
    waves: [[w("slime", 5)], [w("archer", 3), w("rat", 4)], [w("archer", 5), w("spitter", 3)], [w("brute", 2), w("spitter", 4), w("mite", 6)], [w("warden", 1), w("archer", 4)]] },
  { index: 4, name: "Hollow Fields", theme: "thornmarsh", intro: "Wisps lunge from cover", reward: "Fieldwalker Boots", arena: 1522, crates: 6, secrets: 2, parTime: 85,
    waves: [[w("wisp", 5), w("archer", 2)], [w("bomber", 3), w("rat", 5)], [w("wisp", 8), w("spitter", 4)], [w("brute", 3), w("bomber", 4), w("archer", 3)], [w("warden", 1), w("wisp", 5)]] },
  { index: 5, name: "The Barrow", theme: "barrowfields", intro: "First large elite: the Juggernaut", reward: "Barrow Crest", arena: 1595, crates: 6, secrets: 2, parTime: 110,
    waves: [[w("brute", 3), w("archer", 3)], [w("ghoul", 6), w("sniper", 2)], [w("brute", 4), w("archer", 5)], [w("juggernaut", 1), w("rat", 6)], [w("warden", 2), w("archer", 4)]] },
  { index: 6, name: "Ashen Road", theme: "emberwaste", intro: "Pale ghouls and hexers", reward: "Ashen Brand", arena: 1595, crates: 6, secrets: 2, parTime: 95,
    waves: [[w("rat", 8)], [w("ghoul", 7), w("harrier", 3)], [w("harrier", 5), w("wisp", 4)], [w("hexer", 3), w("brute", 4), w("bomber", 4)], [w("revenant", 1), w("ghoul", 5)]] },
  { index: 7, name: "Sunken Vault", theme: "sunkenruins", intro: "Brute Destroyer smashes the floor", reward: "Vault Keystone", arena: 1668, crates: 7, secrets: 2, parTime: 100,
    waves: [[w("slime", 8)], [w("brute", 4), w("stalker", 3)], [w("stalker", 5), w("sniper", 3)], [w("destroyer", 1), w("harrier", 5)], [w("revenant", 1), w("wisp", 6)]] },
  { index: 8, name: "Thorn Maze", theme: "thornmarsh", intro: "Snipers fire from long range", reward: "Thornweave Cloak", arena: 1740, crates: 7, secrets: 3, parTime: 105,
    waves: [[w("wisp", 7), w("sniper", 2)], [w("warlock", 2), w("ghoul", 6)], [w("hexer", 4), w("warlock", 2), w("stalker", 4)], [w("brute", 5), w("bomber", 5), w("warlock", 1)], [w("revenant", 1), w("sniper", 5)]] },
  { index: 9, name: "Bone Terrace", theme: "barrowfields", intro: "Arcane Guardian shields the pack", reward: "Terrace Sigil", arena: 1740, crates: 8, secrets: 3, parTime: 110,
    waves: [[w("brute", 4), w("rat", 6), w("archer", 3)], [w("mortar", 2), w("archer", 6)], [w("ghoul", 8), w("mortar", 2), w("warlock", 2)], [w("arcaneguardian", 1), w("stalker", 6)], [w("revenant", 1), w("brute", 5)]] },
  { index: 10, name: "Warden's Crown", theme: "crystalcaves", intro: "MEGA BOSS: Titan Behemoth", reward: "Crown of Wardens", arena: 1885, crates: 8, secrets: 3, parTime: 160,
    waves: [[w("archer", 5), w("wisp", 5), w("sniper", 3)], [w("knight", 4), w("sniper", 4)], [w("juggernaut", 1), w("brute", 4)], [w("warden", 2), w("hexer", 3)], [w("behemoth", 1)]] },
  { index: 11, name: "Emberwatch", theme: "emberwaste", intro: "Iron knights hold the line", reward: "Emberwatch Plate", arena: 1812, crates: 8, secrets: 3, parTime: 115,
    waves: [[w("wisp", 9), w("harrier", 6)], [w("knight", 5), w("bomber", 6)], [w("hexer", 5), w("ghoul", 8), w("warlock", 2)], [w("destroyer", 1), w("mortar", 3)], [w("colossus", 1), w("harrier", 6)]] },
  { index: 12, name: "Frozen Span", theme: "frosthollow", intro: "Golems shrug off small hits", reward: "Riftglass Lens", arena: 1812, crates: 8, secrets: 3, parTime: 120,
    waves: [[w("gnat", 10), w("mite", 12)], [w("frostshade", 4), w("archer", 6)], [w("knight", 6), w("frostshade", 5)], [w("arcaneguardian", 1), w("mortar", 3)], [w("colossus", 1), w("frostshade", 6)]] },
  { index: 13, name: "Glass Cathedral", theme: "crystalcaves", intro: "Elite packs arrive together", reward: "Cathedral Prism", arena: 1885, crates: 9, secrets: 3, parTime: 130,
    waves: [[w("voidling", 6), w("hexer", 4)], [w("knight", 7), w("voidling", 5)], [w("juggernaut", 1), w("destroyer", 1)], [w("mortar", 4), w("warlock", 3), w("ghoul", 8)], [w("revenant", 2), w("voidling", 6)]] },
  { index: 14, name: "Cinder Descent", theme: "emberwaste", intro: "Burning ground and heavy melee", reward: "Cinderheart", arena: 1885, crates: 9, secrets: 3, parTime: 135,
    waves: [[w("ghoul", 12), w("bomber", 6)], [w("bulwark", 2), w("knight", 6)], [w("hexer", 6), w("mortar", 4)], [w("bulwark", 3), w("harrier", 8)], [w("colossus", 2), w("warlock", 3)]] },
  { index: 15, name: "Molten Throne", theme: "emberwaste", intro: "MEGA BOSS: Infernal Overlord", reward: "Overlord's Ember", arena: 2030, crates: 10, secrets: 4, parTime: 180,
    waves: [[w("knight", 8), w("archer", 6)], [w("juggernaut", 2)], [w("golem", 5), w("hexer", 5)], [w("destroyer", 2), w("ghoul", 8)], [w("overlord", 1)]] },
  { index: 16, name: "Shattered Wastes", theme: "barrowfields", intro: "Every wave mixes elites", reward: "Wastewalker Totem", arena: 1958, crates: 10, secrets: 4, parTime: 140,
    waves: [[w("bulwark", 3), w("sniper", 7)], [w("arcaneguardian", 1), w("voidling", 8)], [w("revenant", 1), w("frostshade", 8)], [w("juggernaut", 2), w("warlock", 4), w("mortar", 4)], [w("colossus", 2), w("bulwark", 3)]] },
  { index: 17, name: "Void Threshold", theme: "crystalcaves", intro: "Revenant kings hunt in pairs", reward: "Threshold Shard", arena: 2030, crates: 10, secrets: 4, parTime: 150,
    waves: [[w("voidling", 10), w("stalker", 8)], [w("destroyer", 2), w("bulwark", 3)], [w("revenant", 2), w("mortar", 5)], [w("arcaneguardian", 2), w("warlock", 4), w("frostshade", 8)], [w("colossus", 2), w("revenant", 1)]] },
  { index: 18, name: "Frozen Abyss", theme: "frosthollow", intro: "Colossi in open ground", reward: "Abyssal Rime", arena: 2030, crates: 11, secrets: 4, parTime: 155,
    waves: [[w("frostshade", 10), w("archer", 8)], [w("juggernaut", 2), w("bulwark", 4)], [w("knight", 10), w("warlock", 5)], [w("colossus", 2), w("bomber", 12)], [w("revenant", 3), w("frostshade", 10)]] },
  { index: 19, name: "Hollow Spine", theme: "barrowfields", intro: "Triple elite gauntlet", reward: "Spine of the Hollow", arena: 2102, crates: 11, secrets: 4, parTime: 165,
    waves: [[w("mite", 20), w("voidling", 8)], [w("arcaneguardian", 2), w("mortar", 6)], [w("juggernaut", 2), w("bulwark", 4)], [w("colossus", 2), w("warlock", 5), w("harrier", 10)], [w("behemoth", 1), w("golem", 4)]] },
  { index: 20, name: "The Last Hollow", theme: "crystalcaves", intro: "MEGA BOSS: Void Leviathan", reward: "Timeship Core", arena: 2175, crates: 12, secrets: 5, parTime: 220,
    waves: [[w("knight", 10), w("mortar", 6)], [w("juggernaut", 2), w("bulwark", 5), w("warlock", 5)], [w("revenant", 3), w("voidling", 12)], [w("behemoth", 1), w("overlord", 1)], [w("leviathan", 1), w("frostshade", 8)]] },
  { index: 21, name: "Gilded Sanctum", theme: "goldsanctum", intro: "Beyond the Hollow, gold-clad wardens wait", reward: "Sanctum Signet", arena: 2175, crates: 12, secrets: 5, parTime: 170,
    waves: [[w("knight", 12), w("sniper", 8)], [w("bulwark", 4), w("warlock", 5)], [w("arcaneguardian", 2), w("mortar", 6)], [w("juggernaut", 3), w("harrier", 12)], [w("colossus", 3), w("revenant", 2)]] },
  { index: 22, name: "Cinder Depths", theme: "cinderdepths", intro: "The ground itself burns", reward: "Depthfire Core", arena: 2175, crates: 12, secrets: 5, parTime: 175,
    waves: [[w("bomber", 14), w("ghoul", 12)], [w("bulwark", 4), w("mortar", 6)], [w("destroyer", 3), w("hexer", 6)], [w("juggernaut", 3), w("warlock", 6)], [w("behemoth", 1), w("bulwark", 4)]] },
  { index: 23, name: "Glacier Spire", theme: "glacierspire", intro: "Rime wyrms nest in the spire", reward: "Spire Fang", arena: 2248, crates: 12, secrets: 5, parTime: 180,
    waves: [[w("frostshade", 14), w("archer", 10)], [w("colossus", 2), w("stalker", 10)], [w("arcaneguardian", 2), w("frostshade", 12)], [w("juggernaut", 3), w("mortar", 7)], [w("revenant", 3), w("bulwark", 4)]] },
  { index: 24, name: "Void Reach", theme: "voidreach", intro: "Reality thins — voidlings swarm", reward: "Reachstone", arena: 2248, crates: 13, secrets: 5, parTime: 185,
    waves: [[w("voidling", 16), w("mite", 20)], [w("revenant", 3), w("hexer", 8)], [w("arcaneguardian", 3), w("warlock", 6)], [w("destroyer", 3), w("voidling", 14)], [w("overlord", 1), w("bulwark", 4)]] },
  { index: 25, name: "Magma Coliseum", theme: "cinderdepths", intro: "MEGA BOSS: the Executioner awakens", reward: "Executioner's Brand", arena: 2320, crates: 13, secrets: 6, parTime: 220,
    waves: [[w("knight", 14), w("bomber", 12)], [w("juggernaut", 3), w("mortar", 8)], [w("bulwark", 5), w("warlock", 7)], [w("behemoth", 1), w("destroyer", 3)], [w("magmaexecutioner", 1), w("ghoul", 12)]] },
  { index: 26, name: "Spine of the World", theme: "voidreach", intro: "Elites hunt in triples", reward: "Worldspine Relic", arena: 2320, crates: 13, secrets: 6, parTime: 195,
    waves: [[w("stalker", 14), w("harrier", 14)], [w("colossus", 3), w("mortar", 8)], [w("juggernaut", 4), w("frostshade", 12)], [w("arcaneguardian", 3), w("revenant", 3)], [w("behemoth", 2), w("bulwark", 5)]] },
  { index: 27, name: "Brood Hollow", theme: "glacierspire", intro: "MEGA BOSS: the Brood Queen stirs", reward: "Brood Crown", arena: 2392, crates: 14, secrets: 6, parTime: 225,
    waves: [[w("mite", 26), w("spitter", 12)], [w("bulwark", 5), w("warlock", 7)], [w("destroyer", 4), w("voidling", 14)], [w("overlord", 1), w("juggernaut", 3)], [w("broodqueen", 1), w("mite", 20)]] },
  { index: 28, name: "Beyond the Hollow", theme: "voidreach", intro: "MEGA BOSS: the Leviathan returns, unbound", reward: "Crown of the Beyond", arena: 2465, crates: 15, secrets: 6, parTime: 260,
    waves: [[w("knight", 16), w("mortar", 10)], [w("revenant", 4), w("voidling", 16)], [w("behemoth", 2), w("arcaneguardian", 3)], [w("overlord", 1), w("magmaexecutioner", 1)], [w("leviathan", 1), w("bulwark", 6)]] },
];

// Every level closes on its own signature boss; any generic boss already in that
// final wave is demoted so exactly one nameplate shows up.
for (const l of LEVELS) {
  const bossId = LEVEL_BOSSES[l.index];
  if (!bossId) continue;
  const last = l.waves[l.waves.length - 1] ?? [];
  const minions = last.filter((e) => !ENEMIES[e.enemy]?.boss && !ENEMIES[e.enemy]?.mega);
  l.waves[l.waves.length - 1] = [w(bossId, 1), ...minions];
  const def = ENEMIES[bossId];
  if (def?.mega) l.intro = `MEGA BOSS: ${def.name}`;
}




export const SHOP_UPGRADES = [
  { id: "hp", name: "Vitality", desc: "+15 max health per rank", max: 8, cost: () => 7500 },
  { id: "crit", name: "Precision", desc: "+4% crit chance per rank", max: 6, cost: () => 7500 },
  { id: "pickup", name: "Scavenger", desc: "+18 pickup radius per rank", max: 5, cost: () => 7500 },
  { id: "speed", name: "Swiftness", desc: "+6% move speed per rank", max: 5, cost: () => 7500 },
  {
    id: "split",
    name: "Splinter Shot",
    desc: "Your shots split into +1 extra fragment per rank when they strike",
    max: 4,
    cost: () => 7500,
  },
  {
    id: "burst",
    name: "Volatile Rounds",
    desc: "+18% chance per rank that a shot detonates on contact",
    max: 4,
    cost: () => 7500,
  },
  {
    id: "force",
    name: "Concussive Force",
    desc: "Shots knock monsters back harder (+1 rank of shove)",
    max: 4,
    cost: () => 7500,
  },
  { id: "power", name: "Warmight", desc: "+6% attack damage per rank", max: 6, cost: () => 9000 },
  { id: "haste", name: "Quickdraw", desc: "-4% attack cooldown per rank", max: 5, cost: () => 9000 },
  { id: "ward", name: "Aegis Ward", desc: "-5% damage taken per rank", max: 5, cost: () => 9000 },
  { id: "regen", name: "Lifewell", desc: "Regenerate +0.3 health per second per rank", max: 5, cost: () => 9000 },
  { id: "fortune", name: "Fortune", desc: "+12% gold from every pickup per rank", max: 5, cost: () => 9000 },
] as const;

export type UpgradeId = (typeof SHOP_UPGRADES)[number]["id"];

/**
 * Divine Touch: a kill-charged titan burst. The hero swells to double size,
 * moves faster, hits much harder and shrugs off half of all damage — a
 * front-line bruiser window, not a touch-of-death aura. Ramming still works
 * but only as heavy contact hits, never instant kills.
 */
export const JUGGERNAUT = {
  name: "Divine Touch",
  kills: 40,
  duration: 8,
  scale: 2,
  speed: 1.75,
  dmg: 2.2,
  /** fraction of damage taken while transformed (titan hide) */
  guard: 0.5,
  /** body radius while transformed — enemies must actually be touched */
  contact: 48,
  /** ram damage multiplier applied on each body slam */
  ram: 4,
  /** seconds before the same enemy can be rammed again */
  ramCd: 0.45,
  /** shove strength of a ram */
  knock: 260,
  color: "#ffe9a8",
} as const;
