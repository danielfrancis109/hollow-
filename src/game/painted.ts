// "Hollow Run Hero" build: the painted 2.5D look (sprite characters on a
// hand-painted dungeon floor, fixed tilted camera). This is the default build;
// set VITE_PAINTED=0 to make the full 3D version the default instead.
// Players can switch looks in the menu (or with ?look=3d / ?look=painted);
// the choice is remembered and applied on reload.
// VITE_LOCK_PAINTED=1 keeps this build on the painted look: the Style switch
// is hidden and ?look=3d / a saved 3D choice are ignored.
const LOOK_KEY = "hr.look";
export const LOOK_LOCKED = import.meta.env.VITE_LOCK_PAINTED === "1";
const DEFAULT_PAINTED = LOOK_LOCKED || import.meta.env.VITE_PAINTED !== "0";

function readLook(): boolean {
  if (LOOK_LOCKED) return true;
  if (typeof window === "undefined") return DEFAULT_PAINTED;
  try {
    const q = new URLSearchParams(window.location.search).get("look");
    if (q === "3d" || q === "painted") {
      localStorage.setItem(LOOK_KEY, q);
      return q === "painted";
    }
    const saved = localStorage.getItem(LOOK_KEY);
    if (saved === "3d") return false;
    if (saved === "painted") return true;
  } catch {
    /* storage blocked: fall back to the build default */
  }
  return DEFAULT_PAINTED;
}

export const PAINTED = readLook();

/** switch between the painted look and the original 3D game (reloads the page) */
export function setLook(painted: boolean) {
  if (LOOK_LOCKED || painted === PAINTED) return;
  try {
    localStorage.setItem(LOOK_KEY, painted ? "painted" : "3d");
  } catch {
    /* storage blocked */
  }
  const url = new URL(window.location.href);
  url.searchParams.set("look", painted ? "painted" : "3d");
  window.location.replace(url.toString());
}
