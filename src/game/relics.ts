// Legendary shop stock: expensive relics (5,000g+) that you equip before a
// survival run. Everything here is permanent once bought and applies to the
// next run you start.

export type RelicId =
  | "autoloader"
  | "phoenix"
  | "warhorn"
  | "vampirefang"
  | "chronostone"
  | "titanheart"
  | "stormcore"
  | "voidsigil"
  | "midas"
  | "guardiandrone";

export interface RelicDef {
  id: RelicId;
  name: string;
  desc: string;
  price: number;
  color: string;
  icon: string;
}

export const RELICS: RelicDef[] = [
  {
    id: "autoloader",
    name: "Autoloader Core",
    desc: "Your main weapon fires by itself — no need to hold the attack button.",
    price: 5000,
    color: "#9fd8ff",
    icon: "⟳",
  },
  {
    id: "warhorn",
    name: "Warhorn of the Hollow",
    desc: "+25% attack power for the whole run.",
    price: 6500,
    color: "#ff8f5c",
    icon: "📯",
  },
  {
    id: "chronostone",
    name: "Chronostone",
    desc: "-18% attack cooldown and +12% move speed.",
    price: 8000,
    color: "#c08bff",
    icon: "⌛",
  },
  {
    id: "titanheart",
    name: "Titan Heart",
    desc: "+120 max health and 15% damage reduction.",
    price: 9000,
    color: "#ff6b6b",
    icon: "❤",
  },
  {
    id: "vampirefang",
    name: "Vampire Fang",
    desc: "Heal 2 health for every monster you kill.",
    price: 10000,
    color: "#e0517a",
    icon: "🩸",
  },
  {
    id: "midas",
    name: "Midas Talisman",
    desc: "Double gold and +40% XP from everything you pick up.",
    price: 12000,
    color: "#f0c14b",
    icon: "◎",
  },
  {
    id: "stormcore",
    name: "Storm Core",
    desc: "Every 4 seconds lightning strikes a nearby monster.",
    price: 15000,
    color: "#ffe066",
    icon: "⚡",
  },
  {
    id: "guardiandrone",
    name: "Guardian Drone",
    desc: "A drone orbits you, shooting the nearest monster.",
    price: 18000,
    color: "#8fe6ff",
    icon: "◈",
  },
  {
    id: "voidsigil",
    name: "Void Sigil",
    desc: "Monsters that die have a 20% chance to implode, damaging the pack.",
    price: 22000,
    color: "#ff4fd8",
    icon: "◉",
  },
  {
    id: "phoenix",
    name: "Phoenix Feather",
    desc: "Revive once per run with full health.",
    price: 30000,
    color: "#ff9f43",
    icon: "🕊",
  },
];

export const relicById = (id: string) => RELICS.find((r) => r.id === id);

export interface RelicEffects {
  autofire: boolean;
  dmgMul: number;
  cdMul: number;
  speedMul: number;
  bonusHp: number;
  damageReduction: number;
  lifesteal: number;
  goldMul: number;
  xpMul: number;
  stormCore: boolean;
  drone: boolean;
  voidsigil: boolean;
  revives: number;
}

export function relicEffects(owned: string[]): RelicEffects {
  const has = (id: RelicId) => owned.includes(id);
  return {
    autofire: has("autoloader"),
    dmgMul: has("warhorn") ? 1.25 : 1,
    cdMul: has("chronostone") ? 0.82 : 1,
    speedMul: has("chronostone") ? 1.12 : 1,
    bonusHp: has("titanheart") ? 120 : 0,
    damageReduction: has("titanheart") ? 0.15 : 0,
    lifesteal: has("vampirefang") ? 2 : 0,
    goldMul: has("midas") ? 2 : 1,
    xpMul: has("midas") ? 1.4 : 1,
    stormCore: has("stormcore"),
    drone: has("guardiandrone"),
    voidsigil: has("voidsigil"),
    revives: has("phoenix") ? 1 : 0,
  };
}
