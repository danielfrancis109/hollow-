// Rotating daily and weekly challenges. Progress is tracked on the profile and
// resets when the period rolls over. Rewards are paid in gold.

export type ChallengeStat = "runs" | "kills" | "bosses" | "waves" | "score" | "secrets";

export interface ChallengeDef {
  id: string;
  name: string;
  desc: string;
  stat: ChallengeStat;
  target: number;
  reward: number;
  period: "daily" | "weekly";
}

const DAILY_POOL: ChallengeDef[] = [
  { id: "d-kills", name: "Cull the Horde", desc: "Defeat 150 monsters", stat: "kills", target: 150, reward: 500, period: "daily" },
  { id: "d-runs", name: "Back to the Hollow", desc: "Finish 3 runs", stat: "runs", target: 3, reward: 500, period: "daily" },
  { id: "d-boss", name: "Giant Slayer", desc: "Bring down 2 bosses", stat: "bosses", target: 2, reward: 1000, period: "daily" },
  { id: "d-waves", name: "Hold the Line", desc: "Clear 15 waves", stat: "waves", target: 15, reward: 750, period: "daily" },
  { id: "d-score", name: "Show Off", desc: "Bank 20,000 score", stat: "score", target: 20000, reward: 1000, period: "daily" },
  { id: "d-secrets", name: "Cache Hunter", desc: "Crack 5 hidden caches", stat: "secrets", target: 5, reward: 500, period: "daily" },
  { id: "d-kills2", name: "Sweep the Hollow", desc: "Defeat 300 monsters", stat: "kills", target: 300, reward: 900, period: "daily" },
  { id: "d-runs2", name: "One More Run", desc: "Finish 5 runs", stat: "runs", target: 5, reward: 900, period: "daily" },
  { id: "d-boss2", name: "Warlord's Bane", desc: "Bring down 4 bosses", stat: "bosses", target: 4, reward: 1500, period: "daily" },
  { id: "d-waves2", name: "Unbroken", desc: "Clear 30 waves", stat: "waves", target: 30, reward: 1250, period: "daily" },
  { id: "d-score2", name: "High Roller", desc: "Bank 60,000 score", stat: "score", target: 60000, reward: 1500, period: "daily" },
  { id: "d-secrets2", name: "Looter's Instinct", desc: "Crack 12 hidden caches", stat: "secrets", target: 12, reward: 1000, period: "daily" },
];

const WEEKLY_POOL: ChallengeDef[] = [
  { id: "w-kills", name: "Extermination Order", desc: "Defeat 1,200 monsters", stat: "kills", target: 1200, reward: 5000, period: "weekly" },
  { id: "w-boss", name: "Raid Week", desc: "Bring down 15 bosses", stat: "bosses", target: 15, reward: 5000, period: "weekly" },
  { id: "w-waves", name: "Endless Vigil", desc: "Clear 120 waves", stat: "waves", target: 120, reward: 5000, period: "weekly" },
  { id: "w-score", name: "Legend of the Hollow", desc: "Bank 250,000 score", stat: "score", target: 250000, reward: 5000, period: "weekly" },
  { id: "w-kills2", name: "Tide Breaker", desc: "Defeat 3,000 monsters", stat: "kills", target: 3000, reward: 8000, period: "weekly" },
  { id: "w-boss2", name: "Throne of Skulls", desc: "Bring down 40 bosses", stat: "bosses", target: 40, reward: 9000, period: "weekly" },
  { id: "w-runs", name: "Relentless", desc: "Finish 25 runs", stat: "runs", target: 25, reward: 6000, period: "weekly" },
  { id: "w-secrets", name: "Vault Raider", desc: "Crack 60 hidden caches", stat: "secrets", target: 60, reward: 6500, period: "weekly" },
  { id: "w-waves2", name: "The Long Watch", desc: "Clear 300 waves", stat: "waves", target: 300, reward: 9000, period: "weekly" },
  { id: "w-score2", name: "Hollow Ascendant", desc: "Bank 750,000 score", stat: "score", target: 750000, reward: 12000, period: "weekly" },
];


/** Day/week keys used to detect a rollover. */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const weekKey = (d = new Date()) => {
  const start = new Date(d.getFullYear(), 0, 1);
  const week = Math.floor((d.getTime() - start.getTime()) / (7 * 864e5));
  return `${d.getFullYear()}-w${week}`;
};

/** Deterministic pick so everyone on the same day sees the same board. */
function pick(pool: ChallengeDef[], key: string, count: number) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const out: ChallengeDef[] = [];
  const used = new Set<number>();
  while (out.length < count && used.size < pool.length) {
    const i = h % pool.length;
    h = (h * 1103515245 + 12345) >>> 0;
    if (used.has(i)) continue;
    used.add(i);
    out.push(pool[i]);
  }
  return out;
}

/** Up to 5 different daily boards; players can refresh through them. */
export const MAX_DAILY_SETS = 5;

export const dailyChallenges = (key = dayKey(), set = 0) =>
  pick(DAILY_POOL, `${key}#${set}`, 3);
export const weeklyChallenges = (key = weekKey()) => pick(WEEKLY_POOL, key, 3);
