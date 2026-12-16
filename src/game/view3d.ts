// Player preferences for how the game is shown and how the hero aims.
//  - view: "hero" (3D chase camera behind the hero), "first" (first person),
//          "overhead" (3D tilted view from above) or "classic" (the original flat 2D game)
//  - autoAim: the weapon turns to the nearest monster (the original behaviour)
//  - autoFire: shoot without holding the attack button
export type ViewMode = "hero" | "first" | "overhead" | "classic";
export type CamMode = "chase" | "first" | "overhead";
import { PAINTED } from "./painted";

export interface PlayPrefs {
  view: ViewMode;
  autoAim: boolean;
  autoFire: boolean;
}

const KEY = "hollow.play3d";
const OLD_VIEW = "hollow.view3d";
const OLD_CAM = "hollow.cam3d";

// the painted build auto-fires out of the box, like the trailer
const DEFAULTS: PlayPrefs = { view: "hero", autoAim: true, autoFire: PAINTED };

export function loadPrefs(): PlayPrefs {
  // Only two looks exist: painted (fixed tilted painted camera) or, when the
  // Style switch is on "Original 2D", the flat classic view. Any 3D view saved
  // by older versions (hero / first person / overhead) is ignored.
  if (PAINTED) return { ...loadPrefsRaw(), view: "overhead" };
  return { ...loadPrefsRaw(), view: "classic" };
}

function loadPrefsRaw(): PlayPrefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<PlayPrefs>) };
    // carry over the older separate keys
    if (window.localStorage.getItem(OLD_VIEW) === "0") return { ...DEFAULTS, view: "classic" };
    if (window.localStorage.getItem(OLD_CAM) === "overhead") return { ...DEFAULTS, view: "overhead" };
  } catch {
    /* storage blocked: defaults */
  }
  return { ...DEFAULTS };
}

export function savePrefs(p: PlayPrefs) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
}

/** true unless the player picked the original flat 2D view */
export function load3dView(): boolean {
  return loadPrefs().view !== "classic";
}

export function save3dView(on: boolean) {
  const p = loadPrefs();
  savePrefs({ ...p, view: on ? (p.view === "classic" ? "hero" : p.view) : "classic" });
}

export function loadCamMode(): CamMode {
  const v = loadPrefs().view;
  return v === "first" ? "first" : v === "overhead" ? "overhead" : "chase";
}

const ALL_VIEWS: { id: ViewMode; name: string; desc: string }[] = [
  { id: "hero", name: "Hero view", desc: "3D camera behind your hero" },
  { id: "first", name: "First person", desc: "See through your hero's eyes" },
  { id: "overhead", name: "Overhead 3D", desc: "Tilted 3D view from above" },
  { id: "classic", name: "Original 2D", desc: "The original flat game" },
];

/** each look has one fixed view, so Settings offers no camera/view choice */
export const VIEW_CHOICES: typeof ALL_VIEWS = [];
