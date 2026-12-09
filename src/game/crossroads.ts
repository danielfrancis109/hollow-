// The Crossroads — every five survival waves the run pauses and offers three
// cards. One is a clean boon, one is a gamble, one trades a curse for power.
// Choices stack, so the run turns into a build the player is steering.

export interface CrossroadCard {
  id: string;
  kind: "boon" | "gamble" | "curse";
  name: string;
  desc: string;
  icon: string;
  color: string;
  effect: {
    dmgMul?: number;
    goldMul?: number;
    xpMul?: number;
    speedMul?: number;
    /** multiplies max health (and heals to the new maximum) */
    hpMul?: number;
    /** extra projectile on the main attack */
    shots?: number;
    /** faster shove recovery */
    shoveCd?: number;
    /** enemy speed multiplier */
    enemySpeed?: number;
    /** enemy health multiplier */
    enemyHp?: number;
    /** unlocks one more ability slot */
    slot?: number;
    /** heals this fraction of max health right away */
    heal?: number;
    /** flat crit chance */
    crit?: number;
  };
}

const BOONS: CrossroadCard[] = [
  { id: "b-dmg", kind: "boon", name: "Sharpened Edge", desc: "+15% attack damage for the rest of the run", icon: "⚔", color: "#ff8f5c", effect: { dmgMul: 1.15 } },
  { id: "b-shot", kind: "boon", name: "Split Volley", desc: "+1 projectile on your main attack", icon: "✳", color: "#9fd8ff", effect: { shots: 1 } },
  { id: "b-shove", kind: "boon", name: "Braced Stance", desc: "Shove recovers 35% faster", icon: "🪨", color: "#c9b8ff", effect: { shoveCd: 0.65 } },
  { id: "b-hp", kind: "boon", name: "Second Wind", desc: "+20% max health, fully healed now", icon: "❤", color: "#ff6b8f", effect: { hpMul: 1.2, heal: 1 } },
  { id: "b-crit", kind: "boon", name: "Hunter's Eye", desc: "+10% critical chance", icon: "✦", color: "#ffe066", effect: { crit: 0.1 } },
  { id: "b-speed", kind: "boon", name: "Wind Step", desc: "+10% move speed", icon: "👟", color: "#7cd6ff", effect: { speedMul: 1.1 } },
];

const GAMBLES: CrossroadCard[] = [
  { id: "g-gold", kind: "gamble", name: "Blood Money", desc: "Double gold — but lose 20% of your max health", icon: "💰", color: "#f0c14b", effect: { goldMul: 2, hpMul: 0.8 } },
  { id: "g-xp", kind: "gamble", name: "Reckless Study", desc: "+80% experience — monsters move 15% faster", icon: "🌟", color: "#ffd479", effect: { xpMul: 1.8, enemySpeed: 1.15 } },
  { id: "g-glass", kind: "gamble", name: "Glass Fury", desc: "+40% damage — but 25% less max health", icon: "🗡", color: "#ff4f6d", effect: { dmgMul: 1.4, hpMul: 0.75 } },
];

const CURSES: CrossroadCard[] = [
  { id: "c-slot", kind: "curse", name: "Pact of Slots", desc: "Unlock another special slot — monsters gain 25% speed", icon: "🔮", color: "#b14dff", effect: { slot: 1, enemySpeed: 1.25 } },
  { id: "c-power", kind: "curse", name: "Dark Bargain", desc: "+25% damage and gold — monsters gain 30% health", icon: "◉", color: "#a06bff", effect: { dmgMul: 1.25, goldMul: 1.25, enemyHp: 1.3 } },
  { id: "c-swift", kind: "curse", name: "Hunted", desc: "+20% move speed and +50% xp — the horde hunts faster", icon: "💨", color: "#4fd98b", effect: { speedMul: 1.2, xpMul: 1.5, enemySpeed: 1.2 } },
];

const one = (pool: CrossroadCard[]) => pool[Math.floor(Math.random() * pool.length)];

/** One card of each flavour, so the choice always has a shape. */
export function rollCrossroads(): CrossroadCard[] {
  return [one(BOONS), one(GAMBLES), one(CURSES)];
}

export const crossroadById = (id: string) =>
  [...BOONS, ...GAMBLES, ...CURSES].find((c) => c.id === id) ?? null;

/** How often the Crossroads appears. */
export const CROSSROADS_EVERY = 5;

/* ---------------- run objectives ---------------- */

export type ObjectiveStat = "kills" | "elites" | "events" | "waves" | "bosses" | "chests";

export interface ObjectiveDef {
  id: string;
  name: string;
  stat: ObjectiveStat;
  target: number;
  reward: number;
}

const OBJECTIVES: ObjectiveDef[] = [
  { id: "o-kills", name: "Cut down 200 monsters", stat: "kills", target: 200, reward: 600 },
  { id: "o-kills2", name: "Cut down 500 monsters", stat: "kills", target: 500, reward: 1400 },
  { id: "o-elite", name: "Kill 5 elites", stat: "elites", target: 5, reward: 800 },
  { id: "o-events", name: "Clear 3 wave events", stat: "events", target: 3, reward: 1000 },
  { id: "o-waves", name: "Survive 15 waves", stat: "waves", target: 15, reward: 700 },
  { id: "o-boss", name: "Bring down 3 bosses", stat: "bosses", target: 3, reward: 1200 },
  { id: "o-chest", name: "Crack 8 chests", stat: "chests", target: 8, reward: 500 },
];

/** Three different goals rolled at the start of an endless run. */
export function rollObjectives(): ObjectiveDef[] {
  const pool = [...OBJECTIVES];
  const out: ObjectiveDef[] = [];
  while (out.length < 3 && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return out;
}

/* ---------------- milestones ---------------- */

export interface Milestone {
  wave: number;
  label: string;
  gold: number;
  /** a guaranteed chest drops at the hero's feet */
  chest?: boolean;
  /** a companion sigil is granted */
  sigil?: boolean;
  /** a chunk of hero-form experience */
  xp?: number;
}

export const MILESTONES: Milestone[] = [
  { wave: 10, label: "Mega chest", gold: 1000, chest: true },
  { wave: 20, label: "Companion sigil", gold: 1500, sigil: true, chest: true },
  { wave: 30, label: "Warchest + surge", gold: 3000, chest: true, xp: 400 },
  { wave: 50, label: "Legend's hoard", gold: 8000, chest: true, sigil: true, xp: 1200 },
];

export const nextMilestone = (wave: number) => MILESTONES.find((m) => m.wave > wave) ?? null;
export const milestoneAt = (wave: number) => MILESTONES.find((m) => m.wave === wave) ?? null;

/* ---------------- threat ladder ---------------- */

export const THREAT_MAX = 5;
/** gold / drop multiplier for the current threat rung */
export const threatMul = (threat: number) => 1 + threat * 0.15;
