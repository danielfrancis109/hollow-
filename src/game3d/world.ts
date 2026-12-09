// The Mossy Gate arena: a moonlit Hollowwood clearing ringed by forest, with
// the stone gate on the north side. Props come from the same low-poly set as
// the 3D overhead view; crates and barrels break.
import * as THREE from "three";
import { buildProp, radialTexture } from "@/game/render3d";
import { PROPS, BIOMES, mulberry32, weightedPropId } from "@/game/props";
import { HALF, PX, forestTile } from "./data";

export interface Collider {
  x: number;
  z: number;
  r: number;
}

export interface Breakable extends Collider {
  hp: number;
  kind: string;
  group: THREE.Group;
  rich: boolean;
  broken: boolean;
  hitT: number;
  baseScale: number;
}

export interface World {
  colliders: Collider[];
  breakables: Breakable[];
  secret: { x: number; z: number; group: THREE.Group; found: boolean; light: THREE.PointLight };
  gateGlow: THREE.MeshLambertMaterial[];
  update(t: number): void;
}

const BIOME = BIOMES.hollowwood;

function propScale(kind: string, radiusPx: number) {
  const tall = PROPS[kind]?.tall;
  return radiusPx * PX * (tall ? 2.5 : 1.8);
}

export function buildWorld(scene: THREE.Scene, seed = 1305): World {
  const rng = mulberry32(seed);
  const colliders: Collider[] = [];
  const breakables: Breakable[] = [];

  // ---- sky, fog, light
  const fogColor = new THREE.Color("#141c26");
  scene.fog = new THREE.Fog(fogColor, 18, 62);
  scene.background = fogColor;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color("#07060f") },
        mid: { value: new THREE.Color("#1d1836") },
        horizon: { value: fogColor },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y, 0.0, 1.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.25, h)); c = mix(c, top, smoothstep(0.25, 0.9, h));
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);
  // stars
  const starPos: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = rng() * Math.PI * 2;
    const y = 0.25 + rng() * 0.75;
    const r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#cfd8ff", size: 0.9, fog: false, sizeAttenuation: true })));
  // moon
  const moon = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: radialTexture("rgba(230,240,255,1)", "rgba(160,190,255,0)"), fog: false, depthWrite: false }),
  );
  moon.position.set(-70, 85, -110);
  moon.scale.setScalar(36);
  scene.add(moon);

  scene.add(new THREE.HemisphereLight("#8fa6e8", "#1c2a1a", 1.05));
  const moonLight = new THREE.DirectionalLight("#c8d6ff", 1.5);
  moonLight.position.set(-18, 30, -22);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  const sc = moonLight.shadow.camera;
  sc.left = sc.bottom = -HALF - 8;
  sc.right = sc.top = HALF + 8;
  sc.near = 1;
  sc.far = 90;
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);

  // ---- ground: the painted forest tile, plus a darker forest floor outside
  const tex = new THREE.TextureLoader().load(forestTile);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.anisotropy = 8;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshLambertMaterial({ map: tex, color: "#8fa88f" }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- grass that sways in the wind
  const blade = new THREE.PlaneGeometry(0.08, 0.5, 1, 3);
  blade.translate(0, 0.25, 0);
  const pos = blade.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1 - y / 0.55)); // taper to a point
  }
  const grassMat = new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  const windTime = { value: 0 };
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 ip = instanceMatrix[3];
         float sway = sin(uTime * 1.7 + ip.x * 0.55 + ip.z * 0.35) * 0.5 + sin(uTime * 3.1 + ip.x) * 0.15;
         transformed.x += sway * 0.22 * position.y;
         transformed.z += sway * 0.1 * position.y;`,
      );
  };
  const GRASS = 7000;
  const grass = new THREE.InstancedMesh(blade, grassMat, GRASS);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  for (let i = 0; i < GRASS; i++) {
    const x = (rng() * 2 - 1) * (HALF + 6);
    const z = (rng() * 2 - 1) * (HALF + 6);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI);
    const s = 0.6 + rng() * 0.9;
    m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.7 + rng() * 0.6), s));
    grass.setMatrixAt(i, m4);
    col.setHSL(0.27 + rng() * 0.07, 0.45, 0.2 + rng() * 0.14);
    grass.setColorAt(i, col);
  }
  grass.receiveShadow = true;
  scene.add(grass);

  // ---- placing things without overlaps
  const occupied: Collider[] = [];
  const free = (x: number, z: number, r: number) =>
    occupied.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 0.6);

  const place = (kind: string, x: number, z: number, solid: boolean) => {
    const def = PROPS[kind];
    const rPx = def?.radius ?? 16;
    const s = propScale(kind, rPx);
    const g = buildProp(kind, BIOME.accent, x * 3.1 + z * 7.3);
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    scene.add(g);
    const r = rPx * PX * (def?.tall ? 1.4 : 1.6);
    occupied.push({ x, z, r });
    if (solid || def?.solid) colliders.push({ x, z, r: def?.tall ? r * 0.55 : r });
    return { g, r, s };
  };

  // forest wall around the arena
  for (let ring = 0; ring < 3; ring++) {
    const inset = HALF + 1.8 + ring * 3.2;
    const step = 2.6 + ring * 0.6;
    for (let side = 0; side < 4; side++) {
      for (let u = -inset; u <= inset; u += step) {
        const j = (rng() - 0.5) * 1.6;
        const x = side < 2 ? u : (side === 2 ? -inset : inset) + j;
        const z = side < 2 ? (side === 0 ? -inset : inset) + j : u;
        // leave the gate opening clear
        if (side === 0 && Math.abs(x) < 4.5 && ring < 2) continue;
        const kind = rng() < 0.55 ? "pine" : rng() < 0.8 ? "tree" : "rock";
        place(kind, x, z, false);
      }
    }
  }
  // the arena edge itself is a wall the hero cannot cross
  const wallMat = new THREE.MeshLambertMaterial({ color: "#3a3548", flatShading: true });
  for (let side = 0; side < 4; side++) {
    for (let u = -HALF; u <= HALF; u += 1.8) {
      if (side === 0 && Math.abs(u) < 3.2) continue;
      const x = side < 2 ? u : side === 2 ? -HALF - 0.4 : HALF + 0.4;
      const z = side < 2 ? (side === 0 ? -HALF - 0.4 : HALF + 0.4) : u;
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + rng() * 0.5, 0), wallMat);
      r.position.set(x, 0.2, z);
      r.rotation.set(rng() * 3, rng() * 3, 0);
      r.castShadow = r.receiveShadow = true;
      scene.add(r);
    }
  }

  // ---- the Mossy Gate on the north edge
  const gateGlow: THREE.MeshLambertMaterial[] = [];
  {
    const stone = new THREE.MeshLambertMaterial({ color: "#6e6a7a", flatShading: true });
    const moss = new THREE.MeshLambertMaterial({ color: "#3f7a42", flatShading: true });
    const rune = new THREE.MeshLambertMaterial({ color: BIOME.accent, emissive: new THREE.Color(BIOME.accent), emissiveIntensity: 0.4 });
    gateGlow.push(rune);
    const gate = new THREE.Group();
    gate.position.set(0, 0, -HALF - 1);
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6, 1.4), stone);
      pillar.position.set(sx * 3.4, 3, 0);
      pillar.castShadow = true;
      gate.add(pillar);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 0.1), rune);
      r.position.set(sx * 3.4, 3, 0.72);
      gate.add(r);
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), moss);
        m.position.set(sx * 3.4 + (rng() - 0.5), 1 + i * 1.4, 0.55);
        m.scale.set(1, 0.6, 0.5);
        gate.add(m);
      }
      colliders.push({ x: sx * 3.4, z: -HALF - 1, r: 1.1 });
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.2, 1.6), stone);
    lintel.position.set(0, 6.4, 0);
    lintel.castShadow = true;
    gate.add(lintel);
    const sign = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.1, 6, 16), rune);
    sign.position.set(0, 6.4, 0.82);
    gate.add(sign);
    // vines hanging across the opening, closed until the level is cleared
    const vineMat = new THREE.MeshLambertMaterial({ color: "#2f5f34", flatShading: true });
    for (let i = 0; i < 9; i++) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 5.6, 5), vineMat);
      v.position.set(-2.4 + i * 0.6, 3, 0.1);
      v.rotation.z = (rng() - 0.5) * 0.15;
      v.name = "vine";
      gate.add(v);
    }
    gate.name = "gate";
    scene.add(gate);
  }

  // ---- props inside the clearing, from the Hollowwood set
  const set = { ...BIOME.set };
  delete set.crate;
  delete set.barrel;
  for (let i = 0; i < 34; i++) {
    for (let tries = 0; tries < 20; tries++) {
      const x = (rng() * 2 - 1) * (HALF - 3);
      const z = (rng() * 2 - 1) * (HALF - 3);
      if (Math.hypot(x, z) < 7) continue; // keep the start clear
      const kind = weightedPropId(set, rng);
      const r = (PROPS[kind]?.radius ?? 16) * PX * 1.8;
      if (!free(x, z, r)) continue;
      place(kind, x, z, false);
      break;
    }
  }
  // crates and barrels that break (the level's crate count, plus a few barrels)
  const breakableKinds = ["crate", "crate", "crate", "crate", "barrel", "barrel", "barrel"];
  for (const kind of breakableKinds) {
    for (let tries = 0; tries < 30; tries++) {
      const x = (rng() * 2 - 1) * (HALF - 4);
      const z = (rng() * 2 - 1) * (HALF - 4);
      if (Math.hypot(x, z) < 6) continue;
      const rr = (PROPS[kind]?.radius ?? 16) * PX * 1.8;
      if (!free(x, z, rr)) continue;
      const { g, r, s } = place(kind, x, z, true);
      breakables.push({ x, z, r, hp: kind === "crate" ? 3 : 2, kind, group: g, rich: kind === "crate", broken: false, hitT: 0, baseScale: s });
      break;
    }
  }

  // ---- the level's secret: a glowing cache tucked behind bushes in a corner
  const sx = HALF - 3.2;
  const sz = HALF - 3.2;
  const cache = buildProp("cache", "#ffd479", 7);
  cache.scale.setScalar(0.75);
  cache.position.set(sx, 0, sz);
  scene.add(cache);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * 1.1 + (i / 4) * Math.PI * 0.6;
    const b = buildProp("bush", BIOME.accent, i);
    b.scale.setScalar(0.85);
    b.position.set(sx + Math.cos(a) * 2, 0, sz + Math.sin(a) * 2);
    scene.add(b);
  }
  colliders.push({ x: sx, z: sz, r: 0.7 });
  const secretLight = new THREE.PointLight("#ffd479", 3, 6, 1.5);
  secretLight.position.set(sx, 1.4, sz);
  scene.add(secretLight);

  // ---- fireflies
  const FF = 70;
  const ffBase: { x: number; y: number; z: number; p: number }[] = [];
  const ffPos = new Float32Array(FF * 3);
  for (let i = 0; i < FF; i++) ffBase.push({ x: (rng() * 2 - 1) * HALF, y: 0.6 + rng() * 2.4, z: (rng() * 2 - 1) * HALF, p: rng() * 10 });
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({
      map: radialTexture("rgba(210,255,170,1)", "rgba(160,255,120,0)"),
      color: "#d8ff9a",
      size: 0.28,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(fireflies);

  return {
    colliders,
    breakables,
    secret: { x: sx, z: sz, group: cache, found: false, light: secretLight },
    gateGlow,
    update(t) {
      windTime.value = t;
      for (let i = 0; i < FF; i++) {
        const f = ffBase[i];
        ffPos[i * 3] = f.x + Math.sin(t * 0.4 + f.p) * 1.5;
        ffPos[i * 3 + 1] = f.y + Math.sin(t * 0.9 + f.p * 2) * 0.4;
        ffPos[i * 3 + 2] = f.z + Math.cos(t * 0.35 + f.p) * 1.5;
      }
      ffGeo.attributes.position.needsUpdate = true;
      for (const b of breakables) {
        if (b.broken) continue;
        if (b.hitT > 0) {
          const k = b.hitT / 0.2;
          b.group.position.x = b.x + Math.sin(t * 80) * 0.06 * k;
          b.group.scale.set(b.baseScale * (1 + 0.08 * k), b.baseScale * (1 - 0.1 * k), b.baseScale * (1 + 0.08 * k));
        } else {
          b.group.position.x = b.x;
          b.group.scale.setScalar(b.baseScale);
        }
      }
      if (!this.secret.found) this.secret.light.intensity = 2.4 + Math.sin(t * 3) * 0.8;
    },
  };
}
