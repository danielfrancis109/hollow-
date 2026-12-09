// Difficulty preference — chosen on the main menu, read by the running game.

export const DIFF_KEY = "hr.difficulty";

export type DiffId = "easy" | "normal" | "hard";

export const DIFFS: { id: DiffId; name: string; desc: string; aggro: number }[] = [
  { id: "easy", name: "Easy", desc: "Monsters are slower, hit softer and fire less", aggro: 0.75 },
  { id: "normal", name: "Normal", desc: "The intended fight", aggro: 1 },
  { id: "hard", name: "Hard", desc: "Faster, hungrier monsters that hit hard", aggro: 1.35 },
];

export function loadDiff(): DiffId {
  if (typeof window === "undefined") return "normal";
  const d = window.localStorage.getItem(DIFF_KEY) as DiffId | null;
  return d && DIFFS.some((x) => x.id === d) ? d : "normal";
}

export function saveDiff(id: DiffId) {
  if (typeof window !== "undefined") window.localStorage.setItem(DIFF_KEY, id);
}

export const aggroFor = (id: DiffId) => DIFFS.find((d) => d.id === id)?.aggro ?? 1;

// Item pickup handling — store consumables in the bag, or drink them instantly.
export const PICKUP_KEY = "hr.pickupMode";

export type PickupMode = "store" | "auto" | "preserve";

export function loadPickupMode(): PickupMode {
  if (typeof window === "undefined") return "store";
  const v = window.localStorage.getItem(PICKUP_KEY);
  return v === "auto" || v === "preserve" ? v : "store";
}

export function savePickupMode(m: PickupMode) {
  if (typeof window !== "undefined") window.localStorage.setItem(PICKUP_KEY, m);
}
