// 3D attack effects: real projectiles per weapon (arrows, bolts, tumbling axes and
// knives, magic orbs, crystal lances, storm sparks, fireballs) with glowing comet
// trails, plus impact sparks, crit flashes, explosions, sword arcs and lightning.
// World units are engine pixels; x -> X, y -> Z, height -> Y.
import * as THREE from "three";

/** height projectiles fly at, about the hero's hands */
export const SHOT_H = 26;

const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** comet tail: bright at the head (u = 1), fading to nothing behind, soft across */
const TAIL_TEX = canvasTex(128, 32, (g) => {
  const img = g.createImageData(128, 32);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 128; x++) {
      const along = Math.pow(x / 127, 1.6);
      const across = Math.max(0, 1 - Math.abs(y - 15.5) / 15.5);
      const a = along * Math.pow(across, 1.5);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
});

/** sword arc: u runs along the swing (bright leading edge), v across the blade (bright rim) */
const ARC_TEX = canvasTex(128, 32, (g) => {
  const img = g.createImageData(128, 32);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 128; x++) {
      const along = Math.pow(x / 127, 2.2);
      const rim = Math.pow(y / 31, 2.5);
      const a = along * (0.25 + rim * 0.75);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
});

// ---------------------------------------------------------------- shared geometry
const G = {
  ball: new THREE.SphereGeometry(1, 28, 20),
  lowBall: new THREE.SphereGeometry(1, 10, 8),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2), // along X
  cone: new THREE.ConeGeometry(1, 1, 8).rotateZ(-Math.PI / 2), // tip at +X
  plane: new THREE.PlaneGeometry(1, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  octa: new THREE.OctahedronGeometry(1, 0),
  halfDisc: new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI),
  ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2),
};
/** a tail plane spanning x in [-1, 0] (behind the projectile) */
const TAIL_GEO = new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0);

const lam = (c: THREE.ColorRepresentation, emissive?: THREE.ColorRepresentation, ei = 0.5) =>
  new THREE.MeshLambertMaterial({ color: c, emissive: emissive ?? 0x000000, emissiveIntensity: emissive ? ei : 0 });
const basic = (c: THREE.ColorRepresentation, opacity = 1) => new THREE.MeshBasicMaterial({ color: c, opacity, ...ADD });

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], scale: [number, number, number], rot?: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  return m;
}

// ---------------------------------------------------------------- particles
const MAX_P = 900;
const P_VERT = /* glsl */ `
attribute float size;
attribute vec4 col;
varying vec4 vC;
uniform float scale;
void main() {
  vC = col;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * scale / max(1.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const P_FRAG = /* glsl */ `
varying vec4 vC;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  float core = smoothstep(0.45, 0.0, r);
  gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), core * 0.6) * a, a * vC.a);
}`;

class Sparks {
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(MAX_P * 3);
  col = new Float32Array(MAX_P * 4);
  size = new Float32Array(MAX_P);
  vel = new Float32Array(MAX_P * 3);
  life = new Float32Array(MAX_P);
  max = new Float32Array(MAX_P);
  base = new Float32Array(MAX_P);
  grav = new Float32Array(MAX_P);
  rgb = new Float32Array(MAX_P * 3);
  n = 0;
  mat: THREE.ShaderMaterial;
  points: THREE.Points;
  constructor() {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("col", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("size", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT,
      fragmentShader: P_FRAG,
      uniforms: { scale: { value: 400 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }
  emit(x: number, y: number, h: number, vx: number, vy: number, vh: number, color: THREE.Color, size: number, life: number, grav = 0) {
    let i = this.n;
    if (i >= MAX_P) {
      // full: overwrite the oldest-looking slot
      i = Math.floor(Math.random() * MAX_P);
    } else this.n++;
    this.pos.set([x, h, y], i * 3);
    this.vel.set([vx, vh, vy], i * 3);
    this.rgb.set([color.r, color.g, color.b], i * 3);
    this.life[i] = this.max[i] = life;
    this.base[i] = size;
    this.grav[i] = grav;
  }
  update(dt: number) {
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] - dt;
      if (l <= 0) continue;
      // compact live particles to the front
      if (w !== i) {
        this.pos.copyWithin(w * 3, i * 3, i * 3 + 3);
        this.vel.copyWithin(w * 3, i * 3, i * 3 + 3);
        this.rgb.copyWithin(w * 3, i * 3, i * 3 + 3);
        this.max[w] = this.max[i];
        this.base[w] = this.base[i];
        this.grav[w] = this.grav[i];
      }
      this.life[w] = l;
      const k = w * 3;
      this.vel[k + 1] -= this.grav[w] * dt;
      const drag = Math.exp(-dt * 2.2);
      this.vel[k] *= drag;
      this.vel[k + 2] *= drag;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] = Math.max(1, this.pos[k + 1] + this.vel[k + 1] * dt);
      this.pos[k + 2] += this.vel[k + 2] * dt;
      const f = l / this.max[w];
      this.col[w * 4] = this.rgb[k];
      this.col[w * 4 + 1] = this.rgb[k + 1];
      this.col[w * 4 + 2] = this.rgb[k + 2];
      this.col[w * 4 + 3] = Math.min(1, f * 1.6);
      this.size[w] = this.base[w] * (0.4 + 0.6 * f);
      w++;
    }
    this.n = w;
    this.geo.setDrawRange(0, w);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.col as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.size as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------- projectiles
type Kind = "bow" | "crossbow" | "axes" | "knives" | "staff" | "prism" | "storm" | "pyre" | "wind";

interface Shot {
  root: THREE.Group;
  body: THREE.Group;
  tail: THREE.Group;
  tailMat: THREE.MeshBasicMaterial;
  kind: Kind;
  spin: number;
  seen: boolean;
  bolts?: THREE.Mesh[];
  flick?: THREE.Mesh;
  last: { x: number; y: number } | null;
  dispose(): void;
}

const tmpC = new THREE.Color();

function buildShot(kind: Kind, color: string, radius: number): Shot {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const tail = new THREE.Group();
  root.add(tail, body);
  const c = new THREE.Color(color);
  const mats: THREE.Material[] = [];
  const own = <T extends THREE.Material>(m: T) => (mats.push(m), m);
  const tailMat = own(new THREE.MeshBasicMaterial({ map: TAIL_TEX, color: c, side: THREE.DoubleSide, opacity: 0.85, ...ADD }));
  for (const rx of [0, Math.PI / 2]) {
    const p = new THREE.Mesh(TAIL_GEO, tailMat);
    p.rotation.x = rx;
    tail.add(p);
  }
  let bolts: THREE.Mesh[] | undefined;
  let flick: THREE.Mesh | undefined;
  const glow = (r: number, o = 0.45) => {
    const m = mesh(G.lowBall, own(basic(c, o)), [0, 0, 0], [r, r, r]);
    body.add(m);
    return m;
  };
  switch (kind) {
    case "bow":
    case "crossbow": {
      const heavy = kind === "crossbow";
      const L = heavy ? 24 : 32;
      const wood = own(lam(heavy ? "#5a4a3a" : "#8a5a32"));
      const steel = own(lam("#dfe4f0", c, 0.55));
      const feather = own(new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, side: THREE.DoubleSide }));
      body.add(mesh(G.cyl, wood, [0, 0, 0], [L, heavy ? 1.5 : 1, heavy ? 1.5 : 1]));
      body.add(mesh(G.cone, steel, [L / 2 + 3, 0, 0], [7, heavy ? 3.6 : 2.8, heavy ? 3.6 : 2.8]));
      for (const rx of [0, Math.PI / 2])
        body.add(mesh(G.plane, feather, [-L / 2 + 4, 0, 0], [9, heavy ? 4 : 5, 1], [rx, 0, 0]));
      glow(4, 0.35).position.x = L / 2 + 3;
      break;
    }
    case "axes": {
      const wood = own(lam("#6b4423"));
      const steel = own(lam("#c9d2e3", c, 0.4));
      const spinner = new THREE.Group();
      spinner.add(mesh(G.cyl, wood, [0, 0, 0], [24, 1.6, 1.6]));
      // a crescent blade at one end, lying flat so the spin reads from above
      spinner.add(mesh(G.halfDisc, steel, [10, 0, 0], [9, 1.4, 9], [0, Math.PI / 2, 0]));
      spinner.add(mesh(G.halfDisc, own(basic(c, 0.5)), [10, 0, 0], [10.5, 0.5, 10.5], [0, Math.PI / 2, 0]));
      body.add(spinner);
      break;
    }
    case "knives": {
      const steel = own(lam("#e6ebf5", c, 0.45));
      const grip = own(lam("#2b2233"));
      const spinner = new THREE.Group();
      spinner.add(mesh(G.cone, steel, [4, 0, 0], [16, 2.6, 2.6]).translateX(0));
      spinner.children[0].scale.z = 0.9;
      spinner.children[0].scale.y = 0.6;
      spinner.add(mesh(G.box, grip, [-7, 0, 0], [7, 2, 2.4]));
      spinner.add(mesh(G.box, own(lam("#d4a64a")), [-3.5, 0, 0], [1.5, 1.4, 6]));
      body.add(spinner);
      break;
    }
    case "staff": {
      const r = Math.max(7, radius);
      body.add(mesh(G.ball, own(new THREE.MeshBasicMaterial({ color: tmpC.copy(c).lerp(new THREE.Color("#ffffff"), 0.55) })), [0, 0, 0], [r * 0.7, r * 0.7, r * 0.7]));
      glow(r * 1.3, 0.55);
      glow(r * 2.1, 0.22);
      // motes circling the orb
      for (let i = 0; i < 3; i++) {
        const m = mesh(G.lowBall, own(basic("#ffffff", 0.9)), [0, 0, 0], [1.6, 1.6, 1.6]);
        m.userData.orbit = i;
        body.add(m);
      }
      break;
    }
    case "prism": {
      body.add(mesh(G.octa, own(new THREE.MeshLambertMaterial({ color: tmpC.copy(c).lerp(new THREE.Color("#ffffff"), 0.5), emissive: c, emissiveIntensity: 0.8 })), [0, 0, 0], [18, 3.6, 3.6]));
      body.add(mesh(G.octa, own(basic(c, 0.4)), [0, 0, 0], [24, 6.5, 6.5]));
      break;
    }
    case "storm": {
      body.add(mesh(G.ball, own(new THREE.MeshBasicMaterial({ color: "#ffffff" })), [0, 0, 0], [4, 4, 4]));
      glow(8, 0.55);
      glow(14, 0.18);
      bolts = [];
      const boltMat = own(basic(tmpC.copy(c).lerp(new THREE.Color("#ffffff"), 0.4), 0.95));
      for (let i = 0; i < 5; i++) {
        const b = mesh(G.box, boltMat, [0, 0, 0], [12, 1.1, 1.1]);
        body.add(b);
        bolts.push(b);
      }
      break;
    }
    case "pyre": {
      const r = Math.max(8, radius);
      body.add(mesh(G.ball, own(new THREE.MeshBasicMaterial({ color: "#fff1b0" })), [0, 0, 0], [r * 0.6, r * 0.6, r * 0.6]));
      flick = glow(r * 1.1, 0.7);
      (flick.material as THREE.MeshBasicMaterial).color.set("#ff9a2e");
      glow(r * 1.9, 0.25);
      break;
    }
    case "wind": {
      // the sword's flying wind blade: a thin glowing crescent
      body.add(mesh(G.halfDisc, own(basic(c, 0.6)), [0, 0, 0], [14, 0.6, 22], [0, -Math.PI / 2, 0]));
      body.add(mesh(G.halfDisc, own(basic("#ffffff", 0.5)), [2, 0, 0], [10, 0.4, 18], [0, -Math.PI / 2, 0]));
      break;
    }
  }
  // thrown and shot weapons read better a little larger than life next to the chibi heroes
  if (kind === "bow" || kind === "crossbow" || kind === "axes" || kind === "knives" || kind === "prism") body.scale.setScalar(1.4);
  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = kind === "bow" || kind === "crossbow" || kind === "axes" || kind === "knives";
      (o as THREE.Mesh).renderOrder = 5;
    }
  });
  return {
    root,
    body,
    tail,
    tailMat,
    kind,
    spin: 0,
    seen: true,
    bolts,
    flick,
    last: null,
    dispose: () => mats.forEach((m) => m.dispose()),
  };
}

/** trail length (world px per unit speed) and width, per weapon */
const TRAIL: Record<Kind, [number, number]> = {
  bow: [0.07, 4],
  crossbow: [0.06, 6],
  axes: [0.05, 14],
  knives: [0.06, 5],
  staff: [0.09, 16],
  prism: [0.12, 9],
  storm: [0.08, 12],
  pyre: [0.1, 18],
  wind: [0.05, 26],
};

// ---------------------------------------------------------------- one-shot effects
interface Effect {
  obj: THREE.Object3D;
  t: number;
  life: number;
  step(f: number, dt: number): void;
  mats: THREE.Material[];
  geos?: THREE.BufferGeometry[];
}

function arcGeometry(inner: number, outer: number, sweep: number, seg = 28) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const a = -sweep / 2 + u * sweep;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * inner, 0, -sa * inner, ca * outer, 0, -sa * outer);
    uv.push(u, 0, u, 1);
    if (i < seg) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class AttackFx {
  root = new THREE.Group();
  private shots = new Map<object, Shot>();
  private effects: Effect[] = [];
  private sparks = new Sparks();
  private time = 0;

  constructor() {
    this.root.add(this.sparks.points);
  }

  /** draw a friendly projectile this frame (keyed by the engine's bullet object) */
  shot(key: object, kindIn: string, x: number, y: number, vx: number, vy: number, color: string, radius: number, spinRate: number, crit: boolean) {
    const kind = (kindIn in TRAIL ? kindIn : "bow") as Kind;
    let s = this.shots.get(key);
    if (!s || s.kind !== kind) {
      if (s) this.drop(key, s);
      s = buildShot(kind, color, radius);
      this.shots.set(key, s);
      this.root.add(s.root);
    }
    s.seen = true;
    const sp = Math.hypot(vx, vy) || 1;
    const a = Math.atan2(vy, vx);
    s.root.position.set(x, SHOT_H, y);
    s.root.rotation.y = -a;
    const [len, wid] = TRAIL[kind];
    const L = Math.min(150, sp * len) * (crit ? 1.35 : 1);
    s.tail.scale.set(L, wid * (crit ? 1.4 : 1), wid * (crit ? 1.4 : 1));
    s.tailMat.color.set(crit ? "#ffe27a" : color);
    const dt = 1 / 60;
    const t = this.time;
    switch (kind) {
      case "axes":
      case "knives":
        s.spin -= (spinRate || 16) * dt;
        s.body.children[0].rotation.y = s.spin;
        break;
      case "staff":
        s.body.children.forEach((m) => {
          if (m.userData.orbit === undefined) return;
          const ph = t * 9 + (m.userData.orbit * Math.PI * 2) / 3;
          m.position.set(Math.cos(ph) * 11, Math.sin(ph * 1.3) * 5, Math.sin(ph) * 11);
        });
        s.body.scale.setScalar(1 + Math.sin(t * 22) * 0.08);
        break;
      case "prism":
        s.body.rotation.x = t * 10;
        break;
      case "storm":
        for (const b of s.bolts ?? []) {
          if (Math.random() < 0.5) b.rotation.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3);
          b.scale.x = 8 + Math.random() * 10;
        }
        break;
      case "pyre":
        s.flick!.scale.setScalar(Math.max(8, radius) * (1.05 + Math.random() * 0.25));
        break;
    }
    // trailing motes from magic and fire, so the path lingers
    if (s.last && (kind === "pyre" || kind === "storm" || kind === "staff" || kind === "prism" || crit)) {
      const n = kind === "pyre" ? 2 : 1;
      for (let i = 0; i < n; i++) {
        tmpC.set(kind === "pyre" ? (Math.random() < 0.5 ? "#ffb347" : "#ff5a1f") : crit ? "#ffe27a" : color);
        this.sparks.emit(
          x - (vx / sp) * 6 + (Math.random() - 0.5) * 8,
          y - (vy / sp) * 6 + (Math.random() - 0.5) * 8,
          SHOT_H + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 30,
          (Math.random() - 0.5) * 30,
          kind === "pyre" ? 30 + Math.random() * 40 : (Math.random() - 0.5) * 20,
          tmpC,
          kind === "pyre" ? 9 : 6,
          0.35 + Math.random() * 0.25,
        );
      }
    }
    s.last = { x, y };
  }

  private drop(key: object, s: Shot) {
    this.root.remove(s.root);
    s.dispose();
    this.shots.delete(key);
  }

  /** spray of sparks: impacts, crits, muzzle flashes */
  burst(x: number, y: number, h: number, color: string, n: number, speed: number, size: number, life: number, dirX = 0, dirY = 0, grav = 420) {
    const c = new THREE.Color(color);
    const white = new THREE.Color("#ffffff");
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      const k = Math.random();
      this.sparks.emit(
        x,
        y,
        h,
        Math.cos(a) * s + dirX * speed,
        Math.sin(a) * s + dirY * speed,
        (Math.random() * 0.9 + 0.2) * speed * 0.8,
        k < 0.3 ? white : c,
        size * (0.6 + Math.random() * 0.7),
        life * (0.6 + Math.random() * 0.6),
        grav,
      );
    }
  }

  /** a quick expanding glow ball */
  flash(x: number, y: number, h: number, color: string, r: number, life = 0.18) {
    const mat = basic(color, 0.9);
    const m = new THREE.Mesh(r > 40 ? G.ball : G.lowBall, mat);
    m.position.set(x, h, y);
    m.renderOrder = 6;
    this.add({
      obj: m,
      t: 0,
      life,
      mats: [mat],
      step: (f) => {
        m.scale.setScalar(r * (0.4 + f * 0.8));
        mat.opacity = 0.9 * (1 - f) * (1 - f);
      },
    });
  }

  /** a flat ring racing outward across the ground */
  ring(x: number, y: number, color: string, r: number, life = 0.35, h = 3) {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, opacity: 0.9, ...ADD });
    const m = new THREE.Mesh(G.ring, mat);
    m.position.set(x, h, y);
    m.renderOrder = 5;
    this.add({
      obj: m,
      t: 0,
      life,
      mats: [mat],
      step: (f) => {
        const e = 1 - Math.pow(1 - f, 3);
        m.scale.setScalar(Math.max(1, r * e));
        mat.opacity = 0.9 * (1 - f);
      },
    });
  }

  /** projectile strikes a monster */
  hit(x: number, y: number, color: string, crit: boolean) {
    if (crit) {
      this.burst(x, y, SHOT_H, "#ffe27a", 16, 260, 13, 0.4);
      this.flash(x, y, SHOT_H, "#fff4c0", 34, 0.16);
      this.ring(x, y, "#ffd479", 46, 0.3, SHOT_H * 0.5);
    } else {
      this.burst(x, y, SHOT_H, color, 7, 170, 9, 0.3);
      this.flash(x, y, SHOT_H, color, 16, 0.12);
    }
  }

  /** orbs and volatile shots bursting */
  explode(x: number, y: number, color: string, r: number) {
    this.flash(x, y, SHOT_H * 0.8, "#ffffff", r * 0.6, 0.14);
    this.flash(x, y, SHOT_H * 0.8, color, r * 1.1, 0.32);
    this.ring(x, y, color, r * 1.15, 0.4);
    this.burst(x, y, SHOT_H * 0.6, color, 26, 300, 14, 0.55, 0, 0, 520);
  }

  /** a monster bursting apart: a puff in its colour and its soul rising */
  death(x: number, y: number, color: string, radius: number) {
    const big = Math.max(1, radius / 16);
    this.flash(x, y, 16 * big, color, 28 * big, 0.22);
    this.burst(x, y, 14 * big, color, Math.round(14 * big), 200 * Math.sqrt(big), 11, 0.55, 0, 0, 380);
    this.burst(x, y, 20 * big, "#e8d9ff", 6, 30, 10, 1.1, 0, 0, -140);
    this.ring(x, y, color, 40 * big, 0.3);
  }

  /** loot being picked up: a little fountain of sparkles */
  loot(x: number, y: number) {
    this.burst(x, y, 10, "#ffe9a8", 14, 90, 9, 0.8, 0, 0, -160);
    this.ring(x, y, "#ffe9a8", 36, 0.3);
  }

  /** a puff of dust from the hero's feet */
  dust(x: number, y: number) {
    this.burst(x, y, 3, "#8a7f99", 1, 40, 12, 0.45, 0, 0, -20);
  }

  /** censer fire catching on the ground */
  fire(x: number, y: number) {
    this.flash(x, y, 14, "#ff7a2e", 46, 0.3);
    this.burst(x, y, 8, "#ffae3c", 18, 140, 14, 0.7, 0, 0, -60);
  }

  /** a shot leaving the weapon */
  muzzle(x: number, y: number, angle: number, color: string, big = false) {
    const fx = x + Math.cos(angle) * 22;
    const fy = y + Math.sin(angle) * 22;
    this.flash(fx, fy, SHOT_H, color, big ? 22 : 14, 0.1);
    this.burst(fx, fy, SHOT_H, color, big ? 8 : 5, 120, 7, 0.22, Math.cos(angle) * 0.8, Math.sin(angle) * 0.8, 120);
  }

  /** a sword swing: a glowing crescent sweeping through the arc */
  slash(x: number, y: number, angle: number, range: number, color: string, life = 0.26) {
    const sweep = 2.3;
    const geo = arcGeometry(range * 0.45, range, sweep);
    const mat = new THREE.MeshBasicMaterial({ map: ARC_TEX, color, side: THREE.DoubleSide, opacity: 1, ...ADD });
    const edgeGeo = arcGeometry(range * 0.93, range * 1.02, sweep);
    const edgeMat = new THREE.MeshBasicMaterial({ map: ARC_TEX, color: "#ffffff", side: THREE.DoubleSide, opacity: 1, ...ADD });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat), new THREE.Mesh(edgeGeo, edgeMat));
    g.position.set(x, SHOT_H, y);
    g.children.forEach((m) => ((m as THREE.Mesh).renderOrder = 6));
    this.add({
      obj: g,
      t: 0,
      life,
      mats: [mat, edgeMat],
      geos: [geo, edgeGeo],
      step: (f) => {
        // swing from one side to the other, tilting a little like a real slash
        const e = 1 - Math.pow(1 - Math.min(1, f * 1.6), 3);
        g.rotation.set(0, -angle + (0.9 - e * 1.8) * 0.5, 0.18 - e * 0.36);
        const o = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
        mat.opacity = o * 0.95;
        edgeMat.opacity = o;
        g.scale.setScalar(0.85 + e * 0.2);
      },
    });
    // steel sparks thrown off the leading edge
    this.burst(x + Math.cos(angle) * range * 0.8, y + Math.sin(angle) * range * 0.8, SHOT_H, color, 6, 140, 7, 0.25, Math.cos(angle) * 0.5, Math.sin(angle) * 0.5, 200);
  }

  /** forked lightning between two points */
  lightning(x1: number, y1: number, x2: number, y2: number, color: string, life = 0.16) {
    const segs = 7;
    const core = basic("#ffffff", 1);
    const halo = basic(color, 0.55);
    const g = new THREE.Group();
    const pts: THREE.Vector3[] = [];
    const jag = () => {
      pts.length = 0;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const nx = -(y2 - y1) / (len || 1);
      const ny = (x2 - x1) / (len || 1);
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const off = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * len * 0.22;
        pts.push(new THREE.Vector3(x1 + (x2 - x1) * u + nx * off, SHOT_H + (Math.random() - 0.5) * 14 * (i % segs ? 1 : 0), y1 + (y2 - y1) * u + ny * off));
      }
    };
    const bars: THREE.Mesh[] = [];
    for (let i = 0; i < segs * 2; i++) {
      const m = new THREE.Mesh(G.box, i < segs ? core : halo);
      m.renderOrder = 6;
      g.add(m);
      bars.push(m);
    }
    const place = () => {
      jag();
      for (let i = 0; i < segs; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        for (const [m, w] of [
          [bars[i], 1.6],
          [bars[i + segs], 5],
        ] as const) {
          m.position.copy(a).add(b).multiplyScalar(0.5);
          m.scale.set(a.distanceTo(b) + w * 0.5, w, w);
          m.lookAt(b);
          m.rotateY(Math.PI / 2);
        }
      }
    };
    place();
    let next = 0.04;
    this.add({
      obj: g,
      t: 0,
      life,
      mats: [core, halo],
      step: (f, dt) => {
        next -= dt;
        if (next <= 0) {
          place();
          next = 0.04;
        }
        core.opacity = 1 - f * 0.7;
        halo.opacity = 0.55 * (1 - f);
      },
    });
    this.burst(x2, y2, SHOT_H, color, 6, 160, 8, 0.25);
  }

  private add(e: Effect) {
    this.effects.push(e);
    this.root.add(e.obj);
    e.step(0, 0);
  }

  /** call once per frame before drawing */
  update(dt: number, time: number) {
    this.time = time;
    for (const s of this.shots.values()) s.seen = false;
    this.effects = this.effects.filter((e) => {
      e.t += dt;
      const f = e.t / e.life;
      if (f >= 1) {
        this.root.remove(e.obj);
        e.mats.forEach((m) => m.dispose());
        e.geos?.forEach((g) => g.dispose());
        return false;
      }
      e.step(f, dt);
      return true;
    });
    this.sparks.update(dt);
  }

  /** remove projectiles that were not drawn this frame */
  sweep(viewHeight: number) {
    // keep particle size steady on screen whatever the canvas size
    this.sparks.mat.uniforms.scale.value = viewHeight * 0.9;
    for (const [k, s] of this.shots) if (!s.seen) this.drop(k, s);
  }

  dispose() {
    for (const [k, s] of this.shots) this.drop(k, s);
    for (const e of this.effects) {
      e.mats.forEach((m) => m.dispose());
      e.geos?.forEach((g) => g.dispose());
    }
    this.effects = [];
    this.sparks.geo.dispose();
    this.sparks.mat.dispose();
  }
}
