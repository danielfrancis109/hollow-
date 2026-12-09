// Bonus Trials — short reward mini-games that drop into endless runs between
// the scheduled wave events. They run on a clock (every 2-3 minutes), never
// overlap a wave event or a boss, and always pay out on success.

export type TrialId = "shatter" | "goldrush" | "cull" | "beacons";

export interface TrialDef {
  id: TrialId;
  name: string;
  sub: string;
  color: string;
  /** how long the player has, in seconds */
  time: number;
  /** how many things must be finished */
  target: number;
  /** gold paid on success */
  gold: number;
  /** experience paid on success */
  xp: number;
  /** a treasure cache drops at the hero on success */
  chest?: boolean;
}

export const TRIALS: TrialDef[] = [
  {
    id: "shatter",
    name: "SHATTER RUSH",
    sub: "Seven relic urns — smash them all before the clock runs out",
    color: "#ffd479",
    time: 28,
    target: 7,
    gold: 500,
    xp: 120,
    chest: true,
  },
  {
    id: "goldrush",
    name: "GOLD RUSH",
    sub: "Loose coin scattered across the field — sweep it up",
    color: "#ffb347",
    time: 24,
    target: 18,
    gold: 400,
    xp: 80,
  },
  {
    id: "cull",
    name: "CULLING SPREE",
    sub: "Cut down the marked swarm before the timer dies",
    color: "#ff5d7a",
    time: 26,
    target: 20,
    gold: 450,
    xp: 160,
  },
  {
    id: "beacons",
    name: "SOUL BEACONS",
    sub: "Five soul beacons are burning out — reach every one",
    color: "#8ff0ff",
    time: 30,
    target: 5,
    gold: 550,
    xp: 200,
    chest: true,
  },
];

export const trialById = (id: TrialId) => TRIALS.find((t) => t.id === id)!;

/** Rolls the next trial, never repeating the one that just ran. */
export function rollTrial(last: TrialId | null): TrialDef {
  const pool = TRIALS.filter((t) => t.id !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Seconds between trial attempts — they only fire when the field allows it. */
export const TRIAL_GAP: [number, number] = [120, 180];
