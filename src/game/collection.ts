// Merge Essence + Album Restoration — the shared progression layer that both
// the normal merge board and the Energy Merge Challenge feed into.
//
// Merge Essence is NOT spendable: it only fills the Collection Meter, which
// pays out repeating Collection Chests. Album Pieces are a separate collectible
// track: they are never board items, never cost energy, and slot themselves
// into the album page they belong to.

import type { GoalReward } from "./merge";

import artCore from "@/assets/story-core.jpg";
import artVoidKing from "@/assets/story-voidking.jpg";
import artShattering from "@/assets/story-shattering.jpg";
import artGuardians from "@/assets/story-guardians.jpg";
import artWeapons from "@/assets/story-weapons.jpg";
import artPlains from "@/assets/story-plains.jpg";
import artDevourer from "@/assets/story-devourer.jpg";
import artMegabosses from "@/assets/story-megabosses.jpg";

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */

export interface CollectionState {
  /** essence banked toward the current Collection Chest */
  essence: number;
  /** lifetime essence, never spent */
  totalEssence: number;
  /** chests already claimed (drives the next milestone size) */
  chestsClaimed: number;
  /** chests earned and waiting to be opened */
  pending: number;
  /** album page id -> pieces slotted */
  pieces: Record<string, number>;
  /** pages whose completion reward has been handed out */
  pagesDone: string[];
  /** lifetime album pieces earned */
  totalPieces: number;
}

const KEY = "hollow-run-collection-v1";

export const newCollection = (): CollectionState => ({
  essence: 0,
  totalEssence: 0,
  chestsClaimed: 0,
  pending: 0,
  pieces: {},
  pagesDone: [],
  totalPieces: 0,
});

export function loadCollection(): CollectionState {
  if (typeof window === "undefined") return newCollection();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return newCollection();
    const parsed = JSON.parse(raw) as Partial<CollectionState>;
    return {
      ...newCollection(),
      ...parsed,
      pieces: { ...(parsed.pieces ?? {}) },
      pagesDone: parsed.pagesDone ?? [],
    };
  } catch {
    return newCollection();
  }
}

export function saveCollection(s: CollectionState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
}

/** Wiped alongside the rest of the mini-game progress. */
export function resetCollection() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

/* ------------------------------------------------------------------ */
/* Merge Essence + Collection Meter                                    */
/* ------------------------------------------------------------------ */

/** Essence for a single merge — higher tiers are worth much more. */
export const essenceForMerge = (tier: number) => 2 + Math.max(0, tier) * 3;

/** Bonus essence for filling a Request (scales with what it demanded). */
export const essenceForRequest = (tiers: number[]) => 20 + tiers.reduce((a, b) => a + b * 6, 0);

/** Bonus essence for a completed Energy Merge Challenge target. */
export const essenceForTarget = (tier: number) => 25 + tier * 8;

/** Larger bonus for clearing a whole challenge level. */
export const essenceForChallengeLevel = (level: number) => 120 + level * 25;

/** Essence needed for chest number n (0-based) — gradually higher. */
export function chestNeed(n: number) {
  return Math.round(200 + n * 120 + Math.pow(n, 1.6) * 40);
}

/**
 * The reward inside Collection Chest n. Chests never pay Relic Shards — those
 * are found on the board and in the field. Instead they hand over the things
 * that help finish Requests: energy, speed-ups, gems and merge items.
 */
export function chestReward(n: number): GoalReward {
  const tierUp = Math.floor(n / 4);
  const r: GoalReward = {
    gems: 5 + tierUp * 5,
    energy: 10 + tierUp * 5,
    speedupMin: 10 + tierUp * 10,
  };
  // every third chest also hands over a fresh Supply Crate charge
  if (n % 3 === 2) r.crate = "supply";
  // most chests drop a merge item straight onto the board to fill orders
  if (n % 2 === 1) r.item = { fam: "supply", tier: 2 + Math.min(2, tierUp) };
  return r;
}


/** Bank essence and roll the meter over into pending chests. */
export function addEssence(s: CollectionState, amount: number): CollectionState {
  if (amount <= 0) return s;
  let essence = s.essence + amount;
  let pending = s.pending;
  let idx = s.chestsClaimed + s.pending;
  let guard = 0;
  while (essence >= chestNeed(idx) && guard < 50) {
    essence -= chestNeed(idx);
    pending += 1;
    idx += 1;
    guard += 1;
  }
  return { ...s, essence, totalEssence: s.totalEssence + amount, pending };
}

/** Claim one waiting chest; returns the new state and what was inside. */
export function claimChest(s: CollectionState): {
  state: CollectionState;
  reward: GoalReward | null;
} {
  if (s.pending <= 0) return { state: s, reward: null };
  const reward = chestReward(s.chestsClaimed);
  return {
    state: { ...s, pending: s.pending - 1, chestsClaimed: s.chestsClaimed + 1 },
    reward,
  };
}

/* ------------------------------------------------------------------ */
/* Album Restoration                                                   */
/* ------------------------------------------------------------------ */

export interface AlbumPage {
  id: string;
  title: string;
  art: string;
  /** puzzle grid */
  cols: number;
  rows: number;
  /** lore unlocked once the page is whole */
  story: string;
  reward: GoalReward;
}

export const ALBUM: AlbumPage[] = [
  {
    id: "core",
    title: "The Living Core",
    art: artCore,
    cols: 3,
    rows: 2,
    story:
      "Before the Hollow, one light held every realm in balance. The bazaar's oldest traders still weigh their coin against its memory.",
    reward: { gems: 10, energy: 5 },
  },
  {
    id: "voidking",
    title: "The Void King",
    art: artVoidKing,
    cols: 3,
    rows: 3,
    story:
      "He could not break the light, so he broke the vessel. Every shard you merge is a splinter of that first cruelty.",
    reward: { gems: 15, shard: { id: "ember", amount: 50 } },
  },
  {
    id: "shattering",
    title: "The Shattering",
    art: artShattering,
    cols: 4,
    rows: 3,
    story:
      "The sky came apart in slow silence. Merchants say the first Supply Crate was simply a piece of that sky, boxed up.",
    reward: { gems: 20, shard: { id: "frost", amount: 75 }, speedupMin: 30 },
  },
  {
    id: "guardians",
    title: "The Guardians",
    art: artGuardians,
    cols: 4,
    rows: 3,
    story:
      "Those who stayed behind became wardens of the fragments. Their sigils are stamped on half the relics in this album.",
    reward: { gems: 25, shard: { id: "volt", amount: 100 } },
  },
  {
    id: "weapons",
    title: "Weapons of the Bearers",
    art: artWeapons,
    cols: 4,
    rows: 4,
    story:
      "Each bearer forged their answer to the dark. Restoring their portrait teaches the bazaar how to copy it.",
    reward: { gems: 30, shard: { id: "lumen", amount: 125 }, energy: 5 },
  },
  {
    id: "plains",
    title: "The Hollow Plains",
    art: artPlains,
    cols: 4,
    rows: 4,
    story:
      "Where the first fragment fell, grass still grows the wrong colour. Traders cross it anyway — the profit is worth the dreams.",
    reward: { gems: 35, shard: { id: "aether", amount: 150 } },
  },
  {
    id: "devourer",
    title: "The Devourer",
    art: artDevourer,
    cols: 5,
    rows: 4,
    story:
      "It eats light, then memory, then names. The album keeps its likeness so no one forgets what is being fought.",
    reward: { gems: 50, shard: { id: "ember", amount: 200 }, speedupMin: 60 },
  },
  {
    id: "megabosses",
    title: "Crowns of the Hollow",
    art: artMegabosses,
    cols: 5,
    rows: 4,
    story:
      "The last page. Every crowned horror, pinned in one frame — proof the album, and its keeper, outlasted them all.",
    reward: { gems: 100, shard: { id: "aether", amount: 300 }, energy: 5 },
  },
];

export const pageSlots = (p: AlbumPage) => p.cols * p.rows;

export const piecesOn = (s: CollectionState, pageId: string) => s.pieces[pageId] ?? 0;

export const pageComplete = (s: CollectionState, p: AlbumPage) => piecesOn(s, p.id) >= pageSlots(p);

/** The page currently being restored (first incomplete one). */
export function currentPage(s: CollectionState): AlbumPage | null {
  return ALBUM.find((p) => !pageComplete(s, p)) ?? null;
}

export function albumTotals(s: CollectionState) {
  const total = ALBUM.reduce((a, p) => a + pageSlots(p), 0);
  const have = ALBUM.reduce((a, p) => a + Math.min(pageSlots(p), piecesOn(s, p.id)), 0);
  return { have, total, pages: ALBUM.filter((p) => pageComplete(s, p)).length };
}

/**
 * Slot earned pieces into the album, overflowing onto the next page.
 * Returns the pages finished by this batch so the caller can pay them out.
 */
export function addPieces(
  s: CollectionState,
  count: number,
): { state: CollectionState; finished: AlbumPage[] } {
  if (count <= 0) return { state: s, finished: [] };
  const pieces = { ...s.pieces };
  const finished: AlbumPage[] = [];
  let left = count;
  let added = 0;
  for (const p of ALBUM) {
    if (left <= 0) break;
    const slots = pageSlots(p);
    const have = pieces[p.id] ?? 0;
    if (have >= slots) continue;
    const take = Math.min(left, slots - have);
    pieces[p.id] = have + take;
    added += take;
    left -= take;
    if (pieces[p.id] === slots) finished.push(p);
  }
  return {
    state: { ...s, pieces, totalPieces: s.totalPieces + added },
    finished,
  };
}

export type PieceSource = "merge" | "request" | "target" | "level";

/**
 * Roll album pieces for an activity. Higher-difficulty work has a better
 * chance (and a bigger payout) than a low-tier merge.
 */
export function rollPieces(source: PieceSource, difficulty: number): number {
  const d = Math.max(0, difficulty);
  switch (source) {
    case "merge": {
      // small trickle — meaningful tiers only
      const chance = Math.min(0.35, 0.02 + d * 0.035);
      return Math.random() < chance ? 1 : 0;
    }
    case "request": {
      const chance = Math.min(0.9, 0.45 + d * 0.05);
      return Math.random() < chance ? 1 + (Math.random() < 0.2 ? 1 : 0) : 0;
    }
    case "target": {
      const chance = Math.min(0.95, 0.6 + d * 0.05);
      return Math.random() < chance ? 1 : 0;
    }
    case "level":
      return 2 + Math.floor(d / 3);
    default:
      return 0;
  }
}
