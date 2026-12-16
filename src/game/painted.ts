// Look of the game. There are exactly two looks:
//  - "painted": "Hollow Run Hero", the painted 2.5D look (sprite characters on a
//    hand-painted dungeon floor, fixed tilted camera). This is the default.
//  - "2d": the original flat 2D game (classic top-down canvas view, no 3D/WebGL).
// Players switch looks with the Style switch in the menu (or with ?look=2d /
// ?look=painted); the choice is remembered and applied on reload.
// Older links and saved choices from the removed 3D option (?look=3d, a saved
// "3d") fall back to the original 2D game.
export type Look = "painted" | "2d";

const LOOK_KEY = "hr.look";
const DEFAULT_LOOK: Look = import.meta.env.VITE_PAINTED === "0" ? "2d" : "painted";

function parseLook(v: string | null): Look | null {
  if (v === "painted") return "painted";
  if (v === "2d" || v === "classic" || v === "3d") return "2d";
  return null;
}

function readLook(): Look {
  if (typeof window === "undefined") return DEFAULT_LOOK;
  try {
    const q = parseLook(new URLSearchParams(window.location.search).get("look"));
    if (q) {
      localStorage.setItem(LOOK_KEY, q);
      return q;
    }
    const saved = parseLook(localStorage.getItem(LOOK_KEY));
    if (saved) return saved;
  } catch {
    /* storage blocked: fall back to the build default */
  }
  return DEFAULT_LOOK;
}

export const LOOK: Look = readLook();

/** true for the painted look, false for the original 2D game */
export const PAINTED = LOOK === "painted";

/** switch between the painted look and the original 2D game (reloads the page) */
export function setLook(painted: boolean) {
  if (painted === PAINTED) return;
  const look: Look = painted ? "painted" : "2d";
  try {
    localStorage.setItem(LOOK_KEY, look);
  } catch {
    /* storage blocked */
  }
  const url = new URL(window.location.href);
  url.searchParams.set("look", look);
  window.location.replace(url.toString());
}
