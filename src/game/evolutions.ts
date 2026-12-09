// Weapon evolutions: reach the weapon's late form while stacking the right
// attack form and the weapon transforms into a named ultimate version.

import type { AttackFormId, WeaponId } from "./config";

export interface EvolutionDef {
  id: string;
  weapon: WeaponId;
  /** Minimum form index (0-4) required. */
  form: number;
  /** Attack form that must be stacked, and how many stacks. */
  requires: AttackFormId;
  stacks: number;
  name: string;
  desc: string;
  color: string;
  bonus: { dmg: number; cd: number; count: number; pierce: number };
}

export const EVOLUTIONS: EvolutionDef[] = [
  {
    id: "evo-shortsword",
    weapon: "shortsword",
    form: 3,
    requires: "orbit",
    stacks: 2,
    name: "Tempest Sunsteel",
    desc: "Storm-fed blade: wider arcs, brutal damage",
    color: "#ffe066",
    bonus: { dmg: 1.6, cd: 0.85, count: 1, pierce: 1 },
  },
  {
    id: "evo-bow",
    weapon: "bow",
    form: 3,
    requires: "multishot",
    stacks: 2,
    name: "Wyrmstorm Bow",
    desc: "A storm of arrows on every draw",
    color: "#c9e37a",
    bonus: { dmg: 1.4, cd: 0.8, count: 2, pierce: 1 },
  },
  {
    id: "evo-crossbow",
    weapon: "crossbow",
    form: 3,
    requires: "pierce",
    stacks: 2,
    name: "Doomlance Ballista",
    desc: "Bolts that skewer entire ranks",
    color: "#f0a35e",
    bonus: { dmg: 1.7, cd: 0.9, count: 1, pierce: 3 },
  },
  {
    id: "evo-staff",
    weapon: "staff",
    form: 3,
    requires: "poison",
    stacks: 2,
    name: "Solar Cataclysm",
    desc: "Blooming suns that scorch and poison",
    color: "#ff7a59",
    bonus: { dmg: 1.65, cd: 0.85, count: 1, pierce: 0 },
  },
  {
    id: "evo-axes",
    weapon: "axes",
    form: 3,
    requires: "ricochet",
    stacks: 2,
    name: "Titan Cyclone",
    desc: "A ricocheting cyclone of axes",
    color: "#9fd8ff",
    bonus: { dmg: 1.45, cd: 0.82, count: 2, pierce: 2 },
  },
];

export const evolutionFor = (weapon: string) => EVOLUTIONS.find((e) => e.weapon === weapon);
