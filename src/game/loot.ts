import { CHEST_TIERS, type BoonId, type ChestTier } from "./config";

export interface ChestReward {
  coins: number;
  xp: number;
  boons: BoonId[];
}

const between = (r: [number, number]) => Math.round(r[0] + Math.random() * (r[1] - r[0]));

/**
 * Opening a chest makes several reward rolls. Gold and experience are the common
 * results; campaign perks (boons) are the rare one.
 */
export function rollChest(tier: ChestTier): ChestReward {
  const t = CHEST_TIERS[tier];
  const rolls = between(t.rolls);
  let coins = 0;
  let xp = 0;
  const boons: BoonId[] = [];
  for (let i = 0; i < rolls; i++) {
    const r = Math.random();
    if (r < 0.45) coins += Math.round(between(t.coins) / 2);
    else if (r < 0.8) xp += Math.round(between(t.xp) / 2);
    else boons.push(t.boons[Math.floor(Math.random() * t.boons.length)]);
  }
  // every chest is worth opening: guarantee a little of both currencies
  coins += Math.round(between(t.coins) * 0.4);
  xp += Math.round(between(t.xp) * 0.4);
  return { coins, xp, boons };
}
