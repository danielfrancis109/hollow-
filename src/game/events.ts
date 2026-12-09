// Wave Events — short, readable moments that break up the endless spawn curve.
// Every third survival wave rolls one of these. They last exactly one wave and
// pay out when the wave is cleared.

export type WaveEventId =
  | "bloodmoon"
  | "treasure"
  | "hunt"
  | "swarm"
  | "cursed"
  | "silence"
  | "gauntlet";

export interface WaveEventDef {
  id: WaveEventId;
  name: string;
  sub: string;
  color: string;
  /** screen tint drawn over the arena while the event runs */
  tint?: string;
  /** spawn count multiplier for the event wave */
  spawnMul: number;
  /** enemy health multiplier for the event wave */
  hpMul: number;
  /** gold multiplier while the event runs */
  goldMul: number;
  /** xp multiplier while the event runs */
  xpMul: number;
  /** the auto-attack is disabled — abilities only */
  noAuto?: boolean;
  /** chests scattered at the start of the event */
  chests?: number;
  /** a single marked runner must be caught before the timer expires */
  hunt?: boolean;
  /** the arena closes into a small ring around the hero */
  ring?: number;
  /** bonus gold paid when the event wave is cleared */
  reward: number;
  /** clearing this one hands out a free build card */
  card?: boolean;
}

export const WAVE_EVENTS: WaveEventDef[] = [
  {
    id: "bloodmoon",
    name: "BLOOD MOON",
    sub: "Twice the horde — every kill bleeds gold",
    color: "#ff3b5c",
    tint: "rgba(255,40,70,0.16)",
    spawnMul: 2,
    hpMul: 1,
    goldMul: 3,
    xpMul: 1,
    reward: 400,
  },
  {
    id: "treasure",
    name: "TREASURE RUN",
    sub: "Six guarded chests — crack them before the wave ends",
    color: "#ffd479",
    tint: "rgba(255,212,121,0.10)",
    spawnMul: 0.6,
    hpMul: 1.2,
    goldMul: 2,
    xpMul: 1,
    chests: 6,
    reward: 300,
  },
  {
    id: "hunt",
    name: "THE HUNT",
    sub: "A marked elite is fleeing — run it down",
    color: "#8ff0ff",
    tint: "rgba(140,240,255,0.10)",
    spawnMul: 0.7,
    hpMul: 1,
    goldMul: 1.5,
    xpMul: 1.5,
    hunt: true,
    reward: 600,
  },
  {
    id: "swarm",
    name: "SWARM TIDE",
    sub: "Endless chaff — huge experience, little threat",
    color: "#8ddb5a",
    tint: "rgba(140,220,90,0.10)",
    spawnMul: 3.2,
    hpMul: 0.35,
    goldMul: 1,
    xpMul: 2.2,
    reward: 250,
  },
  {
    id: "cursed",
    name: "CURSED WAVE",
    sub: "Tougher monsters — clear it for a free upgrade",
    color: "#b14dff",
    tint: "rgba(160,60,255,0.14)",
    spawnMul: 1,
    hpMul: 1.5,
    goldMul: 1.4,
    xpMul: 1.4,
    card: true,
    reward: 350,
  },
  {
    id: "silence",
    name: "SILENCE",
    sub: "Your weapon is muted — specials only",
    color: "#c9b8ff",
    tint: "rgba(90,80,140,0.22)",
    spawnMul: 0.8,
    hpMul: 0.9,
    goldMul: 2,
    xpMul: 1.6,
    noAuto: true,
    reward: 500,
  },
  {
    id: "gauntlet",
    name: "GAUNTLET RING",
    sub: "The arena closes in — nowhere to run",
    color: "#ff8c3a",
    tint: "rgba(255,140,58,0.12)",
    spawnMul: 1.3,
    hpMul: 1.15,
    goldMul: 1.8,
    xpMul: 1.2,
    ring: 340,
    reward: 450,
  },
];

export const eventById = (id: WaveEventId) => WAVE_EVENTS.find((e) => e.id === id)!;

/** Rolls the event for a wave. Savage runs skip the gentlest ones. */
export function rollEvent(savage: boolean, last: WaveEventId | null): WaveEventDef {
  let pool = WAVE_EVENTS.filter((e) => e.id !== last);
  if (savage) pool = pool.filter((e) => e.id !== "swarm");
  return pool[Math.floor(Math.random() * pool.length)];
}

/** How often an event wave comes around. */
export const EVENT_EVERY = 3;
