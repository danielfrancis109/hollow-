// 3D companions (the five elemental familiars) and floating 3D pickups.
// Built in metres like the hero (about 0.7 m tall), facing +Z.
import * as THREE from "three";

const lam = (c: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const glow = (c: string, k = 1.2) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: k });
const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], s: [number, number, number], rot?: [number, number, number]) => {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(...pos);
  mesh.scale.set(...s);
  if (rot) mesh.rotation.set(...rot);
  mesh.castShadow = true;
  p.add(mesh);
  return mesh;
};
const G = {
  ball: new THREE.SphereGeometry(1, 16, 12),
  cone: new THREE.ConeGeometry(1, 1, 10),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  gem: new THREE.OctahedronGeometry(1, 0),
  ring: new THREE.TorusGeometry(1, 0.08, 6, 28),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  hex: new THREE.CylinderGeometry(1, 1, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  wing: new THREE.CircleGeometry(1, 10, 0, Math.PI),
};

export interface Familiar {
  root: THREE.Group;
  pose(t: number): void;
  dispose(): void;
}

function disposer(root: THREE.Object3D) {
  return () =>
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) (m.material as THREE.Material).dispose();
    });
}

/** big-eyed chibi familiar heads share these */
function face(p: THREE.Object3D, y: number, z: number, r: number, eye = "#1a1226") {
  for (const sx of [-1, 1]) {
    add(p, G.ball, lam(eye), [sx * r * 0.38, y, z], [r * 0.16, r * 0.22, r * 0.1]);
    add(p, G.ball, glow("#ffffff", 1), [sx * r * 0.34, y + r * 0.08, z + r * 0.06], [r * 0.05, r * 0.05, r * 0.03]);
  }
}

export function makeFamiliar(id: string, evolved: boolean): Familiar {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wings: THREE.Object3D[] = [];
  const spin: THREE.Object3D[] = [];
  const flick: THREE.Mesh[] = [];
  const R = 0.3;
  const wing = (mat: THREE.Material, y: number, size: number) => {
    // rounded feathered wings that sweep back from the shoulders
    for (const sx of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(sx * R * 0.75, y, -R * 0.25);
      body.add(w);
      add(w, G.ball, mat, [sx * size * 0.45, size * 0.1, -size * 0.12], [size * 0.5, size * 0.28, size * 0.06], [0.3, -sx * 0.5, sx * 0.35]);
      add(w, G.ball, mat, [sx * size * 0.3, -size * 0.1, -size * 0.08], [size * 0.35, size * 0.18, size * 0.05], [0.3, -sx * 0.5, -sx * 0.1]);
      w.userData.sx = sx;
      wings.push(w);
    }
  };

  switch (id) {
    case "ember": {
      // a round fire chick with a flame crest
      add(body, G.ball, lam("#ff7a3c", { emissive: new THREE.Color("#ff3a00"), emissiveIntensity: 0.35 }), [0, 0, 0], [R, R * 0.95, R]);
      add(body, G.ball, lam("#ffd27a"), [0, -R * 0.2, R * 0.55], [R * 0.6, R * 0.5, R * 0.4]);
      add(body, G.cone4, lam("#ffb24b"), [0, -R * 0.05, R * 1.02], [R * 0.14, R * 0.25, R * 0.14], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 3; i++) flick.push(add(body, G.cone, glow(i === 1 ? "#ffd479" : "#ff5a1f", 1.4), [(i - 1) * R * 0.28, R * 1.05, -R * 0.1], [R * 0.16, R * 0.6, R * 0.16]));
      wing(glow("#ff7a3c", 0.6), R * 0.1, R * (evolved ? 1.5 : 0.9));
      face(body, R * 0.2, R * 0.85, R);
      break;
    }
    case "frost": {
      // an ice fox kit with crystal ears and a fluffy tail
      add(body, G.ball, lam("#d9f6ff"), [0, 0, 0], [R, R * 0.9, R * 0.95]);
      add(body, G.ball, lam("#8fe6ff"), [0, -R * 0.3, R * 0.6], [R * 0.45, R * 0.35, R * 0.35]);
      for (const sx of [-1, 1]) add(body, G.cone4, glow("#8fe6ff", 0.6), [sx * R * 0.55, R * 0.95, 0], [R * 0.25, R * 0.6, R * 0.12], [0, 0, -sx * 0.3]);
      const tail = new THREE.Group();
      tail.position.set(0, -R * 0.1, -R * 0.9);
      body.add(tail);
      add(tail, G.ball, lam("#eafcff"), [0, R * 0.3, -R * 0.3], [R * 0.35, R * 0.7, R * 0.35], [-0.6, 0, 0]);
      spin.push(tail);
      if (evolved) for (let i = 0; i < 5; i++) add(body, G.gem, glow("#bff4ff", 0.9), [Math.cos(i * 1.256) * R * 0.5, R * 1.25, Math.sin(i * 1.256) * R * 0.3 - R * 0.2], [R * 0.09, R * 0.25, R * 0.09]);
      face(body, R * 0.15, R * 0.88, R, "#1a3a5a");
      break;
    }
    case "storm": {
      // Volt: a yellow puffball with lightning-bolt ears
      add(body, G.ball, lam("#ffd479", { emissive: new THREE.Color("#a07a00"), emissiveIntensity: 0.3 }), [0, 0, 0], [R, R, R]);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(sx * R * 0.5, R * 0.8, 0);
        ear.rotation.z = -sx * 0.5;
        body.add(ear);
        add(ear, G.box, glow("#fff3a0", 1), [0, R * 0.2, 0], [R * 0.12, R * 0.4, R * 0.08], [0, 0, 0.5]);
        add(ear, G.box, glow("#fff3a0", 1), [sx * R * 0.08, R * 0.5, 0], [R * 0.12, R * 0.35, R * 0.08], [0, 0, -0.5]);
      }
      add(body, G.ball, lam("#3a2a10"), [0, -R * 0.15, R * 0.9], [R * 0.12, R * 0.06, R * 0.05]);
      const ring = add(body, G.ring, glow("#fff3a0", 1.2), [0, 0, 0], [R * 1.35, R * 1.35, R * 1.35], [Math.PI / 2.4, 0, 0]);
      spin.push(ring);
      if (evolved) wing(glow("#ffe066", 0.7), R * 0.2, R * 1.2);
      face(body, R * 0.18, R * 0.88, R);
      break;
    }
    case "lumen": {
      // a glowing green sprite with leaf wings and a halo
      add(body, G.ball, glow("#7ee0a8", 0.7), [0, 0, 0], [R * 0.9, R * 1.05, R * 0.9]);
      add(body, G.ball, lam("#e6fff0"), [0, R * 0.1, R * 0.45], [R * 0.55, R * 0.55, R * 0.4]);
      add(body, G.ring, glow("#fff6c0", 1.3), [0, R * 1.3, 0], [R * 0.45, R * 0.45, R * 0.45], [Math.PI / 2, 0, 0]);
      wing(new THREE.MeshLambertMaterial({ color: "#b6ffcf", emissive: new THREE.Color("#4fd88a"), emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }), R * 0.3, R * (evolved ? 1.5 : 1.0));
      face(body, R * 0.15, R * 0.8, R);
      break;
    }
    default: {
      // aether: a violet star-spirit with orbiting motes
      add(body, G.ball, lam("#8a5cff", { emissive: new THREE.Color("#5a2ad8"), emissiveIntensity: 0.45 }), [0, 0, 0], [R, R, R]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(body, G.cone, glow("#e0c8ff", 0.6), [Math.sin(a) * R * 0.95, Math.cos(a) * R * 0.95, -R * 0.1], [R * 0.16, R * 0.4, R * 0.16], [0, 0, -a]);
      }
      const orb = new THREE.Group();
      body.add(orb);
      for (let i = 0; i < (evolved ? 5 : 3); i++) {
        const a = (i / (evolved ? 5 : 3)) * Math.PI * 2;
        add(orb, G.gem, glow("#c08bff", 1.4), [Math.cos(a) * R * 1.6, 0, Math.sin(a) * R * 1.6], [R * 0.12, R * 0.18, R * 0.12]);
      }
      spin.push(orb);
      face(body, R * 0.1, R * 0.88, R);
    }
  }
  if (evolved) body.scale.setScalar(1.35);
  return {
    root,
    pose(t) {
      body.position.y = Math.sin(t * 3) * 0.05;
      body.rotation.z = Math.sin(t * 1.7) * 0.08;
      for (const w of wings) w.rotation.z = Math.sin(t * 14) * 0.35 * (w.userData.sx as number);
      for (const s of spin) s.rotation.y = t * 2.5;
      for (const f of flick) f.scale.y = 0.18 * (0.8 + Math.sin(t * 13 + f.position.x * 40) * 0.25);
    },
    dispose: disposer(root),
  };
}

// ---------------------------------------------------------------- pickups

export interface Loot {
  root: THREE.Group;
  update(t: number): void;
  dispose(): void;
}

/** floating 3D loot: sigils get a tall beam so they read from far off */
export function makeLoot(kind: string, color: string): Loot {
  const root = new THREE.Group();
  const spinner = new THREE.Group();
  root.add(spinner);
  spinner.position.y = 0.55;
  let beam: THREE.Mesh | null = null;
  switch (kind) {
    case "sigil": {
      add(spinner, G.hex, lam("#1a1226"), [0, 0, 0], [0.32, 0.08, 0.32], [Math.PI / 2, 0, 0]);
      add(spinner, G.ring, glow(color, 1.6), [0, 0, 0.05], [0.26, 0.26, 0.26]);
      add(spinner, G.gem, glow(color, 1.5), [0, 0, 0.06], [0.1, 0.14, 0.05]);
      beam = add(root, G.cyl, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 2, 0], [0.18, 4, 0.18]);
      beam.castShadow = false;
      break;
    }
    case "health":
    case "buff": {
      // a round potion bottle
      add(spinner, G.ball, new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }), [0, 0, 0], [0.18, 0.18, 0.18]);
      add(spinner, G.cyl, lam("#e8e0ff"), [0, 0.2, 0], [0.06, 0.12, 0.06]);
      add(spinner, G.cyl, lam("#8a5a2b"), [0, 0.28, 0], [0.07, 0.05, 0.07]);
      break;
    }
    case "form":
    case "weapon":
      add(spinner, G.gem, glow(color, 1.2), [0, 0, 0], [0.16, 0.26, 0.16]);
      add(spinner, G.ring, glow("#ffd479", 1), [0, 0, 0], [0.26, 0.26, 0.26], [Math.PI / 2, 0, 0]);
      break;
    case "magnet": {
      const m = add(spinner, new THREE.TorusGeometry(0.16, 0.05, 6, 14, Math.PI), lam("#ff4f4f"), [0, 0, 0], [1, 1, 1], [0, 0, Math.PI]);
      void m;
      for (const sx of [-1, 1]) add(spinner, G.box, lam("#e8e0ff"), [sx * 0.16, 0.04, 0], [0.1, 0.08, 0.1]);
      break;
    }
    case "armor":
      add(spinner, G.hex, lam("#9fb4d8"), [0, 0, 0], [0.18, 0.05, 0.22], [Math.PI / 2, 0, 0]);
      add(spinner, G.gem, glow(color, 0.8), [0, 0, 0.04], [0.06, 0.08, 0.03]);
      break;
    default:
      // shards
      add(spinner, G.gem, glow(color, 1), [0, 0, 0], [0.09, 0.2, 0.09]);
  }
  return {
    root,
    update(t) {
      spinner.rotation.y = t * 2.2;
      spinner.position.y = 0.55 + Math.sin(t * 3) * 0.08;
      if (beam) (beam.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(t * 4) * 0.08;
    },
    dispose: disposer(root),
  };
}
