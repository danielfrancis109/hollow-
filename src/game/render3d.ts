// Three.js presentation layer for Hollow Run.
//
// The simulation in engine.ts is untouched: it still runs in flat world
// coordinates (x right, y down, 1 unit = 1 css px). This module maps that
// plane onto the 3D ground (world x -> X, world y -> Z, height -> Y) and
// draws it through a tilted perspective camera:
//  - a lit, fogged biome ground with arena walls
//  - real low-poly geometry for every prop kind
//  - hero / monsters / companions / projectiles as camera-facing billboards
//    that keep the original painted art
//  - a "ground effects" canvas texture that the engine's existing 2D effect
//    code (AoE rings, slashes, hazards, pickups, particles) paints into
import * as THREE from "three";
import { PROPS, type Biome } from "./props";
import { ENEMIES, ELITE_RANKS } from "./config";
import { makeMonster, S as MS, type MonsterModel } from "../game3d/monsters";
import { makeHero, type HeroModel } from "../game3d/hero";
import { makeFamiliar, makeLoot, type Familiar, type Loot } from "../game3d/companions3d";
import { glbFamiliar, glbHero, glbMonster, hasGlb } from "../game3d/glbChars";
import { AttackFx } from "../game3d/attackFx";
import { HeroAura } from "../game3d/heroAura";
import { loadCamMode, type CamMode } from "./view3d";

/** chase camera: pitch above the horizon (radians) and lens */
import { PAINTED } from "./painted";
import { PaintedWorld } from "../game3d/paintedWorld";

const CHASE_PITCH = 0.5;
const CHASE_FOV = 55;
/** half-size of the ground-effects square around the hero in chase view, world px */
const CHASE_REACH = 1000;

export interface MonsterCmd {
  id: string;
  x: number;
  y: number;
  /** current radius vs the def radius (elites are bigger) */
  radius: number;
  /** ground direction it faces, radians in world (x, y) */
  face: number;
  move: number;
  windup: number;
  strike: number;
  cast: number;
  flash: number;
  status: "none" | "frozen" | "poison" | "stun";
  elite?: number;
  /** 0..1 grows in out of the fog */
  fade: number;
  lift?: number;
}

export interface HeroCmd {
  hero: string;
  weapon: string;
  x: number;
  y: number;
  face: number;
  move: number;
  draw: number;
  hurt: number;
  color: string;
  blink: boolean;
  scale?: number;
  /** hero form 0..3: picks the 3D model and how strong the aura burns */
  form?: number;
  /** aura colour (defaults to the tunic colour) */
  aura?: string;
  /** a code-driven weapon move on the hero's arm: progress 0..1 (undefined = the model's own attack lean) */
  swing?: number;
  swingMode?: "slash" | "cast" | "aim";
}

/** camera pitch above the horizon, degrees */
const PITCH = PAINTED ? 50 : 56;
const FOV = 48;
/** world px the view spans at the hero's depth, relative to the viewport width */
const ZOOM = 1.12;
/** max texels along the longest side of the ground-effects texture */
const FX_RES = 1280;

export interface SpriteCmd {
  /** painted art; null draws a soft glow disc (use `tint`) */
  img: HTMLImageElement | null;
  /** ground position, engine world coords */
  x: number;
  y: number;
  /** height above the ground, world px */
  h?: number;
  w: number;
  hgt: number;
  /** anchor inside the image, 0..1 from left / bottom */
  ax?: number;
  ay?: number;
  /** on-screen rotation, radians counter-clockwise */
  rot?: number;
  flip?: boolean;
  tint?: string;
  /** colour multiplier, >1 flashes the sprite white-hot */
  bright?: number;
  opacity?: number;
  additive?: boolean;
  /** draw a blob shadow of this radius under the sprite */
  shadow?: number;
}

export interface PropLike {
  x: number;
  y: number;
  kind: string;
  radius: number;
  accent: string;
  broken: boolean;
  hitT: number;
}

export interface FrameInfo {
  time: number;
  /** point the camera looks at (world coords) */
  cx: number;
  cy: number;
  shakeX: number;
  shakeY: number;
  biome: Biome;
  /** finite = walled arena of this size starting at 0,0 */
  world: number;
  hero: { x: number; y: number };
  heroLight: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// ---------------------------------------------------------------------------
// shared resources

export const unitGeo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cylTaper: new THREE.CylinderGeometry(0.32, 0.5, 1, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  ball: new THREE.IcosahedronGeometry(0.5, 1),
  lump: new THREE.DodecahedronGeometry(0.5, 0),
  gem: new THREE.OctahedronGeometry(0.5, 0),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  ring: new THREE.TorusGeometry(0.5, 0.12, 6, 16),
  plane: new THREE.PlaneGeometry(1, 1),
};

const matCache = new Map<string, THREE.Material>();
export function mat(color: string, emissive = 0, flat = true): THREE.Material {
  const key = `${color}|${emissive}|${flat}`;
  let m = matCache.get(key);
  if (!m) {
    const c = safeColor(color);
    m = new THREE.MeshLambertMaterial({
      color: c,
      emissive: emissive > 0 ? c : new THREE.Color(0),
      emissiveIntensity: emissive,
      flatShading: flat,
    });
    matCache.set(key, m);
  }
  return m;
}

function safeColor(css: string) {
  const c = new THREE.Color();
  const m = /rgba?\(([^)]+)\)/.exec(css);
  if (m) {
    const [r, g, b] = m[1].split(",").map((v) => parseFloat(v));
    c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  } else {
    try {
      c.setStyle(css);
    } catch {
      c.set(0xffffff);
    }
  }
  return c;
}

export function radialTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
// props: one low-poly model per kind, built from unit primitives

type V3 = [number, number, number];

function part(
  g: THREE.Group,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  pos: V3,
  scale: V3,
  rot: V3 = [0, 0, 0],
) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/** builds a prop in a unit space where 1 = the prop's collision radius */
export function buildProp(kind: string, accent: string, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rnd = (i: number) => {
    const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const G = unitGeo;
  const bark = mat("#5a4030");
  const darkBark = mat("#3d2c22");
  const stone = mat("#6f6b7e");
  const darkStone = mat("#4a4757");
  const wood = mat("#7a5934");
  const acc = mat(accent);
  const accGlow = mat(accent, 0.9);
  const leafy = (col: string, n: number, y: number, spread: number, size: number) => {
    const m = mat(col);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(i);
      const d = i === 0 ? 0 : spread;
      const s = size * (0.8 + rnd(i + 9) * 0.4);
      part(
        g,
        G.ball,
        m,
        [Math.cos(a) * d, y + rnd(i + 3) * 0.3, Math.sin(a) * d],
        [s, s * 0.85, s],
      );
    }
  };
  const spikes = (
    m: THREE.Material,
    n: number,
    h: number,
    w: number,
    geo: THREE.BufferGeometry = G.gem,
  ) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(i);
      const d = i === 0 ? 0 : 0.45;
      const hh = h * (i === 0 ? 1 : 0.55 + rnd(i) * 0.3);
      part(
        g,
        geo,
        m,
        [Math.cos(a) * d, hh / 2, Math.sin(a) * d],
        [w, hh, w],
        [Math.sin(a) * 0.25 * (i ? 1 : 0), 0, Math.cos(a) * 0.25 * (i ? 1 : 0)],
      );
    }
  };
  const rocks = (col: string, n: number, size: number, glow = 0) => {
    const m = mat(col, glow);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(i);
      const d = i === 0 ? 0 : 0.6;
      const s = size * (i === 0 ? 1 : 0.5 + rnd(i) * 0.3);
      part(
        g,
        G.lump,
        m,
        [Math.cos(a) * d, s * 0.35, Math.sin(a) * d],
        [s, s * 0.75, s],
        [rnd(i) * 3, rnd(i + 1) * 3, 0],
      );
    }
  };

  switch (kind) {
    case "tree":
      part(g, G.cylTaper, bark, [0, 1.1, 0], [0.55, 2.2, 0.55]);
      leafy("#2f6b47", 5, 2.9, 0.75, 1.6);
      break;
    case "pine":
      part(g, G.cyl, bark, [0, 0.6, 0], [0.4, 1.2, 0.4]);
      part(g, G.cone, mat("#2b5f57"), [0, 1.9, 0], [2.2, 1.8, 2.2]);
      part(g, G.cone, mat("#2f6d63"), [0, 2.9, 0], [1.6, 1.5, 1.6]);
      part(g, G.cone, mat("#357a6e"), [0, 3.7, 0], [1, 1.2, 1]);
      break;
    case "deadtree":
    case "charred": {
      const m = kind === "charred" ? mat("#2a2420") : darkBark;
      part(g, G.cylTaper, m, [0, 1.2, 0], [0.5, 2.4, 0.5]);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + rnd(i);
        part(
          g,
          G.cylTaper,
          m,
          [Math.cos(a) * 0.4, 2.1 + i * 0.2, Math.sin(a) * 0.4],
          [0.18, 1.2, 0.18],
          [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
        );
      }
      if (kind === "charred") part(g, G.ball, mat("#ff7a3a", 1), [0, 0.15, 0], [0.7, 0.2, 0.7]);
      break;
    }
    case "bush":
      leafy("#3a7a4a", 4, 0.55, 0.45, 1.1);
      break;
    case "thornbush":
    case "bloodthorn":
      leafy(kind === "bloodthorn" ? "#5a1d24" : "#3d5a34", 3, 0.5, 0.4, 1);
      spikes(
        mat(kind === "bloodthorn" ? "#ff3b4e" : "#c9b48a", kind === "bloodthorn" ? 0.5 : 0),
        7,
        1.3,
        0.12,
        G.cone,
      );
      break;
    case "fernclump":
    case "reeds":
    case "coralfan":
    case "vinecoil": {
      const col = kind === "coralfan" ? "#ff7f8f" : kind === "reeds" ? "#8a9a4a" : "#3f8a52";
      const m = mat(col, kind === "coralfan" ? 0.2 : 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        part(
          g,
          G.cone4,
          m,
          [Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3],
          [0.25, 1.3 + rnd(i) * 0.5, 0.1],
          [Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5],
        );
      }
      break;
    }
    case "flowers": {
      part(g, G.disc, mat("#3a6a40"), [0, 0.05, 0], [1.6, 0.1, 1.6]);
      const cols = ["#ff8fb1", "#ffd479", "#a98bff", "#ffffff"];
      for (let i = 0; i < 6; i++) {
        const a = rnd(i) * Math.PI * 2;
        const d = 0.2 + rnd(i + 7) * 0.5;
        part(
          g,
          G.ball,
          mat(cols[i % 4], 0.25),
          [Math.cos(a) * d, 0.35, Math.sin(a) * d],
          [0.3, 0.25, 0.3],
        );
      }
      break;
    }
    case "mushroom":
    case "sporecap":
    case "glowpod":
    case "bogpod":
    case "reefpod": {
      const capCol =
        kind === "mushroom"
          ? "#c86bff"
          : kind === "sporecap"
            ? "#e0a050"
            : kind === "bogpod"
              ? "#7fae4a"
              : accent;
      if (kind.endsWith("pod")) {
        part(g, G.ball, mat(capCol, 0.7), [0, 0.6, 0], [1.1, 1.3, 1.1]);
        part(g, G.disc, mat("#2d3b2a"), [0, 0.06, 0], [1.3, 0.12, 1.3]);
      } else {
        part(g, G.cyl, mat("#e8dcc0"), [0, 0.45, 0], [0.35, 0.9, 0.35]);
        part(g, G.ball, mat(capCol, 0.55), [0, 1, 0], [1.5, 0.7, 1.5]);
      }
      break;
    }
    case "stump":
      part(g, G.cyl, bark, [0, 0.4, 0], [1.4, 0.8, 1.4]);
      part(g, G.disc, mat("#b08a5a"), [0, 0.81, 0], [1.25, 0.02, 1.25]);
      break;
    case "rock":
    case "snowrock":
    case "mirestone":
    case "emberrock":
    case "pebbles":
      if (kind === "pebbles") rocks("#77738a", 5, 0.6);
      else
        rocks(
          kind === "mirestone" ? "#4a5a48" : kind === "emberrock" ? "#3a2a2a" : "#77738a",
          3,
          1.6,
        );
      if (kind === "snowrock") part(g, G.ball, mat("#e8f2ff"), [0, 0.8, 0], [1.3, 0.45, 1.3]);
      if (kind === "emberrock")
        part(g, G.lump, mat("#ff7a3a", 1), [0.2, 0.5, 0.2], [0.6, 0.6, 0.6]);
      break;
    case "crystal":
    case "iceshard":
    case "glasspike":
    case "thundercrystal":
    case "starshard":
    case "tundraspike": {
      const col =
        kind === "iceshard" || kind === "tundraspike"
          ? "#9fe0ff"
          : kind === "thundercrystal"
            ? "#ffe066"
            : kind === "glasspike"
              ? "#d8f5ff"
              : kind === "starshard"
                ? "#fff2b8"
                : accent;
      spikes(mat(col, 0.55), 4, 2.4, 0.7);
      break;
    }
    case "crate":
    case "cache":
    case "greatvault": {
      const big = kind === "greatvault";
      const s = big ? 1.6 : 1.3;
      part(g, G.box, kind === "crate" ? wood : darkStone, [0, s / 2, 0], [s, s, s], [0, rnd(1), 0]);
      part(
        g,
        G.box,
        kind === "crate" ? mat("#4e3820") : mat("#c9a14a", 0.2),
        [0, s / 2, 0],
        [s * 1.04, s * 0.18, s * 1.04],
        [0, rnd(1), 0],
      );
      if (kind !== "crate")
        part(g, G.ball, mat("#ffd479", 0.9), [0, s * 1.05, 0], [0.35, 0.35, 0.35]);
      break;
    }
    case "barrel":
      part(g, G.cyl, wood, [0, 0.75, 0], [1.3, 1.5, 1.3]);
      part(g, G.ring, mat("#3b3b44"), [0, 0.4, 0], [1.32, 1.32, 1.32], [Math.PI / 2, 0, 0]);
      part(g, G.ring, mat("#3b3b44"), [0, 1.1, 0], [1.32, 1.32, 1.32], [Math.PI / 2, 0, 0]);
      break;
    case "urn":
      part(g, G.ball, mat("#9a6a48"), [0, 0.7, 0], [1.3, 1.4, 1.3]);
      part(g, G.cyl, mat("#9a6a48"), [0, 1.45, 0], [0.6, 0.4, 0.6]);
      part(g, G.ring, acc, [0, 0.9, 0], [1.3, 1.3, 1.3], [Math.PI / 2, 0, 0]);
      break;
    case "pillar":
    case "saltpillar":
    case "frostpillar": {
      const m =
        kind === "saltpillar"
          ? mat("#e8e0d0")
          : kind === "frostpillar"
            ? mat("#a8d8f0", 0.15)
            : stone;
      part(g, G.box, darkStone, [0, 0.15, 0], [1.6, 0.3, 1.6]);
      part(g, G.cyl, m, [0, 1.6, 0], [1.1, 2.8, 1.1]);
      part(g, G.box, darkStone, [0, 3.05, 0], [1.5, 0.3, 1.5]);
      break;
    }
    case "obelisk":
    case "runestone":
    case "shadowmonolith":
    case "sandspire": {
      const tall = kind === "runestone" ? 1.9 : kind === "sandspire" ? 3.4 : 3.2;
      const m =
        kind === "shadowmonolith" ? mat("#1c1626") : kind === "sandspire" ? mat("#c9a46a") : stone;
      part(
        g,
        kind === "sandspire" ? G.cone4 : G.box,
        m,
        [0, tall / 2, 0],
        [1.1, tall, kind === "sandspire" ? 1.1 : 0.6],
        [0, rnd(2), 0],
      );
      part(
        g,
        G.box,
        accGlow,
        [0, tall * 0.6, 0],
        [0.4, 0.4, kind === "sandspire" ? 0.4 : 0.64],
        [0, rnd(2), Math.PI / 4],
      );
      break;
    }
    case "statue":
    case "goldidol": {
      const m = kind === "goldidol" ? mat("#e8b83a", 0.25) : stone;
      part(g, G.box, darkStone, [0, 0.3, 0], [1.6, 0.6, 1.6]);
      part(g, G.cylTaper, m, [0, 1.4, 0], [0.9, 1.6, 0.9]);
      part(g, G.ball, m, [0, 2.5, 0], [0.75, 0.8, 0.75]);
      break;
    }
    case "grave":
      part(g, G.box, stone, [0, 0.8, 0], [1.3, 1.6, 0.35]);
      part(g, G.cyl, stone, [0, 1.6, 0], [1.3, 0.35, 1.3], [Math.PI / 2, 0, 0]);
      part(g, G.box, mat("#3a3328"), [0, 0.05, 0.8], [1.1, 0.1, 1.3]);
      break;
    case "bones":
    case "skullpile": {
      const bone = mat("#e8dfc8");
      const n = kind === "skullpile" ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const a = rnd(i) * Math.PI * 2;
        const d = i === 0 ? 0 : 0.5;
        if (kind === "skullpile")
          part(
            g,
            G.ball,
            bone,
            [Math.cos(a) * d, 0.35 + (i === 0 ? 0.4 : 0), Math.sin(a) * d],
            [0.7, 0.6, 0.7],
          );
        else
          part(
            g,
            G.cyl,
            bone,
            [Math.cos(a) * d, 0.1, Math.sin(a) * d],
            [0.18, 1.4, 0.18],
            [Math.PI / 2, a, 0],
          );
      }
      break;
    }
    case "brazier":
    case "magmavent":
    case "ashvent": {
      const flame = mat(kind === "ashvent" ? "#c0b8b0" : "#ff9a3a", 1.2);
      if (kind === "brazier") {
        part(g, G.cylTaper, darkStone, [0, 0.6, 0], [0.5, 1.2, 0.5]);
        part(g, G.cylTaper, stone, [0, 1.3, 0], [1.4, 0.4, 1.4], [Math.PI, 0, 0]);
        part(g, G.cone, flame, [0, 1.9, 0], [0.9, 1.1, 0.9]).name = "flame";
      } else {
        rocks(kind === "ashvent" ? "#55504c" : "#3a2a2a", 4, 1.1);
        part(g, G.cone, flame, [0, 0.9, 0], [0.7, 1.2, 0.7]).name = "flame";
      }
      break;
    }
    case "lilypad":
      part(g, G.disc, mat("#3f8a52"), [0, 0.04, 0], [2, 0.08, 2]);
      part(g, G.ball, mat("#ff9fd0", 0.3), [0.2, 0.2, 0.1], [0.4, 0.3, 0.4]);
      break;
    case "warbanner":
      part(g, G.cyl, darkBark, [0, 1.8, 0], [0.15, 3.6, 0.15]);
      part(g, G.box, acc, [0.55, 2.8, 0], [1.1, 1.4, 0.05]);
      break;
    case "webnest":
      part(g, G.ball, mat("#d8d4e0"), [0, 0.7, 0], [1.6, 1.3, 1.6]);
      part(g, G.ball, mat("#2a2030"), [0, 0.7, 0], [0.7, 0.6, 1.62]);
      break;
    case "ruinedcart":
      part(g, G.box, wood, [0, 0.8, 0], [2, 0.5, 1.2], [0, 0, 0.15]);
      part(g, G.disc, darkBark, [-0.5, 0.5, 0.65], [1, 0.12, 1], [Math.PI / 2, 0, 0]);
      part(g, G.disc, darkBark, [0.6, 0.35, -0.65], [0.9, 0.12, 0.9], [Math.PI / 2.4, 0, 0]);
      break;
    case "cactus": {
      const m = mat("#4a8a4a");
      part(g, G.cyl, m, [0, 1.2, 0], [0.7, 2.4, 0.7]);
      part(g, G.cyl, m, [0.55, 1.4, 0], [0.4, 0.8, 0.4], [0, 0, -0.9]);
      part(g, G.cyl, m, [-0.5, 1.7, 0], [0.4, 0.7, 0.4], [0, 0, 0.9]);
      break;
    }
    case "stormrod":
      part(g, G.cylTaper, darkStone, [0, 1.7, 0], [0.3, 3.4, 0.3]);
      part(g, G.gem, mat("#9fd8ff", 1), [0, 3.6, 0], [0.6, 0.9, 0.6]);
      break;
    case "titangeode":
      rocks("#4a4757", 3, 2.4);
      spikes(mat("#c08bff", 0.6), 4, 1.8, 0.5);
      break;
    default:
      rocks("#6f6b7e", 2, 1.4);
      part(g, G.gem, accGlow, [0, 1.2, 0], [0.5, 0.8, 0.5]);
  }
  g.rotation.y = rnd(42) * Math.PI * 2;
  return g;
}

// ---------------------------------------------------------------------------

interface PropView {
  group: THREE.Group;
  flame?: THREE.Object3D;
  baseScale: number;
}

export class Renderer3D {
  readonly gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  private canvas: HTMLCanvasElement;
  private vw = 0;
  private vh = 0;
  private dist = 900;
  /** ground footprint of the view, relative to the camera target */
  private foot: Rect = { x: -600, y: -900, w: 1200, h: 1400 };

  private ground: THREE.Mesh;
  private groundMat: THREE.MeshLambertMaterial;
  private groundBiome = "";
  private groundTile: HTMLImageElement | null = null;

  private fxCanvas: HTMLCanvasElement;
  private fxTex: THREE.CanvasTexture;
  private fxMesh: THREE.Mesh;

  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private torch: THREE.PointLight;
  private fog: THREE.Fog;

  private walls: THREE.Group | null = null;
  private wallSize = 0;

  private propViews = new Map<PropLike, PropView>();
  private propsRoot = new THREE.Group();

  private spritePool: THREE.Sprite[] = [];
  private spriteUsed = 0;
  private texCache = new WeakMap<HTMLImageElement, THREE.Texture>();
  private glowTex = radialTexture();
  private shadowMesh: THREE.InstancedMesh;
  private shadowCount = 0;
  private tmpM = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();

  /** 3D camera style and how far it is turned around the hero */
  camMode: CamMode = loadCamMode();
  yaw = 0;
  private monsterViews = new Map<object, { m: MonsterModel; id: string; seen: boolean; glb: boolean }>();
  private heroView: { m: HeroModel; key: string; glb: boolean } | null = null;
  private heroSeen = false;
  private familiars = new Map<string, { m: Familiar; seen: boolean; glb: boolean }>();
  private loot = new Map<object, { m: Loot; seen: boolean; t0: number }>();
  /** 3D projectiles, impacts, sword arcs and lightning */
  fx = new AttackFx();
  /** the hero's energy aura, level-up and evolve effects */
  aura = new HeroAura(this.fx);
  /** painted dungeon floor and scenery (Hollow Run Hero build only) */
  painted: PaintedWorld | null = null;
  private start: { x: number; y: number } | null = null;
  private fxTime = -1;
  private fdt = 0;
  /** first person: the hero's ground position, for the eye */
  private eyeAt = { x: 0, z: 0 };
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.fog = new THREE.Fog(0x0b0a12, 900, 1700);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x0b0a12);
    this.scene.add(this.fx.root);
    this.scene.add(this.aura.root);

    // lights
    this.hemi = new THREE.HemisphereLight(0xbfc8ff, 0x20182a, 0.75);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0dd, 0.85);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -700;
    sc.right = 700;
    sc.top = 700;
    sc.bottom = -700;
    sc.near = 10;
    sc.far = 2500;
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.sun, this.sun.target);
    this.torch = new THREE.PointLight(0xffb070, 1.6, 380, 1);
    this.scene.add(this.torch);

    // ground: a big plane that follows the camera in whole-tile steps
    this.groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(6144, 6144), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // ground-effects layer painted by the engine's 2D effect code
    this.fxCanvas = document.createElement("canvas");
    this.fxCanvas.width = this.fxCanvas.height = 4;
    this.fxTex = new THREE.CanvasTexture(this.fxCanvas);
    this.fxTex.colorSpace = THREE.SRGBColorSpace;
    this.fxTex.minFilter = THREE.LinearFilter;
    this.fxTex.generateMipmaps = false;
    this.fxMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: this.fxTex,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    this.fxMesh.rotation.x = -Math.PI / 2;
    this.fxMesh.renderOrder = 1;
    this.scene.add(this.fxMesh);

    this.scene.add(this.propsRoot);
    if (PAINTED) this.painted = new PaintedWorld(this.scene);

    // blob shadows under every billboard
    this.shadowMesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: radialTexture("rgba(0,0,0,0.55)", "rgba(0,0,0,0)"),
        transparent: true,
        depthWrite: false,
      }),
      1024,
    );
    this.shadowMesh.renderOrder = 2;
    this.shadowMesh.frustumCulled = false;
    this.scene.add(this.shadowMesh);
  }

  /** canvas the engine's ground-effect code should paint into */
  get effectsCanvas() {
    return this.fxCanvas;
  }

  // ------------------------------------------------------------- sizing

  resize(w: number, h: number) {
    if (w === this.vw && h === this.vh) return;
    this.vw = w;
    this.vh = h;
    this.gl.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.fov = FOV;
    this.camera.updateProjectionMatrix();
    // distance so the hero's depth spans ~ZOOM x the viewport width in world px
    // landscape screens get a narrower lens so the view doesn't balloon
    this.camera.fov = aspect > 1 ? FOV * 0.8 : FOV;
    this.camera.updateProjectionMatrix();
    const halfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const spanW = PAINTED
      ? aspect > 1 ? Math.min(w, h * 1.7) * 0.98 : w * 1.2
      : aspect > 1 ? Math.min(w, h * 1.9) * 0.92 : w * ZOOM;
    this.dist = Math.min(2200, spanW / 2 / (halfV * aspect));
    if (this.camMode === "first") {
      this.camera.fov = aspect < 1 ? 78 : 70;
      this.camera.updateProjectionMatrix();
      this.dist = 0;
      this.fog.near = 380;
      this.fog.far = CHASE_REACH + 200;
      this.foot = { x: -CHASE_REACH, y: -CHASE_REACH, w: CHASE_REACH * 2, h: CHASE_REACH * 2 };
      this.sizeFx();
      return;
    }
    if (this.camMode === "chase") {
      // low behind-the-shoulder view: horizon in the frame, fog swallows the far field
      this.camera.fov = CHASE_FOV;
      this.camera.updateProjectionMatrix();
      this.dist = aspect < 1 ? 470 : 420;
      this.fog.near = 520;
      this.fog.far = CHASE_REACH + 380;
      this.foot = { x: -CHASE_REACH, y: -CHASE_REACH, w: CHASE_REACH * 2, h: CHASE_REACH * 2 };
      this.sizeFx();
      return;
    }
    this.fog.near = this.dist * 1.0 + 120;
    this.fog.far = this.dist * 1.75 + 300;
    this.placeCamera(0, 0);
    this.camera.updateMatrixWorld();
    // where the screen corners land on the ground, relative to the target
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    for (const [nx, ny] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      const dx = hit.x;
      const dz = Math.max(hit.z, -(this.fog.far - this.dist * 0.4));
      x0 = Math.min(x0, dx);
      x1 = Math.max(x1, dx);
      z0 = Math.min(z0, dz);
      z1 = Math.max(z1, dz);
    }
    const pad = 80;
    x0 = Math.max(x0 - pad, -1400);
    x1 = Math.min(x1 + pad, 1400);
    z0 = Math.max(z0 - pad, -1600);
    z1 = z1 + pad;
    this.foot = { x: x0, y: z0, w: x1 - x0, h: z1 - z0 };
    this.sizeFx();
  }

  private sizeFx() {
    const s = Math.min(1, FX_RES / Math.max(this.foot.w, this.foot.h));
    this.fxCanvas.width = Math.ceil(this.foot.w * s);
    this.fxCanvas.height = Math.ceil(this.foot.h * s);
    this.fxTex.dispose();
    this.fxTex = new THREE.CanvasTexture(this.fxCanvas);
    this.fxTex.colorSpace = THREE.SRGBColorSpace;
    this.fxTex.minFilter = THREE.LinearFilter;
    this.fxTex.generateMipmaps = false;
    (this.fxMesh.material as THREE.MeshBasicMaterial).map = this.fxTex;
    this.fxMesh.scale.set(this.foot.w, this.foot.h, 1);
  }

  /** world rect covered by the effects canvas for a camera target, plus px-per-world scale */
  effectsRect(cx: number, cy: number): Rect & { scale: number } {
    return {
      x: cx + this.foot.x,
      y: cy + this.foot.y,
      w: this.foot.w,
      h: this.foot.h,
      scale: this.fxCanvas.width / this.foot.w,
    };
  }

  /** world (x, y) direction that "up" on the stick should move, for the current camera */
  inputToWorld(ix: number, iy: number) {
    if (this.camMode === "overhead") return { x: ix, y: iy };
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return { x: ix * c + iy * s, y: -ix * s + iy * c };
  }

  /** world angle (engine x/y) the camera faces in chase / first person */
  get facing() {
    return Math.atan2(-Math.cos(this.yaw), -Math.sin(this.yaw));
  }

  private placeCamera(x: number, z: number) {
    if (this.camMode === "first") {
      // eye height of the hero, looking a touch down so the ground reads
      const hx = this.eyeAt.x + (x - this.eyeAt.x) * 0.15;
      const hz = this.eyeAt.z + (z - this.eyeAt.z) * 0.15;
      this.camera.position.set(hx, 60, hz);
      this.camera.lookAt(hx - Math.sin(this.yaw) * 200, 38, hz - Math.cos(this.yaw) * 200);
      return;
    }
    if (this.camMode === "chase") {
      const d = this.dist;
      const s = Math.sin(this.yaw);
      const c = Math.cos(this.yaw);
      // look a little ahead of the hero so more of the field in front shows
      const ahead = 140;
      const lx = x - s * ahead;
      const lz = z - c * ahead;
      this.camera.position.set(x + s * Math.cos(CHASE_PITCH) * d, Math.sin(CHASE_PITCH) * d + 40, z + c * Math.cos(CHASE_PITCH) * d);
      this.camera.lookAt(lx, 30, lz);
      return;
    }
    const p = THREE.MathUtils.degToRad(PITCH);
    this.camera.position.set(x, Math.sin(p) * this.dist, z + Math.cos(p) * this.dist);
    this.camera.lookAt(x, 0, z);
  }

  // ------------------------------------------------------------- world

  private setBiome(b: Biome, tile: HTMLImageElement | null) {
    if (this.groundBiome === b.id && this.groundTile === tile) return;
    this.groundBiome = b.id;
    this.groundTile = tile;
    if (this.painted) {
      // the painted build keeps its slate dungeon floor, lightly tinted per biome
      this.groundMat.map = this.painted.floor;
      this.groundMat.color.set(0xffffff).lerp(safeColor(b.ground), 0.12);
      this.groundMat.needsUpdate = true;
      const bg = new THREE.Color("#101a2c");
      this.fog.color.copy(bg);
      (this.scene.background as THREE.Color).copy(bg);
      // brighter and a touch warmer, like the trailer's lit dungeon
      this.hemi.color.set("#d4dcff");
      this.hemi.groundColor.set("#3a3048");
      this.hemi.intensity = 1.55;
      this.sun.color.set("#ffe6c8");
      this.sun.intensity = 1.15;
      return;
    }
    // bake the same look as the 2D ground: base colour, painted tile, darkening
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = b.ground;
    g.fillRect(0, 0, 256, 256);
    if (tile) {
      g.globalAlpha = b.tileAlpha ?? 0.7;
      g.drawImage(tile, 0, 0, 256, 256);
      g.globalAlpha = 1;
      g.fillStyle = "rgba(10,7,18,0.3)";
      g.fillRect(0, 0, 256, 256);
    } else {
      g.fillStyle = b.groundAlt;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 64, j * 64, 64, 64);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6144 / 256, 6144 / 256);
    t.anisotropy = 4;
    this.groundMat.map?.dispose();
    this.groundMat.map = t;
    this.groundMat.needsUpdate = true;
    const bg = safeColor(b.ground).multiplyScalar(0.55);
    this.fog.color.copy(bg);
    (this.scene.background as THREE.Color).copy(bg);
    this.hemi.groundColor.copy(safeColor(b.ground));
    this.hemi.color.copy(safeColor(b.accent).lerp(new THREE.Color(0xffffff), 0.6));
  }

  private setWalls(size: number, accent: string) {
    if (this.painted) {
      this.painted.setWorld(size);
      return;
    }
    if (this.wallSize === size) return;
    this.wallSize = size;
    if (this.walls) this.scene.remove(this.walls);
    this.walls = null;
    if (!Number.isFinite(size)) return;
    const g = new THREE.Group();
    const stone = mat("#3a3548");
    const cap = mat(accent, 0.5);
    const H = 70;
    const T = 40;
    const sides: [number, number, number, number][] = [
      [size / 2, -T / 2, size + T * 2, T],
      [size / 2, size + T / 2, size + T * 2, T],
      [-T / 2, size / 2, T, size],
      [size + T / 2, size / 2, T, size],
    ];
    for (const [x, z, w, d] of sides) {
      part(g, unitGeo.box, stone, [x, H / 2, z], [w, H, d]);
      part(g, unitGeo.box, cap, [x, H + 3, z], [w, 6, d]);
    }
    // corner towers
    for (const [x, z] of [
      [0, 0],
      [size, 0],
      [0, size],
      [size, size],
    ]) {
      part(g, unitGeo.cyl, stone, [x, H * 0.8, z], [90, H * 1.6, 90]);
      part(g, unitGeo.cone, cap, [x, H * 1.6 + 30, z], [100, 60, 100]);
    }
    this.walls = g;
    this.scene.add(g);
  }

  syncProps(props: PropLike[], view: Rect, time: number) {
    if (this.painted && this.start) {
      this.painted.update(view.x + view.w / 2, view.y + view.h / 2, time, this.start, props);
    }
    const live = new Set<PropLike>();
    const pad = 220;
    for (const p of props) {
      if (p.broken) continue;
      if (
        p.x < view.x - pad ||
        p.x > view.x + view.w + pad ||
        p.y < view.y - pad ||
        p.y > view.y + view.h + pad
      )
        continue;
      live.add(p);
      let v = this.propViews.get(p);
      if (!v) {
        const painted = this.painted?.propGroup(p.kind, p.radius, Math.floor(p.x + p.y)) ?? null;
        const group = painted ?? buildProp(p.kind, p.accent, p.x * 0.37 + p.y * 0.91);
        const def = PROPS[p.kind];
        // tall props read bigger, like the 2D trunk/canopy art
        const baseScale = painted ? 1 : p.radius * (def?.tall ? 1.15 : 1);
        group.scale.setScalar(baseScale);
        v = { group, baseScale, flame: group.getObjectByName("flame") };
        this.propViews.set(p, v);
        this.propsRoot.add(group);
      }
      // hit reaction: shake + squash
      const k = Math.max(0, Math.min(1, p.hitT / 0.18));
      const dx = k > 0 ? Math.sin(time * 90 + p.x) * 3.5 * k : 0;
      const dz = k > 0 ? Math.cos(time * 76 + p.y) * 1.6 * k : 0;
      v.group.position.set(p.x + dx, 0, p.y + dz);
      const sq = 1 - k * 0.12;
      v.group.scale.set(v.baseScale * (2 - sq), v.baseScale * sq, v.baseScale * (2 - sq));
      if (v.flame) v.flame.scale.y = 1.1 * (0.85 + Math.sin(time * 9 + p.x) * 0.15);
    }
    for (const [p, v] of this.propViews) {
      if (live.has(p)) continue;
      this.propsRoot.remove(v.group);
      this.propViews.delete(p);
    }
  }

  // ------------------------------------------------------------- billboards

  private tex(img: HTMLImageElement) {
    let t = this.texCache.get(img);
    if (!t) {
      t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      this.texCache.set(img, t);
    }
    return t;
  }

  private nextSprite() {
    let s = this.spritePool[this.spriteUsed];
    if (!s) {
      s = new THREE.Sprite(
        new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.04, fog: true }),
      );
      this.spritePool.push(s);
      this.scene.add(s);
    }
    this.spriteUsed++;
    s.visible = true;
    return s;
  }

  sprite(c: SpriteCmd) {
    const s = this.nextSprite();
    const m = s.material;
    const map = c.img ? this.tex(c.img) : this.glowTex;
    if (m.map !== map) {
      m.map = map;
      m.needsUpdate = true;
    }
    const additive = c.additive ?? !c.img;
    const blend = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    if (m.blending !== blend) {
      m.blending = blend;
      m.depthWrite = !additive;
      m.needsUpdate = true;
    }
    m.color.set(c.tint ?? 0xffffff);
    if (c.bright) m.color.multiplyScalar(c.bright);
    m.opacity = c.opacity ?? 1;
    m.rotation = c.rot ?? 0;
    s.center.set(c.ax ?? 0.5, c.ay ?? 0.5);
    s.scale.set(c.w * (c.flip ? -1 : 1), c.hgt, 1);
    s.position.set(c.x, c.h ?? 0, c.y);
    s.renderOrder = additive ? 4 : 3;
    if (c.shadow) this.shadow(c.x, c.y, c.shadow);
  }

  shadow(x: number, y: number, r: number) {
    if (this.shadowCount >= 1024) return;
    this.tmpM.makeScale(r, 1, r * 0.75).setPosition(x, 0.8, y);
    this.shadowMesh.setMatrixAt(this.shadowCount++, this.tmpM);
  }

  // ------------------------------------------------------------- frame

  begin(f: FrameInfo, tile: HTMLImageElement | null) {
    this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.time = f.time;
    const fdt = this.fxTime < 0 ? 0 : Math.min(0.1, Math.max(0, f.time - this.fxTime));
    this.fxTime = f.time;
    this.fdt = fdt;
    this.fx.update(fdt, f.time);
    for (const v of this.monsterViews.values()) v.seen = false;
    for (const v of this.familiars.values()) v.seen = false;
    for (const v of this.loot.values()) v.seen = false;
    this.heroSeen = false;
    this.spriteUsed = 0;
    this.shadowCount = 0;
    this.setBiome(f.biome, tile);
    this.setWalls(f.world, f.biome.accent);

    if (!this.start) this.start = { x: f.hero.x, y: f.hero.y };
    this.eyeAt.x = f.hero.x;
    this.eyeAt.z = f.hero.y;
    // in first person the view is centred on the hero, not the 2D camera
    const fp = this.camMode === "first";
    const tx = (fp ? f.hero.x : f.cx) + f.shakeX;
    const tz = (fp ? f.hero.y : f.cy) + f.shakeY;
    this.placeCamera(tx, tz);
    // snap by a whole texture repeat so the painted stones never jump when the plane moves
    const step = this.painted ? 512 : 256;
    this.ground.position.set(Math.round(f.cx / step) * step, 0, Math.round(f.cy / step) * step);
    // sun shadow frustum follows the view
    if (this.camMode !== "overhead") {
      // centre the shadow map on what the chase camera sees: mostly ahead of the hero
      const ax = f.cx - Math.sin(this.yaw) * 380;
      const az = f.cy - Math.cos(this.yaw) * 380;
      this.sun.position.set(ax - 500, 1100, az + 300);
      this.sun.target.position.set(ax, 0, az);
    } else {
      this.sun.position.set(f.cx - 500, 1100, f.cy + 300);
      this.sun.target.position.set(f.cx, 0, f.cy - 150);
    }
    this.torch.position.set(f.hero.x, 70, f.hero.y);
    this.torch.color.set(f.heroLight);
    this.torch.intensity = 1.6 + Math.sin(f.time * 7) * 0.12 + Math.sin(f.time * 17) * 0.06;
  }

  // ------------------------------------------------------------- models

  /** a monster as a real 3D model, keyed by the engine's enemy object */
  monster(key: object, c: MonsterCmd) {
    let v = this.monsterViews.get(key);
    if (v && v.id !== c.id) {
      this.scene.remove(v.m.root);
      v.m.dispose();
      v = undefined;
    }
    if (!v) {
      const m = makeMonster(c.id);
      m.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      v = { m, id: c.id, seen: true, glb: !hasGlb(c.id) };
      this.monsterViews.set(key, v);
      this.scene.add(m.root);
    }
    if (!v.glb) {
      // swap in the Meshy model once it has loaded
      const g = glbMonster(c.id, v.m);
      if (g) {
        g.root.rotation.y = v.m.root.rotation.y;
        this.scene.remove(v.m.root);
        v.m.dispose();
        v.m = g;
        v.glb = true;
        this.scene.add(g.root);
      }
    }
    v.seen = true;
    const def = ENEMIES[c.id];
    const k = (1 / MS) * 1.15 * (def ? c.radius / def.radius : 1) * (0.6 + 0.4 * c.fade);
    const m = v.m;
    m.root.scale.setScalar(k);
    m.root.position.set(c.x, (m.hover + (c.lift ?? 0)) * k, c.y);
    // turn smoothly toward the facing direction
    const want = Math.atan2(Math.cos(c.face), Math.sin(c.face));
    let d = want - m.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    m.root.rotation.y += d * 0.25;
    m.pose({ t: this.time + c.x * 0.013, move: c.move, windup: c.windup, strike: c.strike, cast: c.cast });
    const rank = c.elite !== undefined ? ELITE_RANKS[c.elite] : undefined;
    m.tint(c.flash, c.status, rank ? new THREE.Color(rank.tint) : null);
  }

  /** the playable hero as a 3D model */
  hero(c: HeroCmd) {
    const form = c.form ?? 0;
    // each hero form has its own Meshy model when one exists (kael-f1 ... lyra-f3)
    const modelId = form > 0 && hasGlb(`${c.hero}-f${form}`) ? `${c.hero}-f${form}` : c.hero;
    const key = `${c.hero}:${c.weapon}:${modelId}`;
    if (!this.heroView || this.heroView.key !== key) {
      if (this.heroView) this.scene.remove(this.heroView.m.root);
      const m = makeHero({ hero: c.hero, weapon: c.weapon });
      this.heroView = { m, key, glb: !hasGlb(modelId) };
      this.scene.add(m.root);
    }
    if (!this.heroView.glb) {
      // the painted build arms the Meshy hero with its weapon (the 3D build keeps its own look)
      const w = c.weapon;
      const held = !this.painted ? null : w === "shortsword" ? "sword" : w === "axes" ? "axe" : w === "knives" ? "dagger" : w === "bow" || w === "crossbow" ? null : "staff";
      const g = glbHero(modelId, held);
      if (g) {
        g.root.rotation.y = this.heroView.m.root.rotation.y;
        this.scene.remove(this.heroView.m.root);
        this.heroView.m = g;
        this.heroView.glb = true;
        this.scene.add(g.root);
      }
    }
    this.heroSeen = true;
    const m = this.heroView.m;
    m.root.visible = !c.blink;
    m.root.scale.setScalar(40 * (c.scale ?? 1));
    m.root.position.set(c.x, 0, c.y);
    const want = Math.atan2(Math.cos(c.face), Math.sin(c.face));
    let d = want - m.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    m.root.rotation.y += d * 0.35;
    m.setColor(c.color);
    m.pose({ t: this.time, move: c.move, draw: c.draw, hurt: c.hurt, swing: c.swing, swingMode: c.swingMode });
    this.aura.haloAllowed = modelId === c.hero;
    this.painted?.heroRing(c.x, c.y, this.time, c.aura ?? c.color, !c.blink);
    this.aura.update(this.fdt, this.time, c.x, c.y, form, c.aura ?? c.color, c.move, 70 * (c.scale ?? 1), this.camMode === "first");
  }

  /** painted build: the hero is a sprite, but keeps the 3D energy aura */
  heroAura(c: HeroCmd) {
    this.heroSeen = true;
    if (this.heroView) this.heroView.m.root.visible = false;
    this.aura.haloAllowed = true;
    this.painted?.heroRing(c.x, c.y, this.time, c.aura ?? c.color, !c.blink);
    this.aura.update(this.fdt, this.time, c.x, c.y, c.form ?? 0, c.aura ?? c.color, c.move, 70 * (c.scale ?? 1), false);
  }

  /** a companion familiar floating at a world point */
  familiar(id: string, evolved: boolean, x: number, y: number, h: number, size: number) {
    const key = `${id}:${evolved ? 1 : 0}`;
    let v = this.familiars.get(key);
    if (!v) {
      v = { m: makeFamiliar(id, evolved), seen: true, glb: !hasGlb(`fam-${id}`) };
      this.familiars.set(key, v);
      this.scene.add(v.m.root);
    }
    if (!v.glb) {
      const g = glbFamiliar(id, evolved);
      if (g) {
        this.scene.remove(v.m.root);
        v.m.dispose();
        v.m = g as Familiar;
        v.glb = true;
        this.scene.add(g.root);
      }
    }
    v.seen = true;
    const m = v.m;
    m.root.scale.setScalar(size / 0.7);
    m.root.position.set(x, h, y);
    // face the way the camera looks so the familiar's face reads
    m.root.rotation.y = this.camMode === "overhead" ? 0 : this.yaw;
    m.pose(this.time + x * 0.01);
  }

  /** a floating 3D pickup (sigils, potions, forms...) keyed by the engine's pickup */
  pickup(key: object, kind: string, color: string, x: number, y: number) {
    let v = this.loot.get(key);
    if (!v) {
      v = { m: makeLoot(kind, color), seen: true, t0: this.time };
      v.m.root.scale.setScalar(kind === "sigil" ? 52 : 40);
      this.loot.set(key, v);
      this.scene.add(v.m.root);
    }
    v.seen = true;
    v.m.root.position.set(x, 0, y);
    v.m.update(this.time - v.t0 + x * 0.01);
  }

  end(fx: Rect) {
    for (const [k, v] of this.familiars) {
      if (v.seen) continue;
      this.scene.remove(v.m.root);
      v.m.dispose();
      this.familiars.delete(k);
    }
    for (const [k, v] of this.loot) {
      if (v.seen) continue;
      this.scene.remove(v.m.root);
      v.m.dispose();
      this.loot.delete(k);
    }
    for (const [k, v] of this.monsterViews) {
      if (v.seen) continue;
      this.scene.remove(v.m.root);
      v.m.dispose();
      this.monsterViews.delete(k);
    }
    if (this.heroView) this.heroView.m.root.visible = this.heroSeen && this.heroView.m.root.visible && this.camMode !== "first";
    for (let i = this.spriteUsed; i < this.spritePool.length; i++)
      this.spritePool[i].visible = false;
    this.fx.sweep(this.canvas.clientHeight || 600);
    this.aura.root.visible = this.heroSeen;
    this.shadowMesh.count = this.shadowCount;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.fxMesh.position.set(fx.x + fx.w / 2, 1.2, fx.y + fx.h / 2);
    this.fxTex.needsUpdate = true;
    this.gl.render(this.scene, this.camera);
  }

  /** screen position (css px) of a world point at a height */
  project(x: number, y: number, h = 0) {
    // behind the camera never counts as on screen
    this.tmpV.set(x, h, y).applyMatrix4(this.camera.matrixWorldInverse);
    const front = this.tmpV.z < -1;
    this.tmpV.set(x, h, y).project(this.camera);
    return {
      x: (this.tmpV.x * 0.5 + 0.5) * this.vw,
      y: (-this.tmpV.y * 0.5 + 0.5) * this.vh,
      visible: front && this.tmpV.z < 1,
    };
  }

  /** screen-space rotation of a ground-plane direction */
  screenAngle(dx: number, dy: number) {
    if (this.camMode !== "overhead") {
      const c = Math.cos(this.yaw);
      const s = Math.sin(this.yaw);
      const sx = dx * c - dy * s;
      const fwd = -dx * s - dy * c;
      return Math.atan2(fwd * Math.sin(CHASE_PITCH), sx);
    }
    return Math.atan2(-dy * Math.sin(THREE.MathUtils.degToRad(PITCH)), dx);
  }

  dispose() {
    this.painted?.dispose();
    this.fx.dispose();
    this.aura.dispose();
    for (const v of this.monsterViews.values()) v.m.dispose();
    this.monsterViews.clear();
    for (const v of this.familiars.values()) v.m.dispose();
    for (const v of this.loot.values()) v.m.dispose();
    for (const v of this.propViews.values()) this.propsRoot.remove(v.group);
    this.propViews.clear();
    this.gl.dispose();
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
