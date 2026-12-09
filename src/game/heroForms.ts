// Main character evolution. Every 10 hero levels a choice tab offers the next
// form. Forms are run-scoped — they reset when a run ends.

export interface HeroFormDef {
  index: number;
  /** hero level required */
  level: number;
  name: string;
  desc: string;
  color: string;
  /** damage multiplier */
  dmg: number;
  /** move speed multiplier */
  speed: number;
  /** max health multiplier applied once on evolving */
  hp: number;
  /** flat crit chance added */
  crit: number;
  /** form 4 only: radiant aura that chips nearby monsters */
  aura: number;
}

export const HERO_FORMS: HeroFormDef[] = [
  {
    index: 0,
    level: 1,
    name: "Novice Knight",
    desc: "The journey begins.",
    color: "#c08bff",
    dmg: 1,
    speed: 1,
    hp: 1,
    crit: 0,
    aura: 0,
  },
  {
    index: 1,
    level: 10,
    name: "Ascended Warrior",
    desc: "Armour reforged, blade empowered. +18% damage, +8% speed, +15% health.",
    color: "#d7a6ff",
    dmg: 1.18,
    speed: 1.08,
    hp: 1.15,
    crit: 0,
    aura: 0,
  },
  {
    index: 2,
    level: 20,
    name: "Elite Champion",
    desc: "Limit surpassed. +35% damage, +14% speed, +30% health, +6% crit.",
    color: "#e9c2ff",
    dmg: 1.35,
    speed: 1.14,
    hp: 1.3,
    crit: 0.06,
    aura: 0,
  },
  {
    index: 3,
    level: 30,
    name: "Divine Astral Ascendant",
    desc: "A legend among heroes. +60% damage, +20% speed, +50% health, +10% crit, burning aura.",
    color: "#ffd479",
    dmg: 1.6,
    speed: 1.2,
    hp: 1.5,
    crit: 0.1,
    aura: 14,
  },
];

/** Sprite key for a hero art base ("hero" / "heroine") at a form index. */
export function heroFormArt(baseArt: string, form: number) {
  if (form <= 0) return baseArt;
  const base = baseArt === "heroine" ? "heroine" : "hero";
  return `${base}-form${form + 1}`;
}

/** The form unlocked exactly at this hero level, if any. */
export function formForLevel(level: number): HeroFormDef | null {
  return HERO_FORMS.find((f) => f.level === level && f.index > 0) ?? null;
}

/* ---------------- overdrive ---------------- */

export const OVERDRIVE = {
  /** hero level that unlocks the power state */
  unlock: 15,
  duration: 8,
  cooldown: 10,
  dmg: 1.75,
  speed: 1.35,
  /** attack cooldown multiplier (lower is faster) */
  rate: 0.55,
  /** incoming damage multiplier */
  guard: 0.1,
  name: "Overdrive",
  color: "#ffd479",
};
