// "Hollow Run Hero" build: the painted 2.5D look (sprite characters on a
// hand-painted dungeon floor, fixed tilted camera). This is the default build;
// set VITE_PAINTED=0 to build the full 3D version instead.
export const PAINTED = import.meta.env.VITE_PAINTED !== "0";
