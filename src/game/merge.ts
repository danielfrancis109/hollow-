/**
 * Hollow Bazaar — the merge mini-game.
 *
 * Its save data lives in its own localStorage key, completely separate from the
 * main-game profile, so each can be reset independently.
 *
 * Core systems:
 *  - Supply Crates sit on the board as real objects. Tapping one costs 1 Energy
 *    and 1 hidden crate charge. Crate capacity and player Energy are separate.
 *  - Energy caps at 50 and regenerates 1 every 2 minutes.
 *  - Requests (max 7 slots) pay gold, XP, gems, relic shards, crates, speed-ups
 *    and — only on selected higher-value requests — 3-5 Energy.
 *  - Relic Shards (Ember, Frost, Volt, Lumen, Aether) unlock the special
 *    families for 100 / 250 / 500 shards.
 *  - Merge Goals track total and per-family merges.
 */

export const COLS = 6;
export const ROWS = 7;
export const CELLS = COLS * ROWS;

/** one time shard cuts this much off a crate recharge */
export const SHARD_MINUTES = 10;
/** time shards needed to finish a recharge instantly */
export const INSTANT_SHARDS = 3;

/** energy rules — the 2-minute trickle stops at 50, rewards may push past it */
export const ENERGY_MAX = 50;
export const ENERGY_REGEN_MS = 2 * 60_000;

/** every crate keeps its own tap counter and refills in full every 15 minutes */
export const CRATE_REFILL_MS = 15 * 60_000;

/** Essence Shards surface on the board: one roll every 50 merges, 40% to hit */
export const ESSENCE_SHARD_EVERY = 50;
export const ESSENCE_SHARD_CHANCE = 0.4;
export const ESSENCE_SHARD_VALUE = 120;


/** requests */
export const REQUEST_BASE_SLOTS = 3;
export const REQUEST_MAX_SLOTS = 5;
export const REQUEST_SLOT_GEMS = 50;

/** request skips: 3 per rolling 3-hour window */
export const SKIP_LIMIT = 3;
export const SKIP_WINDOW_MS = 3 * 60 * 60_000;

/** speed-up items, in minutes shaved off a crate recharge */
export const SPEEDUPS = [5, 10, 20] as const;
export type SpeedupMin = (typeof SPEEDUPS)[number];
export const SPEEDUP_GEMS: Record<SpeedupMin, number> = { 5: 15, 10: 25, 20: 40 };

/** inventory shelf: free slots, hard cap, and the gem price of each extra slot */
export const INVENTORY_BASE = 6;
export const INVENTORY_MAX = 12;
export const SLOT_GEM_COST = 10;

/* ------------------------------------------------------------------ */
/* relic shards                                                        */
/* ------------------------------------------------------------------ */

export type ShardId = "ember" | "frost" | "volt" | "lumen" | "aether";

export interface ShardDef {
  id: ShardId;
  name: string;
  art: string;
  color: string;
}

export const RELIC_SHARDS: ShardDef[] = [
  { id: "ember", name: "Ember Shard", art: "eproj-flame", color: "#ff7a3c" },
  { id: "frost", name: "Frost Shard", art: "eproj-ice", color: "#8fe6ff" },
  { id: "volt", name: "Volt Shard", art: "proj-storm-1", color: "#ffd479" },
  { id: "lumen", name: "Lumen Shard", art: "slash-boss-arc", color: "#7ee0a8" },
  { id: "aether", name: "Aether Shard", art: "eproj-arcane", color: "#c08bff" },
];

export const SHARD_IDS = RELIC_SHARDS.map((s) => s.id);
export const shardById = (id: ShardId) => RELIC_SHARDS.find((s) => s.id === id)!;

export type ShardBank = Record<ShardId, number>;

export const emptyShardBank = (): ShardBank => ({
  ember: 0,
  frost: 0,
  volt: 0,
  lumen: 0,
  aether: 0,
});

/** Gold an item is worth when sold from the board or the shelf. */
export function sellValue(fam: string, tier: number) {
  const f = familyById(fam);
  const rarity = 1 + FAMILIES.findIndex((x) => x.id === f.id) * 0.12;
  return Math.max(2, Math.round(6 * Math.pow(1.6, tier) * rarity));
}

/* ------------------------------------------------------------------ */
/* set cash-out — trade 3 of a family's final form for gold            */
/* ------------------------------------------------------------------ */

/** how many final-tier copies a cash-out costs */
export const CASHOUT_COUNT = 3;

/** how many cash-outs a crate allows before it can be sold off */
export const CASHOUTS_PER_CRATE = 3;

/** the last tier index of a family */
export const finalTier = (fam: string) => familyById(fam).tiers.length - 1;

const famIndex = (fam: string) => Math.max(0, FAMILIES.findIndex((f) => f.id === fam));

/** gold paid for cashing in 3 final forms — 500 / 750 / 1000 / … by family */
export function cashoutValue(fam: string) {
  return 500 + famIndex(fam) * 250;
}

/** gold paid for selling the crate once its 3 sets are cashed — 2000 / 2500 / … */
export function crateSaleValue(fam: string) {
  return 2000 + famIndex(fam) * 500;
}

/** cash-outs already taken on this family's crate */
export const cashoutsDone = (s: MergeState, fam: string) => s.cashouts?.[fam] ?? 0;

/** the crate has paid out all 3 sets and can now be sold */
export const crateSellable = (s: MergeState, fam: string) =>
  !(s.cratesSold ?? []).includes(fam) && cashoutsDone(s, fam) >= CASHOUTS_PER_CRATE;

export const crateSold = (s: MergeState, fam: string) => (s.cratesSold ?? []).includes(fam);

/** sell a spent crate: bank the gold and clear its producers off the board */
export function sellCrate(s: MergeState, fam: string): MergeState {
  if (!crateSellable(s, fam)) return s;
  const strip = (arr: Cell[]) =>
    arr.map((c) => (c && c.kind === "crate" && c.fam === fam ? null : c));
  return {
    ...s,
    board: strip(s.board),
    inventory: strip(s.inventory),
    cratesSold: [...(s.cratesSold ?? []), fam],
  };
}

/** every family crate has been worked through and sold — unlocks Divine Touch */
export const allCratesSold = (s: MergeState) =>
  FAMILIES.every((f) => (s.cratesSold ?? []).includes(f.id));

/** Divine Touch is earned by completing the whole bazaar. */
export function divineTouchUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return allCratesSold(loadMerge());
  } catch {
    return false;
  }
}

/** final-form copies held on the board plus the shelf */
export function countFinal(s: MergeState, fam: string) {
  const tier = finalTier(fam);
  const hit = (c: Cell) => !!c && c.kind === "item" && c.fam === fam && c.tier === tier;
  return s.board.filter(hit).length + s.inventory.filter(hit).length;
}

/** remove CASHOUT_COUNT final forms (board first, then shelf) */
export function takeFinals(s: MergeState, fam: string): MergeState {
  const tier = finalTier(fam);
  let left = CASHOUT_COUNT;
  const strip = (arr: Cell[]) =>
    arr.map((c) => {
      if (left > 0 && c && c.kind === "item" && c.fam === fam && c.tier === tier) {
        left -= 1;
        return null;
      }
      return c;
    });
  const board = strip(s.board);
  const inventory = strip(s.inventory);
  return { ...s, board, inventory };
}

/* ------------------------------------------------------------------ */
/* progress snapshot (read from the player's profile)                  */
/* ------------------------------------------------------------------ */

export interface GameProgress {
  level: number;
  stage: number;
  kills: number;
  bosses: number;
  survivalWave: number;
  savageWave: number;
  superWave: number;
}

export type ReqKind =
  | "level"
  | "stage"
  | "kills"
  | "bosses"
  | "survival"
  | "savage"
  | "super"
  | "merges"
  | "mastered";

export interface Req {
  kind: ReqKind;
  value: number;
}

const REQ_LABEL: Record<ReqKind, string> = {
  level: "Hero level",
  stage: "Campaign stage",
  kills: "Lifetime monster kills",
  bosses: "Bosses defeated",
  survival: "Survival wave",
  savage: "Savage wave",
  super: "Super Savage wave",
  merges: "Lifetime merges",
  mastered: "Families mastered",
};

export function reqLabel(r: Req) {
  return REQ_LABEL[r.kind];
}

export function reqProgress(r: Req, g: GameProgress, s: MergeState): number {
  switch (r.kind) {
    case "level":
      return g.level;
    case "stage":
      return g.stage;
    case "kills":
      return g.kills;
    case "bosses":
      return g.bosses;
    case "survival":
      return g.survivalWave;
    case "savage":
      return g.savageWave;
    case "super":
      return g.superWave;
    case "merges":
      return s.merges;
    case "mastered":
      return s.mastered.length;
  }
}

export function reqMet(r: Req, g: GameProgress, s: MergeState) {
  return reqProgress(r, g, s) >= r.value;
}

/* ------------------------------------------------------------------ */
/* permanent bonuses                                                   */
/* ------------------------------------------------------------------ */

export interface MasteryEffect {
  /** extra equipped special ability slots */
  slots?: number;
  dmgMul?: number;
  hpMul?: number;
  goldMul?: number;
  xpMul?: number;
  speedMul?: number;
  /** extra merge board storage shelf slots */
  storage?: number;
  /** extra potion / consumable slot in runs */
  potionSlot?: number;
}

export interface MasteryReward {
  name: string;
  desc: string;
  effect: MasteryEffect;
}

/* ------------------------------------------------------------------ */
/* families                                                            */
/* ------------------------------------------------------------------ */

export interface ProducerDef {
  name: string;
  art: string;
  /** hidden charge capacity per crate */
  taps: number;
  /** minutes to fully recharge */
  rechargeMin: number;
  /** highest tier index it can drop */
  maxTier: number;
}

export interface FamilyDef {
  id: string;
  name: string;
  blurb: string;
  tiers: { name: string; art: string }[];
  producer: ProducerDef;
  /** conditions that make the family visible (with its locked requirements) */
  reveal: Req[];
  /** conditions that switch the crate on (empty for shard-bought families) */
  unlock: Req[];
  /** special families are bought with relic shards instead of level gates */
  shardCost?: { shard: ShardId; amount: number };
  reward: MasteryReward;
}

const t = (name: string, art: string) => ({ name, art });

export const FAMILIES: FamilyDef[] = [
  {
    id: "supply",
    name: "Supply",
    blurb: "Scavenged camp goods — the bazaar's starter chain.",
    tiers: [
      t("Loose Coin", "pickup-coin"),
      t("Soul Shard", "pickup-xp"),
      t("Scrap Plate", "ui-shove"),
      t("Packed Crate", "prop-crate"),
      t("Traveller's Lamp", "prop-lamp"),
    ],
    producer: { name: "Supply Crate", art: "proj-pyre-1", taps: 20, rechargeMin: 20, maxTier: 0 },
    reveal: [],
    unlock: [],
    reward: {
      name: "Storage Expansion",
      desc: "+3 permanent shelf slots on the merge board.",
      effect: { storage: 3 },
    },
  },
  {
    id: "potion",
    name: "Potions",
    blurb: "Alchemy for the road — every flask the hero drinks mid-run.",
    tiers: [
      t("Ward Flask", "potion-shield"),
      t("Power Draught", "potion-power"),
      t("Haste Vial", "potion-haste"),
      t("Rapid Tonic", "potion-rapid"),
      t("Iron Brew", "potion-iron"),
      t("Fury Philter", "potion-fury"),
      t("Surge Ambrosia", "potion-surge"),
    ],
    producer: { name: "Alchemy Crate", art: "proj-pyre-2", taps: 18, rechargeMin: 25, maxTier: 0 },
    reveal: [{ kind: "level", value: 3 }],
    unlock: [{ kind: "level", value: 5 }],
    reward: {
      name: "Extra Potion Slot",
      desc: "Carry one more consumable into every run.",
      effect: { potionSlot: 1 },
    },
  },
  {
    id: "weapon",
    name: "Weapons",
    blurb: "From rusted knives to the pyre brand.",
    tiers: [
      t("Rusted Knives", "wicon-knives"),
      t("Short Sword", "wicon-shortsword"),
      t("Twin Axes", "wicon-axes"),
      t("Hunter's Bow", "wicon-bow"),
      t("Heavy Crossbow", "wicon-crossbow"),
      t("Arcane Staff", "wicon-staff"),
      t("Prism Core", "wicon-prism"),
      t("Storm Caller", "wicon-storm"),
      t("Ancient Pyre Brand", "wicon-pyre"),
    ],
    producer: { name: "Armoury Crate", art: "proj-axes-1", taps: 16, rechargeMin: 30, maxTier: 0 },
    reveal: [{ kind: "level", value: 7 }],
    unlock: [{ kind: "level", value: 10 }],
    reward: {
      name: "Permanent Attack Bonus",
      desc: "+8% weapon damage in every mode, forever.",
      effect: { dmgMul: 1.08 },
    },
  },
  {
    id: "treasure",
    name: "Treasure",
    blurb: "Coin, shards and whatever the vaults cough up.",
    tiers: [
      t("Copper Bit", "prop-titangeode"),
      t("Soul Ingot", "proj-prism-2"),
      t("Aegis Scrap", "proj-knives-2"),
      t("Fortune Cordial", "potion-fortune"),
      t("Hollow Chest", "prop-chest"),
      t("Sealed Coffer", "prop-greatvault"),
      t("Gilded Lantern", "proj-prism-1"),
      t("Cairn Hoard", "prop-rocks"),
      t("Prism Hoard", "proj-knives-1"),
      t("Fortune Vortex", "potion-vortex"),
      t("Sovereign Hoard", "ui-shove-5"),
    ],
    producer: { name: "Treasure Crate", art: "vaultbreaker", taps: 14, rechargeMin: 35, maxTier: 0 },
    reveal: [{ kind: "level", value: 12 }],
    unlock: [{ kind: "level", value: 15 }],
    reward: { name: "Gold Acquisition", desc: "+20% gold from every run.", effect: { goldMul: 1.2 } },
  },
  {
    id: "armor",
    name: "Armor",
    blurb: "Plating scavenged from the things that hit hardest.",
    tiers: [
      t("Aegis Shard", "armor-shard"),
      t("Bracer Guard", "ui-shove-1"),
      t("Warded Vambrace", "ui-shove-2"),
      t("Bulwark Gauntlet", "ui-shove-3"),
      t("Titan Pauldron", "ui-shove-4"),
      t("Sovereign Aegis", "proj-crossbow-2"),
      t("Iron Brew Plating", "proj-axes-2"),
      t("Thorn Carapace", "spitter"),
      t("Aegis of Ruin", "ability-aegisruin"),
      t("Sanctuary Ward", "ability-sanctuary"),
      t("Stoneskin Cairn", "golem"),
      t("Rimespike Mantle", "ability-rimespikes"),
      t("Gravity Bulwark", "ability-gravitywell"),
    ],
    producer: { name: "Forge Crate", art: "proj-bow-1", taps: 14, rechargeMin: 40, maxTier: 0 },
    reveal: [{ kind: "level", value: 17 }],
    unlock: [{ kind: "level", value: 20 }],
    reward: {
      name: "Permanent Health Bonus",
      desc: "+15% maximum health in every mode.",
      effect: { hpMul: 1.15 },
    },
  },
  {
    id: "rune",
    name: "Runes",
    blurb: "Sigils bought outright with Volt Shards — no level gate.",
    tiers: [
      t("Dash Sigil", "ability-dash"),
      t("Nova Sigil", "ability-nova"),
      t("Chain Sigil", "ability-chain"),
      t("Firewall Sigil", "ability-firewall"),
      t("Tempest Seal", "ability-tempest"),
      t("Judgment Seal", "ability-judgment"),
      t("Rune Chains", "ability-runechains"),
      t("Quake Glyph", "ability-quake"),
      t("Hex Circle", "ability-hexcircle"),
      t("Void Rift Glyph", "ability-voidrift"),
      t("Timewarp Glyph", "ability-timewarp"),
      t("Stormcall Seal", "ability-stormcall"),
      t("Arrowstorm Seal", "ability-arrowstorm"),
      t("Ragnarok Glyph", "ability-ragnarok"),
      t("Singularity Rune", "ability-singularity"),
    ],
    producer: { name: "Rune Crate", art: "bonechoir", taps: 12, rechargeMin: 45, maxTier: 0 },
    reveal: [{ kind: "level", value: 20 }],
    unlock: [],
    shardCost: { shard: "volt", amount: 100 },
    reward: {
      name: "Special Ability Slot",
      desc: "+1 permanently equipped special ability slot.",
      effect: { slots: 1 },
    },
  },
  {
    id: "companion",
    name: "Companions",
    blurb: "Wisps that grow into full spirits at your side.",
    tiers: [
      t("Ember Wisp", "companion-ember"),
      t("Frost Wisp", "companion-frost"),
      t("Storm Wisp", "companion-storm"),
      t("Lumen Wisp", "companion-lumen"),
      t("Aether Wisp", "companion-aether"),
      t("Emberwing Phoenix", "companion-ember-evo"),
      t("Rimefox Sovereign", "companion-frost-evo"),
      t("Thunderclaw Volt", "companion-storm-evo"),
      t("Seraph Lumen", "companion-lumen-evo"),
      t("Astral Aether", "companion-aether-evo"),
      t("Spirit Wolves", "ability-spiritwolves"),
      t("Mending Spirit", "ability-mend"),
      t("Seraph Wings", "ability-seraphwings"),
      t("Flame Familiar", "cinderfiend"),
      t("Rime Familiar", "slime"),
      t("Arcane Familiar", "warden"),
      t("Soul Harvester", "ability-soulharvest"),
    ],
    producer: { name: "Spirit Crate", art: "prop-tree", taps: 12, rechargeMin: 45, maxTier: 0 },
    reveal: [{ kind: "level", value: 22 }],
    unlock: [{ kind: "level", value: 25 }],
    reward: {
      name: "Companion Mastery",
      desc: "+10% movement speed and companions ready faster.",
      effect: { speedMul: 1.1 },
    },
  },
  {
    id: "elemental",
    name: "Elemental",
    blurb: "Raw element cores — 10,000 monsters have to die for these.",
    tiers: [
      t("Flame Mote", "emberchampion"),
      t("Rime Mote", "rimewyrm"),
      t("Blight Mote", "eproj-poison"),
      t("Void Mote", "eproj-void"),
      t("Bone Mote", "eproj-bone"),
      t("Arcane Core", "proj-staff-2"),
      t("Magma Core", "eproj-magma"),
      t("Worldstone", "eproj-boulder"),
      t("Wyrm Breath", "ability-wyrmbreath"),
      t("Tidal Wrath", "ability-tidalwrath"),
      t("Obsidian Spire", "ability-obsidianspire"),
      t("Solar Flare", "ability-solarflare"),
      t("Blight Bloom", "ability-blight"),
      t("Ember Bomb", "ability-emberbomb"),
      t("Rime Spikes", "frostshade"),
      t("Thunderclap", "ability-thunderclap"),
      t("Meteor Core", "ability-meteor"),
      t("Starfall Core", "ability-starfall"),
      t("Void Rift Core", "stalker"),
    ],
    producer: { name: "Element Crate", art: "tile-arcane", taps: 12, rechargeMin: 50, maxTier: 0 },
    reveal: [{ kind: "level", value: 27 }],
    unlock: [
      { kind: "level", value: 30 },
      { kind: "kills", value: 10000 },
    ],
    reward: { name: "Elemental Surge", desc: "+25% XP gain in every mode.", effect: { xpMul: 1.25 } },
  },
  {
    id: "relic",
    name: "Relics",
    blurb: "Mythic relics, sold only for Aether Shards.",
    tiers: [
      t("Ward Relic", "knight"),
      t("Power Relic", "brute"),
      t("Haste Relic", "archer"),
      t("Rapid Relic", "proj-bow-2"),
      t("Iron Relic", "proj-crossbow-1"),
      t("Fury Relic", "potion-bloodrage"),
      t("Leech Essence", "potion-leech"),
      t("Clarity Draught", "potion-clarity"),
      t("Fortune Cordial", "proj-staff-1"),
      t("Surge Ambrosia", "orbit-blade"),
      t("Thorn Aegis", "revenant"),
      t("Zephyr Greaves", "potion-boots"),
      t("Unbound Sigil", "potion-unbound"),
      t("Titan Draught", "potion-titan"),
      t("Shadow Clone", "potion-clone"),
      t("Berserk Heart", "potion-berserk"),
      t("Vortex Crown", "warlock"),
      t("Phoenix Ember", "potion-phoenix"),
      t("Starfall Relic", "potion-starfall"),
      t("Chrono Halt", "potion-timewarp"),
      t("Chrono Sever", "rat"),
    ],
    producer: { name: "Relic Crate", art: "marshfang", taps: 10, rechargeMin: 60, maxTier: 0 },
    reveal: [{ kind: "level", value: 30 }],
    unlock: [],
    shardCost: { shard: "aether", amount: 250 },
    reward: {
      name: "Passive Ability Slot",
      desc: "+1 special ability slot and +5% damage.",
      effect: { slots: 1, dmgMul: 1.05 },
    },
  },
  {
    id: "trophy",
    name: "Boss Trophies",
    blurb: "One grim keepsake per fallen champion — 30,000 kills deep.",
    tiers: [
      t("Broken Horn", "mite"),
      t("Monster Fang", "voidling"),
      t("Elite Crest", "bulwark"),
      t("Frozen Emblem", "glacierking"),
      t("Reaper Sigil", "dreadreaper"),
      t("Magma Trophy", "magmaexecutioner"),
      t("Brood Crown", "broodqueen"),
      t("Leviathan Scale", "leviathan"),
      t("Overlord Skull", "overlord"),
      t("Behemoth Heart", "behemoth"),
      t("Colossus Core", "colossus"),
      t("Destroyer Plate", "destroyer"),
      t("Juggernaut Spike", "juggernaut"),
      t("Rimetyrant Crown", "rimetyrant"),
      t("Spine Sovereign Rib", "spinesovereign"),
      t("Thorn Queen Diadem", "thornqueen"),
      t("Vermin King Crown", "verminking"),
      t("Void Herald Eye", "voidherald"),
      t("Waste Titan Fist", "wastetitan"),
      t("Prism Archon Prism", "prismarchon"),
      t("Ossuary Relic", "ossuary"),
      t("Ashen Hierarch Mitre", "ashenhierarch"),
      t("Arcane Guardian Core", "arcaneguardian"),
    ],
    producer: { name: "Trophy Crate", art: "proj-storm-2", taps: 10, rechargeMin: 60, maxTier: 0 },
    reveal: [{ kind: "level", value: 32 }],
    unlock: [
      { kind: "level", value: 35 },
      { kind: "kills", value: 30000 },
    ],
    reward: {
      name: "Boss Hunter",
      desc: "+10% damage and +10% gold — bosses fall faster and pay more.",
      effect: { dmgMul: 1.1, goldMul: 1.1 },
    },
  },
  {
    id: "ancient",
    name: "Ancient Hero",
    blurb: "The endgame collection, sealed behind 500 Lumen Shards.",
    tiers: [
      t("Hero's Echo", "hero"),
      t("Awakened Form", "hero-form2"),
      t("Radiant Form", "hero-form3"),
      t("Ascendant Form", "hero-form4"),
      t("Heroine's Echo", "heroine"),
      t("Awakened Heroine", "heroine-form2"),
      t("Radiant Heroine", "heroine-form3"),
      t("Ascendant Heroine", "heroine-form4"),
      t("Eclipse Crown", "ability-eclipse"),
      t("Celestial Rain", "ability-celestialrain"),
      t("Oblivion Rift", "ability-oblivionrift"),
      t("Seraph Wings", "wisp"),
      t("Dragonfall Sigil", "ability-dragonfall"),
      t("Phantom Strike", "ability-phantomstrike"),
      t("Mirror Blades", "ability-mirrorblades"),
      t("Life Drain", "ability-lifedrain"),
      t("Prism Beam", "ability-prismbeam"),
      t("Comet Lance", "ability-cometlance"),
      t("Abyss Maw", "ability-abyssmaw"),
      t("Whirlwind Crown", "ability-whirlwind"),
      t("Chrono Sever", "ability-chronosever"),
      t("Singularity Crown", "mosswarden"),
      t("Hex Sovereign", "hexer"),
      t("Ragnarok Sigil", "bomber"),
      t("Judgment Absolute", "harrier"),
    ],
    producer: { name: "Ancient Crate", art: "slash-arc", taps: 8, rechargeMin: 90, maxTier: 0 },
    reveal: [{ kind: "level", value: 40 }],
    unlock: [],
    shardCost: { shard: "lumen", amount: 500 },
    reward: {
      name: "Ascendant Legacy",
      desc: "+1 special ability slot, +10% health and +10% damage.",
      effect: { slots: 1, hpMul: 1.1, dmgMul: 1.1 },
    },
  },
];

export function familyById(id: string) {
  return FAMILIES.find((f) => f.id === id) ?? FAMILIES[0];
}

export function tierArt(fam: string, tier: number) {
  const f = familyById(fam);
  return f.tiers[Math.min(tier, f.tiers.length - 1)].art;
}

export function tierName(fam: string, tier: number) {
  const f = familyById(fam);
  return f.tiers[Math.min(tier, f.tiers.length - 1)].name;
}

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */

export type Cell =
  | { kind: "item"; fam: string; tier: number }
  /** a Supply Crate sitting on the board — taps is hidden from the player */
  | { kind: "crate"; fam: string; taps: number; readyAt: number | null; refillAt?: number }
  /** an Essence Shard that surfaced while merging — tap it to collect */
  | { kind: "essence"; amount: number }
  | null;


export interface RequestReward {
  coins: number;
  xp: number;
  /** only selected higher-value requests pay energy, and never more than 5 */
  energy: number;
  gems: number;
  /** relic shards paid out */
  shard?: { id: ShardId; amount: number };
  /** a bonus merge item dropped straight onto the board */
  item?: { fam: string; tier: number };
  /** a fresh supply crate for this family */
  crate?: string;
  /** energy generators handed to the Energy Merge Challenge stash */
  ecrate?: number;
  /** a loose Energy Box (tier) handed to the Energy Merge Challenge stash */
  ebox?: number;

  /** minutes shaved off every crate recharge */
  speedupMin: number;
}

export interface Request {
  id: string;
  from: string;
  want: { fam: string; tier: number }[];
  reward: RequestReward;
  /** a VIP customer: golden card, bigger purse */
  vip?: boolean;
  /** an express order: serve before this epoch ms for double gold */
  expressUntil?: number;
}

/** how long an express order stays express */
export const EXPRESS_MS = 4 * 60_000;

export interface MergeState {
  board: Cell[];
  /** current energy, capped at ENERGY_MAX */
  energy: number;
  /** epoch ms the next +1 energy lands */
  energyAt: number;
  /** premium gems */
  gems: number;
  /** relic shards by type */
  relicShards: ShardBank;
  /** families bought with relic shards */
  shardUnlocked: string[];
  /** stash shelf: items parked off the board */
  inventory: Cell[];
  invSlots: number;
  /** time shards — each cuts SHARD_MINUTES off a recharge */
  shards: number;
  level: number;
  xp: number;
  merges: number;
  /** merges per family */
  famMerges: Record<string, number>;
  delivered: number;
  /** unlocked request slots (3 base → 7 max) */
  reqSlots: number;
  requests: Request[];
  discovered: Record<string, number[]>;
  unlocked: string[];
  mastered: string[];
  claimed: string[];
  milestones: string[];
  /** claimed merge goal ids */
  goals: string[];
  storageBonus: number;
  /** request skips used inside the current window */
  skips: number;
  /** epoch ms the skip window resets */
  skipReset: number;
  /** speed-up items held, keyed by minutes */
  boosts: Record<SpeedupMin, number>;
  /** cash-outs taken per family crate (max CASHOUTS_PER_CRATE) */
  cashouts: Record<string, number>;
  /** families whose spent crate has been sold off */
  cratesSold: string[];
}

export const CUSTOMERS = [
  "Kael",
  "Lyra",
  "The Warden",
  "Moss Warden",
  "Rune Smith",
  "Vault Keeper",
  "Ember Champion",
  "Wandering Alchemist",
];

export function xpToNext(level: number) {
  return 40 + level * 30;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** families whose crate is usable */
export function activeFamilies(s: MergeState, g: GameProgress) {
  return FAMILIES.filter((f) =>
    f.shardCost ? s.shardUnlocked.includes(f.id) : f.unlock.every((r) => reqMet(r, g, s)),
  );
}

export function familyActive(f: FamilyDef, s: MergeState, g: GameProgress) {
  return f.shardCost ? s.shardUnlocked.includes(f.id) : f.unlock.every((r) => reqMet(r, g, s));
}

/** families visible on the collections screen */
export function revealedFamilies(s: MergeState, g: GameProgress) {
  return FAMILIES.filter(
    (f) => f.reveal.every((r) => reqMet(r, g, s)) || familyActive(f, s, g),
  );
}

/* ------------------------------------------------------------------ */
/* requests                                                            */
/* ------------------------------------------------------------------ */

/** a fresh order, sometimes from a VIP (+60% gold and XP) or flagged express (double gold if quick) */
export function rollRequest(s: MergeState, g: GameProgress): Request {
  const r = rollRequestBase(s, g);
  const roll = Math.random();
  if (roll < 0.16) {
    return { ...r, vip: true, reward: { ...r.reward, coins: Math.round(r.reward.coins * 1.6), xp: Math.round(r.reward.xp * 1.6) } };
  }
  if (roll < 0.3) return { ...r, expressUntil: Date.now() + EXPRESS_MS };
  return r;
}

function rollRequestBase(s: MergeState, g: GameProgress): Request {
  const pool = activeFamilies(s, g);
  const known: { fam: string; tier: number }[] = [];
  for (const f of pool) {
    const found = (s.discovered[f.id] ?? []).filter((t) => t >= 1);
    for (const tr of found) known.push({ fam: f.id, tier: tr });
    // one "stretch" ask just past what has been discovered, so orders keep
    // introducing items the player has not made yet
    const top = found.length ? Math.max(...found) : 0;
    const maxTier = f.tiers.length - 1;
    if (top > 0 && top < maxTier) known.push({ fam: f.id, tier: top + 1 });
  }
  if (known.length === 0) {
    const f = pool.length ? pick(pool) : FAMILIES[0];
    known.push({ fam: f.id, tier: 1 });
  }

  // prefer items that are not already being asked for by another open request
  const taken = new Set(
    (s.requests ?? []).flatMap((r) => r.want.map((w) => `${w.fam}:${w.tier}`)),
  );
  const takenFams = new Set((s.requests ?? []).map((r) => r.want[0]?.fam));
  const fresh = known.filter((k) => !taken.has(`${k.fam}:${k.tier}`));
  const freshFam = fresh.filter((k) => !takenFams.has(k.fam));
  const primaryPool = freshFam.length ? freshFam : fresh.length ? fresh : known;

  const count = s.level >= 5 && known.length > 1 && Math.random() < 0.35 ? 2 : 1;
  const want: Request["want"] = [pick(primaryPool)];
  if (count === 2) {
    // second slot comes from a different family when possible
    const other = known.filter((k) => k.fam !== want[0].fam);
    want.push(pick(other.length ? other : known));
  }


  const weight = want.reduce((sum, w) => sum + (w.tier + 1) ** 2, 0);
  const topTier = Math.max(...want.map((w) => w.tier));

  // relic shards are the main request payout
  const shard =
    Math.random() < 0.55
      ? {
          id: pick(SHARD_IDS) as ShardId,
          amount: Math.max(2, Math.round((topTier + 1) * (2 + Math.random() * 4))),
        }
      : undefined;
  // gems on rarer asks
  const gems = topTier >= 4 && Math.random() < 0.4 ? 1 + Math.floor(Math.random() * 5) : 0;
  // ONLY selected higher-value requests pay energy — 3 to 5, never more
  const energy = topTier >= 3 && Math.random() < 0.3 ? 3 + Math.floor(Math.random() * 3) : 0;
  const speedupMin = !energy && Math.random() < 0.25 ? pick([5, 10, 15, 20]) : 0;
  const crateFam = !energy && !speedupMin && Math.random() < 0.15 ? pick(want).fam : undefined;
  // a crate that has already been sold off never comes back
  const crate = crateFam && !crateSold(s, crateFam) ? crateFam : undefined;
  // energy generators / boxes are NEVER request rewards — they only come from
  // clearing lines in the Energy Merge Challenge
  const ecrate = undefined;
  const ebox = undefined;


  const item =
    !crate && Math.random() < 0.2
      ? { fam: pick(want).fam, tier: Math.max(0, pick(want).tier - 1) }
      : undefined;

  return {
    id: `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`,
    from: pick(CUSTOMERS),
    want,
    reward: {
      coins: 18 * weight,
      xp: 6 * weight,
      energy,
      gems,
      shard,
      item,
      crate,
      ecrate,
      ebox,
      speedupMin,
    },
  };
}

/* ------------------------------------------------------------------ */
/* create / load / save — the mini-game owns its own storage key       */
/* ------------------------------------------------------------------ */

const KEY = "hollow-run-merge-v3";
/** the previous save format, wiped by the mini-game reset too */
const LEGACY_KEYS = ["hollow-run-merge-v2", "hollow-run-merge-v1"];

export function makeCrate(fam: string): Cell {
  return {
    kind: "crate",
    fam,
    taps: familyById(fam).producer.taps,
    readyAt: null,
    refillAt: Date.now() + CRATE_REFILL_MS,
  };
}


export function newMergeState(): MergeState {
  const board: Cell[] = Array.from({ length: CELLS }, () => null);
  board[COLS * 3 + 2] = makeCrate("supply");
  board[COLS * 3 + 3] = { kind: "item", fam: "supply", tier: 0 };
  board[COLS * 3 + 4] = { kind: "item", fam: "supply", tier: 0 };
  const s: MergeState = {
    board,
    energy: ENERGY_MAX,
    energyAt: Date.now() + ENERGY_REGEN_MS,
    gems: 0,
    relicShards: emptyShardBank(),
    shardUnlocked: [],
    inventory: Array.from({ length: INVENTORY_MAX }, () => null),
    invSlots: INVENTORY_BASE,
    shards: 0,
    level: 1,
    xp: 0,
    merges: 0,
    famMerges: {},
    delivered: 0,
    reqSlots: REQUEST_BASE_SLOTS,
    requests: [],
    discovered: { supply: [0] },
    unlocked: ["supply"],
    mastered: [],
    claimed: [],
    milestones: [],
    goals: [],
    storageBonus: 0,
    skips: 0,
    skipReset: Date.now() + SKIP_WINDOW_MS,
    boosts: { 5: 0, 10: 0, 20: 0 },
    cashouts: {},
    cratesSold: [],
  };
  const g: GameProgress = {
    level: 1,
    stage: 1,
    kills: 0,
    bosses: 0,
    survivalWave: 0,
    savageWave: 0,
    superWave: 0,
  };
  s.requests = Array.from({ length: REQUEST_BASE_SLOTS }, () => rollRequest(s, g));
  return s;
}

export function loadMerge(): MergeState {
  if (typeof window === "undefined") return newMergeState();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return newMergeState();
    const parsed = JSON.parse(raw) as Partial<MergeState>;
    const base = newMergeState();
    const board =
      Array.isArray(parsed.board) && parsed.board.length === CELLS ? parsed.board : base.board;
    return {
      ...base,
      ...parsed,
      board,
      relicShards: { ...emptyShardBank(), ...(parsed.relicShards ?? {}) },
      shardUnlocked: parsed.shardUnlocked ?? [],
      famMerges: { ...(parsed.famMerges ?? {}) },
      discovered: { ...base.discovered, ...(parsed.discovered ?? {}) },
      unlocked: parsed.unlocked ?? base.unlocked,
      mastered: parsed.mastered ?? [],
      claimed: parsed.claimed ?? [],
      milestones: parsed.milestones ?? [],
      goals: parsed.goals ?? [],
      reqSlots: Math.min(
        REQUEST_MAX_SLOTS,
        Math.max(REQUEST_BASE_SLOTS, parsed.reqSlots ?? REQUEST_BASE_SLOTS),
      ),
      requests: parsed.requests?.length ? parsed.requests : base.requests,
      energy: Math.max(0, parsed.energy ?? base.energy),
      energyAt: parsed.energyAt ?? Date.now() + ENERGY_REGEN_MS,
      gems: parsed.gems ?? 0,
      storageBonus: parsed.storageBonus ?? 0,
      skips: parsed.skips ?? 0,
      skipReset: parsed.skipReset ?? Date.now() + SKIP_WINDOW_MS,
      boosts: { 5: 0, 10: 0, 20: 0, ...(parsed.boosts ?? {}) },
      cashouts: { ...(parsed.cashouts ?? {}) },
      cratesSold: parsed.cratesSold ?? [],
      invSlots: Math.min(INVENTORY_MAX, parsed.invSlots ?? INVENTORY_BASE),
      inventory:
        Array.isArray(parsed.inventory) && parsed.inventory.length === INVENTORY_MAX
          ? parsed.inventory
          : base.inventory,
    };
  } catch {
    return newMergeState();
  }
}

export function saveMerge(s: MergeState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked */
  }
}

/** Wipe every scrap of mini-game progress. Main-game saves are untouched. */
export function resetMerge() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
    for (const k of LEGACY_KEYS) window.localStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
}

/* ------------------------------------------------------------------ */
/* energy + crates (two separate systems)                              */
/* ------------------------------------------------------------------ */

/** Regenerate 1 energy every 2 minutes, up to the hard cap of 50. */
export function settleEnergy(s: MergeState): MergeState {
  const now = Date.now();
  if (s.energy >= ENERGY_MAX) {
    return s.energyAt > now ? s : { ...s, energyAt: now + ENERGY_REGEN_MS };
  }
  if (now < s.energyAt) return s;
  const ticks = Math.floor((now - s.energyAt) / ENERGY_REGEN_MS) + 1;
  const energy = Math.min(ENERGY_MAX, s.energy + ticks);
  const energyAt = s.energyAt + ticks * ENERGY_REGEN_MS;
  return { ...s, energy, energyAt: energyAt > now ? energyAt : now + ENERGY_REGEN_MS };
}

/** ms until the next energy point lands. */
export function energyIn(s: MergeState) {
  if (s.energy >= ENERGY_MAX) return 0;
  return Math.max(0, s.energyAt - Date.now());
}

/**
 * Restore board crates. Each crate has its own counter: it refills when its
 * recharge finishes, and also on its own 15-minute cycle whether or not the
 * taps were ever used.
 */
export function settleCrates(s: MergeState): MergeState {
  const now = Date.now();
  let changed = false;
  const board = s.board.map((c) => {
    if (!c || c.kind !== "crate") return c;
    const full = familyById(c.fam).producer.taps;
    let next = c;
    if (next.refillAt === undefined) {
      next = { ...next, refillAt: now + CRATE_REFILL_MS };
      changed = true;
    }
    if (next.readyAt !== null && now >= next.readyAt) {
      next = { ...next, taps: full, readyAt: null, refillAt: now + CRATE_REFILL_MS };
      changed = true;
    }
    if (next.refillAt !== undefined && now >= next.refillAt) {
      const cycles = Math.floor((now - next.refillAt) / CRATE_REFILL_MS) + 1;
      next = {
        ...next,
        taps: full,
        readyAt: null,
        refillAt: next.refillAt + cycles * CRATE_REFILL_MS,
      };
      changed = true;
    }
    return next;
  });
  // never keep two crates of the same family on the board
  const seen = new Set<string>();
  for (let i = 0; i < board.length; i++) {
    const c = board[i];
    if (!c || c.kind !== "crate") continue;
    if (seen.has(c.fam)) {
      board[i] = null;
      changed = true;
    } else seen.add(c.fam);
  }
  return changed ? { ...s, board } : s;
}

/** is a Supply Crate for this family already on the board? */
export function hasCrate(board: Cell[], fam: string) {
  return board.some((c) => c !== null && c.kind === "crate" && c.fam === fam);
}



/** roll the 3-hour skip window over once it has elapsed */
export function settleSkips(s: MergeState): MergeState {
  if (Date.now() < s.skipReset) return s;
  return { ...s, skips: 0, skipReset: Date.now() + SKIP_WINDOW_MS };
}

export const skipsLeft = (s: MergeState) => Math.max(0, SKIP_LIMIT - s.skips);

export const skipResetIn = (s: MergeState) => Math.max(0, s.skipReset - Date.now());

/** turn a speed-up minute reward into the biggest speed-up items that fit */
export function grantSpeedups(s: MergeState, minutes: number): MergeState {
  let left = Math.max(0, Math.round(minutes));
  const boosts = { ...s.boosts };
  for (const m of [...SPEEDUPS].sort((a, b) => b - a) as SpeedupMin[]) {
    const n = Math.floor(left / m);
    if (n > 0) {
      boosts[m] += n;
      left -= n * m;
    }
  }
  if (left > 0) boosts[5] += 1;
  return { ...s, boosts };
}

export function settleMerge(s: MergeState) {
  return settleSkips(settleCrates(settleEnergy(s)));
}

export function crateLeft(c: { readyAt: number | null }) {
  if (c.readyAt === null) return 0;
  return Math.max(0, c.readyAt - Date.now());
}

export function fmtTime(ms: number) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/** Shave minutes off every recharging crate on the board. */
export function speedUpCrates(s: MergeState, minutes: number): MergeState {
  const now = Date.now();
  const board = s.board.map((c) => {
    if (!c || c.kind !== "crate" || c.readyAt === null) return c;
    const readyAt = c.readyAt - minutes * 60_000;
    return readyAt <= now
      ? { ...c, taps: familyById(c.fam).producer.taps, readyAt: null }
      : { ...c, readyAt };
  });
  return { ...s, board };
}

export function freeCellNear(board: Cell[], from: number): number {
  if (board[from] === null) return from;
  const fx = from % COLS;
  const fy = Math.floor(from / COLS);
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== null) continue;
    const d = Math.abs((i % COLS) - fx) + Math.abs(Math.floor(i / COLS) - fy);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function countOnBoard(board: Cell[], fam: string, tier: number) {
  return board.filter((c) => c && c.kind === "item" && c.fam === fam && c.tier === tier).length;
}

/** True when that exact request item is sitting somewhere on the board. */
export function onBoard(board: Cell[], fam: string, tier: number) {
  return countOnBoard(board, fam, tier) > 0;
}

export function canFill(board: Cell[], request: Request) {
  const need = new Map<string, number>();
  for (const w of request.want) {
    const k = `${w.fam}:${w.tier}`;
    need.set(k, (need.get(k) ?? 0) + 1);
  }
  for (const [k, n] of need) {
    const [fam, tier] = k.split(":");
    if (countOnBoard(board, fam, Number(tier)) < n) return false;
  }
  return true;
}

export function consumeRequest(board: Cell[], request: Request): Cell[] {
  const next = board.slice();
  for (const w of request.want) {
    const idx = next.findIndex(
      (c) => c && c.kind === "item" && c.fam === w.fam && c.tier === w.tier,
    );
    if (idx >= 0) next[idx] = null;
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* mastery                                                             */
/* ------------------------------------------------------------------ */

/** Combined permanent effects from claimed mastery rewards and merge goals. */
export function masteryEffects(s: MergeState): Required<MasteryEffect> {
  const out = {
    slots: 0,
    dmgMul: 1,
    hpMul: 1,
    goldMul: 1,
    xpMul: 1,
    speedMul: 1,
    storage: 0,
    potionSlot: 0,
  };
  const add = (e: MasteryEffect) => {
    out.slots += e.slots ?? 0;
    out.dmgMul *= e.dmgMul ?? 1;
    out.hpMul *= e.hpMul ?? 1;
    out.goldMul *= e.goldMul ?? 1;
    out.xpMul *= e.xpMul ?? 1;
    out.speedMul *= e.speedMul ?? 1;
    out.storage += e.storage ?? 0;
    out.potionSlot += e.potionSlot ?? 0;
  };
  for (const id of s.claimed) {
    const f = FAMILIES.find((x) => x.id === id);
    if (f) add(f.reward.effect);
  }
  for (const id of s.goals ?? []) {
    const g = MERGE_GOALS.find((x) => x.id === id);
    if (g?.reward.perm) add(g.reward.perm);
  }
  return out;
}

/** Equipped special ability slots — 3 by default, grown by mastery rewards. */
export const BASE_ABILITY_SLOTS = 3;

export function familyProgress(s: MergeState, fam: string) {
  const f = familyById(fam);
  const found = s.discovered[fam] ?? [];
  return { found: found.length, total: f.tiers.length };
}

/* ------------------------------------------------------------------ */
/* merge goals                                                         */
/* ------------------------------------------------------------------ */

export interface GoalReward {
  gems?: number;
  shard?: { id: ShardId; amount: number };
  energy?: number;
  speedupMin?: number;
  crate?: string;
  item?: { fam: string; tier: number };
  /** relic shards that go straight toward a locked family */
  perm?: MasteryEffect;
  permName?: string;
}

export interface MergeGoalDef {
  id: string;
  scope: "total" | string;
  name: string;
  need: number;
  reward: GoalReward;
}

const TOTAL_TIERS = [25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000];
const FAMILY_TIERS = [25, 50, 100, 250, 500, 1000];

const totalReward = (i: number): GoalReward => {
  switch (i) {
    case 0:
      return { gems: 5, energy: 5 };
    case 1:
      return { shard: { id: "ember", amount: 25 }, speedupMin: 10 };
    case 2:
      return { gems: 15, shard: { id: "frost", amount: 40 } };
    case 3:
      return { shard: { id: "volt", amount: 75 }, crate: "supply" };
    case 4:
      return {
        gems: 50,
        perm: { goldMul: 1.05 },
        permName: "+5% gold in every run",
      };
    case 5:
      return { shard: { id: "aether", amount: 150 }, gems: 50 };
    case 6:
      return { perm: { hpMul: 1.05 }, permName: "+5% max health", gems: 60 };
    case 7:
      return { shard: { id: "lumen", amount: 250 }, speedupMin: 60 };
    case 8:
      return { perm: { dmgMul: 1.08 }, permName: "+8% damage", gems: 100 };
    default:
      return { perm: { slots: 1 }, permName: "+1 special ability slot", gems: 150 };
  }
};

const familyReward = (fam: string, i: number): GoalReward => {
  const shardId = SHARD_IDS[FAMILIES.findIndex((f) => f.id === fam) % SHARD_IDS.length];
  switch (i) {
    case 0:
      return { energy: 3 };
    case 1:
      return { shard: { id: shardId, amount: 15 } };
    case 2:
      return { gems: 10, speedupMin: 10 };
    case 3:
      return { shard: { id: shardId, amount: 50 }, crate: fam };
    case 4:
      return { gems: 25, item: { fam, tier: Math.min(4, familyById(fam).tiers.length - 1) } };
    default:
      return {
        shard: { id: shardId, amount: 100 },
        perm: { storage: 1 },
        permName: "+1 shelf slot",
      };
  }
};

export const MERGE_GOALS: MergeGoalDef[] = [
  ...TOTAL_TIERS.map((n, i) => ({
    id: `total-${n}`,
    scope: "total" as const,
    name: `Merge Master ${i + 1}`,
    need: n,
    reward: totalReward(i),
  })),
  ...FAMILIES.flatMap((f) =>
    FAMILY_TIERS.map((n, i) => ({
      id: `${f.id}-${n}`,
      scope: f.id,
      name: `${f.name} Merges ${i + 1}`,
      need: n,
      reward: familyReward(f.id, i),
    })),
  ),
];

export function goalProgress(s: MergeState, g: MergeGoalDef) {
  return g.scope === "total" ? s.merges : (s.famMerges?.[g.scope] ?? 0);
}

export function rewardText(r: GoalReward | RequestReward): string {
  const bits: string[] = [];
  const any = r as GoalReward & Partial<RequestReward>;
  if (any.coins) bits.push(`${any.coins} gold`);
  if (any.xp) bits.push(`${any.xp} XP`);
  if (any.gems) bits.push(`${any.gems} gems`);
  if (any.shard) bits.push(`${any.shard.amount} ${shardById(any.shard.id).name}s`);
  if (any.energy) bits.push(`${any.energy} energy`);
  if (any.speedupMin) bits.push(`−${any.speedupMin}m crate timers`);
  if (any.crate) bits.push(`${familyById(any.crate).producer.name}`);
  if (any.ecrate) bits.push(`${any.ecrate}× Energy Generator`);
  if (any.ebox !== undefined) bits.push("Energy Box");
  if (any.item) bits.push(tierName(any.item.fam, any.item.tier));
  if (any.perm && any.permName) bits.push(any.permName);
  return bits.join(" · ") || "—";
}

/* ------------------------------------------------------------------ */
/* run rewards (Survival feeds the bazaar)                             */
/* ------------------------------------------------------------------ */

export interface RunMergeReward {
  energy: number;
  shards: number;
  gems: number;
  relic: { id: ShardId; amount: number } | null;
  notes: string[];
}

/** Wave milestones, mirroring the survival reward ladder. */
export function waveReward(wave: number): { energy: number; shards: number } {
  let energy = 0;
  let shards = 0;
  for (let w = 5; w <= wave; w += 5) {
    energy += 2;
    if (w % 15 === 0) shards += 1;
    if (w % 20 === 0) shards += 1;
  }
  return { energy, shards };
}

/**
 * Merge resources earned by a finished run. Survival is the fast lane: kills
 * and bosses drop energy and time shards, deep waves drop relic shards.
 */
export function runMergeReward(run: {
  mode: string;
  kills: number;
  bosses: number;
  wave: number;
  win: boolean;
}): RunMergeReward {
  const notes: string[] = [];
  let energy = 0;
  let shards = 0;
  let gems = 0;
  let relic: { id: ShardId; amount: number } | null = null;

  const dropEnergy = Math.floor(run.kills / 40);
  if (dropEnergy > 0) {
    energy += dropEnergy;
    notes.push(`${run.kills} kills → +${dropEnergy} energy`);
  }
  if (run.bosses > 0) {
    energy += run.bosses * 2;
    shards += Math.floor(run.bosses / 2);
    const amount = run.bosses * 10;
    relic = { id: SHARD_IDS[Math.floor(Math.random() * SHARD_IDS.length)], amount };
    notes.push(`${run.bosses} boss${run.bosses > 1 ? "es" : ""} → +${amount} relic shards`);
  }
  const endless = run.mode === "survival" || run.mode === "savage" || run.mode === "supersavage";
  if (endless && run.wave >= 5) {
    const w = waveReward(run.wave);
    const mult = run.mode === "supersavage" ? 2 : run.mode === "savage" ? 1.5 : 1;
    const we = Math.round(w.energy * mult);
    energy += we;
    shards += w.shards;
    gems += Math.floor(run.wave / 20);
    notes.push(`wave ${run.wave} → +${we} energy${w.shards ? ` · +${w.shards} time shards` : ""}`);
  }
  if (run.win && !endless) {
    energy += 3;
    shards += 1;
    notes.push("stage cleared → +3 energy · +1 time shard");
  }
  return { energy, shards, gems, relic, notes };
}

/** Bank a run's merge rewards straight into saved merge state. */
export function applyRunToMerge(run: {
  mode: string;
  kills: number;
  bosses: number;
  wave: number;
  win: boolean;
}): RunMergeReward {
  const reward = runMergeReward(run);
  if (!reward.energy && !reward.shards && !reward.gems && !reward.relic) return reward;
  const s = settleMerge(loadMerge());
  const relicShards = { ...s.relicShards };
  if (reward.relic) relicShards[reward.relic.id] += reward.relic.amount;
  saveMerge({
    ...s,
    // reward energy is allowed to push past the 50 cap
    energy: s.energy + reward.energy,
    shards: s.shards + reward.shards,
    gems: s.gems + reward.gems,
    relicShards,
  });
  return reward;
}

/**
 * A Relic Shard picked up out in the field (survival / campaign) is banked
 * straight into the bazaar save.
 */
export function grantRelicShard(id: ShardId, amount: number) {
  if (amount <= 0) return;
  const s = settleMerge(loadMerge());
  saveMerge({ ...s, relicShards: { ...s.relicShards, [id]: s.relicShards[id] + amount } });
}


/* ------------------------------------------------------------------ */
/* milestones (main-game achievements paying into the bazaar)          */
/* ------------------------------------------------------------------ */

export interface MilestoneDef {
  id: string;
  category: "Combat" | "Survival" | "Merging" | "Collections" | "Bosses" | "Campaign" | "Savage";
  name: string;
  req: Req;
  reward: { energy?: number; shards?: number; coins?: number; gems?: number };
}

const killTiers = [100, 500, 1000, 2500, 5000, 10000, 20000, 30000, 50000, 75000, 100000];

export const MILESTONES: MilestoneDef[] = [
  ...killTiers.map((n, i) => ({
    id: `kill-${n}`,
    category: "Combat" as const,
    name: `Monster Slayer ${i + 1}`,
    req: { kind: "kills" as const, value: n },
    reward: { energy: 5, shards: i >= 3 ? Math.floor(i / 2) : 0, coins: 100 * (i + 1), gems: i },
  })),
  ...[10, 25, 50, 75, 100, 150].map((w, i) => ({
    id: `surv-${w}`,
    category: "Survival" as const,
    name: `Survivor ${i + 1}`,
    req: { kind: "survival" as const, value: w },
    reward: { energy: 5, shards: 1 + i, coins: 200 * (i + 1), gems: 2 + i },
  })),
  ...[100, 500, 2500, 10000].map((m, i) => ({
    id: `merge-${m}`,
    category: "Merging" as const,
    name: `Bazaar Legend ${i + 1}`,
    req: { kind: "merges" as const, value: m },
    reward: { energy: 5, shards: i, coins: 250 * (i + 1), gems: 5 + i * 5 },
  })),
  ...[1, 3, 5, 8, 11].map((c, i) => ({
    id: `coll-${c}`,
    category: "Collections" as const,
    name: c === 1 ? "Collector" : c >= 11 ? "Legendary Collector" : `Master Collector ${i}`,
    req: { kind: "mastered" as const, value: c },
    reward: { energy: 5, shards: 2 + i, coins: 500 * (i + 1), gems: 10 + i * 10 },
  })),
  ...[10, 50, 150, 400].map((b, i) => ({
    id: `boss-${b}`,
    category: "Bosses" as const,
    name: `Boss Hunter ${i + 1}`,
    req: { kind: "bosses" as const, value: b },
    reward: { energy: 5, shards: 1 + i, coins: 300 * (i + 1), gems: 3 + i * 3 },
  })),
  ...[5, 10, 15, 20].map((st, i) => ({
    id: `camp-${st}`,
    category: "Campaign" as const,
    name: `Pathfinder ${i + 1}`,
    req: { kind: "stage" as const, value: st },
    reward: { energy: 5, shards: i, coins: 250 * (i + 1), gems: 2 + i * 2 },
  })),
  ...[10, 25, 50].map((w, i) => ({
    id: `savage-${w}`,
    category: "Savage" as const,
    name: `Savage Ascendant ${i + 1}`,
    req: { kind: "savage" as const, value: w },
    reward: { energy: 5, shards: 1 + i, coins: 400 * (i + 1), gems: 5 + i * 5 },
  })),
  ...[10, 25].map((w, i) => ({
    id: `super-${w}`,
    category: "Savage" as const,
    name: `Super Savage ${i + 1}`,
    req: { kind: "super" as const, value: w },
    reward: { energy: 5, shards: 2 + i, coins: 750 * (i + 1), gems: 15 + i * 15 },
  })),
];
