import { WEAPONS, type BoonId, type ChestTier, type UpgradeId } from "./config";
import type { HeroId } from "./heroes";

export interface WeaponProgress {
  unlocked: boolean;
  level: number;
  xp: number;
}



export interface Profile {
  coins: number;
  heroLevel: number;
  heroXp: number;
  selectedWeapon: string;
  /** chosen campaign protagonist */
  hero: HeroId;
  /** player-given name for that protagonist */
  heroName: string;
  weapons: Record<string, WeaponProgress>;
  /** Purchased weapon upgrade-path node ids, keyed by weapon. */
  weaponPaths: Record<string, string[]>;
  /** Legendary relics bought in the armoury (apply to survival runs). */
  relics: string[];
  upgrades: Record<UpgradeId, number>;
  stars: Record<number, number>;
  unlockedLevel: number;
  /** highest unlocked level of The Long Trek */
  unlockedTrek: number;
  /** trek levels already cleared */
  trekCleared: number[];
  /** campaign boon bin: chest perks waiting to be spent, id -> charges */
  boons: Partial<Record<BoonId, number>>;
  /** unopened chests waiting in the collection, tier -> count */
  chests: Partial<Record<ChestTier, number>>;
  /** earned campaign vault chests waiting to be opened, def id -> count */
  vaultChests: Record<string, number>;
  /** one-time-use campaign relics won from vault chests, perk id -> charges */
  vaultPerks: Record<string, number>;
  /** vault relics carried into the next campaign level (max 2) */
  equippedPerks: string[];
  /** up to 2 unused bag consumables rescued from the last run */
  carriedItems: { kind: "health" | "buff"; value: number; buffId?: string }[];

  /** boons carried into the next campaign level (max 3) */
  equippedBoons: BoonId[];
  bestSurvivalTime: number;
  bestSurvivalScore: number;
  /** highest wave reached in survival mode */
  bestSurvivalWave: number;
  /** lifetime monsters killed, never reset */
  lifetimeKills: number;
  /** lifetime bosses defeated, never reset */
  lifetimeBosses: number;
  /** highest wave reached in savage mode */
  bestSavageWave: number;
  /** highest wave reached in super savage mode */
  bestSuperWave: number;
  /** glossary: ids of monsters, bosses, weapons and upgrades already encountered */
  discovered: string[];
  /** campaign levels whose unique first-clear reward has been claimed */
  levelRewards: number[];
  /** the first-run How to Play guide has been shown */
  seenGuide: boolean;
  /** rotating challenge board progress */
  challenges: {
    dayKey: string;
    weekKey: string;
    daily: Record<string, number>;
    weekly: Record<string, number>;
    claimed: string[];
    /** which of the 5 daily boards is showing */
    dailySet: number;
    /** refreshes used today (max 5) */
    rerolls: number;
  };
}

const KEY = "hollow-run-profile-v1";

/**
 * Save slots. Guests keep the original key; a signed-in player gets their own
 * slot keyed by account id, so signing out never destroys their progress and
 * a fresh guest session starts from a clean slate.
 */
let activeKey = KEY;
const slotListeners = new Set<() => void>();

const slotKey = (userId: string | null) => (userId ? `${KEY}:${userId}` : KEY);

/** Point saves/loads at the guest slot (null) or an account slot. */
export function setProfileSlot(userId: string | null) {
  const next = slotKey(userId);
  if (next === activeKey) return;
  if (typeof window !== "undefined" && userId) {
    // first sign-in on this device adopts whatever the guest was playing
    const existing = window.localStorage.getItem(next);
    const guest = window.localStorage.getItem(KEY);
    if (!existing && guest) window.localStorage.setItem(next, guest);
  }
  activeKey = next;
  for (const fn of slotListeners) fn();
}

/** Wipe the guest slate so a signed-out device starts clear. */
export function clearGuestProfile() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
  if (activeKey === KEY) for (const fn of slotListeners) fn();
}

/** Subscribe to slot changes so mounted screens can reload their profile. */
export function onProfileSlotChange(fn: () => void) {
  slotListeners.add(fn);
  return () => {
    slotListeners.delete(fn);
  };
}

export const defaultProfile = (): Profile => ({
  coins: 0,
  heroLevel: 1,
  heroXp: 0,
  selectedWeapon: "bow",
  hero: "kael",
  heroName: "",
  weapons: Object.fromEntries(
    WEAPONS.map((w) => [w.id, { unlocked: w.price === 0, level: 1, xp: 0 }]),
  ) as Record<string, WeaponProgress>,
  weaponPaths: {},
  relics: [],
  upgrades: { hp: 0, crit: 0, pickup: 0, speed: 0, split: 0, burst: 0, force: 0, power: 0, haste: 0, ward: 0, regen: 0, fortune: 0 },
  stars: {},
  unlockedLevel: 1,
  unlockedTrek: 1,
  trekCleared: [],
  boons: {},
  chests: {},
  vaultChests: {},
  vaultPerks: {},
  equippedPerks: [],
  carriedItems: [],
  equippedBoons: [],
  bestSurvivalTime: 0,
  bestSurvivalScore: 0,
  bestSurvivalWave: 0,
  lifetimeKills: 0,
  lifetimeBosses: 0,
  bestSavageWave: 0,
  bestSuperWave: 0,
  discovered: [],
  levelRewards: [],
  seenGuide: false,
  challenges: { dayKey: "", weekKey: "", daily: {}, weekly: {}, claimed: [], dailySet: 0, rerolls: 0 },
});

export function loadProfile(): Profile {
  if (typeof window === "undefined") return defaultProfile();
  try {
    const raw = window.localStorage.getItem(activeKey);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<Profile>;
    const base = defaultProfile();
    return {
      ...base,
      ...parsed,
      weapons: { ...base.weapons, ...(parsed.weapons ?? {}) },
      weaponPaths: { ...(parsed.weaponPaths ?? {}) },
      relics: parsed.relics ?? [],
      upgrades: { ...base.upgrades, ...(parsed.upgrades ?? {}) },
      stars: { ...(parsed.stars ?? {}) },
      boons: { ...(parsed.boons ?? {}) },
      chests: { ...(parsed.chests ?? {}) },
      vaultChests: { ...(parsed.vaultChests ?? {}) },
      vaultPerks: { ...(parsed.vaultPerks ?? {}) },
      equippedPerks: parsed.equippedPerks ?? [],
      carriedItems: parsed.carriedItems ?? [],
      equippedBoons: parsed.equippedBoons ?? [],
      heroName: parsed.heroName ?? "",
      levelRewards: parsed.levelRewards ?? [],
      unlockedTrek: parsed.unlockedTrek ?? 1,
      trekCleared: parsed.trekCleared ?? [],
      discovered: parsed.discovered ?? [],
      bestSuperWave: parsed.bestSuperWave ?? 0,
      seenGuide: parsed.seenGuide ?? false,
      hero: parsed.hero ?? base.hero,
      challenges: { ...base.challenges, ...(parsed.challenges ?? {}) },
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(p: Profile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(activeKey, JSON.stringify(p));
  } catch {
    /* storage full or blocked */
  }
}

// Deliberate curve, but it flattens after Lv10 so high levels stay reachable
// instead of demanding hundreds of thousands of xp per level.
export const heroXpToNext = (level: number) => {
  const l = Math.max(1, Math.round(level || 1));
  const early = 120 * Math.pow(1.38, Math.min(l, 10) - 1);
  const late = l > 10 ? Math.pow(1.12, l - 10) : 1;
  return Math.max(1, Math.round(early * late));
};

/** Apply hero xp and return the new level/xp plus how many levels were gained. */
export function applyHeroXp(level: number, xp: number, gained: number) {
  let l = Math.max(1, Math.round(Number.isFinite(level) ? level : 1));
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const safeGain = Number.isFinite(gained) ? Math.max(0, gained) : 0;
  let x = safeXp + safeGain;
  let ups = 0;
  // hard iteration guard so a huge xp payout can never stall the loop
  while (x >= heroXpToNext(l) && ups < 500) {
    x -= heroXpToNext(l);
    l += 1;
    ups += 1;
  }
  return { level: l, xp: Math.max(0, Math.round(x)), ups };
}

