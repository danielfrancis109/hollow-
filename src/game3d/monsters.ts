// 3D monsters for Hollow Run, modelled on the original painted chibi art:
// dark violet bodies, gold trim, big heads and glowing eyes. Everything is
// built from primitives in code. Models face +Z, feet at y = 0.
import * as THREE from "three";
import { ENEMIES } from "@/game/config";

type V3 = [number, number, number];

/** px (2D game) -> metres */
export const S = 0.04;

const G = {
  ball: new THREE.IcosahedronGeometry(1, 2),
  low: new THREE.IcosahedronGeometry(1, 1),
  lump: new THREE.DodecahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  taper: new THREE.CylinderGeometry(0.6, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  gem: new THREE.OctahedronGeometry(1, 0),
  ring: new THREE.TorusGeometry(1, 0.12, 6, 24),
  disc: new THREE.CircleGeometry(1, 20),
  half: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
};

export interface Pose {
  t: number;
  /** 0..1 how fast it is moving */
  move: number;
  /** 0..1 attack wind-up */
  windup: number;
  /** 0..1 strike, just after the wind-up */
  strike: number;
  /** 0..1 casting (arms up) */
  cast: number;
}

export interface MonsterModel {
  root: THREE.Group;
  /** body centre height, metres */
  centre: number;
  /** hit radius, metres */
  radius: number;
  /** top of the head */
  top: number;
  /** how high it floats off the ground (flyers) */
  hover: number;
  pose(p: Pose): void;
  tint(flash: number, status: "none" | "frozen" | "poison" | "stun", extra?: THREE.Color | null): void;
  dispose(): void;
}

// ---------------------------------------------------------------- palette

const PAL = {
  violet: "#3b2a5c",
  deep: "#241a3a",
  plum: "#5a3c86",
  gold: "#e8b84a",
  glow: "#c77dff",
  bone: "#ece4cf",
  steel: "#6a6f86",
};

function mat(color: string, o: Partial<THREE.MeshLambertMaterialParameters> = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
}
function glowM(color: string, i = 1.4) {
  return new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: i });
}

function add(p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos: V3, sc: V3, rot: V3 = [0, 0, 0]) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(...pos);
  mesh.scale.set(...sc);
  mesh.rotation.set(...rot);
  p.add(mesh);
  return mesh;
}
function piv(p: THREE.Object3D, pos: V3) {
  const g = new THREE.Group();
  g.position.set(...pos);
  p.add(g);
  return g;
}

// ---------------------------------------------------------------- rig

interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  legL?: THREE.Group;
  legR?: THREE.Group;
  wings: THREE.Group[];
  tail: THREE.Group[];
  extra: ((p: Pose, rig: Rig) => void)[];
  H: number;
  float: number;
  /** wobbly body (slimes) instead of a walk cycle */
  squish?: THREE.Object3D;
  legs6?: THREE.Group[];
  flap: number;
}

function newRig(H: number, float = 0): Rig {
  const root = new THREE.Group();
  const body = piv(root, [0, 0, 0]);
  return { root, body, wings: [], tail: [], extra: [], H, float, flap: 10 };
}

function finish(rig: Rig, radiusM: number, shadowCast: boolean): MonsterModel {
  const H = rig.H;
  // a soft blob shadow on the ground
  const shadow = new THREE.Mesh(
    G.disc,
    new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.32, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  shadow.scale.setScalar(Math.max(0.35, radiusM * 1.05));
  shadow.renderOrder = -1;
  rig.root.add(shadow);
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m !== shadow) m.castShadow = shadowCast;
  });
  const mats: { m: THREE.MeshLambertMaterial; base: THREE.Color; baseI: number }[] = [];
  rig.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshLambertMaterial;
    if (!m.emissive || mats.some((x) => x.m === m)) return;
    mats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity });
  });
  const white = new THREE.Color(1, 1, 1);
  const STATUS = {
    none: null,
    frozen: new THREE.Color("#7fd4ff"),
    poison: new THREE.Color("#7dff5a"),
    stun: new THREE.Color("#fff2a0"),
  } as const;
  return {
    root: rig.root,
    centre: rig.float + H * 0.45,
    radius: radiusM,
    top: rig.float + H,
    hover: rig.float,
    pose(p) {
      animate(rig, p);
      shadow.scale.setScalar(Math.max(0.35, radiusM * 1.05) * (rig.float ? 0.8 : 1));
    },
    tint(flash, st, extra) {
      const s = extra ?? STATUS[st];
      for (const x of mats) {
        x.m.emissive.copy(x.base);
        x.m.emissiveIntensity = x.baseI;
        if (s) {
          x.m.emissive.lerp(s, 0.5);
          x.m.emissiveIntensity = Math.max(x.baseI, 0.4);
        }
        if (flash > 0) {
          x.m.emissive.lerp(white, flash);
          x.m.emissiveIntensity = Math.max(x.m.emissiveIntensity, flash * 1.4);
        }
      }
    },
    dispose() {
      rig.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).dispose();
      });
    },
  };
}

function animate(rig: Rig, p: Pose) {
  const H = rig.H;
  const w = p.t * 9;
  const mv = p.move;
  const s = Math.sin(w);
  rig.body.position.y = rig.float + (rig.float ? Math.sin(p.t * 2.2) * H * 0.05 : Math.abs(s) * H * 0.035 * mv);
  rig.body.rotation.x = 0.12 * mv - p.windup * 0.18 + p.strike * 0.3;
  rig.body.rotation.z = rig.float ? Math.sin(p.t * 1.3) * 0.05 : s * 0.04 * mv;
  if (rig.squish) {
    const k = 1 + Math.sin(p.t * 7) * 0.07 * (0.4 + mv) - p.windup * 0.25 + p.strike * 0.3;
    rig.squish.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
  }
  if (rig.legL && rig.legR) {
    rig.legL.rotation.x = s * 0.7 * mv;
    rig.legR.rotation.x = -s * 0.7 * mv;
  }
  if (rig.legs6) rig.legs6.forEach((l, i) => (l.rotation.x = Math.sin(w * 1.6 + i * 1.7) * 0.5 * (0.3 + mv)));
  const castUp = p.cast * 2.4;
  if (rig.armL) {
    rig.armL.rotation.x = -s * 0.5 * mv - castUp;
    rig.armL.rotation.z = 0.15 + p.cast * 0.4;
  }
  if (rig.armR) {
    const swing = -p.windup * 2.5 + p.strike * 1.6;
    rig.armR.rotation.x = (s * 0.5 * mv) * (1 - p.windup) + swing - castUp;
    rig.armR.rotation.z = -0.15 - p.cast * 0.4;
  }
  if (rig.head) rig.head.rotation.x = Math.sin(p.t * 1.7) * 0.05 - p.windup * 0.1;
  rig.wings.forEach((g, i) => {
    const side = i % 2 ? -1 : 1;
    g.rotation.y = side * (0.35 + Math.sin(p.t * rig.flap) * 0.55);
  });
  rig.tail.forEach((g, i) => (g.rotation.y = Math.sin(p.t * 3 + i * 0.8) * 0.35));
  for (const f of rig.extra) f(p, rig);
}

// ---------------------------------------------------------------- chibi builder

type HeadKind = "round" | "hood" | "helm" | "skull" | "snout" | "beast";
type Weapon =
  | "none"
  | "sword"
  | "greatsword"
  | "club"
  | "cleaver"
  | "dagger"
  | "bow"
  | "crossbow"
  | "staff"
  | "orb"
  | "scythe"
  | "axe"
  | "mace"
  | "mortar"
  | "potions";

interface ChibiOpts {
  H: number;
  bulk?: number;
  skin: string;
  cloth: string;
  trim?: string;
  eye?: string;
  head?: HeadKind;
  headScale?: number;
  robe?: boolean;
  float?: number;
  horns?: "none" | "small" | "big" | "curl";
  hornColor?: string;
  ears?: "none" | "pointed" | "bat" | "rat";
  crown?: boolean;
  witchHat?: boolean;
  hair?: string;
  cape?: string;
  pads?: boolean;
  weapon?: Weapon;
  weaponColor?: string;
  shield?: string;
  wings?: "none" | "bat" | "bug" | "feather";
  wingColor?: string;
  tail?: "none" | "rat" | "dragon" | "croc";
  tailColor?: string;
  belly?: string;
  moss?: string;
  crystals?: string;
  flames?: string;
  halo?: boolean;
  mask?: string;
  spikes?: string;
}

function chibi(o: ChibiOpts): Rig {
  const H = o.H;
  const b = o.bulk ?? 1;
  const rig = newRig(H, o.float ?? 0);
  const skin = mat(o.skin);
  const cloth = mat(o.cloth);
  const trim = mat(o.trim ?? PAL.gold, { emissive: new THREE.Color(o.trim ?? PAL.gold), emissiveIntensity: 0.15 });
  const eyeC = o.eye ?? PAL.glow;
  const eye = new THREE.MeshBasicMaterial({ color: eyeC });
  const body = rig.body;

  // legs or robe
  if (o.robe) {
    add(body, G.taper, cloth, [0, H * 0.24, 0], [H * 0.22 * b, H * 0.48, H * 0.2 * b]);
    add(body, G.ring, trim, [0, H * 0.02, 0], [H * 0.22 * b, H * 0.2 * b, H * 0.1], [Math.PI / 2, 0, 0]);
  } else {
    for (const side of [-1, 1]) {
      const leg = piv(body, [side * H * 0.09 * b, H * 0.3, 0]);
      add(leg, G.taper, cloth, [0, -H * 0.13, 0], [H * 0.065 * b, H * 0.26, H * 0.065 * b], [Math.PI, 0, 0]);
      add(leg, G.low, o.pads ? trim : mat(PAL.deep), [0, -H * 0.27, H * 0.03], [H * 0.075 * b, H * 0.05, H * 0.1 * b]);
      if (side < 0) rig.legL = leg;
      else rig.legR = leg;
    }
  }
  // torso
  add(body, G.ball, cloth, [0, H * 0.43, 0], [H * 0.2 * b, H * 0.17, H * 0.15 * b]);
  if (o.belly) add(body, G.ball, mat(o.belly), [0, H * 0.4, H * 0.07 * b], [H * 0.14 * b, H * 0.13, H * 0.09 * b]);
  add(body, G.ring, trim, [0, H * 0.33, 0], [H * 0.18 * b, H * 0.14 * b, H * 0.12], [Math.PI / 2, 0, 0]);
  add(body, G.gem, glowM(eyeC, 1), [0, H * 0.45, H * 0.15 * b], [H * 0.035, H * 0.05, H * 0.02]);
  if (o.pads) {
    for (const side of [-1, 1]) {
      add(body, G.half, trim, [side * H * 0.19 * b, H * 0.54, 0], [H * 0.1 * b, H * 0.08, H * 0.1 * b]);
      add(body, G.cone4, trim, [side * H * 0.22 * b, H * 0.61, 0], [H * 0.03, H * 0.08, H * 0.03]);
    }
  }
  if (o.cape) {
    const capeM = mat(o.cape, { side: THREE.DoubleSide });
    const cape = piv(body, [0, H * 0.56, -H * 0.12 * b]);
    add(cape, G.box, capeM, [0, -H * 0.24, -H * 0.02], [H * 0.36 * b, H * 0.5, H * 0.015], [0.12, 0, 0]);
    rig.extra.push((p) => (cape.rotation.x = 0.1 + p.move * 0.35 + Math.sin(p.t * 3) * 0.05));
  }
  // arms
  for (const side of [-1, 1]) {
    const arm = piv(body, [side * H * 0.21 * b, H * 0.53, 0]);
    add(arm, G.taper, o.robe ? cloth : skin, [0, -H * 0.1, 0], [H * 0.05 * b, H * 0.2, H * 0.05 * b], [Math.PI, 0, 0]);
    add(arm, G.low, skin, [0, -H * 0.21, 0.01], [H * 0.055 * b, H * 0.055 * b, H * 0.055 * b]);
    if (side < 0) rig.armL = arm;
    else rig.armR = arm;
  }
  // head
  const hs = (o.headScale ?? 1) * H * 0.24;
  const head = piv(body, [0, H * 0.74, 0]);
  rig.head = head;
  const hk = o.head ?? "round";
  if (hk === "skull") {
    add(head, G.ball, mat(PAL.bone), [0, 0, 0], [hs * 0.85, hs * 0.85, hs * 0.85]);
    add(head, G.box, mat(PAL.bone), [0, -hs * 0.55, hs * 0.25], [hs * 0.8, hs * 0.35, hs * 0.6]);
    for (const side of [-1, 1]) add(head, G.ball, mat("#120a1c"), [side * hs * 0.3, hs * 0.05, hs * 0.66], [hs * 0.2, hs * 0.22, hs * 0.1]);
  } else if (hk === "helm") {
    add(head, G.ball, mat(o.cloth), [0, 0, 0], [hs, hs * 1.02, hs]);
    add(head, G.box, mat("#0c0814"), [0, -hs * 0.05, hs * 0.82], [hs * 1.1, hs * 0.22, hs * 0.3]);
    add(head, G.cone4, trim, [0, hs * 0.75, hs * 0.2], [hs * 0.2, hs * 0.7, hs * 0.2]);
    add(head, G.ring, trim, [0, -hs * 0.2, 0], [hs * 1.01, hs * 1.01, hs * 0.5], [Math.PI / 2, 0, 0]);
  } else {
    add(head, G.ball, skin, [0, 0, 0], [hs, hs * 0.95, hs * 0.95]);
    if (hk === "snout" || hk === "beast") {
      add(head, G.ball, skin, [0, -hs * 0.25, hs * 0.75], [hs * (hk === "beast" ? 0.6 : 0.45), hs * 0.38, hs * (hk === "beast" ? 0.7 : 0.45)]);
      add(head, G.ball, mat("#1a1020"), [0, -hs * 0.15, hs * 1.17], [hs * 0.08, hs * 0.06, hs * 0.05]);
      if (hk === "beast") {
        for (let i = -2; i <= 2; i++) add(head, G.cone4, mat(PAL.bone), [i * hs * 0.13, -hs * 0.48, hs * 1.1], [hs * 0.05, hs * 0.12, hs * 0.05], [Math.PI, 0, 0]);
      }
    }
  }
  if (hk === "hood") {
    const hood = mat(o.cloth, { side: THREE.DoubleSide });
    add(head, G.ball, hood, [0, hs * 0.08, -hs * 0.12], [hs * 1.18, hs * 1.18, hs * 1.12]);
    add(head, G.disc, mat(o.mask ? o.skin : "#0c0814"), [0, -hs * 0.02, hs * 0.94], [hs * 0.78, hs * 0.72, 1]);
    add(head, G.cone, hood, [0, hs * 1.05, -hs * 0.4], [hs * 0.45, hs * 0.7, hs * 0.45], [-0.6, 0, 0]);
  }
  if (o.mask) {
    add(head, G.cone4, mat(o.mask, { emissive: new THREE.Color(o.mask), emissiveIntensity: 0.25 }), [0, hs * 0.32, hs * 0.92], [hs * 0.35, hs * 0.5, hs * 0.08], [0, Math.PI / 4, 0]);
  }
  // eyes: hooded faces glow from the dark, others get big chibi eyes
  const ez = hk === "hood" ? hs * 0.96 : hk === "helm" ? hs * 0.98 : hs * 0.86;
  const ey = hk === "helm" ? -hs * 0.05 : -hs * 0.02;
  for (const side of [-1, 1]) {
    if (hk === "round" || hk === "snout" || hk === "beast") {
      add(head, G.ball, mat("#120a1c"), [side * hs * 0.34, ey, ez], [hs * 0.2, hs * 0.26, hs * 0.08]);
      add(head, G.ball, eye, [side * hs * 0.34, ey + hs * 0.02, ez + hs * 0.05], [hs * 0.13, hs * 0.17, hs * 0.05]);
      add(head, G.ball, new THREE.MeshBasicMaterial({ color: "#ffffff" }), [side * hs * 0.3, ey + hs * 0.1, ez + hs * 0.08], [hs * 0.05, hs * 0.05, hs * 0.03]);
    } else {
      add(head, G.ball, eye, [side * hs * 0.3, ey, ez], [hs * 0.12, hs * (hk === "helm" ? 0.06 : 0.1), hs * 0.05]);
    }
  }
  if (o.hair) {
    const hair = mat(o.hair);
    add(head, G.ball, hair, [0, hs * 0.2, -hs * 0.18], [hs * 1.06, hs * 0.92, hs * 1.0]);
    for (const side of [-1, 1]) add(head, G.ball, hair, [side * hs * 0.72, -hs * 0.45, -hs * 0.1], [hs * 0.32, hs * 0.55, hs * 0.32]);
  }
  // ears / horns / crown / hats
  const ears = o.ears ?? "none";
  for (const side of [-1, 1]) {
    if (ears === "pointed") add(head, G.cone, skin, [side * hs * 0.95, hs * 0.2, 0], [hs * 0.18, hs * 0.6, hs * 0.1], [0, 0, -side * 1.15]);
    if (ears === "bat") add(head, G.cone, skin, [side * hs * 0.75, hs * 0.75, 0], [hs * 0.3, hs * 0.8, hs * 0.1], [0, 0, -side * 0.5]);
    if (ears === "rat") {
      add(head, G.ball, skin, [side * hs * 0.72, hs * 0.72, 0], [hs * 0.42, hs * 0.42, hs * 0.1]);
      add(head, G.ball, mat("#d77ba0"), [side * hs * 0.72, hs * 0.72, hs * 0.05], [hs * 0.28, hs * 0.28, hs * 0.05]);
    }
  }
  const horns = o.horns ?? "none";
  if (horns !== "none") {
    const hm = mat(o.hornColor ?? PAL.gold, { emissive: new THREE.Color(o.hornColor ?? PAL.gold), emissiveIntensity: 0.15 });
    for (const side of [-1, 1]) {
      if (horns === "curl") {
        const h = piv(head, [side * hs * 0.65, hs * 0.55, -hs * 0.1]);
        add(h, G.cone, hm, [side * hs * 0.25, hs * 0.25, 0], [hs * 0.16, hs * 0.55, hs * 0.16], [0, 0, -side * 0.9]);
        add(h, G.cone, hm, [side * hs * 0.5, hs * 0.65, 0], [hs * 0.1, hs * 0.4, hs * 0.1], [0, 0, side * 0.3]);
      } else {
        const big = horns === "big" ? 1.6 : 1;
        add(head, G.cone, hm, [side * hs * 0.55, hs * 0.8, 0], [hs * 0.13 * big, hs * 0.5 * big, hs * 0.13 * big], [0, 0, -side * 0.45]);
      }
    }
  }
  if (o.crown) {
    const y = hk === "hood" ? hs * 1.05 : hs * 0.85;
    add(head, G.cyl, trim, [0, y, 0], [hs * 0.55, hs * 0.16, hs * 0.55]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(head, G.cone4, trim, [Math.sin(a) * hs * 0.5, y + hs * 0.2, Math.cos(a) * hs * 0.5], [hs * 0.1, hs * 0.28, hs * 0.1]);
    }
    add(head, G.gem, glowM(eyeC, 1), [0, y + hs * 0.05, hs * 0.55], [hs * 0.1, hs * 0.12, hs * 0.05]);
  }
  if (o.witchHat) {
    const hat = mat(o.cloth);
    add(head, G.cyl, hat, [0, hs * 0.7, 0], [hs * 1.35, hs * 0.06, hs * 1.35]);
    const tip = piv(head, [0, hs * 0.72, 0]);
    add(tip, G.cone, hat, [0, hs * 0.65, -hs * 0.1], [hs * 0.65, hs * 1.4, hs * 0.65], [-0.18, 0, 0]);
    add(head, G.ring, trim, [0, hs * 0.8, 0], [hs * 0.66, hs * 0.66, hs * 0.5], [Math.PI / 2, 0, 0]);
  }
  if (o.halo) {
    const halo = add(head, G.ring, glowM(PAL.gold, 1.2), [0, hs * 1.5, 0], [hs * 0.6, hs * 0.6, hs * 0.6], [Math.PI / 2, 0, 0]);
    rig.extra.push((p) => (halo.rotation.z = p.t));
  }
  if (o.moss) {
    const moss = mat(o.moss);
    const spots: V3[] = [
      [0, hs * 0.85, 0], [hs * 0.6, hs * 0.55, -hs * 0.2], [-hs * 0.6, hs * 0.5, -hs * 0.2], [0, hs * 0.5, -hs * 0.7],
    ];
    for (const s of spots) add(head, G.lump, moss, s, [hs * 0.42, hs * 0.3, hs * 0.42]);
    for (const side of [-1, 1]) add(body, G.lump, moss, [side * H * 0.17 * b, H * 0.55, 0], [H * 0.1, H * 0.08, H * 0.1]);
    add(body, G.lump, moss, [H * 0.05, H * 0.4, H * 0.12 * b], [H * 0.08, H * 0.07, H * 0.06]);
    add(body, G.lump, moss, [-H * 0.08, H * 0.25, -H * 0.1 * b], [H * 0.09, H * 0.07, H * 0.06]);
  }
  if (o.crystals) {
    const cm = glowM(o.crystals, 0.8);
    const pts: V3[] = [
      [H * 0.16 * b, H * 0.62, -H * 0.05], [-H * 0.18 * b, H * 0.6, -H * 0.04], [0, H * 0.6, -H * 0.14 * b],
      [H * 0.08, H * 0.92, 0], [-H * 0.1, H * 0.9, -H * 0.05],
    ];
    pts.forEach((p, i) => add(body, G.gem, cm, p, [H * 0.04, H * (0.09 + (i % 2) * 0.04), H * 0.04], [0.3 * i, 0, 0.4 * (i % 3 - 1)]));
  }
  if (o.spikes) {
    const sm = mat(o.spikes, { emissive: new THREE.Color(o.spikes), emissiveIntensity: 0.3 });
    for (let i = 0; i < 4; i++) add(body, G.cone4, sm, [0, H * (0.4 + i * 0.09), -H * 0.15 * b], [H * 0.04, H * 0.1, H * 0.04], [-0.8, 0, 0]);
  }
  if (o.flames) {
    const fl: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fl.push(add(head, G.cone, glowM(i % 2 ? o.flames : "#ffd27a", 1.6), [Math.sin(a) * hs * 0.45, hs * 0.85, Math.cos(a) * hs * 0.35 - hs * 0.15], [hs * 0.22, hs * 0.7, hs * 0.22]));
    }
    rig.extra.push((p) => fl.forEach((f, i) => (f.scale.y = hs * (0.55 + Math.sin(p.t * 12 + i * 1.9) * 0.2))));
  }
  // wings & tail
  const wingKind = o.wings ?? "none";
  if (wingKind !== "none") {
    const wc = o.wingColor ?? o.cloth;
    const wm =
      wingKind === "bug"
        ? new THREE.MeshLambertMaterial({ color: wc, transparent: true, opacity: 0.6, side: THREE.DoubleSide, emissive: new THREE.Color(wc), emissiveIntensity: 0.4 })
        : mat(wc, { side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const w = piv(body, [side * H * 0.08, H * 0.56, -H * 0.12 * b]);
      if (wingKind === "bug") {
        add(w, G.ball, wm, [side * H * 0.26, H * 0.12, 0], [H * 0.26, H * 0.2, H * 0.01], [0, 0, side * 0.4]);
        add(w, G.ball, wm, [side * H * 0.2, -H * 0.08, 0], [H * 0.16, H * 0.12, H * 0.01], [0, 0, -side * 0.5]);
      } else {
        add(w, G.cone4, wm, [side * H * 0.25, H * 0.05, 0], [H * 0.24, H * 0.36, H * 0.01], [0, 0, side * 1.35]);
        add(w, G.cyl, mat(PAL.deep), [side * H * 0.22, H * 0.16, 0], [H * 0.012, H * 0.4, H * 0.012], [0, 0, side * 1.2]);
      }
      rig.wings.push(w);
    }
    rig.flap = wingKind === "bug" ? 22 : 7;
  }
  const tail = o.tail ?? "none";
  if (tail !== "none") {
    const tm = mat(o.tailColor ?? o.skin);
    let parent: THREE.Object3D = body;
    let y = H * 0.28;
    const n = tail === "rat" ? 4 : 4;
    for (let i = 0; i < n; i++) {
      const seg = piv(parent, i === 0 ? [0, y, -H * 0.14 * b] : [0, 0, -H * (tail === "rat" ? 0.09 : 0.12)]);
      const r = tail === "rat" ? H * 0.025 : H * (0.11 - i * 0.022) * (tail === "croc" ? 1.1 : 1);
      add(seg, tail === "rat" ? G.cyl : G.ball, tm, [0, 0, -H * 0.05], tail === "rat" ? [r, H * 0.11, r] : [r, r * 0.8, r * 1.4], tail === "rat" ? [Math.PI / 2, 0, 0] : [0, 0, 0]);
      if (tail === "dragon" && i === n - 1) add(seg, G.cone4, trim, [0, 0, -H * 0.13], [H * 0.06, H * 0.1, H * 0.02], [-Math.PI / 2, 0, 0]);
      seg.rotation.x = tail === "rat" ? -0.25 : 0.15;
      rig.tail.push(seg);
      parent = seg;
      y = 0;
    }
  }
  // weapons
  if (rig.armR) weapon(rig, rig.armR, o.weapon ?? "none", o.weaponColor ?? PAL.gold, H, eyeC);
  if (o.shield && rig.armL) {
    const sh = piv(rig.armL, [-H * 0.03, -H * 0.18, H * 0.08]);
    add(sh, G.cyl, mat(o.shield), [0, 0, 0], [H * 0.2, H * 0.03, H * 0.2], [Math.PI / 2, 0, 0]);
    add(sh, G.ring, trim, [0, 0, H * 0.016], [H * 0.2, H * 0.2, H * 0.2]);
    add(sh, G.ball, glowM(eyeC, 0.9), [0, 0, H * 0.03], [H * 0.06, H * 0.06, H * 0.03]);
  }
  return rig;
}

function weapon(rig: Rig, arm: THREE.Group, kind: Weapon, color: string, H: number, glow: string) {
  if (kind === "none") return;
  const hand = piv(arm, [0, -H * 0.22, H * 0.02]);
  const metal = mat("#c8cbd8", { emissive: new THREE.Color("#3a3d4a"), emissiveIntensity: 0.4 });
  const gold = mat(color, { emissive: new THREE.Color(color), emissiveIntensity: 0.15 });
  const dark = mat("#2a1e3a");
  switch (kind) {
    case "sword":
    case "greatsword": {
      const L = kind === "greatsword" ? 0.75 : 0.45;
      add(hand, G.box, metal, [0, -H * L * 0.5 - H * 0.04, H * 0.04], [H * 0.035, H * L, H * 0.09], [-0.25, 0, 0]);
      add(hand, G.box, gold, [0, -H * 0.02, 0], [H * 0.18, H * 0.03, H * 0.05]);
      break;
    }
    case "club":
    case "mace": {
      add(hand, G.cyl, kind === "club" ? mat("#6b4426") : dark, [0, -H * 0.16, H * 0.05], [H * 0.035, H * 0.34, H * 0.035], [-0.3, 0, 0]);
      add(hand, G.ball, kind === "club" ? mat("#7a5232") : gold, [0, -H * 0.34, H * 0.11], [H * 0.09, H * 0.12, H * 0.09]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(hand, G.cone4, metal, [Math.cos(a) * H * 0.09, -H * 0.34, H * 0.11 + Math.sin(a) * H * 0.09], [H * 0.025, H * 0.07, H * 0.025], [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5]);
      }
      break;
    }
    case "cleaver":
    case "axe": {
      add(hand, G.cyl, mat("#5a3a22"), [0, -H * 0.12, 0], [H * 0.025, H * 0.3, H * 0.025]);
      add(hand, G.box, metal, [0, -H * 0.26, H * 0.1], [H * 0.03, H * (kind === "axe" ? 0.28 : 0.16), H * (kind === "axe" ? 0.22 : 0.26)]);
      break;
    }
    case "dagger":
      add(hand, G.cone4, metal, [0, -H * 0.12, H * 0.04], [H * 0.03, H * 0.2, H * 0.015], [Math.PI, 0, 0]);
      break;
    case "bow":
    case "crossbow": {
      const bw = piv(hand, [0, -H * 0.02, H * 0.06]);
      if (kind === "bow") {
        add(bw, new THREE.TorusGeometry(1, 0.06, 5, 16, Math.PI), gold, [0, 0, 0], [H * 0.3, H * 0.3, H * 0.3], [0, Math.PI / 2, Math.PI / 2]);
      } else {
        add(bw, G.box, dark, [0, 0, H * 0.1], [H * 0.04, H * 0.04, H * 0.3]);
        add(bw, new THREE.TorusGeometry(1, 0.08, 5, 12, Math.PI), gold, [0, 0, H * 0.22], [H * 0.17, H * 0.12, H * 0.17], [Math.PI / 2, 0, 0]);
      }
      add(bw, G.gem, glowM(glow, 1.3), [0, 0, H * 0.18], [H * 0.02, H * 0.02, H * 0.12]);
      break;
    }
    case "staff": {
      add(hand, G.cyl, mat("#4a3226"), [0, H * 0.05, H * 0.03], [H * 0.022, H * 0.7, H * 0.022]);
      add(hand, G.gem, glowM(glow, 1.6), [0, H * 0.45, H * 0.03], [H * 0.07, H * 0.1, H * 0.07]);
      add(hand, G.ring, gold, [0, H * 0.43, H * 0.03], [H * 0.08, H * 0.08, H * 0.08]);
      break;
    }
    case "orb": {
      const orb = add(hand, G.ball, glowM(glow, 1.8), [-H * 0.08, -H * 0.02, H * 0.14], [H * 0.09, H * 0.09, H * 0.09]);
      rig.extra.push((p) => orb.scale.setScalar(H * (0.085 + Math.sin(p.t * 5) * 0.01 + p.cast * 0.03)));
      break;
    }
    case "scythe": {
      add(hand, G.cyl, dark, [0, H * 0.1, H * 0.03], [H * 0.025, H * 0.9, H * 0.025]);
      add(hand, G.box, glowM(glow, 0.9), [0, H * 0.52, H * 0.22], [H * 0.02, H * 0.08, H * 0.42], [0.35, 0, 0]);
      break;
    }
    case "mortar": {
      // a bone cannon carried on the shoulder
      const tube = piv(rig.body, [H * 0.12, H * 0.62, -H * 0.05]);
      add(tube, G.cyl, mat(PAL.bone), [0, 0, 0], [H * 0.11, H * 0.5, H * 0.11], [-1.0, 0, 0]);
      add(tube, G.ring, gold, [0, H * 0.2, H * 0.14], [H * 0.12, H * 0.12, H * 0.12], [-1.0 + Math.PI / 2, 0, 0]);
      add(tube, G.cyl, mat("#120a1c"), [0, H * 0.24, H * 0.16], [H * 0.08, H * 0.03, H * 0.08], [-1.0, 0, 0]);
      break;
    }
    case "potions": {
      for (const side of [-1, 1]) {
        const a = side < 0 ? rig.armL! : hand;
        const h = side < 0 ? piv(a, [0, -H * 0.22, H * 0.02]) : a;
        add(h, G.ball, glowM("#c77dff", 1.3), [0, -H * 0.06, H * 0.04], [H * 0.06, H * 0.08, H * 0.06]);
        add(h, G.cyl, mat(PAL.gold), [0, H * 0.02, H * 0.04], [H * 0.025, H * 0.04, H * 0.025]);
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- non-humanoid builders

function blob(H: number, color: string, eyeC: string, opts: { eyes?: number; spikes?: boolean; mouth?: "none" | "tube"; float?: number } = {}): Rig {
  const rig = newRig(H, opts.float ?? 0);
  const c = new THREE.Color(color);
  const sq = piv(rig.body, [0, 0, 0]);
  rig.squish = sq;
  const skin = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.88, emissive: c.clone().multiplyScalar(0.4), emissiveIntensity: 1 });
  add(sq, G.ball, skin, [0, H * 0.45, 0], [H * 0.56, H * 0.48, H * 0.52]);
  add(sq, G.cone, skin, [H * 0.05, H * 0.98, -H * 0.05], [H * 0.16, H * 0.25, H * 0.16], [0, 0, -0.5]);
  add(sq, G.ball, new THREE.MeshLambertMaterial({ color: c.clone().multiplyScalar(0.5), transparent: true, opacity: 0.7 }), [0, H * 0.35, 0], [H * 0.3, H * 0.26, H * 0.3]);
  const n = opts.eyes ?? 2;
  const eye = new THREE.MeshBasicMaterial({ color: eyeC });
  for (let i = 0; i < n; i++) {
    const x = n === 2 ? (i ? 1 : -1) * H * 0.18 : (i - (n - 1) / 2) * H * 0.17;
    const y = H * (0.55 + (n > 2 ? (i % 2) * 0.12 : 0));
    add(sq, G.ball, mat("#140a22"), [x, y, H * 0.45], [H * 0.11, H * 0.14, H * 0.06]);
    add(sq, G.ball, eye, [x, y + H * 0.01, H * 0.49], [H * 0.07, H * 0.09, H * 0.04]);
    add(sq, G.ball, new THREE.MeshBasicMaterial({ color: "#fff" }), [x - H * 0.03, y + H * 0.05, H * 0.51], [H * 0.025, H * 0.025, H * 0.02]);
  }
  if (opts.mouth === "tube") {
    add(sq, G.cyl, skin, [0, H * 0.38, H * 0.55], [H * 0.09, H * 0.22, H * 0.09], [Math.PI / 2, 0, 0]);
    add(sq, G.ring, mat("#2a5a3a"), [0, H * 0.38, H * 0.66], [H * 0.09, H * 0.09, H * 0.09]);
  } else {
    add(sq, G.half, mat("#140a22"), [0, H * 0.36, H * 0.48], [H * 0.08, H * 0.06, H * 0.03], [Math.PI, 0, 0]);
  }
  if (opts.spikes) {
    const sp = glowM("#d9a6ff", 0.8);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(sq, G.cone4, sp, [Math.cos(a) * H * 0.42, H * 0.72, Math.sin(a) * H * 0.38], [H * 0.06, H * 0.2, H * 0.06], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]);
    }
  }
  // bubbles drifting inside
  const bub = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45 });
  const bubbles = [0, 1, 2].map((i) => add(sq, G.low, bub, [H * 0.2 * (i - 1), H * 0.3, -H * 0.1], [H * 0.04, H * 0.04, H * 0.04]));
  rig.extra.push((p) => bubbles.forEach((b, i) => (b.position.y = H * (0.2 + (((p.t * 0.3 + i * 0.33) % 1) * 0.55)))));
  return rig;
}

function bug(H: number, body: string, trim: string, eyeC: string, opts: { legs?: number; crown?: boolean; abdomen?: number } = {}): Rig {
  const rig = newRig(H);
  const bm = mat(body);
  const tm = mat(trim, { emissive: new THREE.Color(trim), emissiveIntensity: 0.2 });
  const ab = opts.abdomen ?? 1;
  add(rig.body, G.ball, bm, [0, H * 0.45, -H * 0.42 * ab], [H * 0.42 * ab, H * 0.36 * ab, H * 0.5 * ab]);
  for (let i = 0; i < 3; i++) add(rig.body, G.ring, tm, [0, H * 0.45, -H * (0.2 + i * 0.22) * ab], [H * 0.4 * ab, H * 0.34 * ab, H * 0.12], [0, 0, 0]);
  add(rig.body, G.ball, bm, [0, H * 0.42, H * 0.05], [H * 0.26, H * 0.22, H * 0.26]);
  const head = piv(rig.body, [0, H * 0.5, H * 0.32]);
  rig.head = head;
  add(head, G.ball, bm, [0, 0, 0], [H * 0.26, H * 0.24, H * 0.24]);
  const eye = new THREE.MeshBasicMaterial({ color: eyeC });
  for (const side of [-1, 1]) {
    add(head, G.ball, eye, [side * H * 0.13, H * 0.05, H * 0.17], [H * 0.08, H * 0.09, H * 0.06]);
    add(head, G.cone, tm, [side * H * 0.09, -H * 0.12, H * 0.22], [H * 0.035, H * 0.16, H * 0.035], [1.9, 0, side * 0.3]);
    add(head, G.cyl, tm, [side * H * 0.1, H * 0.3, H * 0.05], [H * 0.01, H * 0.3, H * 0.01], [-0.4, 0, side * 0.3]);
  }
  if (opts.crown) {
    add(head, G.cyl, tm, [0, H * 0.24, 0], [H * 0.16, H * 0.06, H * 0.16]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(head, G.cone4, tm, [Math.sin(a) * H * 0.15, H * 0.32, Math.cos(a) * H * 0.15], [H * 0.035, H * 0.1, H * 0.035]);
    }
  }
  const n = opts.legs ?? 6;
  rig.legs6 = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    const leg = piv(rig.body, [side * H * 0.2, H * 0.4, H * (0.1 - row * 0.16)]);
    add(leg, G.cyl, tm, [side * H * 0.2, H * 0.06, 0], [H * 0.025, H * 0.42, H * 0.025], [0, 0, side * 1.1]);
    add(leg, G.cyl, bm, [side * H * 0.4, -H * 0.18, 0], [H * 0.022, H * 0.4, H * 0.022], [0, 0, -side * 0.35]);
    rig.legs6.push(leg);
  }
  return rig;
}

function flier(H: number, body: string, eyeC: string, kind: "gnat" | "harrier", float: number): Rig {
  if (kind === "gnat") {
    const rig = chibi({ H, skin: body, cloth: "#2a1e3a", eye: eyeC, ears: "none", wings: "bug", wingColor: "#9a8cff", float, bulk: 0.8, headScale: 1.05 });
    // gold-striped wasp abdomen instead of legs
    const tm = mat(PAL.gold);
    const abd = piv(rig.body, [0, H * 0.3, -H * 0.1]);
    add(abd, G.ball, mat(body), [0, -H * 0.05, -H * 0.12], [H * 0.12, H * 0.16, H * 0.12], [0.6, 0, 0]);
    add(abd, G.ring, tm, [0, -H * 0.05, -H * 0.12], [H * 0.12, H * 0.12, H * 0.1], [0.6 + Math.PI / 2, 0, 0]);
    add(abd, G.cone4, tm, [0, -H * 0.18, -H * 0.2], [H * 0.03, H * 0.08, H * 0.03], [2.6, 0, 0]);
    rig.legL && (rig.legL.visible = false);
    rig.legR && (rig.legR.visible = false);
    add(rig.head!, G.cyl, tm, [H * 0.08, H * 0.3, 0], [H * 0.01, H * 0.25, H * 0.01], [0, 0, -0.4]);
    add(rig.head!, G.cyl, tm, [-H * 0.08, H * 0.3, 0], [H * 0.01, H * 0.25, H * 0.01], [0, 0, 0.4]);
    return rig;
  }
  // Ember Harrier: a fiery raptor
  const rig = newRig(H, float);
  const bm = mat(body);
  const fl = glowM("#ffd27a", 1.5);
  add(rig.body, G.ball, bm, [0, H * 0.5, 0], [H * 0.28, H * 0.26, H * 0.38]);
  add(rig.body, G.ball, mat("#ffcf9a"), [0, H * 0.44, H * 0.12], [H * 0.18, H * 0.18, H * 0.22]);
  const head = piv(rig.body, [0, H * 0.78, H * 0.22]);
  rig.head = head;
  add(head, G.ball, bm, [0, 0, 0], [H * 0.22, H * 0.21, H * 0.22]);
  add(head, G.cone4, mat(PAL.gold), [0, -H * 0.04, H * 0.26], [H * 0.07, H * 0.16, H * 0.07], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) add(head, G.ball, new THREE.MeshBasicMaterial({ color: eyeC }), [side * H * 0.11, H * 0.05, H * 0.16], [H * 0.06, H * 0.07, H * 0.04]);
  const crest: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) crest.push(add(head, G.cone, fl, [0, H * 0.2, -H * 0.06 * i], [H * 0.06, H * 0.22, H * 0.06], [-0.5 - i * 0.3, 0, 0]));
  for (const side of [-1, 1]) {
    const w = piv(rig.body, [side * H * 0.22, H * 0.58, 0]);
    add(w, G.cone4, mat(body, { side: THREE.DoubleSide }), [side * H * 0.32, 0, 0], [H * 0.26, H * 0.48, H * 0.015], [0, 0, side * 1.45]);
    add(w, G.cone4, fl, [side * H * 0.55, 0, -H * 0.05], [H * 0.08, H * 0.2, H * 0.015], [0, 0, side * 1.45]);
    rig.wings.push(w);
  }
  rig.flap = 9;
  const tail: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) tail.push(add(rig.body, G.cone, fl, [(i - 1) * H * 0.08, H * 0.45, -H * 0.45], [H * 0.06, H * 0.35, H * 0.06], [-1.9, 0, (i - 1) * 0.3]));
  rig.extra.push((p) => [...crest, ...tail].forEach((f, i) => (f.scale.y = H * (0.25 + Math.sin(p.t * 14 + i) * 0.07))));
  return rig;
}

function wisp(H: number, color: string, float: number): Rig {
  const rig = newRig(H, float);
  const c = new THREE.Color(color);
  const flame = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.85, emissive: c, emissiveIntensity: 1.2 });
  const core = new THREE.MeshBasicMaterial({ color: "#eafcff" });
  add(rig.body, G.ball, flame, [0, H * 0.4, 0], [H * 0.36, H * 0.36, H * 0.34]);
  add(rig.body, G.ball, core, [0, H * 0.4, H * 0.05], [H * 0.24, H * 0.24, H * 0.24]);
  const tips: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) tips.push(add(rig.body, G.cone, flame, [(i - 1.5) * H * 0.12, H * 0.78, -H * 0.05], [H * 0.12, H * 0.45, H * 0.12], [0, 0, (i - 1.5) * 0.3]));
  const tail = add(rig.body, G.cone, flame, [0, H * 0.08, -H * 0.15], [H * 0.16, H * 0.4, H * 0.16], [Math.PI + 0.5, 0, 0]);
  for (const side of [-1, 1]) {
    add(rig.body, G.ball, new THREE.MeshBasicMaterial({ color: "#1a3a6a" }), [side * H * 0.11, H * 0.42, H * 0.3], [H * 0.07, H * 0.09, H * 0.04]);
    add(rig.body, G.ball, new THREE.MeshBasicMaterial({ color: "#fff" }), [side * H * 0.09, H * 0.45, H * 0.33], [H * 0.025, H * 0.025, H * 0.02]);
  }
  rig.extra.push((p) => {
    tips.forEach((f, i) => (f.scale.y = H * (0.4 + Math.sin(p.t * 9 + i * 1.6) * 0.12)));
    tail.rotation.z = Math.sin(p.t * 4) * 0.4;
  });
  return rig;
}

function serpent(H: number, body: string, belly: string, horn: string, eyeC: string, wingC?: string): Rig {
  const rig = newRig(H);
  const bm = mat(body);
  const be = mat(belly);
  const segs: THREE.Group[] = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const g = piv(rig.body, [0, 0, 0]);
    const r = H * (0.2 - k * 0.11);
    add(g, G.ball, bm, [0, 0, 0], [r, r, r]);
    add(g, G.ball, be, [0, 0, r * 0.55], [r * 0.75, r * 0.85, r * 0.5]);
    if (i % 2 === 0) add(g, G.cone4, mat(horn), [0, r * 0.9, -r * 0.2], [r * 0.25, r * 0.5, r * 0.25], [-0.4, 0, 0]);
    segs.push(g);
  }
  const head = piv(rig.body, [0, H * 0.75, H * 0.1]);
  rig.head = head;
  const hs = H * 0.2;
  add(head, G.ball, bm, [0, 0, 0], [hs, hs * 0.9, hs]);
  add(head, G.ball, bm, [0, -hs * 0.3, hs * 0.8], [hs * 0.55, hs * 0.4, hs * 0.65]);
  for (let i = -2; i <= 2; i++) add(head, G.cone4, mat(PAL.bone), [i * hs * 0.12, -hs * 0.6, hs * 1.2], [hs * 0.05, hs * 0.14, hs * 0.05], [Math.PI, 0, 0]);
  for (const side of [-1, 1]) {
    add(head, G.ball, mat("#120a1c"), [side * hs * 0.4, hs * 0.15, hs * 0.75], [hs * 0.2, hs * 0.24, hs * 0.1]);
    add(head, G.ball, new THREE.MeshBasicMaterial({ color: eyeC }), [side * hs * 0.4, hs * 0.17, hs * 0.82], [hs * 0.13, hs * 0.16, hs * 0.06]);
    add(head, G.cone, mat(horn), [side * hs * 0.5, hs * 0.85, -hs * 0.3], [hs * 0.14, hs * 0.75, hs * 0.14], [-0.6, 0, -side * 0.35]);
    add(head, G.cone4, mat(body, { side: THREE.DoubleSide }), [side * hs * 0.95, hs * 0.2, -hs * 0.2], [hs * 0.3, hs * 0.5, hs * 0.03], [0, 0, -side * 1.2]);
  }
  if (wingC) {
    for (const side of [-1, 1]) {
      const w = piv(rig.body, [side * H * 0.12, H * 0.55, -H * 0.05]);
      add(w, G.cone4, mat(wingC, { side: THREE.DoubleSide }), [side * H * 0.3, H * 0.08, 0], [H * 0.28, H * 0.4, H * 0.01], [0, 0, side * 1.3]);
      rig.wings.push(w);
    }
    rig.flap = 5;
  }
  rig.extra.push((p) => {
    // a coil that spirals up from the ground to the neck and sways
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1);
      const a = k * Math.PI * 2.2 + p.t * (0.6 + p.move * 1.5);
      const rr = H * 0.24 * (1 - k * 0.55);
      segs[i].position.set(Math.sin(a) * rr, H * (0.13 + k * 0.5), Math.cos(a) * rr * 0.8 - H * 0.08);
    }
    head.position.set(Math.sin(p.t * 1.1) * H * 0.06, H * 0.72 + Math.sin(p.t * 1.7) * H * 0.03 - p.windup * H * 0.08 + p.strike * H * 0.05, H * 0.12 + p.strike * H * 0.25);
  });
  return rig;
}

function crystal(H: number, color: string, eyeC: string, float: number): Rig {
  const rig = newRig(H, float);
  const cm = new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: new THREE.Color(color), emissiveIntensity: 0.55, transparent: true, opacity: 0.92 });
  add(rig.body, G.gem, cm, [0, H * 0.5, 0], [H * 0.3, H * 0.42, H * 0.3]);
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    shards.push(add(rig.body, G.gem, cm, [Math.cos(a) * H * 0.3, H * 0.45 + (i % 2) * H * 0.15, Math.sin(a) * H * 0.3], [H * 0.06, H * 0.14, H * 0.06], [0.4, a, 0.3]));
  }
  for (const side of [-1, 1]) {
    add(rig.body, G.ball, mat("#2a1450"), [side * H * 0.09, H * 0.56, H * 0.22], [H * 0.06, H * 0.08, H * 0.03]);
    add(rig.body, G.ball, new THREE.MeshBasicMaterial({ color: eyeC }), [side * H * 0.09, H * 0.57, H * 0.24], [H * 0.035, H * 0.05, H * 0.02]);
  }
  const halo = add(rig.body, G.ring, glowM(PAL.gold, 1.3), [0, H * 1.02, 0], [H * 0.2, H * 0.2, H * 0.2], [Math.PI / 2, 0, 0]);
  rig.extra.push((p) => {
    shards.forEach((s, i) => {
      const a = (i / 6) * Math.PI * 2 + p.t * 0.8;
      s.position.set(Math.cos(a) * H * 0.34, H * 0.45 + Math.sin(p.t * 2 + i) * H * 0.06, Math.sin(a) * H * 0.34);
    });
    halo.rotation.z = p.t;
  });
  return rig;
}

// ---------------------------------------------------------------- catalogue

const heightOf = (radiusPx: number) => radiusPx * 3.1 * S * 0.82;

/** builds the 3D model for a monster id from the original game */
export function makeMonster(id: string, eliteScale = 1): MonsterModel {
  const def = ENEMIES[id] ?? ENEMIES.slime;
  // mega bosses are trimmed a little so they still fit in the first-person view
  const megaTrim = def.mega ? 0.72 : 1;
  const H = heightOf(def.radius) * eliteScale * megaTrim;
  const R = def.radius * S * eliteScale * megaTrim * 1.05;
  const big = H > 2.4;
  const P = PAL;
  let rig: Rig;
  switch (id) {
    // ---- minions -------------------------------------------------
    case "slime":
      rig = blob(H, "#9a5cff", "#f3d9ff");
      break;
    case "rat":
      rig = chibi({ H, skin: "#4a3566", cloth: "#2e2142", eye: "#ff7ad9", head: "snout", ears: "rat", horns: "small", hornColor: "#c87ad8", wings: "bat", wingColor: "#6a2a6e", tail: "rat", tailColor: "#c87ad8", weapon: "dagger", bulk: 0.9 });
      break;
    case "mite":
      rig = bug(H, "#3e5a2a", "#b6ff7a", "#e6ff9a");
      break;
    case "gnat":
      rig = flier(H, "#5a4a9a", "#e6b8ff", "gnat", 0.9);
      break;
    case "spitter":
      rig = blob(H, "#4fb07e", "#fff3a0", { mouth: "tube" });
      break;
    case "archer":
      rig = chibi({ H, skin: P.bone, cloth: "#1e3a3e", trim: "#5fe0d0", eye: "#7ff6ff", head: "hood", weapon: "bow", weaponColor: "#5fe0d0", cape: "#2a2246", bulk: 0.85 });
      break;
    case "ghoul":
      rig = chibi({ H, skin: "#3a2a4e", cloth: "#2a1e3a", eye: "#9dff6a", ears: "bat", head: "beast", weapon: "cleaver", bulk: 1.05 });
      add(rig.head!, G.gem, mat(P.gold), [0, H * 0.13, H * 0.16], [H * 0.05, H * 0.06, H * 0.02]);
      break;
    case "bomber": {
      rig = chibi({ H, skin: "#6a3a2a", cloth: "#3a2420", eye: "#ffd27a", bulk: 1.35, horns: "small", hornColor: "#ffb24b", headScale: 0.85 });
      const bomb = piv(rig.body, [0, H * 0.55, -H * 0.25]);
      add(bomb, G.ball, mat("#2a2030"), [0, 0, 0], [H * 0.22, H * 0.22, H * 0.22]);
      add(bomb, G.cyl, mat(P.gold), [0, H * 0.21, 0], [H * 0.05, H * 0.05, H * 0.05]);
      const spark = add(bomb, G.ball, glowM("#ffb24b", 2), [0, H * 0.28, 0], [H * 0.05, H * 0.05, H * 0.05]);
      rig.extra.push((p) => spark.scale.setScalar(H * (0.04 + Math.random() * 0.03 + p.windup * 0.05)));
      break;
    }
    case "wisp":
      rig = wisp(H, "#5ac8ff", 0.7);
      break;
    case "sniper":
      rig = chibi({ H, skin: "#2a1e3a", cloth: "#3a2458", eye: "#c77dff", head: "hood", weapon: "bow", cape: "#2a1a40", bulk: 0.85 });
      break;
    case "harrier":
      rig = flier(H, "#c8522a", "#ffe27a", "harrier", 1.7);
      break;
    case "stalker":
      rig = chibi({ H, skin: "#1a1028", cloth: "#2e1a4a", eye: "#d29cff", head: "hood", robe: true, float: 0.25, weapon: "dagger", cape: "#1e1030" });
      break;
    case "brute":
      rig = chibi({ H, skin: "#4a5a9a", cloth: "#2a2238", eye: "#ffd27a", bulk: 1.35, pads: true, weapon: "club", head: "beast", ears: "pointed" });
      break;
    case "hexer":
      rig = chibi({ H, skin: "#f2d2c0", cloth: "#5a2a9a", eye: "#6a3a2a", witchHat: true, robe: true, weapon: "orb", hair: "#8a6a5a" });
      break;
    case "warlock":
      rig = chibi({ H, skin: "#2a3a3e", cloth: "#1e4a4a", trim: "#7ee0d0", eye: "#7ee0d0", head: "hood", robe: true, weapon: "staff", cape: "#163636" });
      break;
    case "mortar":
      rig = chibi({ H, skin: P.bone, cloth: "#4a3a2a", eye: "#ff8a3d", head: "skull", weapon: "mortar", bulk: 1.1 });
      break;
    case "knight":
      rig = chibi({ H, skin: "#2a2238", cloth: "#2a2238", eye: "#c77dff", head: "helm", pads: true, weapon: "sword", cape: "#3a1e5a" });
      break;
    case "frostshade":
      rig = chibi({ H, skin: "#bfeaff", cloth: "#3a6a9a", trim: "#bfeaff", eye: "#eafcff", head: "hood", robe: true, float: 0.3, crystals: "#9fe6ff", weapon: "dagger", weaponColor: "#bfeaff" });
      break;
    case "voidling":
      rig = blob(H, "#6a2ab0", "#ffd9ff", { eyes: 3, spikes: true });
      break;
    case "golem":
      rig = chibi({ H, skin: "#3a2f52", cloth: "#2e2544", eye: "#d29cff", bulk: 1.45, pads: true, crystals: "#b06bff", headScale: 0.75 });
      break;
    case "bulwark":
      rig = chibi({ H, skin: "#5a6a86", cloth: "#3a4660", trim: "#c8d4e8", eye: "#9fd8ff", head: "helm", bulk: 1.4, pads: true, shield: "#3a4660", weapon: "mace", weaponColor: "#c8d4e8", headScale: 0.85 });
      break;

    // ---- boss archetypes (also summoned by mega bosses) ------------
    case "warden":
      rig = chibi({ H, skin: "#2a2238", cloth: "#1e1a2e", eye: "#ff6b6b", head: "helm", pads: true, weapon: "greatsword", cape: "#3a1a2a", horns: "small" });
      break;
    case "revenant":
      rig = chibi({ H, skin: "#2a1e3a", cloth: "#2e1a4a", eye: "#ff7ad9", head: "helm", pads: true, weapon: "greatsword", weaponColor: "#c77dff", cape: "#4a1e5a", crown: true, flames: "#b06bff", robe: true, float: 0.2 });
      break;
    case "colossus":
      rig = chibi({ H, skin: "#33294a", cloth: "#2a2240", eye: "#ffa24b", bulk: 1.5, pads: true, crystals: "#b06bff", crown: true, headScale: 0.75 });
      break;

    // ---- survival / level bosses -----------------------------------
    case "mosswarden":
      rig = chibi({ H, skin: "#3a2f4e", cloth: "#2e2440", eye: "#c77dff", ears: "pointed", moss: "#4a8a3a", bulk: 1.2 });
      break;
    case "verminking":
      rig = chibi({ H, skin: "#5a5866", cloth: "#4a2a7a", eye: "#2a1020", head: "snout", ears: "rat", crown: true, cape: "#5a2a9a", belly: "#f2ece4", tail: "rat", tailColor: "#d8a0b0", bulk: 1.15 });
      break;
    case "bonechoir":
      rig = chibi({ H, skin: "#f2d8d0", cloth: "#5a3a9a", eye: "#3a1a4a", head: "hood", robe: true, hair: "#2a1a3a", weapon: "orb", mask: "#f2d8d0", float: 0.2 });
      break;
    case "marshfang":
      rig = chibi({ H, skin: "#5a7a8a", cloth: "#4a6a7a", eye: "#ffb23a", head: "beast", belly: "#f2e4b0", tail: "croc", bulk: 1.4, spikes: "#3a5a6a" });
      break;
    case "ashenhierarch":
      rig = chibi({ H, skin: "#2a1e2a", cloth: "#3a2a4a", eye: "#ffb23a", head: "hood", robe: true, mask: P.gold, weapon: "staff", weaponColor: "#ff8a3d" });
      break;
    case "vaultbreaker":
      rig = chibi({ H, skin: "#3a4a7a", cloth: "#2a3a6a", eye: "#8fd0ff", head: "helm", pads: true, shield: "#3a4a7a", weapon: "mace", bulk: 1.35, horns: "curl", hornColor: "#c8b08a" });
      break;
    case "thornqueen":
      rig = chibi({ H, skin: "#f2dce8", cloth: "#ece4f4", eye: "#6a3a9a", robe: true, hair: "#c8a0e8", crown: true, ears: "pointed" });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(rig.head!, G.ball, mat(i % 2 ? "#e0407a" : "#c03a8a"), [Math.sin(a) * H * 0.15, H * 0.2, Math.cos(a) * H * 0.15 - H * 0.02], [H * 0.04, H * 0.04, H * 0.04]);
      }
      break;
    case "ossuary":
      rig = chibi({ H, skin: P.bone, cloth: "#3a2a5a", eye: "#c77dff", head: "skull", horns: "big", hornColor: "#5a3a8a", pads: true, weapon: "potions", cape: "#2a1a40" });
      break;
    case "emberchampion":
      rig = chibi({ H, skin: "#f2d0b8", cloth: "#5a2a4a", eye: "#c03a4a", flames: "#ff7043", pads: true, weapon: "greatsword", weaponColor: "#ffd27a", cape: "#a03a2a", horns: "small", hornColor: "#3a2a4a" });
      break;
    case "rimetyrant":
      rig = chibi({ H, skin: "#3a5aa0", cloth: "#2a4a8a", eye: "#bfeaff", head: "helm", horns: "curl", hornColor: P.gold, crystals: "#8fe6ff", tail: "dragon", tailColor: "#2a4a8a", pads: true, bulk: 1.2 });
      break;
    case "prismarchon":
      rig = crystal(H, "#b48cff", "#ffffff", 0.4);
      break;
    case "cinderfiend": {
      rig = chibi({ H, skin: "#3a2a4a", cloth: "#2a1e3a", eye: "#ff3a3a", horns: "big", hornColor: P.gold, bulk: 1.3, ears: "pointed" });
      const lava = add(rig.body, G.ball, glowM("#ff8a2a", 1.5), [0, H * 0.3, H * 0.1], [H * 0.3, H * 0.28, H * 0.28]);
      rig.extra.push((p) => lava.scale.setScalar(H * (0.28 + Math.sin(p.t * 4) * 0.015)));
      break;
    }
    case "wastetitan":
      rig = chibi({ H, skin: "#4a3a6a", cloth: "#3a2a5a", eye: "#2a1a4a", mask: P.gold, bulk: 1.55, pads: true, crystals: "#8a3ad0", headScale: 0.9 });
      break;
    case "voidherald":
      rig = chibi({ H, skin: "#f2d8c0", cloth: "#2a2a5a", eye: "#2a1a3a", head: "hood", robe: true, mask: P.gold, wings: "bat", wingColor: "#2a2a5a", float: 0.35 });
      break;
    case "rimewyrm":
      rig = serpent(H, "#5a4ab0", "#c8c0f0", P.gold, "#ffd27a");
      break;
    case "spinesovereign":
      rig = chibi({ H, skin: "#2a2a5a", cloth: "#22224a", eye: "#ff7ad9", head: "helm", horns: "big", crown: true, wings: "bat", wingColor: "#3a2a6a", pads: true, crystals: "#8fb0ff", bulk: 1.2 });
      break;

    // ---- mega bosses ---------------------------------------------------
    case "behemoth":
      rig = chibi({ H, skin: "#3a2a5a", cloth: "#2e2248", eye: "#ffd27a", head: "beast", horns: "big", bulk: 1.6, pads: true, crystals: "#b06bff", headScale: 0.9 });
      break;
    case "overlord":
      rig = chibi({ H, skin: "#f2dcd0", cloth: "#2a1a3a", eye: "#c77dff", crown: true, hair: "#140a1c", robe: true, weapon: "staff", cape: "#3a1a5a", pads: true });
      break;
    case "leviathan":
      rig = serpent(H, "#6a2ab0", "#d8d0c0", "#ffa24b", "#ffd27a", "#8a3ad0");
      break;
    case "glacierking":
      rig = chibi({ H, skin: "#8fc8f0", cloth: "#3a6aa0", trim: "#eafcff", eye: "#eafcff", crown: true, bulk: 1.55, crystals: "#bfeaff", pads: true, weapon: "mace", weaponColor: "#bfeaff", head: "beast" });
      break;
    case "dreadreaper":
      rig = chibi({ H, skin: "#1a1028", cloth: "#22143a", eye: "#b06bff", head: "hood", robe: true, float: 0.4, weapon: "scythe", cape: "#2a1440", horns: "big", hornColor: "#3a2a5a" });
      break;
    case "magmaexecutioner":
      rig = chibi({ H, skin: "#3a1e1e", cloth: "#2a1414", trim: "#ff8a3d", eye: "#ffb23a", head: "helm", weapon: "axe", weaponColor: "#ff8a3d", pads: true, bulk: 1.4, flames: "#ff5c2e" });
      break;
    case "broodqueen":
      rig = bug(H * 0.75, "#3a4a22", "#9ce03f", "#e6ff9a", { legs: 8, crown: true, abdomen: 1.2 });
      break;
    default:
      rig = chibi({ H, skin: "#3a2f4e", cloth: "#2e2440", eye: def.color, bulk: 1.1 });
  }
  return finish(rig, R, big);
}
