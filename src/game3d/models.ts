// Low-poly models for the first-person rebuild: monsters, the boss, the
// first-person bow, arrows and pickups. Everything is built from primitives in
// code, so the game needs no model files. Models face +Z.
import * as THREE from "three";

type V3 = [number, number, number];

const G = {
  ball: new THREE.IcosahedronGeometry(1, 2),
  lowBall: new THREE.IcosahedronGeometry(1, 1),
  lump: new THREE.DodecahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  taper: new THREE.CylinderGeometry(0.7, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 10),
  gem: new THREE.OctahedronGeometry(1, 0),
};

function lambert(color: string | number, o: Partial<THREE.MeshLambertMaterialParameters> = {}) {
  return new THREE.MeshLambertMaterial({ color, ...o });
}

function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  pos: V3,
  scale: V3,
  rot: V3 = [0, 0, 0],
  shadow = true,
) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos);
  m.scale.set(...scale);
  m.rotation.set(...rot);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

function pivot(parent: THREE.Object3D, pos: V3) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

export interface Pose {
  /** run clock, seconds */
  t: number;
  /** 0..1 how fast it is moving */
  move: number;
  /** 0..1 attack wind-up */
  windup: number;
  /** 0..1 strike (just after the wind-up) */
  strike: number;
  /** boss only: which move it is performing */
  action?: "throw" | "summon" | "slam" | null;
}

export interface MonsterModel {
  root: THREE.Group;
  /** height of the body centre, for hit tests and floaters */
  centre: number;
  /** collision / hit radius, metres */
  radius: number;
  /** top of the head, for health bars */
  top: number;
  pose(p: Pose): void;
  /** 0..1 white hit flash, plus a status tint */
  tint(flash: number, status: "none" | "frozen" | "poison" | "stun"): void;
}

/** every material in the model gets an emissive channel we can drive for flashes */
function tinter(root: THREE.Object3D) {
  const mats: { m: THREE.MeshLambertMaterial; base: THREE.Color; baseI: number }[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshLambertMaterial;
    if (!m.emissive || mats.some((x) => x.m === m)) return;
    mats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity });
  });
  const white = new THREE.Color(1, 1, 1);
  const status = {
    none: null,
    frozen: new THREE.Color("#7fd4ff"),
    poison: new THREE.Color("#7dff5a"),
    stun: new THREE.Color("#fff2a0"),
  } as const;
  return (flash: number, st: keyof typeof status) => {
    const s = status[st];
    for (const x of mats) {
      x.m.emissive.copy(x.base);
      x.m.emissiveIntensity = x.baseI;
      if (s) {
        x.m.emissive.lerp(s, 0.55);
        x.m.emissiveIntensity = Math.max(x.baseI, 0.45);
      }
      if (flash > 0) {
        x.m.emissive.lerp(white, flash);
        x.m.emissiveIntensity = Math.max(x.m.emissiveIntensity, flash * 1.4);
      }
    }
  };
}

// ---------------------------------------------------------------- Bog Slime

export function makeSlime(color: string, scale = 1): MonsterModel {
  const root = new THREE.Group();
  const body = pivot(root, [0, 0, 0]);
  const c = new THREE.Color(color);
  const skin = lambert(color, {
    transparent: true,
    opacity: 0.86,
    emissive: c.clone().multiplyScalar(0.35),
    emissiveIntensity: 1,
  });
  const core = lambert(c.clone().multiplyScalar(0.45).getStyle(), { transparent: true, opacity: 0.7 });
  add(body, G.ball, skin, [0, 0.5, 0], [0.62, 0.52, 0.62]);
  add(body, G.lowBall, core, [0, 0.45, -0.05], [0.3, 0.26, 0.3], [0, 0, 0], false);
  // goo drips around the base
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    add(body, G.lowBall, skin, [Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.5], [0.16, 0.1, 0.16]);
  }
  const white = lambert("#f4fff6", { emissive: new THREE.Color("#203020") });
  const black = lambert("#101418");
  for (const sx of [-1, 1]) {
    add(body, G.lowBall, white, [sx * 0.2, 0.68, 0.48], [0.13, 0.15, 0.08]);
    add(body, G.lowBall, black, [sx * 0.19, 0.67, 0.55], [0.06, 0.07, 0.04]);
  }
  add(body, G.box, black, [0, 0.5, 0.6], [0.18, 0.03, 0.02]); // mouth
  root.scale.setScalar(scale);
  const tint = tinter(root);
  return {
    root,
    centre: 0.5 * scale,
    radius: 0.6 * scale,
    top: 1.1 * scale,
    tint: (f, s) => tint(f, s),
    pose(p) {
      const hop = Math.abs(Math.sin(p.t * 5.5));
      body.position.y = hop * 0.32 * p.move + p.strike * 0.25;
      let sy = 1 - (1 - hop) * 0.22 * p.move;
      sy -= p.windup * 0.35; // crouch before the pounce
      sy += p.strike * 0.3;
      body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
      body.position.z = p.strike * 0.5;
    },
  };
}

// ---------------------------------------------------------------- Cave Rat

export function makeRat(color: string, scale = 1): MonsterModel {
  const root = new THREE.Group();
  const body = pivot(root, [0, 0, 0]);
  const fur = lambert(color, { flatShading: true, emissive: new THREE.Color(0), emissiveIntensity: 1 });
  const dark = lambert(new THREE.Color(color).multiplyScalar(0.6).getStyle(), { flatShading: true });
  const pink = lambert("#e8a0a8");
  add(body, G.lowBall, fur, [0, 0.42, 0], [0.34, 0.3, 0.62]);
  add(body, G.lowBall, dark, [0, 0.52, -0.1], [0.3, 0.22, 0.5]); // back ridge
  const head = pivot(body, [0, 0.5, 0.55]);
  add(head, G.lowBall, fur, [0, 0, 0], [0.24, 0.22, 0.24]);
  add(head, G.cone, fur, [0, -0.04, 0.27], [0.13, 0.32, 0.13], [Math.PI / 2, 0, 0]);
  add(head, G.lowBall, pink, [0, -0.04, 0.43], [0.045, 0.04, 0.04]);
  const eye = lambert("#ff3b30", { emissive: new THREE.Color("#ff2010"), emissiveIntensity: 1.2 });
  for (const sx of [-1, 1]) {
    add(head, G.lowBall, eye, [sx * 0.12, 0.08, 0.16], [0.04, 0.04, 0.04]);
    const ear = pivot(head, [sx * 0.15, 0.2, -0.02]);
    add(ear, G.cyl, fur, [0, 0, 0], [0.11, 0.03, 0.11], [Math.PI / 2, 0, sx * 0.4]);
    add(ear, G.cyl, pink, [0, 0, 0.016], [0.07, 0.01, 0.07], [Math.PI / 2, 0, sx * 0.4]);
  }
  add(head, G.box, lambert("#f2ead8"), [0, -0.13, 0.33], [0.06, 0.05, 0.02]); // teeth
  // tail: a chain of tapering segments
  const tail: THREE.Group[] = [];
  let parent: THREE.Object3D = body;
  let pos: V3 = [0, 0.38, -0.58];
  for (let i = 0; i < 5; i++) {
    const seg = pivot(parent, pos);
    const r = 0.05 - i * 0.008;
    add(seg, G.cyl, pink, [0, 0, -0.14], [r, 0.3, r], [Math.PI / 2, 0, 0]);
    tail.push(seg);
    parent = seg;
    pos = [0, 0, -0.28];
  }
  const legs: THREE.Group[] = [];
  for (const [x, z] of [
    [-0.2, 0.32],
    [0.2, 0.32],
    [-0.2, -0.3],
    [0.2, -0.3],
  ]) {
    const leg = pivot(body, [x, 0.3, z]);
    add(leg, G.cyl, dark, [0, -0.15, 0], [0.05, 0.3, 0.05]);
    add(leg, G.lowBall, pink, [0, -0.3, 0.04], [0.06, 0.03, 0.08]);
    legs.push(leg);
  }
  root.scale.setScalar(scale);
  const tint = tinter(root);
  return {
    root,
    centre: 0.42 * scale,
    radius: 0.5 * scale,
    top: 0.85 * scale,
    tint: (f, s) => tint(f, s),
    pose(p) {
      const w = p.t * 18;
      legs.forEach((l, i) => (l.rotation.x = Math.sin(w + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 * p.move));
      body.position.y = Math.abs(Math.sin(w)) * 0.06 * p.move;
      tail.forEach((s, i) => (s.rotation.y = Math.sin(p.t * 6 - i * 0.7) * 0.35));
      head.rotation.x = -p.windup * 0.4 + p.strike * 0.5;
      body.position.z = p.strike * 0.35 - p.windup * 0.15;
    },
  };
}

// ---------------------------------------------------------------- Mosswarden Grott (boss)

export function makeMosswarden(color: string): MonsterModel {
  const root = new THREE.Group();
  const stone = lambert("#6e6a7a", { flatShading: true, emissive: new THREE.Color(0), emissiveIntensity: 1 });
  const darkStone = lambert("#4b4756", { flatShading: true });
  const moss = lambert("#3f7a42", { flatShading: true });
  const moss2 = lambert("#5a9a4a", { flatShading: true });
  const glow = lambert(color, { emissive: new THREE.Color(color), emissiveIntensity: 1.6 });

  const hips = pivot(root, [0, 1.45, 0]);
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const hip = pivot(hips, [sx * 0.55, 0, 0]);
    add(hip, G.box, darkStone, [0, -0.38, 0], [0.5, 0.8, 0.55], [0, 0, 0]);
    const knee = pivot(hip, [0, -0.78, 0]);
    add(knee, G.box, stone, [0, -0.32, 0.02], [0.46, 0.66, 0.5]);
    add(knee, G.box, darkStone, [0, -0.62, 0.12], [0.55, 0.2, 0.75]);
    add(knee, G.lowBall, moss, [0, -0.05, 0.22], [0.2, 0.14, 0.12]);
    legs.push(hip);
  }
  const torso = pivot(hips, [0, 0.1, 0]);
  add(torso, G.lump, stone, [0, 0.85, 0], [1.05, 0.95, 0.75]);
  add(torso, G.lump, darkStone, [0, 0.25, 0], [0.75, 0.45, 0.6]);
  // glowing rune cracks across the chest
  add(torso, G.box, glow, [0.05, 0.95, 0.7], [0.08, 0.6, 0.04], [0, 0, 0.3], false);
  add(torso, G.box, glow, [-0.2, 0.75, 0.68], [0.3, 0.06, 0.04], [0, 0, -0.4], false);
  add(torso, G.box, glow, [0.3, 1.15, 0.62], [0.22, 0.05, 0.04], [0, 0, 0.6], false);
  // moss blanket over the shoulders and back
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    add(torso, G.lowBall, i % 2 ? moss : moss2, [Math.cos(a) * 0.75, 1.45 + Math.sin(i * 3) * 0.1, Math.sin(a) * 0.5 - 0.1], [0.35, 0.18, 0.3]);
  }
  // little glowing mushrooms growing on the shoulders
  const cap = lambert("#c86bff", { emissive: new THREE.Color("#c86bff"), emissiveIntensity: 0.9 });
  for (const [x, z] of [
    [0.7, -0.2],
    [-0.8, 0.1],
    [0.4, -0.45],
  ]) {
    add(torso, G.cyl, lambert("#e8dcc0"), [x, 1.62, z], [0.04, 0.2, 0.04], [0, 0, 0], false);
    add(torso, G.lowBall, cap, [x, 1.74, z], [0.13, 0.07, 0.13], [0, 0, 0], false);
  }
  const head = pivot(torso, [0, 1.75, 0.25]);
  add(head, G.box, stone, [0, 0.15, 0], [0.62, 0.5, 0.6]);
  add(head, G.box, darkStone, [0, 0.36, 0.08], [0.72, 0.14, 0.55]); // brow
  const jaw = pivot(head, [0, -0.05, 0.05]);
  add(jaw, G.box, darkStone, [0, -0.1, 0.05], [0.55, 0.18, 0.5]);
  for (const sx of [-1, 1]) add(head, G.lowBall, glow, [sx * 0.16, 0.22, 0.31], [0.08, 0.06, 0.04], [0, 0, 0], false);
  add(head, G.lowBall, moss2, [0, 0.47, -0.05], [0.4, 0.12, 0.3]);

  const arms: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const shoulder = pivot(torso, [sx * 1.08, 1.3, 0]);
    add(shoulder, G.lump, darkStone, [0, 0, 0], [0.42, 0.38, 0.42]);
    add(shoulder, G.lowBall, moss, [0, 0.25, 0], [0.32, 0.12, 0.3]);
    add(shoulder, G.taper, stone, [0, -0.5, 0], [0.24, 0.85, 0.24]);
    const elbow = pivot(shoulder, [0, -0.95, 0]);
    add(elbow, G.taper, stone, [0, -0.38, 0.05], [0.22, 0.75, 0.22]);
    add(elbow, G.lump, darkStone, [0, -0.85, 0.08], [0.42, 0.38, 0.42]);
    add(elbow, G.box, glow, [0, -0.85, 0.42], [0.18, 0.05, 0.04], [0, 0, 0], false);
    arms.push(shoulder);
  }
  const tint = tinter(root);
  return {
    root,
    centre: 2.1,
    radius: 1.25,
    top: 4.1,
    tint: (f, s) => tint(f, s),
    pose(p) {
      const w = p.t * 4.2;
      const m = p.move;
      legs[0].rotation.x = Math.sin(w) * 0.5 * m;
      legs[1].rotation.x = -Math.sin(w) * 0.5 * m;
      hips.position.y = 1.45 + Math.abs(Math.cos(w)) * 0.08 * m;
      torso.rotation.z = Math.sin(w) * 0.05 * m;
      let lx = -Math.sin(w) * 0.4 * m;
      let rx = Math.sin(w) * 0.4 * m;
      let lz = 0.15;
      let rz = -0.15;
      jaw.rotation.x = 0;
      torso.rotation.x = 0;
      const k = p.windup;
      const s = p.strike;
      if (p.action === "throw") {
        rx = -2.6 * k + 1.4 * s;
        torso.rotation.x = -0.15 * k + 0.25 * s;
      } else if (p.action === "summon") {
        lx = rx = -2.8 * Math.max(k, s);
        lz = 0.5 * k;
        rz = -0.5 * k;
        jaw.rotation.x = 0.5 * k;
      } else if (p.action === "slam") {
        lx = rx = -2.9 * k + 3.2 * s;
        torso.rotation.x = -0.2 * k + 0.5 * s;
        jaw.rotation.x = 0.4 * k;
      }
      arms[0].rotation.set(lx, 0, lz);
      arms[1].rotation.set(rx, 0, rz);
      head.rotation.y = Math.sin(p.t * 0.7) * 0.15;
    },
  };
}

export function makeMonster(id: string, color: string, radiusPx: number): MonsterModel {
  if (id === "rat") return makeRat(color);
  if (id === "slime") return makeSlime(color);
  if (id === "mosswarden" || id === "warden") return makeMosswarden(color);
  // anything else: a slime scaled to its 2D size, tinted with its colour
  return makeSlime(color, Math.max(0.7, radiusPx / 12));
}

// ---------------------------------------------------------------- first-person bow

export interface Viewmodel {
  root: THREE.Group;
  /** 0 = string at rest, 1 = fully drawn */
  setDraw(d: number, arrowVisible: boolean): void;
}

export function makeBow(accent: string): Viewmodel {
  const root = new THREE.Group();
  const wood = lambert("#6b4426", { flatShading: true });
  const darkWood = lambert("#3e2716", { flatShading: true });
  const accentM = lambert(accent, { emissive: new THREE.Color(accent), emissiveIntensity: 0.35 });
  const bow = pivot(root, [0, 0, 0]);
  bow.rotation.z = -0.22; // canted like a hunter holds it
  const pts = [
    new THREE.Vector3(0, 0.62, 0.06),
    new THREE.Vector3(0, 0.42, -0.06),
    new THREE.Vector3(0, 0.18, -0.12),
    new THREE.Vector3(0, 0, -0.13),
    new THREE.Vector3(0, -0.18, -0.12),
    new THREE.Vector3(0, -0.42, -0.06),
    new THREE.Vector3(0, -0.62, 0.06),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 6), wood);
  bow.add(limb);
  add(bow, G.cyl, darkWood, [0, 0, -0.13], [0.034, 0.2, 0.034], [0, 0, 0], false); // grip wrap
  for (const sy of [-1, 1]) {
    add(bow, G.gem, accentM, [0, sy * 0.63, 0.07], [0.03, 0.05, 0.03], [0, 0, 0], false);
    add(bow, G.box, accentM, [0, sy * 0.3, -0.1], [0.05, 0.03, 0.05], [0.3 * sy, 0, 0], false);
  }
  // string: two segments meeting at the nock point
  const stringMat = new THREE.LineBasicMaterial({ color: "#e8e2d0" });
  const sGeo = new THREE.BufferGeometry().setFromPoints([pts[0], new THREE.Vector3(0, 0, 0.06), pts[6]]);
  const string = new THREE.Line(sGeo, stringMat);
  bow.add(string);
  // nocked arrow
  const arrow = makeArrow(accent);
  arrow.rotation.y = Math.PI; // point away from the viewer (-Z)
  bow.add(arrow);
  // leather glove holding the grip
  add(bow, G.lowBall, lambert("#4a3326", { flatShading: true }), [0.02, 0, -0.09], [0.07, 0.1, 0.07], [0, 0, 0], false);
  root.traverse((o) => ((o as THREE.Mesh).castShadow = false));
  const pos = sGeo.attributes.position as THREE.BufferAttribute;
  return {
    root,
    setDraw(d, arrowVisible) {
      const z = 0.06 + d * 0.34;
      pos.setXYZ(1, 0, 0, z);
      pos.needsUpdate = true;
      arrow.visible = arrowVisible;
      arrow.position.set(0, 0, z - 0.02);
    },
  };
}

// ---------------------------------------------------------------- arrows & pickups

/** arrow along +Z, tip at the front */
export function makeArrow(accent: string) {
  const g = new THREE.Group();
  const shaft = lambert("#b08a5a");
  add(g, G.cyl, shaft, [0, 0, 0.32], [0.012, 0.7, 0.012], [Math.PI / 2, 0, 0], false);
  add(g, G.cone, lambert("#cfd6dd", { emissive: new THREE.Color("#555") }), [0, 0, 0.72], [0.03, 0.1, 0.03], [Math.PI / 2, 0, 0], false);
  const fl = lambert(accent, { side: THREE.DoubleSide, emissive: new THREE.Color(accent), emissiveIntensity: 0.4 });
  add(g, G.box, fl, [0, 0, 0.03], [0.002, 0.07, 0.14], [0, 0, 0], false);
  add(g, G.box, fl, [0, 0, 0.03], [0.07, 0.002, 0.14], [0, 0, 0], false);
  return g;
}

export function makeXpShard() {
  const m = new THREE.Mesh(
    G.gem,
    lambert("#7ee0a8", { emissive: new THREE.Color("#3fd07a"), emissiveIntensity: 1.1 }),
  );
  m.scale.set(0.11, 0.17, 0.11);
  return m;
}

export function makeCoin() {
  const m = new THREE.Mesh(
    G.cyl,
    lambert("#f0c14b", { emissive: new THREE.Color("#a87a10"), emissiveIntensity: 0.7 }),
  );
  m.scale.set(0.13, 0.03, 0.13);
  m.rotation.x = Math.PI / 2;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

export function makePotion() {
  const g = new THREE.Group();
  add(g, G.ball, lambert("#ff5a6a", { emissive: new THREE.Color("#ff2040"), emissiveIntensity: 0.7, transparent: true, opacity: 0.9 }), [0, 0, 0], [0.13, 0.14, 0.13], [0, 0, 0], false);
  add(g, G.cyl, lambert("#e8e2d0"), [0, 0.16, 0], [0.04, 0.08, 0.04], [0, 0, 0], false);
  add(g, G.cyl, lambert("#7a5934"), [0, 0.22, 0], [0.05, 0.04, 0.05], [0, 0, 0], false);
  return g;
}

/** glowing spore ball the boss lobs */
export function makeSpore(color: string) {
  const g = new THREE.Group();
  add(g, G.lowBall, lambert(color, { emissive: new THREE.Color(color), emissiveIntensity: 1.3 }), [0, 0, 0], [0.28, 0.28, 0.28], [0, 0, 0], false);
  add(g, G.lowBall, lambert("#2d5a2a", { flatShading: true }), [0.1, 0.1, 0], [0.16, 0.16, 0.16], [0, 0, 0], false);
  return g;
}
