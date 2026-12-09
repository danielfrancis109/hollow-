// Survival world: an endless moonlit field streamed in chunks around the hero,
// like the original survival mode. Props come from the biome's set; crates,
// barrels and bushes break, and about one prop in twenty is a hidden cache.
// The biome changes every five minutes.
import * as THREE from "three";
import { buildProp, radialTexture } from "@/game/render3d";
import { PROPS, BIOMES, BIOME_IDS, mulberry32, weightedPropId, type Biome } from "@/game/props";
import { PX } from "./data";
import type { Breakable, Collider, World } from "./world";

const TILES = import.meta.glob("../assets/tile-*.jpg", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const tileUrl = (name?: string) => TILES[`../assets/${name ?? "tile-forest"}.jpg`] ?? TILES["../assets/tile-forest.jpg"];

const CHUNK = 18;
const VIEW = 2;
const STAGE_SECONDS = 300;

export interface EndlessWorld extends World {
  biome: Biome;
  stage: number;
  /** stream chunks around the hero and keep the ground under them */
  follow(x: number, z: number, time: number): Biome | null;
  /** remove a broken prop (and its collider) */
  breakProp(b: Breakable): void;
  /** the gauntlet ring: a wall of light around a point, or null */
  setRing(x: number, z: number, r: number, color: string): void;
  clearRing(): void;
  /** monsters, pickups and the hero use this to stay out of solid props */
  solidsNear(x: number, z: number, r: number): Collider[];
  /** a chest placed by the game (treasure runs, milestones); survives chunk streaming */
  addChest(b: Breakable): void;
}

interface Chunk {
  key: string;
  group: THREE.Group;
  colliders: Collider[];
  breakables: Breakable[];
}

function propScale(kind: string, radiusPx: number) {
  const tall = PROPS[kind]?.tall;
  return radiusPx * PX * (tall ? 2.5 : 1.8);
}

export function buildEndless(scene: THREE.Scene, seed = Math.floor(Math.random() * 1e9)): EndlessWorld {
  const fogColor = new THREE.Color("#141c26");
  scene.fog = new THREE.Fog(fogColor, 16, 58);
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
  const rng0 = mulberry32(seed);
  const starPos: number[] = [];
  for (let i = 0; i < 500; i++) {
    const a = rng0() * Math.PI * 2;
    const y = 0.25 + rng0() * 0.75;
    const r = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#cfd8ff", size: 0.9, fog: false }));
  scene.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture("rgba(230,240,255,1)", "rgba(160,190,255,0)"), fog: false, depthWrite: false }));
  moon.scale.setScalar(36);
  scene.add(moon);

  scene.add(new THREE.HemisphereLight("#8fa6e8", "#1c2a1a", 1.05));
  const moonLight = new THREE.DirectionalLight("#c8d6ff", 1.5);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  const sc = moonLight.shadow.camera;
  sc.left = sc.bottom = -30;
  sc.right = sc.top = 30;
  sc.near = 1;
  sc.far = 90;
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight, moonLight.target);

  // ---- ground that follows the hero, snapped to the texture repeat so it never swims
  const loader = new THREE.TextureLoader();
  const groundMat = new THREE.MeshLambertMaterial({ color: "#8fa88f" });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const TILE_M = 4;
  const setGround = (b: Biome) => {
    const tex = loader.load(tileUrl(b.tile));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(180 / TILE_M, 180 / TILE_M);
    tex.anisotropy = 8;
    groundMat.map?.dispose();
    groundMat.map = tex;
    // tint the tile toward the biome's ground so each one reads differently
    groundMat.color.set(b.groundAlt ?? b.ground).lerp(new THREE.Color("#ffffff"), 0.55);
    groundMat.needsUpdate = true;
  };

  // ---- grass that wraps around the hero (instance positions are folded in the shader)
  const blade = new THREE.PlaneGeometry(0.08, 0.5, 1, 3);
  blade.translate(0, 0.25, 0);
  const pos = blade.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 - pos.getY(i) / 0.55));
  const grassMat = new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide });
  const windTime = { value: 0 };
  const hero = { value: new THREE.Vector2() };
  const GRASS_SPAN = 56;
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime;
    sh.uniforms.uHero = hero;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform vec2 uHero;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 ip = instanceMatrix[3];
         vec2 wp = mod(ip.xz - uHero + ${(GRASS_SPAN / 2).toFixed(1)}, ${GRASS_SPAN.toFixed(1)}) - ${(GRASS_SPAN / 2).toFixed(1)} + uHero;
         float sway = sin(uTime * 1.7 + wp.x * 0.55 + wp.y * 0.35) * 0.5 + sin(uTime * 3.1 + wp.x) * 0.15;
         transformed.x += sway * 0.22 * position.y;
         transformed.z += sway * 0.1 * position.y;`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = vec4( transformed, 1.0 );
         mvPosition = instanceMatrix * mvPosition;
         mvPosition.xz += wp - ip.xz;
         mvPosition = modelViewMatrix * mvPosition;
         gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  const GRASS = 6000;
  const grass = new THREE.InstancedMesh(blade, grassMat, GRASS);
  grass.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < GRASS; i++) {
    q.setFromAxisAngle(up, rng0() * Math.PI);
    const s = 0.6 + rng0() * 0.9;
    m4.compose(new THREE.Vector3((rng0() - 0.5) * GRASS_SPAN, 0, (rng0() - 0.5) * GRASS_SPAN), q, new THREE.Vector3(s, s * (0.7 + rng0() * 0.6), s));
    grass.setMatrixAt(i, m4);
  }
  const grassCol = new THREE.Color();
  const paintGrass = (b: Biome) => {
    const base = new THREE.Color(b.accent);
    const hsl = { h: 0, s: 0, l: 0 };
    base.getHSL(hsl);
    const r = mulberry32(7);
    for (let i = 0; i < GRASS; i++) {
      grassCol.setHSL(hsl.h + (r() - 0.5) * 0.07, Math.min(0.55, hsl.s * 0.6), 0.16 + r() * 0.14);
      grass.setColorAt(i, grassCol);
    }
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  };
  scene.add(grass);

  // ---- fireflies drifting around the hero
  const FF = 60;
  const ffBase: { x: number; y: number; z: number; p: number }[] = [];
  const ffPos = new Float32Array(FF * 3);
  for (let i = 0; i < FF; i++) ffBase.push({ x: (rng0() - 0.5) * 50, y: 0.6 + rng0() * 2.4, z: (rng0() - 0.5) * 50, p: rng0() * 10 });
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    map: radialTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"),
    color: "#d8ff9a",
    size: 0.28,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  // ---- chunks
  const chunks = new Map<string, Chunk>();
  let biome: Biome = BIOMES[BIOME_IDS[0]];
  let stage = 0;
  let cx = NaN;
  let cz = NaN;
  let heroX = 0;
  let heroZ = 0;

  const buildChunk = (ix: number, iz: number): Chunk => {
    const key = `${ix},${iz}`;
    const rng = mulberry32((seed ^ (ix * 73856093) ^ (iz * 19349663) ^ (stage * 83492791)) >>> 0);
    const group = new THREE.Group();
    const colliders: Collider[] = [];
    const breakables: Breakable[] = [];
    const placed: Collider[] = [];
    const n = 8 + Math.floor(rng() * 5);
    const ox = ix * CHUNK;
    const oz = iz * CHUNK;
    for (let i = 0; i < n; i++) {
      for (let tries = 0; tries < 8; tries++) {
        const x = ox + rng() * CHUNK;
        const z = oz + rng() * CHUNK;
        // keep a clear patch where the hero stands when the field is (re)built
        if (Math.hypot(x - heroX, z - heroZ) < 5) continue;
        // 5% of streamed props are hidden caches, like the original
        const kind = rng() < 0.05 ? "cache" : weightedPropId(biome.set, rng);
        const def = PROPS[kind];
        const rPx = def?.radius ?? 16;
        const r = rPx * PX * (def?.tall ? 1.4 : 1.6);
        if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.6)) continue;
        const s = propScale(kind, rPx) * (kind === "cache" ? 0.85 : 1);
        const g = buildProp(kind, kind === "cache" ? "#ffd479" : biome.accent, x * 3.1 + z * 7.3);
        g.scale.setScalar(s);
        g.position.set(x, 0, z);
        g.rotation.y = rng() * Math.PI * 2;
        group.add(g);
        placed.push({ x, z, r });
        const solid = !!def?.solid;
        const col: Collider | null = solid ? { x, z, r: def?.tall ? r * 0.55 : r } : null;
        if (col) colliders.push(col);
        // anything with hit points and loot can be broken open
        if (def && def.hp > 0 && def.loot !== "none" && !def.tall) {
          breakables.push({ x, z, r: Math.max(0.5, r * 0.8), hp: Math.max(1, Math.min(4, def.hp)), kind, group: g, rich: def.loot === "rich", broken: false, hitT: 0, baseScale: s });
          if (kind === "cache") {
            const glow = new THREE.PointLight("#ffd479", 2.2, 5, 1.6);
            glow.position.set(0, 1.2 / s, 0);
            g.add(glow);
          }
        }
        break;
      }
    }
    scene.add(group);
    return { key, group, colliders, breakables };
  };

  const dropChunk = (c: Chunk) => scene.remove(c.group);

  const world: EndlessWorld = {
    colliders: [],
    breakables: [],
    secret: { x: 1e9, z: 1e9, group: new THREE.Group(), found: true, light: new THREE.PointLight() },
    gateGlow: [],
    biome,
    stage,
    update(t) {
      windTime.value = t;
      for (let i = 0; i < FF; i++) {
        const f = ffBase[i];
        let fx = f.x + Math.sin(t * 0.4 + f.p) * 1.5;
        let fz = f.z + Math.cos(t * 0.35 + f.p) * 1.5;
        fx = (((fx - heroX + 25) % 50) + 50) % 50 - 25 + heroX;
        fz = (((fz - heroZ + 25) % 50) + 50) % 50 - 25 + heroZ;
        ffPos[i * 3] = fx;
        ffPos[i * 3 + 1] = f.y + Math.sin(t * 0.9 + f.p * 2) * 0.4;
        ffPos[i * 3 + 2] = fz;
      }
      ffGeo.attributes.position.needsUpdate = true;
      for (const b of world.breakables) {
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
      if (ring) {
        ring.rotation.y = t * 0.3;
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.32 + Math.sin(t * 4) * 0.1;
      }
    },
    follow(x, z, time) {
      heroX = x;
      heroZ = z;
      hero.value.set(x, z);
      ground.position.set(Math.round(x / TILE_M) * TILE_M, 0, Math.round(z / TILE_M) * TILE_M);
      moonLight.position.set(x - 18, 30, z - 22);
      moonLight.target.position.set(x, 0, z);
      sky.position.set(x, 0, z);
      stars.position.set(x, 0, z);
      moon.position.set(x - 70, 85, z - 110);
      let changed: Biome | null = null;
      const s = Math.floor(time / STAGE_SECONDS);
      if (s !== stage || !groundMat.map) {
        const first = !groundMat.map;
        stage = s;
        world.stage = s;
        biome = BIOMES[BIOME_IDS[(s + Math.floor(seed / 7)) % BIOME_IDS.length]];
        world.biome = biome;
        setGround(biome);
        paintGrass(biome);
        ffMat.color.set(biome.accent).lerp(new THREE.Color("#ffffff"), 0.4);
        for (const c of chunks.values()) dropChunk(c);
        chunks.clear();
        cx = NaN;
        if (!first) changed = biome;
      }
      const ix = Math.floor(x / CHUNK);
      const iz = Math.floor(z / CHUNK);
      if (ix !== cx || iz !== cz) {
        cx = ix;
        cz = iz;
        const want = new Set<string>();
        for (let dx = -VIEW; dx <= VIEW; dx++) {
          for (let dz = -VIEW; dz <= VIEW; dz++) {
            const k = `${ix + dx},${iz + dz}`;
            want.add(k);
            if (!chunks.has(k)) chunks.set(k, buildChunk(ix + dx, iz + dz));
          }
        }
        for (const [k, c] of chunks) {
          if (!want.has(k)) {
            dropChunk(c);
            chunks.delete(k);
          }
        }
        world.colliders = [];
        world.breakables = [];
        for (const b of extras) {
          if (b.broken) continue;
          world.colliders.push(b);
          world.breakables.push(b);
        }
        for (const c of chunks.values()) {
          world.colliders.push(...c.colliders);
          for (const b of c.breakables) if (!b.broken) world.breakables.push(b);
        }
      }
      return changed;
    },
    breakProp(b) {
      b.broken = true;
      b.group.parent?.remove(b.group);
      const kill = (arr: Collider[]) => {
        const i = arr.findIndex((c) => Math.abs(c.x - b.x) < 1e-6 && Math.abs(c.z - b.z) < 1e-6);
        if (i >= 0) arr.splice(i, 1);
      };
      kill(world.colliders);
      for (const c of chunks.values()) {
        kill(c.colliders);
        const j = c.breakables.indexOf(b);
        if (j >= 0) c.breakables.splice(j, 1);
      }
      const k = world.breakables.indexOf(b);
      if (k >= 0) world.breakables.splice(k, 1);
      const e = extras.indexOf(b);
      if (e >= 0) extras.splice(e, 1);
      if (world.colliders.includes(b)) world.colliders.splice(world.colliders.indexOf(b), 1);
    },
    addChest(b) {
      extras.push(b);
      world.colliders.push(b);
      world.breakables.push(b);
      scene.add(b.group);
    },
    setRing(x, z, r, color) {
      world.clearRing();
      ring = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 4, 64, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      ring.position.set(x, 2, z);
      scene.add(ring);
    },
    clearRing() {
      if (!ring) return;
      scene.remove(ring);
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      ring = null;
    },
    solidsNear(x, z, r) {
      return world.colliders.filter((c) => Math.abs(c.x - x) < r + c.r && Math.abs(c.z - z) < r + c.r);
    },
  };
  let ring: THREE.Mesh | null = null;
  const extras: Breakable[] = [];
  world.follow(0, 0, 0);
  return world;
}
