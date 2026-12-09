// Characters generated with Meshy from the original painted art, loaded as GLB.
// Every file in src/assets/models/<id>.json (glTF with the buffer embedded) is picked up automatically; a rigged
// character can also ship <id>.walk.json / <id>.run.json clip files.
// Until a model has loaded (or when none exists) the caller keeps its built-in model.
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

const FILES = import.meta.glob("../assets/models/*.json", { query: "?url", import: "default", eager: true }) as Record<string, string>;

/** id -> main model url, and id -> { clipName: url } */
const MAIN = new Map<string, string>();
const CLIPS = new Map<string, Record<string, string>>();
for (const [path, url] of Object.entries(FILES)) {
  const base = path.split("/").pop()!.replace(/\.json$/, "");
  const [id, clip] = base.split(".");
  if (!clip) MAIN.set(id, url);
  else {
    const c = CLIPS.get(id) ?? {};
    c[clip] = url;
    CLIPS.set(id, c);
  }
}

export function hasGlb(id: string) {
  return MAIN.has(id);
}

interface Template {
  scene: THREE.Object3D;
  clips: Record<string, THREE.AnimationClip>;
  height: number;
  rigged: boolean;
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Template | "loading" | "failed">();

/**
 * Models ship as glTF JSON with the binary buffer embedded as base64 (artifacts only
 * serve web file types). The page's security policy forbids fetching data: URLs,
 * so decode the buffer here and hand the loader an in-memory .glb instead.
 */
function fetchModel(url: string, done: (g: GLTF) => void, fail: () => void) {
  fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    })
    .then((doc: { buffers?: { uri?: string; byteLength: number }[] }) => {
      let bin = new Uint8Array(0);
      const buf = doc.buffers?.find((b) => b.uri?.startsWith("data:"));
      if (buf) {
        const b64 = buf.uri!.slice(buf.uri!.indexOf(",") + 1);
        const raw = atob(b64);
        bin = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
        delete buf.uri;
        // a GLB's binary chunk is buffer 0: move the embedded one to the front
        const idx = doc.buffers!.indexOf(buf);
        if (idx !== 0) throw new Error("embedded buffer is not the first buffer");
      }
      const json = new TextEncoder().encode(JSON.stringify(doc));
      const jsonLen = (json.length + 3) & ~3;
      const binLen = (bin.length + 3) & ~3;
      const total = 12 + 8 + jsonLen + (bin.length ? 8 + binLen : 0);
      const out = new Uint8Array(total);
      const dv = new DataView(out.buffer);
      dv.setUint32(0, 0x46546c67, true); // "glTF"
      dv.setUint32(4, 2, true);
      dv.setUint32(8, total, true);
      dv.setUint32(12, jsonLen, true);
      dv.setUint32(16, 0x4e4f534a, true); // JSON
      out.set(json, 20);
      out.fill(0x20, 20 + json.length, 20 + jsonLen);
      if (bin.length) {
        const o = 20 + jsonLen;
        dv.setUint32(o, binLen, true);
        dv.setUint32(o + 4, 0x004e4942, true); // BIN
        out.set(bin, o + 8);
      }
      loader.parse(out.buffer, "", done, () => fail());
    })
    .catch(() => fail());
}

function prepare(g: GLTF): Template {
  const scene = g.scene;
  let rigged = false;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) rigged = true;
    m.castShadow = true;
    m.frustumCulled = false;
    // painted art reads best fully matte, lit by the scene lights only
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const s = mat as THREE.MeshStandardMaterial;
      if (s.isMeshStandardMaterial) {
        s.metalness = 0;
        s.roughness = 0.85;
        // a little self-light from the painted texture keeps colours readable at night
        if (s.map) s.emissiveMap = s.map;
      }
    }
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  // stand the model on the ground, centred on its feet
  const c = box.getCenter(new THREE.Vector3());
  scene.position.x -= c.x;
  scene.position.z -= c.z;
  scene.position.y -= box.min.y;
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const a of g.animations) clips[a.name.toLowerCase()] = a;
  return { scene, clips, height: Math.max(0.01, box.max.y - box.min.y), rigged };
}

function load(id: string) {
  if (cache.has(id) || !MAIN.has(id)) return;
  cache.set(id, "loading");
  fetchModel(
    MAIN.get(id)!,
    async (g) => {
      const t = prepare(g);
      // extra animation files (walk, run, attack...) retarget by bone name
      const extra = CLIPS.get(id) ?? {};
      await Promise.all(
        Object.entries(extra).map(
          ([name, url]) =>
            new Promise<void>((res) =>
              fetchModel(
                url,
                (a) => {
                  if (a.animations[0]) t.clips[name] = a.animations[0];
                  res();
                },
                () => res(),
              ),
            ),
        ),
      );
      cache.set(id, t);
    },
    () => cache.set(id, "failed"),
  );
}

export interface GlbChar {
  root: THREE.Group;
  /** world height the model was normalised to (units of the caller) */
  height: number;
  update(p: {
    dt: number;
    t: number;
    move: number;
    attack: number;
    hurt: number;
    flash: number;
    tint?: THREE.Color | null;
    /** a code-driven weapon move on the arm bones: progress 0..1, or undefined for none */
    swing?: number;
    swingMode?: SwingMode;
  }): void;
  /** put a weapon (sword, axe, dagger, staff) in the right hand, or none */
  setWeapon(kind: string | null): void;
  dispose(): void;
}

export type SwingMode = "slash" | "cast" | "aim";

/**
 * A hand-held weapon for the Meshy hero, built along +Y from the grip (y = 0) to the tip (y = 1).
 * Painted-style: bright steel with a glowing edge, gold fittings and a violet gem.
 */
function makeHeld(kind: string): THREE.Group {
  const g = new THREE.Group();
  const std = (color: string, emissive = "#000000", ei = 0, metal = 0.6, rough = 0.35) =>
    new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(emissive), emissiveIntensity: ei, metalness: metal, roughness: rough });
  const steel = std("#e8eeff", "#6a8cff", 0.35, 0.8, 0.25);
  const edge = new THREE.MeshBasicMaterial({ color: "#bfe0ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const gold = std("#f0c05a", "#5a3a00", 0.5, 0.9, 0.3);
  const grip = std("#3a2450", "#000000", 0, 0.1, 0.8);
  const gem = std("#c48cff", "#9b5cff", 1.4, 0.2, 0.2);
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, sx: number, sy: number, sz: number, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.scale.set(sx, sy, sz);
    m.rotation.z = rz;
    g.add(m);
    return m;
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const tip = new THREE.ConeGeometry(1, 1, 4);
  const oct = new THREE.OctahedronGeometry(1, 0);
  if (kind === "staff") {
    put(cyl, grip, 0.35, 0.03, 1.3, 0.03);
    put(cyl, gold, 0.98, 0.05, 0.06, 0.05);
    put(oct, gem, 1.12, 0.1, 0.16, 0.1);
    const halo = put(new THREE.SphereGeometry(1, 12, 8), edge, 1.12, 0.17, 0.2, 0.17);
    (halo.material as THREE.MeshBasicMaterial).color.set("#b07aff");
    return g;
  }
  if (kind === "axe") {
    put(cyl, grip, 0.35, 0.03, 0.85, 0.03);
    const head = put(box, steel, 0.72, 0.36, 0.24, 0.03);
    head.position.x = 0.16;
    const rim = put(box, edge, 0.72, 0.04, 0.3, 0.035);
    rim.position.x = 0.35;
    put(oct, gem, 0.72, 0.05, 0.06, 0.05);
    return g;
  }
  const L = kind === "dagger" ? 0.55 : 1;
  // grip, cross-guard, gem, blade, glowing edge and point
  put(cyl, grip, -0.02, 0.035, 0.2, 0.035);
  put(oct, gold, -0.14, 0.05, 0.05, 0.05);
  put(box, gold, 0.1, 0.3 * L + 0.06, 0.05, 0.07);
  put(oct, gem, 0.1, 0.045, 0.045, 0.06);
  put(box, steel, 0.12 + 0.42 * L, 0.15 * (0.6 + 0.4 * L), 0.84 * L, 0.025);
  put(box, edge, 0.12 + 0.42 * L, 0.03, 0.84 * L, 0.03);
  put(tip, steel, 0.12 + 0.84 * L + 0.07 * L, 0.105 * (0.6 + 0.4 * L), 0.14 * L, 0.018).rotation.y = Math.PI / 4;
  return g;
}

const DEG = Math.PI / 180;
const smooth = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

/**
 * Arm and spine angles for a weapon move at progress p (0..1).
 * yaw: sweep around the body (0 = arm out to the side, 90 = straight ahead, 160 = across the chest)
 * lift: how far the arm is raised from hanging (90 = level); env: 0..1 blend over the clip's own pose
 */
function swingPose(mode: SwingMode, p: number) {
  if (mode === "slash") {
    if (p < 0.22) {
      const e = smooth(p / 0.22);
      return { yaw: -50 * e, lift: 118 * e, env: e, twist: -22 * e, fore: 35 * e };
    }
    if (p < 0.52) {
      const s = easeOut((p - 0.22) / 0.3);
      return { yaw: -50 + 215 * s, lift: 118 - 48 * s, env: 1, twist: -22 + 60 * s, fore: 35 - 30 * s };
    }
    const e = 1 - smooth((p - 0.52) / 0.48);
    return { yaw: 165, lift: 70, env: e, twist: 38 * e, fore: 5 };
  }
  if (mode === "cast") {
    const e = Math.sin(Math.min(1, p) * Math.PI);
    return { yaw: 90, lift: 80 + 25 * e, env: e, twist: 12 * e, fore: 10 };
  }
  // aim: the arm held level toward the target while drawing
  const e = smooth(p * 3);
  return { yaw: 90, lift: 88, env: e, twist: -15 * e, fore: 0 };
}

/** a ready-to-place copy of the character, or null while it loads / when there is none */
export function makeGlbChar(id: string, height: number): GlbChar | null {
  const t = cache.get(id);
  if (t === undefined) load(id);
  if (!t || t === "loading" || t === "failed") return null;
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const inst = (t.rigged ? cloneSkinned(t.scene) : t.scene.clone(true)) as THREE.Object3D;
  // own materials so hit flashes stay per monster
  const mats: THREE.MeshStandardMaterial[] = [];
  inst.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) m.material = m.material.map((x) => x.clone());
    else m.material = m.material.clone();
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.push(x as THREE.MeshStandardMaterial);
  });
  const k = height / t.height;
  inst.scale.multiplyScalar(k);
  inst.position.multiplyScalar(k);
  bob.add(inst);

  let mixer: THREE.AnimationMixer | null = null;
  let walk: THREE.AnimationAction | null = null;
  let idle: THREE.AnimationAction | null = null;
  let attack: THREE.AnimationAction | null = null;
  if (t.rigged && Object.keys(t.clips).length) {
    mixer = new THREE.AnimationMixer(inst);
    const pick = (...names: string[]) => {
      for (const n of names) for (const [k2, c] of Object.entries(t.clips)) if (k2.includes(n)) return mixer!.clipAction(c);
      return null;
    };
    walk = pick("walk", "run");
    idle = pick("idle");
    attack = pick("attack", "slash", "shoot", "cast");
    if (walk) walk.play();
    if (idle) idle.play();
    if (attack) {
      attack.setLoop(THREE.LoopOnce, 1);
      attack.clampWhenFinished = false;
    }
  }
  const white = new THREE.Color("#ffffff");
  let lastAttack = 0;
  // bones the weapon moves drive; their bind rotations are restored each frame so
  // the code-driven offsets never pile up on bones the clips leave alone
  const bone = (n: string) => inst.getObjectByName(n) ?? null;
  const arm = bone("RightArm");
  const fore = bone("RightForeArm");
  const spine = bone("Spine02") ?? bone("Spine01") ?? bone("Spine");
  const driven = [arm, fore, spine].filter((b): b is THREE.Object3D => !!b);
  const rest = driven.map((b) => b.quaternion.clone());
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const qP = new THREE.Quaternion();
  const qF = new THREE.Quaternion();
  const ID = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  // the held weapon rides the right hand, pointing on along the forearm
  const hand = bone("RightHand");
  let held: THREE.Group | null = null;
  const handAxis = new THREE.Vector3(0, 1, 0);
  if (hand) {
    const child = hand.children.find((c) => c.position.lengthSq() > 1e-8);
    if (child) handAxis.copy(child.position).normalize();
    else handAxis.copy(hand.position).normalize().applyQuaternion(hand.quaternion.clone().invert());
  }
  const vS = new THREE.Vector3();
  const vB = new THREE.Vector3();
  /** turn a bone by a rotation given in the character's own frame (bob), blended by w */
  const turn = (b: THREE.Object3D, q: THREE.Quaternion, w: number) => {
    if (w <= 0.001) return;
    qF.copy(ID).slerp(q, w);
    bob.getWorldQuaternion(qA);
    qF.premultiply(qA).multiply(qA.invert()); // character frame -> world
    b.parent!.getWorldQuaternion(qP);
    qB.copy(qP).invert().multiply(qF).multiply(qP); // world -> bone parent
    b.quaternion.premultiply(qB);
    b.updateMatrixWorld(true);
  };
  return {
    root,
    height,
    update({ dt, t: time, move, attack: atk, hurt, flash, tint, swing, swingMode }) {
      if (mixer) {
        driven.forEach((b, i) => b.quaternion.copy(rest[i]));
        // walk blends in with speed; standing still eases back to the rest pose
        const w = Math.min(1, move * 1.6);
        if (walk) walk.setEffectiveWeight(w).setEffectiveTimeScale(0.7 + move * 0.6);
        if (idle) idle.setEffectiveWeight(1 - w);
        if (attack && atk > 0.5 && lastAttack <= 0.5) attack.reset().play();
        lastAttack = atk;
        mixer.update(dt);
        // a breath when idle, a lean into attacks, a shake when hurt
        bob.position.y = Math.sin(time * 2.2) * height * 0.008 * (1 - w);
        bob.rotation.set(atk * 0.18 + hurt * Math.sin(time * 60) * 0.08, 0, 0);
        if (held) {
          root.updateMatrixWorld(true);
          bob.getWorldScale(vB);
          hand!.getWorldScale(vS);
          held.scale.setScalar((height * 0.56 * vB.x) / Math.max(1e-6, vS.x));
        }
        if (swing !== undefined && swing >= 0 && arm) {
          const sp = swingPose(swingMode ?? "slash", swing);
          // lean into the cut and twist the shoulders with it
          bob.rotation.x += sp.env * (swingMode === "slash" ? 0.16 : 0.08);
          root.updateMatrixWorld(true);
          if (spine) turn(spine, qA.setFromAxisAngle(Y, sp.twist * DEG).clone(), sp.env);
          // raise the arm out to the side (about the facing axis), then sweep it around the body
          const q = new THREE.Quaternion().setFromAxisAngle(Y, sp.yaw * DEG).multiply(qB.setFromAxisAngle(Z, -sp.lift * DEG));
          turn(arm, q, sp.env);
          if (fore) turn(fore, qA.setFromAxisAngle(X, -sp.fore * DEG).clone(), sp.env);
        }
      } else {
        // no skeleton: a lively bounce, lean into the walk, and a lunge to attack
        const hop = Math.abs(Math.sin(time * 9)) * move;
        bob.position.y = hop * height * 0.06 + Math.sin(time * 2.2) * height * 0.012;
        const sq = 1 + Math.sin(time * 18) * 0.04 * move - atk * 0.08;
        bob.scale.set(1 / Math.sqrt(sq) + atk * 0.06, sq, 1 / Math.sqrt(sq));
        bob.rotation.set(move * 0.12 + atk * 0.25 + hurt * Math.sin(time * 60) * 0.1, 0, Math.sin(time * 9) * 0.05 * move);
      }
      for (const m of mats) {
        if (!m.emissive) continue;
        if (m.emissiveMap) m.emissive.setRGB(0.28, 0.28, 0.28);
        else m.emissive.setRGB(0, 0, 0);
        if (tint) m.emissive.lerp(tint, 0.35);
        if (flash > 0) m.emissive.lerp(white, Math.min(1, flash) * 0.8);
      }
    },
    setWeapon(kind) {
      if (held) {
        held.parent?.remove(held);
        held.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) (m.material as THREE.Material).dispose();
        });
        held = null;
      }
      if (!kind || !hand) return;
      held = new THREE.Group();
      const w = makeHeld(kind);
      // grip in the fist, blade continuing past the knuckles and tipped slightly up
      w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), handAxis);
      held.add(w);
      hand.add(held);
    },
    dispose() {
      for (const m of mats) m.dispose();
      mixer?.stopAllAction();
    },
  };
}

/** start fetching a model early (e.g. the hero at run start) */
export function preloadGlb(id: string) {
  load(id);
}

// ---------------------------------------------------------------- adapters
// A loaded Meshy model dressed in the same interface as the built-in models,
// so the renderer can swap one for the other without other changes.
import type { MonsterModel } from "./monsters";
import type { HeroModel } from "./hero";

const STATUS: Record<string, THREE.Color | null> = {
  none: null,
  frozen: new THREE.Color("#7fd8ff"),
  poison: new THREE.Color("#7dff6a"),
  stun: new THREE.Color("#ffe066"),
};

/** the Meshy version of a monster, sized like the built-in one, or null while it loads */
export function glbMonster(id: string, base: MonsterModel): MonsterModel | null {
  if (!hasGlb(id)) return null;
  const g = makeGlbChar(id, Math.max(0.2, base.top - base.hover));
  if (!g) return null;
  let last = -1;
  let flash = 0;
  let tint: THREE.Color | null = null;
  const mix = new THREE.Color();
  return {
    root: g.root,
    centre: base.centre,
    radius: base.radius,
    top: base.top,
    hover: base.hover,
    pose(p) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, p.t - last));
      last = p.t;
      g.update({ dt, t: p.t, move: p.move, attack: Math.max(p.windup * 0.6, p.strike, p.cast), hurt: 0, flash, tint });
    },
    tint(f, status, extra) {
      flash = f;
      const s = STATUS[status] ?? null;
      tint = s && extra ? mix.copy(s).lerp(extra, 0.5) : s ?? extra ?? null;
    },
    dispose: () => g.dispose(),
  };
}

/** the Meshy version of a playable hero (1.75 hero units tall), or null while it loads */
export function glbHero(id: string, held?: string | null): HeroModel | null {
  if (!hasGlb(id)) return null;
  const g = makeGlbChar(id, 1.75);
  if (!g) return null;
  if (held) g.setWeapon(held);
  let last = -1;
  return {
    root: g.root,
    pose(p) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, p.t - last));
      last = p.t;
      g.update({ dt, t: p.t, move: p.move, attack: p.swing !== undefined ? 0 : p.draw, hurt: p.hurt, flash: p.hurt * 0.6, swing: p.swing, swingMode: p.swingMode });
    },
    setColor() {
      /* the painted texture already carries the hero's colours */
    },
  };
}

/** the Meshy version of a companion familiar, centred on its body like the built-in one */
export function glbFamiliar(id: string, evolved: boolean): { root: THREE.Group; pose(t: number): void; dispose(): void } | null {
  const key = evolved && hasGlb(`fam-${id}-evo`) ? `fam-${id}-evo` : `fam-${id}`;
  if (!hasGlb(key)) return null;
  const h = evolved ? 0.9 : 0.72;
  const g = makeGlbChar(key, h);
  if (!g) return null;
  const root = new THREE.Group();
  g.root.position.y = -h * 0.5;
  root.add(g.root);
  let last = -1;
  return {
    root,
    pose(t) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      g.update({ dt, t, move: 0.35, attack: 0, hurt: 0, flash: 0 });
    },
    dispose: () => g.dispose(),
  };
}
