// Mini companions ("sprites"). Each is summoned by finding its magical sigil
// during a run. They orbit the hero and act on their own.

export type CompanionId = "ember" | "frost" | "storm" | "lumen" | "aether";

export interface CompanionDef {
  id: CompanionId;
  name: string;
  /** The magical item that summons it. */
  itemName: string;
  element: string;
  desc: string;
  icon: string;
  color: string;
  art: string;
  /** seconds between actions */
  cooldown: number;
  damage: number;
  range: number;
  /** name it takes while temporarily evolved and deployed */
  evolvedName: string;
  /** sprite used for the evolved, deployed form */
  evolvedArt: string;
}

export const COMPANIONS: Record<CompanionId, CompanionDef> = {
  ember: {
    id: "ember",
    name: "Ember",
    itemName: "Cinder Sigil",
    element: "Fire",
    desc: "Spits fireballs that burst and set the ground alight.",
    icon: "🔥",
    color: "#ff7a3c",
    art: "companion-ember",
    cooldown: 1.6,
    damage: 18,
    range: 300,
    evolvedName: "Emberwing Phoenix",
    evolvedArt: "companion-ember-evo",
  },
  frost: {
    id: "frost",
    name: "Frost",
    itemName: "Rime Sigil",
    element: "Ice",
    desc: "Fires shards that chill and slow whatever they hit.",
    icon: "❄",
    color: "#8fe6ff",
    art: "companion-frost",
    cooldown: 1.3,
    damage: 12,
    range: 300,
    evolvedName: "Rimefox Sovereign",
    evolvedArt: "companion-frost-evo",
  },
  storm: {
    id: "storm",
    name: "Volt",
    itemName: "Storm Sigil",
    element: "Lightning",
    desc: "Calls chaining bolts onto nearby monsters.",
    icon: "⚡",
    color: "#ffd479",
    art: "companion-storm",
    cooldown: 2,
    damage: 16,
    range: 260,
    evolvedName: "Thunderclaw Volt",
    evolvedArt: "companion-storm-evo",
  },
  lumen: {
    id: "lumen",
    name: "Lumen",
    itemName: "Verdant Sigil",
    element: "Life",
    desc: "Mends your wounds every few seconds.",
    icon: "✚",
    color: "#7ee0a8",
    art: "companion-lumen",
    cooldown: 4.5,
    damage: 0,
    range: 0,
    evolvedName: "Seraph Lumen",
    evolvedArt: "companion-lumen-evo",
  },
  aether: {
    id: "aether",
    name: "Aether",
    itemName: "Aether Sigil",
    element: "Arcane",
    desc: "Looses homing arcane darts and widens your pickup pull.",
    icon: "✦",
    color: "#c08bff",
    art: "companion-aether",
    cooldown: 1.1,
    damage: 11,
    range: 340,
    evolvedName: "Astral Aether",
    evolvedArt: "companion-aether-evo",
  },
};

export const COMPANION_IDS = Object.keys(COMPANIONS) as CompanionId[];
