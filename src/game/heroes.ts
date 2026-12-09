// Playable protagonists. Chosen when you start the campaign.

export type HeroId = "kael" | "lyra";

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  desc: string;
  /** sprite key in sprites.ts */
  art: string;
  color: string;
  /** multipliers applied to the base hero stats */
  hpMul: number;
  speedMul: number;
  /** flat added crit chance */
  critBonus: number;
}

export const HEROES: HeroDef[] = [
  {
    id: "kael",
    name: "Kael",
    title: "Stranded Chrono-Knight",
    desc: "Balanced swordsman. Steady damage and a sturdy frame.",
    art: "hero",
    color: "#c08bff",
    hpMul: 1.1,
    speedMul: 1,
    critBonus: 0,
  },
  {
    id: "lyra",
    name: "Lyra",
    title: "Starlight Vanguard",
    desc: "Lighter and quicker on her feet, with sharper crits.",
    art: "heroine",
    color: "#ffd479",
    hpMul: 0.92,
    speedMul: 1.12,
    critBonus: 0.06,
  },
];

export const heroById = (id: string) => HEROES.find((h) => h.id === id) ?? HEROES[0];
