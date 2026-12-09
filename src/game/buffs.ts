// Timed power-ups that spawn on the ground during a run (5-10s each) plus the
// rare mythic relics that surface every 1-3 minutes with run-defining powers.

export type CommonBuffId =
  | "shield"
  | "power"
  | "haste"
  | "rapid"
  | "iron"
  | "fury"
  | "leech"
  | "fortune"
  | "surge"
  | "clarity";

export type RareBuffId =
  | "timewarp"
  | "boots"
  | "unbound"
  | "titan"
  | "clone"
  | "berserk"
  | "vortex"
  | "phoenix"
  | "thorns"
  | "starfall"
  | "bloodrage";

export type BuffId = CommonBuffId | RareBuffId;

export interface BuffDef {
  id: BuffId;
  name: string;
  icon: string;
  color: string;
  duration: number;
  /** short line shown in the codex / bag */
  desc?: string;
  /** mythic relic — rare drop, much stronger effect */
  rare?: boolean;
}

export const BUFFS: Record<BuffId, BuffDef> = {
  shield: { id: "shield", name: "Aegis Shield", icon: "🛡", color: "#8fe6ff", duration: 8, desc: "Blocks every hit while it lasts." },
  power: { id: "power", name: "Weapon Power", icon: "⚔", color: "#ff8f5c", duration: 9, desc: "Weapon damage ×1.7." },
  haste: { id: "haste", name: "Swift Boots", icon: "👟", color: "#7ee0a8", duration: 7, desc: "Move speed ×1.45." },
  rapid: { id: "rapid", name: "Frenzy", icon: "⏩", color: "#ffd479", duration: 6, desc: "Fires almost twice as fast." },
  iron: { id: "iron", name: "Iron Bulwark", icon: "🜂", color: "#b9c4d6", duration: 9, desc: "Halves all damage taken." },
  fury: { id: "fury", name: "Crimson Fury", icon: "🔥", color: "#ff5c6e", duration: 8, desc: "+50% critical strike chance." },
  leech: { id: "leech", name: "Bloodleech", icon: "🩸", color: "#7fd694", duration: 10, desc: "Every kill restores health." },
  fortune: { id: "fortune", name: "Fortune Flask", icon: "💰", color: "#f0c14b", duration: 12, desc: "Doubles all gold picked up." },
  surge: { id: "surge", name: "Arcane Surge", icon: "✦", color: "#c08bff", duration: 8, desc: "Two extra projectiles per shot." },
  clarity: { id: "clarity", name: "Clarity", icon: "⏳", color: "#8fe6ff", duration: 10, desc: "Special attacks cool down 3× faster." },

  // ---- mythic relics -------------------------------------------------------
  timewarp: { id: "timewarp", name: "Chrono Halt", icon: "⧗", color: "#8fe6ff", duration: 20, rare: true, desc: "Everything but you slows by 80%." },
  boots: { id: "boots", name: "Zephyr Greaves", icon: "🥾", color: "#7ee0a8", duration: 20, rare: true, desc: "Move 75% faster." },
  unbound: { id: "unbound", name: "Unbound Arcana", icon: "✧", color: "#c08bff", duration: 20, rare: true, desc: "Special attacks have no cooldown." },
  titan: { id: "titan", name: "Titan Hide", icon: "🗿", color: "#ffd479", duration: 20, rare: true, desc: "Damage taken reduced by 90%." },
  clone: { id: "clone", name: "Shadow Clone", icon: "☯", color: "#a78bfa", duration: 20, rare: true, desc: "A shadow twin fights on its own." },
  berserk: { id: "berserk", name: "Bloodmoon Rage", icon: "🔥", color: "#ff5c6e", duration: 20, rare: true, desc: "Triple weapon damage." },
  vortex: { id: "vortex", name: "Void Vortex", icon: "🌀", color: "#9fd8ff", duration: 20, rare: true, desc: "Drags all loot to you, gold ×2." },
  phoenix: { id: "phoenix", name: "Phoenix Grace", icon: "✚", color: "#ffb37a", duration: 20, rare: true, desc: "Restores 8 health every second." },
  thorns: { id: "thorns", name: "Ravager Aura", icon: "✷", color: "#ff8f5c", duration: 20, rare: true, desc: "A searing aura burns nearby foes." },
  bloodrage: { id: "bloodrage", name: "Bloodrage", icon: "☣", color: "#ff2d3d", duration: 15, rare: true, desc: "Crimson frenzy: damage ×2.5, +60% move and fire speed, blazing red aura." },
  starfall: { id: "starfall", name: "Astral Barrage", icon: "★", color: "#ffe066", duration: 20, rare: true, desc: "Comets rain on monsters around you." },
};

export const RARE_BUFF_IDS = (Object.keys(BUFFS) as BuffId[]).filter((id) => BUFFS[id].rare) as RareBuffId[];
/** common potions — the ones that drop on the ordinary power-up timer */
export const BUFF_IDS = (Object.keys(BUFFS) as BuffId[]).filter((id) => !BUFFS[id].rare);
export const ALL_BUFF_IDS = Object.keys(BUFFS) as BuffId[];
export const isRareBuff = (id: BuffId) => !!BUFFS[id]?.rare;
