// In-run stat perks offered on level-up alongside attack forms.
// Every pick stacks, so each run builds a different hero.

export type PerkId =
  | "might"
  | "alacrity"
  | "velocity"
  | "vitality"
  | "guard"
  | "greed"
  | "magnet"
  | "lifesteal"
  | "keen"
  | "reach"
  | "regen"
  | "swift"
  | "executioner"
  | "evasion"
  | "windfall"
  | "shatter"
  | "bulldozer";

export interface PerkDef {
  id: PerkId;
  name: string;
  desc: string;
  icon: string;
  color: string;
  max: number;
}

export const PERKS: PerkDef[] = [
  { id: "might", name: "Might", desc: "+12% attack damage", icon: "⚔", color: "#ff8f5c", max: 5 },
  { id: "alacrity", name: "Alacrity", desc: "-8% attack cooldown", icon: "⏩", color: "#ffd479", max: 4 },
  { id: "velocity", name: "Velocity", desc: "+14% projectile speed", icon: "➤", color: "#9fd8ff", max: 3 },
  { id: "vitality", name: "Vitality", desc: "+20 max health, healed now", icon: "❤", color: "#ff6b8f", max: 5 },
  { id: "guard", name: "Iron Guard", desc: "-8% damage taken", icon: "🛡", color: "#8fe6ff", max: 4 },
  { id: "greed", name: "Greed", desc: "+25% gold from pickups", icon: "💰", color: "#f0c14b", max: 3 },
  { id: "magnet", name: "Lodestone", desc: "+45 pickup radius", icon: "🧲", color: "#c08bff", max: 2 },
  { id: "lifesteal", name: "Bloodthirst", desc: "Heal 2 health per kill", icon: "🩸", color: "#ff5c7a", max: 3 },
  { id: "keen", name: "Keen Aim", desc: "+8% critical chance", icon: "✦", color: "#ffe066", max: 4 },
  { id: "reach", name: "Long Reach", desc: "+14% attack range", icon: "↔", color: "#c9e37a", max: 3 },
  { id: "regen", name: "Renewal", desc: "Regenerate 0.5 health per second", icon: "✚", color: "#7ee0a8", max: 3 },
  { id: "swift", name: "Fleet Foot", desc: "+7% move speed", icon: "👟", color: "#7cd6ff", max: 3 },
  { id: "executioner", name: "Executioner", desc: "+20% damage to bosses and elites", icon: "🗡", color: "#ff4f6d", max: 3 },
  { id: "evasion", name: "Phantom Step", desc: "6% chance to dodge a hit entirely", icon: "💨", color: "#a5f3ff", max: 3 },
  { id: "windfall", name: "Windfall", desc: "+20% experience from every pickup", icon: "🌟", color: "#ffe066", max: 3 },
  { id: "shatter", name: "Shatter Shot", desc: "Shots split into +1 fragment on impact", icon: "✸", color: "#ffb37a", max: 2 },
  { id: "bulldozer", name: "Bulldozer", desc: "+1 shove rank — knock monsters much further", icon: "🪨", color: "#c9b8ff", max: 3 },
];

export const perkById = (id: PerkId) => PERKS.find((p) => p.id === id)!;

export const emptyPerks = (): Record<PerkId, number> =>
  Object.fromEntries(PERKS.map((p) => [p.id, 0])) as Record<PerkId, number>;
