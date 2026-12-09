// Energy Merge Challenge — a "collect the grid" side board.
//
// The top half is a target grid of required items. Merge the matching item on
// the lower board and hand it in to tick that slot off. Clearing a whole row
// pays a reward; clearing every row finishes the challenge level.
//
// The board also grows Energy Boxes: a small merge chain that hands back
// energy when collected (3 -> 8 -> 20 -> 50).

import { FAMILIES, familyById } from "./merge";

export const CH_COLS = 4;
export const CH_ROWS = 5;
export const CH_CELLS = CH_COLS * CH_ROWS;

export const TG_COLS = 4;
export const TG_ROWS = 4;
export const TG_CELLS = TG_COLS * TG_ROWS;

/** energy handed back per energy-box tier */
export const ENERGY_STEPS = [3, 8, 20, 50];
export const ENERGY_NAMES = ["Spark Box", "Charged Canister", "Reactor Cube", "Radiant Core"];

export const ECRATE_TAPS = 6;
export const ECRATE_REFILL_MS = 15 * 60_000;

export type ChCell =
  | { kind: "item"; fam: string; tier: number }
  | { kind: "energy"; tier: number }
  | { kind: "ecrate"; taps: number; refillAt: number }
  | null;

export interface ChallengeTarget {
  fam: string;
  tier: number;
}

/** an unplaced reward sitting in the swipeable energy stash */
export type EBagItem = { kind: "ecrate" } | { kind: "energy"; tier: number };

export interface ChallengeState {
  /** 1-based challenge level */
  level: number;
  board: ChCell[];
  targets: ChallengeTarget[];
  /** per-slot hand-in flags */
  done: boolean[];
  /** rows cleared in this level */
  rows: number;
  /** levels fully cleared */
  cleared: number;
  /** rewards waiting to be placed on the board */
  bag: EBagItem[];
}


const KEY = "hollow-run-energy-challenge-v5";

/** Deterministic target grid for a challenge level — mixes two families. */
export function levelTargets(level: number): ChallengeTarget[] {
  const i = Math.max(1, level) - 1;
  const famA = FAMILIES[i % FAMILIES.length]!;
  const famB = FAMILIES[(i + 1 + Math.floor(i / FAMILIES.length)) % FAMILIES.length]!;
  const pair = famB.id === famA.id ? [famA, FAMILIES[(i + 2) % FAMILIES.length]!] : [famA, famB];
  const loop = Math.floor(i / FAMILIES.length);
  const out: ChallengeTarget[] = [];
  for (let r = 0; r < TG_ROWS; r++) {
    for (let c = 0; c < TG_COLS; c++) {
      // checkerboard-ish mix so both sets appear across every row
      const fam = pair[(r + c) % 2]!;
      const tier = Math.min(fam.tiers.length - 1, 1 + r + loop);
      out.push({ fam: fam.id, tier });
    }
  }
  return out;
}

export const levelFamily = (level: number) => familyById(levelTargets(level)[0]!.fam);

/** Both families featured in a challenge level's target grid. */
export function levelFamilies(level: number) {
  const ids = Array.from(new Set(levelTargets(level).map((t) => t.fam)));
  return ids.map((id) => familyById(id));
}


export const energyValue = (tier: number) =>
  ENERGY_STEPS[Math.min(tier, ENERGY_STEPS.length - 1)]!;

export const energyName = (tier: number) =>
  ENERGY_NAMES[Math.min(tier, ENERGY_NAMES.length - 1)]!;

export function newChallenge(level = 1): ChallengeState {
  const board: ChCell[] = Array.from({ length: CH_CELLS }, () => null);
  board[CH_CELLS - 3] = { kind: "ecrate", taps: ECRATE_TAPS, refillAt: Date.now() + ECRATE_REFILL_MS };
  return {
    level,
    board,
    targets: levelTargets(level),
    done: Array.from({ length: TG_CELLS }, () => false),
    rows: 0,
    cleared: 0,
    bag: [],
  };
}

export function loadChallenge(): ChallengeState {
  if (typeof window === "undefined") return newChallenge();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return newChallenge();
    const parsed = JSON.parse(raw) as Partial<ChallengeState>;
    const base = newChallenge(parsed.level ?? 1);
    const board =
      Array.isArray(parsed.board) && parsed.board.length === CH_CELLS
        ? (parsed.board as ChCell[])
        : base.board;
    const done = base.done.map((_, i) => Boolean(parsed.done?.[i]));
    return {
      ...base,
      board: settleCrates(board),
      done,
      rows: parsed.rows ?? 0,
      cleared: parsed.cleared ?? 0,
      bag: Array.isArray(parsed.bag) ? (parsed.bag as EBagItem[]) : [],
    };

  } catch {
    return newChallenge();
  }
}

export function saveChallenge(s: ChallengeState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked */
  }
}

export function resetChallenge() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

/** Generators are single-use: once their taps run out they vanish from the board. */
export function settleCrates(board: ChCell[], _now = Date.now()): ChCell[] {
  let changed = false;
  const next = board.map((c) => {
    if (!c || c.kind !== "ecrate") return c;
    if (c.taps > 0) return c;
    changed = true;
    return null;
  });
  return changed ? next : board;
}

export const rowSlots = (row: number) =>
  Array.from({ length: TG_COLS }, (_, c) => row * TG_COLS + c);

export const colSlots = (col: number) =>
  Array.from({ length: TG_ROWS }, (_, r) => r * TG_COLS + col);

/** every scoring line: rows, columns and both diagonals */
export const LINES: number[][] = [
  ...Array.from({ length: TG_ROWS }, (_, r) => rowSlots(r)),
  ...Array.from({ length: TG_COLS }, (_, c) => colSlots(c)),
  Array.from({ length: Math.min(TG_ROWS, TG_COLS) }, (_, i) => i * TG_COLS + i),
  Array.from({ length: Math.min(TG_ROWS, TG_COLS) }, (_, i) => i * TG_COLS + (TG_COLS - 1 - i)),
];

export const lineComplete = (done: boolean[], li: number) =>
  (LINES[li] ?? []).every((i) => done[i]);

export const linesCleared = (s: ChallengeState) =>
  LINES.filter((_, li) => lineComplete(s.done, li)).length;

export const LINE_COUNT = LINES.length;

export const challengeComplete = (s: ChallengeState) => s.done.every(Boolean);

/**
 * Clearing a line pays a small energy trickle only — Energy Boxes and
 * Generators are handed out when the whole level (the meter) is completed.
 */
export function lineReward(li: number): { items: EBagItem[]; energy: number; label: string } {
  const diagonal = li >= TG_ROWS + TG_COLS;
  const vertical = !diagonal && li >= TG_ROWS;
  const kind = diagonal ? "Diagonal" : vertical ? "Column" : "Line";
  return { items: [], energy: 3, label: `${kind} cleared! +3 ⚡` };
}

/** Finishing a whole challenge level is what pays out energy items. */
export function levelReward(level: number): { items: EBagItem[]; energy: number; label: string } {
  const items: EBagItem[] = [];
  const tier = Math.min(ENERGY_STEPS.length - 1, Math.floor((level - 1) / 3));
  items.push({ kind: "energy", tier });
  if (level % 3 === 0) items.push({ kind: "ecrate" });
  const energy = 10;
  const names = items.map((it) => (it.kind === "ecrate" ? "Energy Generator" : energyName(it.tier)));
  return { items, energy, label: `Map cleared! ${names.join(" + ")} + ${energy} ⚡` };
}

export const rowComplete = (s: ChallengeState, row: number) =>
  rowSlots(row).every((i) => s.done[i]);

export const rowsCleared = (s: ChallengeState) =>
  Array.from({ length: TG_ROWS }, (_, r) => rowComplete(s, r)).filter(Boolean).length;


export function freeChallengeCell(board: ChCell[]) {
  const open: number[] = [];
  board.forEach((c, i) => {
    if (c === null) open.push(i);
  });
  if (!open.length) return -1;
  return open[Math.floor(Math.random() * open.length)]!;
}

/**
 * Bank energy rewards in the swipeable stash instead of dropping them on the
 * board — the player places them from there whenever they have room.
 */
export function grantEnergyStash(items: EBagItem[]): number {
  if (typeof window === "undefined" || !items.length) return 0;
  const s = loadChallenge();
  saveChallenge({ ...s, bag: [...s.bag, ...items] });
  window.dispatchEvent(new CustomEvent("hr-challenge-updated"));
  return items.length;
}

export const grantEnergyCrate = (count = 1) =>
  grantEnergyStash(Array.from({ length: count }, () => ({ kind: "ecrate" }) as EBagItem));

export const grantEnergyBox = (tier = 0) => grantEnergyStash([{ kind: "energy", tier }]);

export const bagLabel = (it: EBagItem) =>
  it.kind === "ecrate" ? "Energy Generator" : energyName(it.tier);

/** move one stash entry onto the board; returns the new state (unchanged if full) */
/** append reward items to the stash (pure) */
export const addToBag = (s: ChallengeState, items: EBagItem[]): ChallengeState =>
  items.length ? { ...s, bag: [...s.bag, ...items] } : s;

export function placeFromBag(s: ChallengeState, index: number): ChallengeState {
  const it = s.bag[index];
  if (!it) return s;
  const slot = freeChallengeCell(s.board);
  if (slot < 0) return s;
  const board = s.board.slice();
  board[slot] =
    it.kind === "ecrate"
      ? { kind: "ecrate", taps: ECRATE_TAPS, refillAt: Date.now() + ECRATE_REFILL_MS }
      : { kind: "energy", tier: it.tier };
  const bag = s.bag.filter((_, i) => i !== index);
  return { ...s, board, bag };
}

