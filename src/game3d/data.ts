// First-person 3D rebuild: game data, read straight from the 2D game's config
// so balance changes there carry over.
import { LEVELS, ENEMIES, LEVEL_BOSSES, WEAPONS, type EnemyDef } from "@/game/config";
import { ABILITIES, type AbilityDef, type AbilityId } from "@/game/abilities";
import { PERKS, type PerkDef, type PerkId } from "@/game/perks";

/** 2D world px -> metres */
export const PX = 1 / 40;
/** first person feels sluggish at the 2D speeds, so everything moves this much faster */
export const SPEED_MUL = 1.5;

export const LEVEL = LEVELS[0];
export const BOSS_ID = LEVEL_BOSSES[LEVEL.index];

/** square arena, centred on the origin, metres */
export const ARENA = 46;
export const HALF = ARENA / 2;

/** waves of level 1, with the generic warden swapped for the level's own boss */
export function levelWaves(): { enemy: string; count: number }[][] {
  return LEVEL.waves.map((wave) =>
    wave.map((g) => ({ enemy: g.enemy === "warden" ? BOSS_ID : g.enemy, count: g.count })),
  );
}

export function enemyDef(id: string): EnemyDef {
  return ENEMIES[id] ?? ENEMIES.slime;
}

/** the powers built for this level; each has its own 3D effect in powers.ts */
export const POWER_IDS: AbilityId[] = [
  "whirlwind",
  "arrowstorm",
  "dash",
  "nova",
  "mend",
  "chain",
  "meteor",
  "firewall",
  "prismbeam",
  "thunderclap",
  "blight",
  "judgment",
];
export const POWERS: AbilityDef[] = POWER_IDS.map((id) => ABILITIES.find((a) => a.id === id)!);
export const powerById = (id: AbilityId) => POWERS.find((p) => p.id === id)!;

/** level-up perks that make sense in first person */
export const PERK_IDS: PerkId[] = [
  "might",
  "alacrity",
  "velocity",
  "vitality",
  "guard",
  "keen",
  "regen",
  "swift",
  "lifesteal",
  "magnet",
  "windfall",
  "executioner",
];
export const PERK_POOL: PerkDef[] = PERK_IDS.map((id) => PERKS.find((p) => p.id === id)!).filter(Boolean);

export const BOW = WEAPONS.find((w) => w.id === "bow")!;

/** painted power art from the 2D game */
const ART = import.meta.glob("../assets/ability-{whirlwind,arrowstorm,dash,nova,mend,chain,meteor,firewall,prismbeam,thunderclap,blight,judgment}.png", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
export function powerArt(p: AbilityDef): string | undefined {
  return ART[`../assets/${p.art}.png`];
}

export { default as forestTile } from "../assets/tile-forest.jpg";

/** same curve as the 2D game */
export const xpToNext = (lvl: number) => Math.round(42 * Math.pow(1.4, lvl - 1));

/** stars for the clear time, measured against the level's par */
export function starsForTime(seconds: number) {
  const par = LEVEL.parTime + 60; // 5 waves with 5s breaks between them
  return seconds <= par ? 3 : seconds <= par * 1.6 ? 2 : 1;
}

export type { AbilityDef, AbilityId, PerkDef, PerkId, EnemyDef };
