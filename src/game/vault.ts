// Campaign Vault — chests earned by clearing campaign levels from 10 onward.
// Every chest holds a single one-time-use relic that is spent on the next
// campaign level, unlocking things the run would otherwise have to earn.

import type { CompanionId } from "./companions";

export type VaultPerkId =
  | "warcry"
  | "sprinter"
  | "bulwark"
  | "arcanist"
  | "unbound"
  | "houndmaster"
  | "ascendant"
  | "twinspark"
  | "goldtongue"
  | "marksman"
  | "reaper"
  | "guardian"
  // legendary tier — sealed in the deepest campaign chests
  | "mythicseal"
  | "relicheart"
  | "overlord"
  | "warpforge"
  | "kingsransom"
  | "immortal";

export interface VaultPerkEffect {
  /** flat attack multiplier for the run */
  dmgMul?: number;
  /** move speed multiplier */
  speedMul?: number;
  /** max health multiplier */
  hpMul?: number;
  /** extra critical chance */
  critBonus?: number;
  /** coins earned multiplier */
  goldMul?: number;
  /** free build cards handed out at the start (each is an ability / perk pick) */
  cards?: number;
  /** companions handed to you at the start of the level */
  companions?: number;
  /** companions start at this rank */
  companionRank?: number;
  /** companions may be unleashed from rank 1 */
  freeUnleash?: boolean;
  /** deployed companions start already evolved */
  preEvolved?: boolean;
  /** extra revives */
  revives?: number;
  /** start the level with N mythic relic powers already burning (double length) */
  relicStart?: number;
  /** Overdrive is usable from hero level 1 */
  overdriveFree?: boolean;
  /** mythic attack forms are offered without their kill requirement */
  mythicUnlock?: boolean;
  /** every special attack you pick starts at this level */
  abilityRank?: number;
}

export interface VaultPerkDef {
  id: VaultPerkId;
  name: string;
  desc: string;
  icon: string;
  color: string;
  effect: VaultPerkEffect;
}

export const VAULT_PERKS: Record<VaultPerkId, VaultPerkDef> = {
  warcry: {
    id: "warcry",
    name: "Warcry Ember",
    desc: "+35% attack power for one campaign level.",
    icon: "🔥",
    color: "#ff7a3c",
    effect: { dmgMul: 1.35 },
  },
  sprinter: {
    id: "sprinter",
    name: "Galewalk Anklet",
    desc: "+25% move speed for one campaign level.",
    icon: "💨",
    color: "#9fd8ff",
    effect: { speedMul: 1.25 },
  },
  bulwark: {
    id: "bulwark",
    name: "Bulwark Heart",
    desc: "+40% max health for one campaign level.",
    icon: "🛡",
    color: "#7ee0a8",
    effect: { hpMul: 1.4 },
  },
  arcanist: {
    id: "arcanist",
    name: "Arcanist's Page",
    desc: "Start the level with a special attack already unlocked.",
    icon: "✦",
    color: "#c08bff",
    effect: { cards: 1 },
  },
  unbound: {
    id: "unbound",
    name: "Unbound Sigil",
    desc: "Companion Unleash works from rank 1 — no rank gate.",
    icon: "⛓",
    color: "#ffd479",
    effect: { freeUnleash: true },
  },
  houndmaster: {
    id: "houndmaster",
    name: "Houndmaster's Whistle",
    desc: "Begin the level with a companion already at your side.",
    icon: "🐾",
    color: "#7ee0a8",
    effect: { companions: 1, companionRank: 3 },
  },
  ascendant: {
    id: "ascendant",
    name: "Ascendant Rune",
    desc: "Every companion you own starts at rank 5 — evolved on deploy.",
    icon: "★",
    color: "#f0c14b",
    effect: { companionRank: 5, preEvolved: true },
  },
  twinspark: {
    id: "twinspark",
    name: "Twinspark Core",
    desc: "Two extra build cards the moment the level opens.",
    icon: "⚡",
    color: "#ffd479",
    effect: { cards: 2 },
  },
  goldtongue: {
    id: "goldtongue",
    name: "Goldtongue Coin",
    desc: "+60% gold from everything you break and kill.",
    icon: "🪙",
    color: "#f0c14b",
    effect: { goldMul: 1.6 },
  },
  marksman: {
    id: "marksman",
    name: "Marksman's Lens",
    desc: "+18% critical chance for one campaign level.",
    icon: "◎",
    color: "#8fe6ff",
    effect: { critBonus: 0.18 },
  },
  reaper: {
    id: "reaper",
    name: "Reaper's Tally",
    desc: "+20% attack power and +12% speed together.",
    icon: "☠",
    color: "#ff4fd8",
    effect: { dmgMul: 1.2, speedMul: 1.12 },
  },
  guardian: {
    id: "guardian",
    name: "Guardian's Oath",
    desc: "Rise once when you fall, at half health.",
    icon: "✚",
    color: "#c08bff",
    effect: { revives: 1 },
  },

  /* ---------------- legendary relics ---------------- */
  mythicseal: {
    id: "mythicseal",
    name: "Mythic Seal",
    desc: "Mythic attack forms are offered right away — no kill count needed.",
    icon: "☄",
    color: "#ffd479",
    effect: { mythicUnlock: true, cards: 1 },
  },
  relicheart: {
    id: "relicheart",
    name: "Relic Heart",
    desc: "Open the level with two mythic relic powers already burning.",
    icon: "❂",
    color: "#a24dff",
    effect: { relicStart: 2 },
  },
  overlord: {
    id: "overlord",
    name: "Overlord's Crown",
    desc: "Overdrive unlocked from level 1, plus +25% attack power.",
    icon: "♛",
    color: "#ff4fd8",
    effect: { overdriveFree: true, dmgMul: 1.25 },
  },
  warpforge: {
    id: "warpforge",
    name: "Warpforge Core",
    desc: "Three build cards at the start and every special begins at Lv 2.",
    icon: "✧",
    color: "#8ff0ff",
    effect: { cards: 3, abilityRank: 2 },
  },
  kingsransom: {
    id: "kingsransom",
    name: "King's Ransom",
    desc: "Double gold, +30% health and a companion squad at rank 5.",
    icon: "👑",
    color: "#f0c14b",
    effect: { goldMul: 2, hpMul: 1.3, companions: 2, companionRank: 5, preEvolved: true },
  },
  immortal: {
    id: "immortal",
    name: "Immortal Ember",
    desc: "Two revives, +40% health and a relic power on entry.",
    icon: "🔆",
    color: "#7ee0a8",
    effect: { revives: 2, hpMul: 1.4, relicStart: 1 },
  },
};

export interface VaultChestDef {
  id: string;
  name: string;
  /** campaign level that awards this chest on its first clear */
  level: number;
  desc: string;
  color: string;
  perk: VaultPerkId;
}

/** Earned campaign chests. They begin at level 10 and run to the last level. */
export const VAULT_CHESTS: VaultChestDef[] = [
  { id: "warden", name: "Warden's Coffer", level: 10, desc: "Sealed under the Warden's crown.", color: "#f0c14b", perk: "warcry" },
  { id: "emberwatch", name: "Emberwatch Casket", level: 11, desc: "Still warm from the watchfires.", color: "#ff7a3c", perk: "sprinter" },
  { id: "frozenspan", name: "Rimebound Strongbox", level: 12, desc: "Cracked free of the frozen span.", color: "#8fe6ff", perk: "bulwark" },
  { id: "cathedral", name: "Cathedral Reliquary", level: 13, desc: "Glass shell around a written page.", color: "#c08bff", perk: "arcanist" },
  { id: "cinder", name: "Cinderlock Chest", level: 14, desc: "Its iron bands snapped in the heat.", color: "#ff9f43", perk: "unbound" },
  { id: "throne", name: "Throneguard Hoard", level: 15, desc: "The Overlord's own war chest.", color: "#ff4fd8", perk: "ascendant" },
  { id: "wastes", name: "Wastewalker Cache", level: 16, desc: "Buried where the dunes shift.", color: "#c9b99a", perk: "houndmaster" },
  { id: "threshold", name: "Threshold Vault", level: 17, desc: "Humming at the edge of the void.", color: "#a78bfa", perk: "twinspark" },
  { id: "abyss", name: "Abyssal Strongbox", level: 18, desc: "Dredged from under the ice.", color: "#5cbdb9", perk: "marksman" },
  { id: "spine", name: "Spinebound Coffer", level: 19, desc: "Bone-latched and heavy.", color: "#e8e4dd", perk: "goldtongue" },
  { id: "lasthollow", name: "Hollow Crown Chest", level: 20, desc: "The Leviathan guarded it well.", color: "#ffd479", perk: "guardian" },
  { id: "sanctum", name: "Gilded Sanctum Ark", level: 21, desc: "Gold filigree over living light.", color: "#f0c14b", perk: "mythicseal" },
  { id: "depths", name: "Depthfire Reliquary", level: 22, desc: "Magma-forged, never cooled.", color: "#ff5722", perk: "relicheart" },
  { id: "spire", name: "Glacier Spire Cache", level: 23, desc: "Sealed in blue-black rime.", color: "#8fe6ff", perk: "overlord" },
  { id: "reach", name: "Void Reach Vault", level: 24, desc: "It was never quite in one place.", color: "#a78bfa", perk: "warpforge" },
  { id: "coliseum", name: "Executioner's Trophy", level: 25, desc: "Torn from the Coliseum floor.", color: "#ff4fd8", perk: "kingsransom" },
  { id: "worldspine", name: "Worldspine Hoard", level: 26, desc: "Old as the mountains beneath it.", color: "#c9b99a", perk: "kingsransom" },
  { id: "brood", name: "Brood Crown Casket", level: 27, desc: "Silk-wrapped and faintly warm.", color: "#7ee0a8", perk: "immortal" },
  { id: "beyond", name: "Ark of the Beyond", level: 28, desc: "The last chest in the Hollow.", color: "#ffd479", perk: "mythicseal" },
];

export const vaultChestForLevel = (level: number) =>
  VAULT_CHESTS.find((c) => c.level === level) ?? null;

export const vaultChestById = (id: string) => VAULT_CHESTS.find((c) => c.id === id) ?? null;

export const vaultPerkById = (id: string): VaultPerkDef | null =>
  (VAULT_PERKS as Record<string, VaultPerkDef>)[id] ?? null;

/** Merge a list of equipped perk ids into one effect blob. */
export function mergeVaultPerks(ids: string[]) {
  const out = {
    dmgMul: 1,
    speedMul: 1,
    hpMul: 1,
    critBonus: 0,
    goldMul: 1,
    cards: 0,
    companions: 0,
    companionRank: 0,
    freeUnleash: false,
    preEvolved: false,
    revives: 0,
    relicStart: 0,
    overdriveFree: false,
    mythicUnlock: false,
    abilityRank: 0,
  };
  for (const id of ids) {
    const e = vaultPerkById(id)?.effect;
    if (!e) continue;
    out.dmgMul *= e.dmgMul ?? 1;
    out.speedMul *= e.speedMul ?? 1;
    out.hpMul *= e.hpMul ?? 1;
    out.critBonus += e.critBonus ?? 0;
    out.goldMul *= e.goldMul ?? 1;
    out.cards += e.cards ?? 0;
    out.companions += e.companions ?? 0;
    out.companionRank = Math.max(out.companionRank, e.companionRank ?? 0);
    out.freeUnleash = out.freeUnleash || !!e.freeUnleash;
    out.preEvolved = out.preEvolved || !!e.preEvolved;
    out.revives += e.revives ?? 0;
    out.relicStart += e.relicStart ?? 0;
    out.overdriveFree = out.overdriveFree || !!e.overdriveFree;
    out.mythicUnlock = out.mythicUnlock || !!e.mythicUnlock;
    out.abilityRank = Math.max(out.abilityRank, e.abilityRank ?? 0);
  }
  return out;
}

export type CompanionStarter = CompanionId;
