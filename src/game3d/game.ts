// Hollow Run, first-person: level 1 (Mossy Gate) with the hero's powers.
// Units are metres; the ground is the XZ plane, Y is up.
import * as THREE from "three";
import { playSfx } from "@/game/sfx";
import {
  BOW,
  BOSS_ID,
  HALF,
  LEVEL,
  PERK_POOL,
  POWERS,
  PX,
  SPEED_MUL,
  enemyDef,
  levelWaves,
  powerArt,
  starsForTime,
  xpToNext,
  type AbilityDef,
  type EnemyDef,
  type PerkDef,
  type PerkId,
} from "./data";
import { makeArrow, makeBow, makeCoin, makePotion, makeSpore, makeXpShard, type Viewmodel } from "./models";
import { makeMonster, type MonsterModel } from "./monsters";
import { buildWorld, type Breakable, type World } from "./world";
import { Fx, glowMat } from "./fx";
import { makeHero, type HeroModel } from "./hero";
import { BUFFS, type BuffId } from "@/game/buffs";

export type View = "first" | "hero";
export type PotionMode = "hurt" | "store" | "instant";
export interface BagItem {
  kind: "health" | "buff";
  value: number;
  buffId?: BuffId;
}
const SETTINGS_KEY = "hollowrun3d-settings";
export interface Settings {
  view: View;
  autoFire: boolean;
  potions: PotionMode;
}
export function loadSettings(): Settings {
  const d: Settings = { view: "hero", autoFire: true, potions: "hurt" };
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return d;
  }
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

// ------------------------------------------------------------------ types

export interface Input {
  /** -1..1, +y = forward */
  moveX: number;
  moveY: number;
  /** look deltas in radians since the last frame (consumed by the game) */
  lookX: number;
  lookY: number;
  fire: boolean;
  jump: boolean;
  shove: boolean;
  /** power slot pressed this frame, or -1 */
  power: number;
  /** touch controls: wider aim assist */
  touch: boolean;
}

export interface Choice {
  kind: "power" | "perk";
  id: string;
  name: string;
  desc: string;
  color: string;
  icon: string;
  art?: string;
  rank?: string;
}

export interface RunResult {
  won: boolean;
  time: number;
  kills: number;
  coins: number;
  level: number;
  stars: number;
  secrets: number;
}

export interface Hud {
  floater(pos: THREE.Vector3, text: string, color: string, size?: number): void;
  banner(title: string, sub?: string, color?: string): void;
  hurt(angle: number): void;
  choose(title: string, options: Choice[]): Promise<number>;
  end(r: RunResult): void;
}

type Behavior = "brawler" | "chaser" | "boss";

export interface Enemy {
  def: EnemyDef;
  model: MonsterModel;
  behavior: Behavior;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  kx: number;
  kz: number;
  face: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  r: number;
  t: number;
  state: "emerge" | "move" | "windup" | "strike" | "dying";
  stateT: number;
  action: "throw" | "summon" | "slam" | "bite" | null;
  atkCd: number;
  hitDone: boolean;
  flash: number;
  slowT: number;
  stunT: number;
  poisonT: number;
  poisonDps: number;
  throwCd: number;
  summonCd: number;
  slamCd: number;
  tele?: THREE.Object3D;
}

export interface Arrow {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  pierce: number;
  hit: Set<Enemy>;
  stuck: number;
  color: string;
  ricochet: number;
  poison: boolean;
  crit: number;
}

interface Spore {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
}

export interface Pickup {
  obj: THREE.Object3D;
  kind: "xp" | "coin" | "potion" | "buff" | "shard" | "magnet" | "form" | "wxp";
  /** buff id, form id… */
  tag?: string;
  value: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  t: number;
  pulled: boolean;
}

export interface Zone {
  kind: "fire" | "blight";
  x: number;
  z: number;
  /** fire walls are rectangles along `dir`; blight is a circle */
  dirX: number;
  dirZ: number;
  w: number;
  d: number;
  t: number;
  dur: number;
  dps: number;
}

export interface Slot {
  def: AbilityDef;
  cd: number;
  /** ability level 1-3 (survival upgrades) */
  lvl: number;
  /** the cooldown it was last put on */
  max?: number;
}

export const EYE = 1.6;
export const PLAYER_R = 0.4;
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

export const rand = (a: number, b: number) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ game

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(74, 1, 0.05, 260);
  protected world: World;
  protected fx: Fx;
  protected bow: Viewmodel;
  protected hud: Hud;
  protected input: Input;

  // run state
  running = false;
  protected started = false;
  /** called every rendered frame (the HUD hooks in here) */
  onFrame: (dt: number) => void = () => {};
  paused = false;
  over = false;
  protected choosing = false;
  time = 0;
  protected lastCastAt = -9;
  protected castStack = 0;
  protected clock = 0;
  protected last = 0;
  protected raf = 0;

  // hero
  readonly pos = new THREE.Vector3(0, 0, 6);
  yaw = 0;
  pitch = 0;
  protected vy = 0;
  protected hvx = 0;
  protected hvz = 0;
  hp = 100;
  maxHp = 100;
  level = 1;
  xp = 0;
  coins = 0;
  kills = 0;
  secrets = 0;
  protected invuln = 0;
  protected fireCd = 0;
  protected drawT = 1;
  shoveCd = 0;
  protected bob = 0;
  protected shake = 0;
  protected fovKick = 0;
  protected regenAcc = 0;
  readonly slots: Slot[] = [];
  /** in-run backpack, like the original: up to 42 items, 7 of each */
  readonly bag: BagItem[] = [];
  readonly settings = loadSettings();
  // hero view (third person)
  readonly hero: HeroModel;
  heroFace = Math.PI;
  camPitch = 0.6;
  camDist = 8.5;
  target: Enemy | null = null;
  private targetRing: THREE.Mesh;
  private lantern: THREE.PointLight;
  private hurtT = 0;
  get view(): View {
    return this.settings.view;
  }
  readonly perks: Partial<Record<PerkId, number>> = {};
  protected pendingLevels = 0;

  // world contents
  readonly enemies: Enemy[] = [];
  protected arrows: Arrow[] = [];
  protected spores: Spore[] = [];
  protected pickups: Pickup[] = [];
  protected zones: Zone[] = [];
  protected beams: { t: number; dur: number; dps: number; obj: THREE.Mesh; light: THREE.PointLight }[] = [];

  // waves
  protected waves = levelWaves();
  wave = 0;
  protected spawnQueue: string[] = [];
  protected spawnT = 0;
  waveGap = 0;
  boss: Enemy | null = null;
  protected cleared = false;

  readonly mode: "campaign" | "survival" = "campaign";
  /** damage multiplier applied to the power being cast (ability tiers) */
  protected castMul = 1;

  constructor(canvas: HTMLCanvasElement, hud: Hud, input: Input, makeWorld: (scene: THREE.Scene) => World = (s) => buildWorld(s)) {
    this.hud = hud;
    this.input = input;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.world = makeWorld(this.scene);
    this.fx = new Fx(this.scene);
    this.scene.add(this.camera);
    this.bow = makeBow(BOW.color);
    this.bow.root.position.set(0.3, -0.3, -0.62);
    this.camera.add(this.bow.root);
    // a soft lantern glow that follows the hero so the near field reads at night
    this.lantern = new THREE.PointLight("#ffcf8a", 6, 11, 1.6);
    this.scene.add(this.lantern);
    this.hero = makeHero();
    this.scene.add(this.hero.root);
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32), new THREE.MeshBasicMaterial({ color: "#ff6b6b", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.targetRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.targetRing);
    this.resize();
  }

  // ---------------------------------------------------------------- lifecycle

  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth || window.innerWidth;
    const h = c.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    // narrow phones get a wider lens so the field of view does not feel like a keyhole
    this.camera.fov = this.camera.aspect < 0.8 ? 82 : 72;
    this.camera.updateProjectionMatrix();
  }

  /** slow look around the clearing behind the start screen */
  preview() {
    this.running = true;
    this.pitch = -0.05;
    let last = performance.now();
    const loop = (now: number) => {
      if (!this.running || this.started) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.yaw += dt * 0.12;
      this.idle(dt);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  async start() {
    cancelAnimationFrame(this.raf);
    this.started = true;
    this.running = true;
    this.yaw = 0;
    this.pitch = 0;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.paused && !this.over && !this.choosing) this.update(dt);
      else this.idle(dt);
      this.renderer.render(this.scene, this.camera);
      this.onFrame(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
    // the run opens with the first power pick, then wave 1
    await this.offerPowers(3, "Choose your first power");
    this.hud.banner(LEVEL.name, `Level ${LEVEL.index} · ${LEVEL.intro}`);
    this.waveGap = 3;
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
  }

  protected idle(dt: number) {
    // keep the world breathing behind menus
    this.clock += dt;
    this.world.update(this.clock);
    this.input.lookX = this.input.lookY = 0;
    this.placeCamera(dt);
  }

  // ---------------------------------------------------------------- helpers

  protected mul(id: PerkId, per: number) {
    return 1 + (this.perks[id] ?? 0) * per;
  }
  protected get might() {
    return this.mul("might", 0.12);
  }
  forward(out = new THREE.Vector3()) {
    if (this.view === "hero") return out.set(Math.sin(this.heroFace), 0, Math.cos(this.heroFace));
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }
  protected flatForward() {
    if (this.view === "hero") return { x: Math.sin(this.heroFace), z: Math.cos(this.heroFace) };
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }
  protected eye(out = new THREE.Vector3()) {
    if (this.view === "hero") return out.set(this.pos.x, this.pos.y + 1.15, this.pos.z);
    return out.set(this.pos.x, this.pos.y + EYE, this.pos.z);
  }
  /** where the crosshair meets the ground, at most `max` metres away */
  protected aimGround(max = 14) {
    const e = this.eye();
    const f = this.forward();
    let d = max;
    if (f.y < -0.05) d = Math.min(max, e.y / -f.y);
    const p = e.addScaledVector(f, d);
    if (f.y >= -0.05) {
      const ff = this.flatForward();
      p.set(this.pos.x + ff.x * max * 0.7, 0, this.pos.z + ff.z * max * 0.7);
    }
    p.y = 0;
    return this.clampArena(p);
  }
  protected clampArena(p: THREE.Vector3, pad = 0.6) {
    p.x = Math.max(-HALF + pad, Math.min(HALF - pad, p.x));
    p.z = Math.max(-HALF + pad, Math.min(HALF - pad, p.z));
    return p;
  }
  protected centre(e: Enemy, out = new THREE.Vector3()) {
    return out.set(e.x, e.y + e.model.centre, e.z);
  }
  protected alive() {
    return this.enemies.filter((e) => e.state !== "dying" && e.hp > 0);
  }
  protected nearest(x: number, z: number, n: number, maxD: number) {
    return this.alive()
      .map((e) => ({ e, d: Math.hypot(e.x - x, e.z - z) }))
      .filter((o) => o.d <= maxD)
      .sort((a, b) => a.d - b.d)
      .slice(0, n)
      .map((o) => o.e);
  }
  protected addShake(s: number) {
    this.shake = Math.min(1, this.shake + s);
  }

  // ---------------------------------------------------------------- frame

  protected update(dt: number) {
    this.time += dt;
    this.clock += dt;
    this.world.update(this.clock);
    this.updateHero(dt);
    this.updateWeapon(dt);
    this.updatePowers(dt);
    this.updateWaves(dt);
    this.updateEnemies(dt);
    this.updateArrows(dt);
    this.updateSpores(dt);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.updateSecret();
    this.fx.update(dt);
    this.placeCamera(dt);
    if (this.pendingLevels > 0 && !this.choosing) void this.levelUpChoice();
  }

  protected placeCamera(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.fovKick = Math.max(0, this.fovKick - dt * 3);
    this.hurtT = Math.max(0, this.hurtT - dt);
    const s = this.shake * 0.12;
    const baseFov = this.camera.aspect < 0.8 ? 82 : 72;
    const hv = this.view === "hero";
    this.bow.root.visible = !hv;
    this.hero.root.visible = hv;
    this.lantern.position.set(this.pos.x, this.pos.y + (hv ? 2.6 : 1.8), this.pos.z);
    if (hv) {
      // behind and above the hero, looking down at them like the original's 3D view
      const d = this.camDist;
      const cx = this.pos.x + Math.sin(this.yaw) * Math.cos(this.camPitch) * d;
      const cz = this.pos.z + Math.cos(this.yaw) * Math.cos(this.camPitch) * d;
      this.camera.position.set(cx + rand(-s, s), this.pos.y * 0.5 + 1 + Math.sin(this.camPitch) * d + rand(-s, s), cz + rand(-s, s));
      this.camera.lookAt(this.pos.x, this.pos.y * 0.5 + 1.1, this.pos.z);
      this.camera.fov = (this.camera.aspect < 0.8 ? 70 : 60) + this.fovKick * 8;
      this.camera.updateProjectionMatrix();
      const moving = Math.hypot(this.hvx, this.hvz);
      const h = this.hero;
      h.root.position.copy(this.pos);
      h.root.rotation.y = this.heroFace;
      h.pose({ t: this.clock, move: Math.min(1, moving / 4), draw: this.drawT < 0.08 ? 0 : Math.min(1, this.drawT / 0.35), hurt: this.hurtT });
      const t = this.target;
      this.targetRing.visible = !!t && t.state !== "dying";
      if (t) {
        this.targetRing.position.set(t.x, 0.05, t.z);
        this.targetRing.scale.setScalar(Math.max(0.8, t.r * 1.4));
        this.targetRing.rotation.z = this.clock * 2;
      }
      return;
    }
    this.targetRing.visible = false;
    this.camera.position.set(
      this.pos.x + rand(-s, s),
      this.pos.y + EYE + Math.sin(this.bob) * 0.045 + rand(-s, s),
      this.pos.z + rand(-s, s),
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    this.camera.fov = baseFov + this.fovKick * 14;
    this.camera.updateProjectionMatrix();
    // bow sways with walking and kicks on release
    const moving = Math.hypot(this.hvx, this.hvz) > 0.5 ? 1 : 0;
    const kick = Math.max(0, 0.12 - (this.drawT < 0.15 ? this.drawT : 0.15)) * 0.8;
    this.bow.root.position.set(
      0.3 + Math.cos(this.bob * 0.5) * 0.012 * moving,
      -0.3 + Math.abs(Math.sin(this.bob * 0.5)) * 0.015 * moving,
      -0.62 + kick,
    );
  }

  /** where arrows leave the bow */
  protected muzzle() {
    if (this.view === "hero") return new THREE.Vector3(this.pos.x + Math.sin(this.heroFace) * 0.6, this.pos.y + 1.1, this.pos.z + Math.cos(this.heroFace) * 0.6);
    return this.eye().add(tmpV2.set(0.18, -0.16, 0).applyEuler(this.camera.rotation));
  }

  /** hero view: the bow locks onto the nearest monster in range, like the original */
  protected pickTarget(dt: number) {
    if (this.view !== "hero") {
      this.target = null;
      return;
    }
    const range = (BOW.range + 40) * PX * 1.6;
    let best: Enemy | null = null;
    let bd = range;
    for (const e of this.enemies) {
      if (e.state === "dying" || e.state === "emerge" || e.hp <= 0) continue;
      const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z) - e.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    this.target = best;
    let want = this.heroFace;
    if (best) want = Math.atan2(best.x - this.pos.x, best.z - this.pos.z);
    else if (Math.hypot(this.hvx, this.hvz) > 0.6) want = Math.atan2(this.hvx, this.hvz);
    let d = want - this.heroFace;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.heroFace += d * Math.min(1, dt * 14);
  }

  /** hold to shoot; in hero view auto-fire shoots whenever something is in range */
  protected wantsFire() {
    if (this.view === "hero") return this.input.fire || (this.settings.autoFire && !!this.target);
    return this.input.fire;
  }

  // ---------------------------------------------------------------- hero

  protected updateHero(dt: number) {
    const inp = this.input;
    this.yaw -= inp.lookX;
    if (this.view === "hero") this.camPitch = Math.max(0.25, Math.min(1.35, this.camPitch + inp.lookY));
    else this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - inp.lookY));
    inp.lookX = inp.lookY = 0;

    const speed = 126 * PX * 1.6 * this.mul("swift", 0.07) * this.moveMul();
    // movement is always relative to where the camera looks
    const f = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const rx = -f.z;
    const rz = f.x;
    let mx = inp.moveX;
    let my = inp.moveY;
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }
    const tx = (f.x * my + rx * mx) * speed;
    const tz = (f.z * my + rz * mx) * speed;
    const accel = this.pos.y > 0.01 ? 4 : 14;
    this.hvx += (tx - this.hvx) * Math.min(1, dt * accel);
    this.hvz += (tz - this.hvz) * Math.min(1, dt * accel);
    this.pos.x += this.hvx * dt;
    this.pos.z += this.hvz * dt;
    if (Math.hypot(this.hvx, this.hvz) > 0.5 && this.pos.y < 0.01) this.bob += dt * 11;

    // jump
    if (inp.jump && this.pos.y <= 0.001) this.vy = 6.8;
    inp.jump = false;
    this.vy -= 20 * dt;
    this.pos.y = Math.max(0, this.pos.y + this.vy * dt);
    if (this.pos.y === 0) this.vy = Math.max(0, this.vy);

    // collisions: props, monsters, arena edge
    for (const c of this.world.colliders) this.pushOut(this.pos, PLAYER_R, c.x, c.z, c.r);
    for (const e of this.enemies) if (e.state !== "dying" && e.state !== "emerge") this.pushOut(this.pos, PLAYER_R, e.x, e.z, e.r * 0.9);
    this.clampArena(this.pos, 0.7);

    this.invuln = Math.max(0, this.invuln - dt);
    if (this.perks.regen) {
      this.regenAcc += this.perks.regen * 0.5 * dt;
      if (this.regenAcc >= 1) {
        const h = Math.floor(this.regenAcc);
        this.regenAcc -= h;
        this.hp = Math.min(this.maxHp, this.hp + h);
      }
    }

    // shove: knock back whatever is crowding you
    this.shoveCd = Math.max(0, this.shoveCd - dt);
    if (inp.shove && this.shoveCd <= 0) this.doShove();
    inp.shove = false;
  }

  protected pushOut(p: { x: number; z: number }, r: number, cx: number, cz: number, cr: number) {
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d = Math.hypot(dx, dz);
    const min = r + cr;
    if (d < min && d > 1e-4) {
      p.x = cx + (dx / d) * min;
      p.z = cz + (dz / d) * min;
    }
  }

  /** extra move speed from buffs and boons (survival) */
  protected moveMul() {
    return 1;
  }
  protected shoveCooldown() {
    return 5;
  }
  /** how fast power cooldowns tick (survival buffs) */
  protected cdRate() {
    return 1;
  }
  protected castCooldown(s: Slot) {
    return s.def.cooldown;
  }
  protected tierMul(_s: Slot) {
    return 1;
  }
  /** called after an arrow strikes a monster */
  protected onArrowHit(_a: Arrow, _e: Enemy) {}
  slotCap = 3;

  protected doShove() {
    this.shoveCd = this.shoveCooldown();
    const kb = 10 * (1 + (this.perks.bulldozer ?? 0) * 0.45);
    const f = this.flatForward();
    playSfx("swing");
    for (const e of this.alive()) {
      const dx = e.x - this.pos.x;
      const dz = e.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 3.4 + e.r) continue;
      if ((dx * f.x + dz * f.z) / Math.max(0.01, d) < -0.2) continue;
      this.hitEnemy(e, 5, { kx: (dx / d) * kb, kz: (dz / d) * kb, stun: 0.35 });
    }
    this.fx.ring(this.pos.x + f.x * 1.2, this.pos.z + f.z * 1.2, "#c9b8ff", 3.4, 0.35);
    this.fx.burst(tmpV.set(this.pos.x + f.x * 1.2, 0.8, this.pos.z + f.z * 1.2), "#c9b8ff", 18, 6, { up: 1 });
  }

  damageHero(amount: number, fromX: number, fromZ: number) {
    if (this.invuln > 0 || this.over) return;
    if (this.perks.guard) amount *= 1 - this.perks.guard * 0.08;
    this.hp -= Math.round(amount);
    this.invuln = 0.45;
    this.hurtT = 0.3;
    this.addShake(0.5);
    playSfx("hurt");
    const ang = Math.atan2(fromX - this.pos.x, fromZ - this.pos.z);
    // relative to where we are looking: 0 = ahead, +PI/2 = right
    const ahead = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
    this.hud.hurt(ahead - ang);
    if (this.hp <= 0) {
      this.hp = 0;
      this.finish(false);
    }
  }

  /** the bag holds up to 7 of each item, 42 in all */
  protected canStore(key: string) {
    if (this.bag.length >= 42) return false;
    return this.bag.filter((it) => (it.kind === "health" ? "health" : it.buffId) === key).length < 7;
  }
  protected takePotion(value: number) {
    const mode = this.settings.potions;
    const store = mode === "store" || (mode === "hurt" && this.hp >= this.maxHp);
    if (store && this.canStore("health")) {
      this.bag.push({ kind: "health", value });
      this.stored("Potion", "#7ee0a8");
    } else this.heal(value);
  }
  protected stored(name: string, color: string) {
    this.hud.floater(this.eye().add(this.forward().multiplyScalar(1.5)), `${name} stored`, color, 15);
  }
  /** buffs from the bag (survival) */
  protected applyBuff(_id: BuffId) {}
  useItem(i: number) {
    const it = this.bag[i];
    if (!it || this.over) return;
    this.bag.splice(i, 1);
    if (it.kind === "health") this.heal(it.value);
    else if (it.buffId) this.applyBuff(it.buffId);
    playSfx("levelup");
  }
  /** what the bag menu shows */
  bagInfo() {
    const stacks = new Map<string, { slot: number; name: string; icon: string; color: string; count: number }>();
    this.bag.forEach((it, slot) => {
      const name = it.kind === "health" ? `Potion +${it.value}` : BUFFS[it.buffId!].name;
      const cur = stacks.get(name);
      if (cur) cur.count += 1;
      else stacks.set(name, { slot, name, icon: it.kind === "health" ? "🧪" : BUFFS[it.buffId!].icon, color: it.kind === "health" ? "#7ee0a8" : BUFFS[it.buffId!].color, count: 1 });
    });
    return [...stacks.values()];
  }

  protected heal(n: number) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    if (this.hp > before) this.hud.floater(this.eye().add(this.forward().multiplyScalar(1.5)), `+${Math.round(this.hp - before)}`, "#7ee0a8", 18);
  }

  // ---------------------------------------------------------------- bow

  protected updateWeapon(dt: number) {
    const cd = (BOW.cooldown / 1000) * Math.pow(0.92, this.perks.alacrity ?? 0);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.drawT += dt;
    // draw animation: snap after release, then pull back over the cooldown
    const drawn = Math.min(1, this.drawT / Math.max(0.15, cd * 0.9));
    this.bow.setDraw(this.drawT < 0.08 ? 0 : drawn, this.drawT > 0.12);
    this.pickTarget(dt);
    if (this.wantsFire() && this.fireCd <= 0) {
      this.fireCd = cd;
      this.drawT = 0;
      const dir = this.aimDir();
      const origin = this.muzzle();
      this.shootArrow(origin, dir, BOW.damage * this.might, BOW.pierce, BOW.color, 34 * this.mul("velocity", 0.14));
      playSfx("shoot");
    }
  }

  /** crosshair direction, nudged onto a monster when one is close to it (soft lock-on) */
  aimDir() {
    if (this.view === "hero") {
      const from = this.muzzle();
      if (!this.target) return this.forward();
      const c = this.centre(this.target, new THREE.Vector3());
      const tFly = c.distanceTo(from) / 34;
      c.x += this.target.vx * tFly;
      c.z += this.target.vz * tFly;
      return c.sub(from).normalize();
    }
    const eye = this.eye();
    const f = this.forward();
    const assist = THREE.MathUtils.degToRad(this.input.touch ? 11 : 5);
    let best: Enemy | null = null;
    let bestA = assist;
    for (const e of this.alive()) {
      if (e.state === "emerge") continue;
      const c = this.centre(e, tmpV);
      const d = c.distanceTo(eye);
      if (d > 48) continue;
      const a = f.angleTo(c.sub(eye));
      // bigger monsters are easier to lock onto
      const allow = assist + Math.atan2(e.r * 0.5, d);
      if (a < allow && a < bestA + Math.atan2(e.r * 0.5, d)) {
        best = e;
        bestA = a;
      }
    }
    if (!best) return f;
    const c = this.centre(best, new THREE.Vector3());
    const tFly = c.distanceTo(eye) / 34;
    c.x += best.vx * tFly;
    c.z += best.vz * tFly;
    return c.sub(eye).normalize();
  }

  protected shootArrow(origin: THREE.Vector3, dir: THREE.Vector3, damage: number, pierce: number, color: string, speed: number) {
    const obj = makeArrow(color);
    obj.position.copy(origin);
    this.scene.add(obj);
    this.arrows.push({
      obj,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      life: 1.8,
      damage,
      pierce,
      hit: new Set(),
      stuck: 0,
      color,
      ricochet: 0,
      poison: false,
      crit: 0.03 + (this.perks.keen ?? 0) * 0.08,
    });
    return this.arrows[this.arrows.length - 1];
  }

  protected updateArrows(dt: number) {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      if (a.stuck > 0) {
        a.stuck -= dt;
        if (a.stuck <= 0) {
          this.scene.remove(a.obj);
          this.arrows.splice(i, 1);
        }
        continue;
      }
      a.life -= dt;
      const prev = a.pos.clone();
      a.vel.y -= 2.5 * dt;
      a.pos.addScaledVector(a.vel, dt);
      a.obj.position.copy(a.pos);
      a.obj.lookAt(tmpV.copy(a.pos).add(a.vel));
      let done = a.life <= 0;
      // monsters: segment vs sphere
      for (const e of this.enemies) {
        if (done || e.state === "dying" || a.hit.has(e)) continue;
        const c = this.centre(e, tmpV);
        if (segSphere(prev, a.pos, c, e.model.radius + 0.08)) {
          a.hit.add(e);
          const crit = Math.random() < a.crit;
          this.hitEnemy(e, a.damage * (crit ? 2 : 1), { crit, kx: a.vel.x * 0.06, kz: a.vel.z * 0.06 });
          if (a.poison && e.hp > 0) {
            e.poisonT = Math.max(e.poisonT, 2);
            e.poisonDps = Math.max(e.poisonDps, Math.max(4, a.damage * 0.36));
          }
          this.fx.burst(c, a.color, 6, 2.5, { up: 1, life: 0.35 });
          this.onArrowHit(a, e);
          if (a.hit.size > a.pierce) {
            // ricochet: bounce to the closest monster this arrow has not hit
            const nxt = a.ricochet > 0 ? this.alive().filter((o) => !a.hit.has(o) && o.state !== "emerge" && Math.hypot(o.x - e.x, o.z - e.z) < 13.6).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))[0] : undefined;
            if (nxt) {
              a.ricochet -= 1;
              a.pierce += 1;
              const to = this.centre(nxt, new THREE.Vector3());
              const sp = a.vel.length();
              a.pos.copy(c);
              a.vel.copy(to.sub(c).normalize().multiplyScalar(sp));
              a.life = Math.max(a.life, 1);
              this.lightning([c.clone(), this.centre(nxt, new THREE.Vector3())], a.color);
            } else done = true;
          }
        }
      }
      // crates and barrels
      if (!done) {
        for (const b of this.world.breakables) {
          if (b.broken) continue;
          if (Math.hypot(a.pos.x - b.x, a.pos.z - b.z) < b.r && a.pos.y < 1.3) {
            this.hitBreakable(b);
            done = true;
            break;
          }
        }
      }
      // ground and solid props: stick in place for a moment
      let stick = a.pos.y <= 0.02;
      if (!stick && a.pos.y < 3.5) {
        for (const c of this.world.colliders) {
          if (Math.hypot(a.pos.x - c.x, a.pos.z - c.z) < c.r) {
            stick = true;
            break;
          }
        }
      }
      if (Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z) > 70) done = true;
      if (done) {
        this.scene.remove(a.obj);
        this.arrows.splice(i, 1);
      } else if (stick) {
        a.pos.y = Math.max(0.05, a.pos.y);
        a.obj.position.copy(a.pos);
        a.stuck = 2.5;
      }
    }
  }

  protected hitBreakable(b: Breakable) {
    b.hp -= 1;
    b.hitT = 0.2;
    playSfx("hit");
    this.fx.burst(tmpV.set(b.x, 0.7, b.z), "#c9a06a", 8, 3, { up: 2 });
    if (b.hp > 0) return;
    b.broken = true;
    this.scene.remove(b.group);
    const idx = this.world.colliders.findIndex((c) => c.x === b.x && c.z === b.z);
    if (idx >= 0) this.world.colliders.splice(idx, 1);
    this.fx.burst(tmpV.set(b.x, 0.6, b.z), "#b08a5a", 26, 5, { up: 4, life: 0.9 });
    const p = new THREE.Vector3(b.x, 0.5, b.z);
    const n = b.rich ? 5 : 2;
    for (let i = 0; i < n; i++) this.drop("coin", p, 2);
    if (b.rich && Math.random() < 0.5) this.drop("potion", p, 25);
    if (b.rich) this.drop("xp", p, 8);
  }

  // ---------------------------------------------------------------- monsters

  protected spawn(id: string, x?: number, z?: number, scale = 1): Enemy {
    const def = enemyDef(id);
    const model = makeMonster(id, scale);
    if (x === undefined || z === undefined) {
      // somewhere along the edge, well away from the hero
      for (let tries = 0; tries < 30; tries++) {
        const a = Math.random() * Math.PI * 2;
        x = Math.cos(a) * (HALF - 3);
        z = Math.sin(a) * (HALF - 3);
        if (Math.hypot(x - this.pos.x, z - this.pos.z) > 13) break;
      }
    }
    const boss = !!def.boss;
    const e: Enemy = {
      def,
      model,
      behavior: boss ? "boss" : def.behavior === "brawler" ? "brawler" : "chaser",
      x: x!,
      z: z!,
      y: -model.top,
      vx: 0,
      vz: 0,
      kx: 0,
      kz: 0,
      face: Math.atan2(this.pos.x - x!, this.pos.z - z!),
      hp: def.hp,
      maxHp: def.hp,
      speed: def.speed * PX * SPEED_MUL,
      damage: def.damage,
      r: model.radius,
      t: Math.random() * 10,
      state: "emerge",
      stateT: 0,
      action: null,
      atkCd: 1,
      hitDone: false,
      flash: 0,
      slowT: 0,
      stunT: 0,
      poisonT: 0,
      poisonDps: 0,
      throwCd: 2.5,
      summonCd: def.summonEvery ?? 9,
      slamCd: 4,
    };
    model.root.position.set(e.x, e.y, e.z);
    this.scene.add(model.root);
    this.enemies.push(e);
    this.fx.ring(e.x, e.z, boss ? "#7ee0a8" : "#5a4a3a", boss ? 4 : 1.4, 0.7);
    this.fx.burst(tmpV.set(e.x, 0.2, e.z), "#6a5a40", boss ? 40 : 12, boss ? 6 : 2.5, { up: 3 });
    if (boss) {
      this.boss = e;
      this.addShake(0.8);
      this.hud.banner(def.name, def.title ?? "Boss", def.color);
      playSfx("evolve");
    }
    return e;
  }

  hitEnemy(e: Enemy, dmg: number, o: { crit?: boolean; kx?: number; kz?: number; stun?: number; slow?: number; silent?: boolean } = {}) {
    if (e.state === "dying") return;
    if (e.def.boss && this.perks.executioner) dmg *= 1 + this.perks.executioner * 0.2;
    const d = Math.max(1, Math.round(dmg));
    e.hp -= d;
    e.flash = 1;
    if (o.kx || o.kz) {
      const res = e.behavior === "boss" ? 0.15 : 1;
      e.kx += (o.kx ?? 0) * res;
      e.kz += (o.kz ?? 0) * res;
    }
    if (o.stun) e.stunT = Math.max(e.stunT, e.behavior === "boss" ? o.stun * 0.4 : o.stun);
    if (o.slow) e.slowT = Math.max(e.slowT, o.slow);
    if (!o.silent) playSfx(o.crit ? "crit" : "hit");
    this.hud.floater(tmpV.set(e.x, e.y + e.model.top + 0.2, e.z), o.crit ? `${d}!` : `${d}`, o.crit ? "#ffe066" : "#ffffff", o.crit ? 22 : 15);
    if (e.hp <= 0) this.killEnemy(e);
  }

  protected killEnemy(e: Enemy) {
    e.state = "dying";
    e.stateT = 0;
    e.tele && this.scene.remove(e.tele);
    this.kills += 1;
    if (this.perks.lifesteal) this.heal(this.perks.lifesteal * 2);
    const c = this.centre(e, new THREE.Vector3());
    this.fx.burst(c, e.def.color, e.def.boss ? 80 : 22, e.def.boss ? 8 : 4, { up: 3, life: 0.9 });
    playSfx(e.def.boss ? "die" : "pickup");
    // drops: xp shards and coins, like the 2D game
    const xp = Math.round(e.def.xp * this.mul("windfall", 0.2));
    const shards = Math.max(1, Math.round(xp / 5));
    for (let i = 0; i < shards; i++) this.drop("xp", c, xp / shards);
    const coins = Math.min(12, Math.max(1, Math.round(e.def.coins / (e.def.boss ? 6 : 1))));
    for (let i = 0; i < coins; i++) this.drop("coin", c, e.def.boss ? 6 : 1);
    if (Math.random() < 0.06) this.drop("potion", c, 25);
    if (e === this.boss) {
      this.boss = null;
      this.addShake(1);
      this.hud.banner("Boss defeated", e.def.name, "#ffd479");
      // its summons crumble with it
      for (const o of this.alive()) if (o !== e) this.hitEnemy(o, 9999, { silent: true });
    }
  }

  protected updateEnemies(dt: number) {
    const px = this.pos.x;
    const pz = this.pos.z;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 6);
      e.slowT = Math.max(0, e.slowT - dt);
      e.stunT = Math.max(0, e.stunT - dt);
      e.atkCd -= dt;
      if (e.poisonT > 0) {
        e.poisonT -= dt;
        if (Math.floor((e.poisonT + dt) * 2) !== Math.floor(e.poisonT * 2)) this.hitEnemy(e, e.poisonDps * 0.5, { silent: true });
      }
      if (e.state === "dying") {
        e.stateT += dt;
        const k = Math.min(1, e.stateT / 0.45);
        e.model.root.scale.setScalar(1 - k * 0.9);
        e.model.root.position.y = e.y - k * 0.4;
        e.model.root.rotation.z = k * 0.8;
        if (k >= 1) {
          this.scene.remove(e.model.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }
      const dx = px - e.x;
      const dz = pz - e.z;
      const dist = Math.hypot(dx, dz);
      const nx = dx / Math.max(0.01, dist);
      const nz = dz / Math.max(0.01, dist);
      let moveMul = 0;
      if (e.state === "emerge") {
        e.stateT += dt;
        e.y = -e.model.top * (1 - Math.min(1, e.stateT / 0.8));
        if (e.stateT >= 0.8) {
          e.y = 0;
          e.state = "move";
        }
      } else if (e.stunT > 0) {
        // dazed: stars and no movement
        if (Math.random() < dt * 6) this.fx.burst(tmpV.set(e.x, e.model.top + 0.2, e.z), "#fff2a0", 1, 1, { up: 0.5, gravity: 0, life: 0.4 });
      } else if (e.behavior === "boss") {
        moveMul = this.bossBrain(e, dt, dist, nx, nz);
      } else {
        moveMul = this.minionBrain(e, dt, dist, nx, nz);
      }
      // movement, knockback, separation
      const sp = e.speed * (e.slowT > 0 ? 0.45 : 1) * moveMul;
      e.vx = nx * sp;
      e.vz = nz * sp;
      if (e.state === "strike" && e.behavior === "brawler") {
        e.vx = nx * 6.5;
        e.vz = nz * 6.5;
      }
      e.x += (e.vx + e.kx) * dt;
      e.z += (e.vz + e.kz) * dt;
      e.kx *= Math.max(0, 1 - dt * 7);
      e.kz *= Math.max(0, 1 - dt * 7);
      for (const o of this.enemies) {
        if (o === e || o.state === "dying") continue;
        const ox = e.x - o.x;
        const oz = e.z - o.z;
        const d = Math.hypot(ox, oz);
        const min = (e.r + o.r) * 0.85;
        if (d < min && d > 1e-4) {
          const push = ((min - d) / d) * (o.behavior === "boss" ? 1 : 0.5);
          e.x += ox * push;
          e.z += oz * push;
        }
      }
      for (const c of this.world.colliders) this.pushOut(e, e.r * 0.8, c.x, c.z, c.r);
      e.x = Math.max(-HALF + e.r, Math.min(HALF - e.r, e.x));
      e.z = Math.max(-HALF + e.r, Math.min(HALF - e.r, e.z));
      // face the hero
      const want = Math.atan2(dx, dz);
      let diff = want - e.face;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.face += diff * Math.min(1, dt * (e.behavior === "boss" ? 3 : 8));
      // pose
      const m = e.model;
      m.root.position.set(e.x, e.y, e.z);
      m.root.rotation.y = e.face;
      const windup = e.state === "windup" ? Math.min(1, e.stateT / this.windupTime(e)) : 0;
      const strike = e.state === "strike" ? 1 - Math.min(1, e.stateT / 0.3) : 0;
      m.pose({
        t: e.t * (e.slowT > 0 ? 0.5 : 1),
        move: e.stunT > 0 || e.state === "emerge" ? 0 : Math.min(1, moveMul + 0.15),
        windup,
        strike,
        cast: e.action === "summon" ? windup || strike : 0,
      });
      m.tint(e.flash, e.stunT > 0 ? "stun" : e.slowT > 0 ? "frozen" : e.poisonT > 0 ? "poison" : "none");
      m.root.position.y = e.y + m.hover;
    }
  }

  protected windupTime(e: Enemy) {
    if (e.behavior === "boss") return e.action === "slam" ? 1.0 : e.action === "summon" ? 0.9 : 0.55;
    return e.behavior === "brawler" ? 0.45 : 0.15;
  }

  /** slimes pounce, rats bite; returns how much of their speed to use */
  protected minionBrain(e: Enemy, dt: number, dist: number, nx: number, nz: number) {
    const reach = e.r + PLAYER_R + (e.behavior === "brawler" ? 1.3 : 0.35);
    if (e.state === "move") {
      if (dist < reach && e.atkCd <= 0) {
        e.state = "windup";
        e.stateT = 0;
        e.action = "bite";
        return 0;
      }
      return 1;
    }
    e.stateT += dt;
    if (e.state === "windup") {
      if (e.stateT >= this.windupTime(e)) {
        e.state = "strike";
        e.stateT = 0;
        e.hitDone = false;
      }
      return 0;
    }
    // strike
    if (!e.hitDone && dist < e.r + PLAYER_R + 0.45 && this.pos.y < 0.9) {
      e.hitDone = true;
      this.damageHero(e.damage, e.x, e.z);
    }
    if (e.stateT >= 0.3) {
      e.state = "move";
      e.atkCd = e.behavior === "brawler" ? 1.5 : 0.9;
      e.action = null;
    }
    void nx;
    void nz;
    return 0;
  }

  /** Mosswarden Grott: lobs spore volleys, raises bog slimes, slams when you get close */
  protected bossBrain(e: Enemy, dt: number, dist: number, nx: number, nz: number) {
    e.throwCd -= dt;
    e.summonCd -= dt;
    e.slamCd -= dt;
    if (e.state === "move") {
      if (dist < 5 && e.slamCd <= 0) this.bossBegin(e, "slam");
      else if (e.summonCd <= 0) this.bossBegin(e, "summon");
      else if (e.throwCd <= 0 && dist > 4) this.bossBegin(e, "throw");
      // keep a fighting distance: walk in, but not into the hero's face
      return dist > 6 ? 1 : dist < 3.5 ? 0.3 : 0.6;
    }
    e.stateT += dt;
    if (e.state === "windup") {
      if (e.stateT >= this.windupTime(e)) {
        e.state = "strike";
        e.stateT = 0;
        if (e.action === "throw") {
          const lead = 0.9;
          for (let k = -1; k <= 1; k++) {
            const side = k * 1.8;
            const tx = this.pos.x + this.hvx * lead - nz * side;
            const tz = this.pos.z + this.hvz * lead + nx * side;
            this.lobSpore(e, tx, tz, e.damage * 0.6);
          }
          playSfx("swing");
        } else if (e.action === "summon") {
          for (let k = 0; k < 2; k++) {
            const a = e.face + (k ? 1.2 : -1.2);
            const p = this.clampArena(new THREE.Vector3(e.x + Math.sin(a) * 2.6, 0, e.z + Math.cos(a) * 2.6), 1);
            this.spawn(e.def.summon ?? "slime", p.x, p.z);
          }
        } else if (e.action === "slam") {
          e.tele && this.scene.remove(e.tele);
          e.tele = undefined;
          this.addShake(0.9);
          this.fx.ring(e.x, e.z, "#9be36a", 4.8, 0.55, 0.1, 0.4);
          this.fx.burst(tmpV.set(e.x, 0.3, e.z), "#7a6a4a", 50, 7, { up: 3 });
          if (dist < 4.8 && this.pos.y < 0.5) this.damageHero(e.damage, e.x, e.z);
        }
      }
      return 0;
    }
    if (e.stateT >= 0.45) {
      e.state = "move";
      if (e.action === "throw") e.throwCd = 2.6;
      if (e.action === "summon") e.summonCd = e.def.summonEvery ?? 9;
      if (e.action === "slam") e.slamCd = 6.5;
      e.action = null;
    }
    return 0;
  }

  protected bossBegin(e: Enemy, action: "throw" | "summon" | "slam") {
    e.state = "windup";
    e.stateT = 0;
    e.action = action;
    if (action === "slam") {
      const t = this.fx.telegraph(e.x, e.z, "#ff5a4a", 4.8, this.windupTime(e));
      e.tele = t;
    }
    if (action === "summon") this.fx.ring(e.x, e.z, "#7ee0a8", 3, 0.9, 0.1, 0.5);
  }

  protected lobSpore(e: Enemy, tx: number, tz: number, damage: number) {
    const obj = makeSpore(e.def.color);
    const from = new THREE.Vector3(e.x, e.y + 3.4, e.z);
    const flight = 1.1;
    const vel = new THREE.Vector3((tx - from.x) / flight, 0, (tz - from.z) / flight);
    vel.y = (0 - from.y + 0.5 * 14 * flight * flight) / flight;
    obj.position.copy(from);
    this.scene.add(obj);
    this.spores.push({ obj, pos: from, vel, damage });
    this.fx.telegraph(tx, tz, "#9be36a", 1.5, flight);
  }

  protected updateSpores(dt: number) {
    for (let i = this.spores.length - 1; i >= 0; i--) {
      const s = this.spores[i];
      s.vel.y -= 14 * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.obj.position.copy(s.pos);
      s.obj.rotation.x += dt * 5;
      if (Math.random() < 0.5) this.fx.burst(s.pos, "#9be36a", 1, 0.3, { up: 0, gravity: 0, life: 0.4 });
      const nearHero = s.pos.distanceTo(tmpV.set(this.pos.x, this.pos.y + 1, this.pos.z)) < 0.9;
      if (s.pos.y <= 0.1 || nearHero) {
        this.fx.burst(s.pos, "#9be36a", 24, 4, { up: 2 });
        this.fx.ring(s.pos.x, s.pos.z, "#9be36a", 1.6, 0.4);
        if (Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z) < 1.6 && this.pos.y < 1) this.damageHero(s.damage, s.pos.x, s.pos.z);
        this.scene.remove(s.obj);
        this.spores.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- waves

  protected updateWaves(dt: number) {
    if (this.cleared) return;
    if (this.spawnQueue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const id = this.spawnQueue.shift()!;
        if (id === BOSS_ID) this.spawn(id, 0, -HALF + 3);
        else this.spawn(id);
        this.spawnT = 0.45;
      }
      return;
    }
    if (this.alive().length > 0) return;
    if (this.wave >= this.waves.length) {
      this.cleared = true;
      this.openGate();
      setTimeout(() => this.finish(true), 2600);
      return;
    }
    if (this.waveGap <= 0) {
      this.waveGap = this.wave === 0 ? 3 : 5;
      if (this.wave > 0) this.hud.banner(`Wave ${this.wave} cleared`, `Wave ${this.wave + 1} in ${this.waveGap} seconds`);
    }
    this.waveGap -= dt;
    if (this.waveGap <= 0) {
      const w = this.waves[this.wave];
      this.wave += 1;
      const q: string[] = [];
      for (const g of w) for (let k = 0; k < g.count; k++) q.push(g.enemy);
      // boss first so it makes its entrance, the rest shuffled
      const boss = q.filter((id) => id === BOSS_ID);
      const rest = q.filter((id) => id !== BOSS_ID).sort(() => Math.random() - 0.5);
      this.spawnQueue = [...boss, ...rest];
      this.spawnT = boss.length ? 0 : 0.2;
      this.waveGap = 0;
      if (!boss.length) this.hud.banner(`Wave ${this.wave} / ${this.waves.length}`);
    }
  }

  get waveCount() {
    return this.waves.length;
  }
  get monstersLeft() {
    return this.alive().length + this.spawnQueue.length;
  }

  protected openGate() {
    const gate = this.scene.getObjectByName("gate");
    for (const m of this.world.gateGlow) m.emissiveIntensity = 2.2;
    gate?.traverse((o) => {
      if (o.name !== "vine") return;
      const start = o.position.y;
      this.fx.temp(new THREE.Object3D(), 1.2, (k) => {
        o.position.y = start + k * 6;
        o.scale.y = 1 - k * 0.9;
      });
    });
    // collect everything left on the ground
    for (const p of this.pickups) p.pulled = true;
    this.hud.banner("Mossy Gate opens", "Level cleared", "#7ee0a8");
    playSfx("levelup");
  }

  protected finish(won: boolean) {
    if (this.over) return;
    this.over = true;
    this.hud.end({
      won,
      time: this.time,
      kills: this.kills,
      coins: this.coins,
      level: this.level,
      stars: won ? starsForTime(this.time) : 0,
      secrets: this.secrets,
    });
  }

  // ---------------------------------------------------------------- pickups & xp

  protected drop(kind: Pickup["kind"], at: THREE.Vector3, value: number) {
    const obj = kind === "xp" ? makeXpShard() : kind === "coin" ? makeCoin() : makePotion();
    const pos = at.clone();
    pos.y = Math.max(0.4, pos.y);
    obj.position.copy(pos);
    this.scene.add(obj);
    const a = Math.random() * Math.PI * 2;
    const s = rand(1, 2.6);
    this.pickups.push({ obj, kind, value, pos, vel: new THREE.Vector3(Math.cos(a) * s, rand(3, 5), Math.sin(a) * s), t: 0, pulled: false });
  }

  protected updatePickups(dt: number) {
    const magnet = 2.6 + (this.perks.magnet ?? 0) * 1.4;
    const hero = tmpV2.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      const d = p.pos.distanceTo(hero);
      if (!p.pulled && p.t > 0.5 && d < magnet) p.pulled = true;
      if (p.pulled) {
        const sp = 9 + p.t * 4;
        p.vel.copy(hero).sub(p.pos).normalize().multiplyScalar(sp);
        p.pos.addScaledVector(p.vel, dt);
      } else {
        p.vel.y -= 14 * dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.pos.y < 0.35) {
          p.pos.y = 0.35;
          p.vel.set(p.vel.x * 0.4, Math.abs(p.vel.y) * 0.3, p.vel.z * 0.4);
        }
      }
      p.obj.position.copy(p.pos);
      p.obj.position.y += p.pulled ? 0 : Math.sin(p.t * 3 + i) * 0.06;
      p.obj.rotation.y += dt * 3;
      if (d < 0.8 || (p.pulled && d < 1.1)) {
        this.scene.remove(p.obj);
        this.pickups.splice(i, 1);
        if (p.kind === "xp") {
          this.gainXp(p.value);
          playSfx("pickup");
        } else if (p.kind === "coin") {
          this.coins += Math.round(p.value * this.mul("greed", 0.25));
          playSfx("coin");
        } else {
          this.takePotion(p.value);
          playSfx("levelup");
        }
      }
    }
  }

  protected gainXp(n: number) {
    this.xp += n;
    while (this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level += 1;
      this.pendingLevels += 1;
      playSfx("levelup");
      this.fx.burst(tmpV.set(this.pos.x, 1, this.pos.z), "#ffe066", 40, 4, { up: 5 });
    }
  }

  protected updateSecret() {
    const s = this.world.secret;
    if (s.found || Math.hypot(this.pos.x - s.x, this.pos.z - s.z) > 2.2) return;
    s.found = true;
    this.secrets += 1;
    s.light.intensity = 0;
    this.fx.burst(tmpV.set(s.x, 1, s.z), "#ffd479", 60, 5, { up: 5, life: 1.2 });
    const p = new THREE.Vector3(s.x, 0.8, s.z);
    for (let i = 0; i < 10; i++) this.drop("coin", p, 6);
    this.drop("xp", p, 30);
    this.heal(this.maxHp);
    this.hud.banner("Secret found", `${this.secrets} / ${LEVEL.secrets} · hidden cache`, "#ffd479");
    playSfx("evolve");
  }

  // ---------------------------------------------------------------- choices

  protected async levelUpChoice() {
    this.pendingLevels -= 1;
    // like the 2D game: every few levels a new power, otherwise stat perks
    const powerLevel = this.level % 2 === 0 && this.slots.length < 3;
    if (powerLevel) await this.offerPowers(2, `Level ${this.level} · new power`);
    else await this.offerPerks();
  }

  protected async offerPowers(n: number, title: string) {
    const owned = new Set(this.slots.map((s) => s.def.id));
    const pool = POWERS.filter((p) => !owned.has(p.id)).sort(() => Math.random() - 0.5).slice(0, n);
    if (!pool.length) return this.offerPerks();
    this.choosing = true;
    const pick = await this.hud.choose(
      title,
      pool.map((p) => ({ kind: "power", id: p.id, name: p.name, desc: p.desc, color: p.color, icon: p.icon, art: powerArt(p), rank: `${p.cooldown}s cooldown` })),
    );
    this.slots.push({ def: pool[pick], cd: 0, lvl: 1 });
    this.choosing = false;
  }

  protected async offerPerks() {
    const pool = PERK_POOL.filter((p) => (this.perks[p.id] ?? 0) < p.max)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    if (!pool.length) return;
    this.choosing = true;
    const pick = await this.hud.choose(
      `Level ${this.level}`,
      pool.map((p: PerkDef) => ({ kind: "perk", id: p.id, name: p.name, desc: p.desc, color: p.color, icon: p.icon, rank: `Rank ${(this.perks[p.id] ?? 0) + 1} / ${p.max}` })),
    );
    const p = pool[pick];
    this.perks[p.id] = (this.perks[p.id] ?? 0) + 1;
    if (p.id === "vitality") {
      this.maxHp += 20;
      this.hp = this.maxHp;
    }
    this.choosing = false;
  }

  // ---------------------------------------------------------------- powers

  protected updatePowers(dt: number) {
    const rate = this.cdRate();
    for (const s of this.slots) s.cd = Math.max(0, s.cd - dt * rate);
    const i = this.input.power;
    this.input.power = -1;
    if (i >= 0 && this.slots[i] && this.slots[i].cd <= 0) {
      const s = this.slots[i];
      s.cd = s.max = this.castCooldown(s);
      this.castMul = this.tierMul(s);
      this.cast(s.def);
      this.castMul = 1;
    }
    // prism beams
    for (let k = this.beams.length - 1; k >= 0; k--) {
      const b = this.beams[k];
      b.t += dt;
      const eye = this.eye();
      const dir = this.forward();
      const len = 32;
      b.obj.position.copy(eye).addScaledVector(dir, len / 2 + 0.6).add(tmpV.set(0, -0.25, 0));
      b.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      (b.obj.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - Math.pow(b.t / b.dur, 3)) * (0.85 + Math.random() * 0.15);
      b.light.position.copy(eye).addScaledVector(dir, 3);
      for (const e of this.alive()) {
        const c = this.centre(e, tmpV2).sub(eye);
        const along = c.dot(dir);
        if (along < 0 || along > len) continue;
        const off = c.sub(tmpV.copy(dir).multiplyScalar(along)).length();
        if (off < e.model.radius + 0.5) this.hitEnemy(e, b.dps * dt * this.might, { silent: true });
      }
      if (b.t >= b.dur) {
        this.scene.remove(b.obj, b.light);
        this.beams.splice(k, 1);
      }
    }
  }

  protected cast(p: AbilityDef) {
    const M = this.might * this.castMul;
    const f = this.flatForward();
    const hx = this.pos.x;
    const hz = this.pos.z;
    const near = (r: number) => this.alive().filter((e) => Math.hypot(e.x - hx, e.z - hz) < r + e.r);
    // stack names when powers are cast back to back so they do not overlap
    const stack = this.time - this.lastCastAt < 1 ? (this.castStack + 1) % 3 : 0;
    this.castStack = stack;
    this.lastCastAt = this.time;
    this.hud.floater(this.eye().add(this.forward().multiplyScalar(2)).add(new THREE.Vector3(0, 0.28 * stack, 0)), p.name, p.color, 20);
    switch (p.id) {
      case "whirlwind": {
        playSfx("swing");
        for (const e of near(3.8)) {
          const d = Math.max(0.1, Math.hypot(e.x - hx, e.z - hz));
          this.hitEnemy(e, 40 * M, { kx: ((e.x - hx) / d) * 8, kz: ((e.z - hz) / d) * 8 });
        }
        const g = new THREE.Group();
        for (let k = 0; k < 6; k++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.22), glowMat(p.color, 0.9));
          const a = (k / 6) * Math.PI * 2;
          blade.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2);
          blade.rotation.y = -a;
          g.add(blade);
        }
        const torus = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.08, 6, 40), glowMat(p.color, 0.8));
        torus.rotation.x = Math.PI / 2;
        g.add(torus);
        this.fx.temp(g, 0.6, (k) => {
          g.position.set(this.pos.x, 1, this.pos.z);
          g.rotation.y = k * Math.PI * 5;
          g.scale.setScalar(0.6 + k * 0.7);
          g.traverse((o) => ((o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined)?.setValues?.({ opacity: 0.9 * (1 - k) }));
        });
        this.fx.burst(tmpV.set(hx, 1, hz), p.color, 30, 7, { up: 1 });
        break;
      }
      case "arrowstorm": {
        playSfx("shoot");
        const n = 18;
        for (let k = 0; k < n; k++) {
          const a = this.yaw + (k / n) * Math.PI * 2;
          const dir = new THREE.Vector3(-Math.sin(a), 0.02, -Math.cos(a));
          this.shootArrow(new THREE.Vector3(hx, 1.2, hz).addScaledVector(dir, 0.6), dir, 14 * M, 2, p.color, 30);
        }
        this.fx.ring(hx, hz, p.color, 3, 0.4, 1.2);
        break;
      }
      case "dash": {
        const from = new THREE.Vector3(hx, 0, hz);
        const to = this.clampArena(new THREE.Vector3(hx + f.x * 7.5, 0, hz + f.z * 7.5), 0.8);
        for (const e of this.alive()) {
          if (distToSeg(e.x, e.z, from.x, from.z, to.x, to.z) < e.r + 1.4) this.hitEnemy(e, 30 * M, { kx: -f.z * 4, kz: f.x * 4 });
        }
        this.pos.x = to.x;
        this.pos.z = to.z;
        this.invuln = Math.max(this.invuln, 0.4);
        this.fovKick = 1;
        const len = from.distanceTo(to);
        const streak = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, len), glowMat(p.color, 0.6));
        streak.position.copy(from).lerp(to, 0.5).setY(1);
        streak.lookAt(to.x, 1, to.z);
        this.fx.temp(streak, 0.35, (k) => ((streak.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k)));
        this.fx.burst(tmpV.set(to.x, 1, to.z), p.color, 20, 4);
        playSfx("swing");
        break;
      }
      case "nova": {
        for (const e of near(6.5)) this.hitEnemy(e, 12 * M, { slow: 4 });
        this.fx.ring(hx, hz, p.color, 6.5, 0.6, 0.1, 0.35);
        const spikes = new THREE.Group();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.2, 5), new THREE.MeshLambertMaterial({ color: "#bfeaff", emissive: new THREE.Color(p.color), emissiveIntensity: 0.8, transparent: true }));
          s.position.set(Math.cos(a) * 4.5, 0.5, Math.sin(a) * 4.5);
          s.rotation.z = (Math.random() - 0.5) * 0.5;
          spikes.add(s);
        }
        spikes.position.set(hx, 0, hz);
        this.fx.temp(spikes, 1.2, (k) => {
          spikes.scale.set(1, Math.min(1, k * 6) * (1 - Math.max(0, k - 0.7) / 0.3), 1);
        });
        this.fx.burst(tmpV.set(hx, 0.6, hz), "#dff6ff", 40, 7, { up: 1.5 });
        playSfx("crit");
        break;
      }
      case "mend": {
        this.heal(35);
        this.fx.burst(tmpV.set(hx, 0.3, hz), p.color, 50, 1.2, { up: 5, gravity: 2, life: 1 });
        playSfx("levelup");
        break;
      }
      case "chain": {
        const dir = this.aimDir();
        const eye = this.eye();
        let first: Enemy | null = null;
        let bestA = 0.35;
        for (const e of this.alive()) {
          const c = this.centre(e, tmpV).sub(eye);
          if (c.length() > 18) continue;
          const a = dir.angleTo(c);
          if (a < bestA) {
            bestA = a;
            first = e;
          }
        }
        first = first ?? this.nearest(hx, hz, 1, 16)[0] ?? null;
        if (!first) break;
        const chain: Enemy[] = [first];
        while (chain.length < 5) {
          const last = chain[chain.length - 1];
          const next = this.alive()
            .filter((e) => !chain.includes(e))
            .map((e) => ({ e, d: Math.hypot(e.x - last.x, e.z - last.z) }))
            .filter((o) => o.d < 7)
            .sort((a, b) => a.d - b.d)[0];
          if (!next) break;
          chain.push(next.e);
        }
        const pts: THREE.Vector3[] = [this.eye().add(tmpV.set(0.25, -0.25, 0).applyEuler(this.camera.rotation)).add(this.forward().multiplyScalar(0.6))];
        for (const e of chain) pts.push(this.centre(e, new THREE.Vector3()));
        this.lightning(pts, p.color);
        chain.forEach((e) => this.hitEnemy(e, 30 * M, { stun: 0.4 }));
        playSfx("crit");
        break;
      }
      case "meteor": {
        const targets = this.nearest(hx, hz, 3, 20);
        const spots = targets.map((e) => new THREE.Vector3(e.x, 0, e.z));
        while (spots.length < 3) {
          const g = this.aimGround(10);
          spots.push(g.add(new THREE.Vector3(rand(-3, 3), 0, rand(-3, 3))));
        }
        spots.forEach((s, k) => setTimeout(() => this.meteor(s, p.color, 50 * M), k * 220));
        break;
      }
      case "firewall": {
        const cx = hx + f.x * 4.5;
        const cz = hz + f.z * 4.5;
        const zone: Zone = { kind: "fire", x: cx, z: cz, dirX: -f.z, dirZ: f.x, w: 9, d: 1.4, t: 0, dur: 5, dps: 26 * M };
        this.zones.push(zone);
        const g = new THREE.Group();
        const flames: THREE.Mesh[] = [];
        for (let k = 0; k < 14; k++) {
          const u = -4.5 + (k / 13) * 9;
          const fl = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 6), glowMat(k % 2 ? p.color : "#ffd27a", 0.85));
          fl.position.set(u, 0.9, 0);
          g.add(fl);
          flames.push(fl);
        }
        const light = new THREE.PointLight(p.color, 8, 10, 1.4);
        light.position.set(0, 1.2, 0);
        g.add(light);
        g.position.set(cx, 0, cz);
        g.rotation.y = Math.atan2(-f.z, f.x) * -1;
        g.lookAt(cx + f.x, 0, cz + f.z);
        this.fx.temp(g, 5, (k) => {
          const fade = k > 0.85 ? (1 - k) / 0.15 : Math.min(1, k * 8);
          flames.forEach((fl, j) => {
            fl.scale.set(1, fade * (0.8 + Math.sin(this.clock * 14 + j * 1.7) * 0.3), 1);
          });
          light.intensity = 8 * fade;
          if (Math.random() < 0.6) this.fx.burst(tmpV.set(cx + -f.z * rand(-4.5, 4.5), 0.4, cz + f.x * rand(-4.5, 4.5)), "#ffb050", 1, 0.5, { up: 3, gravity: 1, life: 0.6 });
        });
        playSfx("crit");
        break;
      }
      case "prismbeam": {
        const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 32, 10, 1, true), glowMat(p.color, 0.75));
        const light = new THREE.PointLight(p.color, 10, 14, 1.4);
        this.scene.add(obj, light);
        this.beams.push({ t: 0, dur: 1.3, dps: 70, obj, light });
        playSfx("evolve");
        break;
      }
      case "thunderclap": {
        for (const e of near(5.5)) {
          const d = Math.max(0.1, Math.hypot(e.x - hx, e.z - hz));
          this.hitEnemy(e, 25 * M, { stun: 1.8, kx: ((e.x - hx) / d) * 9, kz: ((e.z - hz) / d) * 9 });
        }
        this.fx.ring(hx, hz, "#ffffff", 5.5, 0.45, 0.12, 0.3);
        this.fx.ring(hx, hz, p.color, 4, 0.6, 0.1, 0.5);
        this.addShake(0.6);
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          const r = rand(1, 5);
          const x = hx + Math.cos(a) * r;
          const z = hz + Math.sin(a) * r;
          this.lightning([new THREE.Vector3(x, 14, z), new THREE.Vector3(x, 0, z)], p.color);
        }
        playSfx("die");
        break;
      }
      case "blight": {
        const g = this.aimGround(14);
        this.zones.push({ kind: "blight", x: g.x, z: g.z, dirX: 0, dirZ: 0, w: 3.6, d: 3.6, t: 0, dur: 6, dps: 12 * M });
        const cloud = new THREE.Group();
        const puffs: THREE.Sprite[] = [];
        for (let k = 0; k < 16; k++) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fx.glowTex, color: k % 2 ? p.color : "#4a7a2a", transparent: true, opacity: 0.5, depthWrite: false }));
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 3;
          s.position.set(Math.cos(a) * r, rand(0.3, 1.6), Math.sin(a) * r);
          s.scale.setScalar(rand(1.8, 3.2));
          cloud.add(s);
          puffs.push(s);
        }
        cloud.position.set(g.x, 0, g.z);
        this.fx.temp(cloud, 6, (k) => {
          cloud.rotation.y += 0.01;
          const fade = Math.min(1, k * 6) * (k > 0.8 ? (1 - k) / 0.2 : 1);
          puffs.forEach((s) => (s.material.opacity = 0.45 * fade));
        });
        this.fx.ring(g.x, g.z, p.color, 3.6, 0.5);
        playSfx("hit");
        break;
      }
      case "judgment": {
        const targets = this.nearest(hx, hz, 5, 24);
        if (!targets.length) targets.length = 0;
        targets.forEach((e, k) => {
          const x = e.x;
          const z = e.z;
          this.fx.telegraph(x, z, p.color, 1.6, 0.45);
          setTimeout(() => {
            if (this.over) return;
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 30, 16, 1, true), glowMat(p.color, 0.8));
            pillar.position.set(e.state === "dying" ? x : e.x, 15, e.state === "dying" ? z : e.z);
            this.fx.temp(pillar, 0.6, (kk) => {
              pillar.scale.set(1 - kk * 0.8, 1, 1 - kk * 0.8);
              (pillar.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - kk);
            });
            this.fx.burst(tmpV.set(pillar.position.x, 0.5, pillar.position.z), p.color, 30, 5, { up: 4 });
            for (const o of this.alive()) if (Math.hypot(o.x - pillar.position.x, o.z - pillar.position.z) < 1.4 + o.r) this.hitEnemy(o, 55 * M);
            this.addShake(0.25);
          }, 450 + k * 120);
        });
        playSfx("evolve");
        break;
      }
    }
  }

  protected meteor(spot: THREE.Vector3, color: string, dmg: number) {
    if (this.over) return;
    const fall = 0.8;
    this.fx.telegraph(spot.x, spot.z, color, 3, fall);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.7, 0),
      new THREE.MeshLambertMaterial({ color: "#5a2a1a", emissive: new THREE.Color(color), emissiveIntensity: 1.2, flatShading: true }),
    );
    const light = new THREE.PointLight(color, 6, 9, 1.4);
    rock.add(light);
    const start = new THREE.Vector3(spot.x + 6, 26, spot.z - 6);
    this.fx.temp(
      rock,
      fall,
      (k) => {
        rock.position.lerpVectors(start, spot, k * k);
        rock.rotation.x += 0.2;
        this.fx.burst(rock.position, color, 2, 0.6, { up: 0, gravity: 0, life: 0.5 });
      },
      () => {
        this.fx.burst(tmpV.set(spot.x, 0.4, spot.z), color, 50, 8, { up: 5, life: 0.9 });
        this.fx.ring(spot.x, spot.z, color, 3.2, 0.5, 0.1, 0.4);
        this.addShake(0.5);
        playSfx("die");
        for (const e of this.alive()) {
          const d = Math.hypot(e.x - spot.x, e.z - spot.z);
          if (d < 3 + e.r) this.hitEnemy(e, dmg, { kx: ((e.x - spot.x) / Math.max(0.1, d)) * 6, kz: ((e.z - spot.z) / Math.max(0.1, d)) * 6 });
        }
        // scorch mark
        const scorch = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ color: "#120a06", transparent: true, opacity: 0.7, depthWrite: false }));
        scorch.rotation.x = -Math.PI / 2;
        scorch.position.set(spot.x, 0.04, spot.z);
        this.fx.temp(scorch, 5, (k) => ((scorch.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k)));
      },
    );
  }

  protected lightning(pts: THREE.Vector3[], color: string) {
    const path: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segs = 7;
      for (let s = 0; s < segs; s++) {
        const p = a.clone().lerp(b, s / segs);
        if (s > 0) p.add(new THREE.Vector3(rand(-0.35, 0.35), rand(-0.35, 0.35), rand(-0.35, 0.35)));
        path.push(p);
      }
    }
    path.push(pts[pts.length - 1].clone());
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, false, "catmullrom", 0.1), path.length * 3, 0.05, 4);
    const bolt = new THREE.Mesh(geo, glowMat(color, 1));
    const light = new THREE.PointLight(color, 10, 12, 1.5);
    light.position.copy(pts[pts.length - 1]);
    bolt.add(light);
    this.fx.temp(bolt, 0.28, (k) => {
      (bolt.material as THREE.MeshBasicMaterial).opacity = Math.random() < 0.3 ? 0.2 : 1 - k;
      light.intensity = 10 * (1 - k);
    });
    for (const p of pts.slice(1)) this.fx.burst(p, color, 10, 3, { up: 1, life: 0.35 });
  }

  protected updateZones(dt: number) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t += dt;
      for (const e of this.alive()) {
        let inside: boolean;
        if (z.kind === "fire") {
          const dx = e.x - z.x;
          const dz = e.z - z.z;
          const along = dx * z.dirX + dz * z.dirZ;
          const across = -dx * z.dirZ + dz * z.dirX;
          inside = Math.abs(along) < z.w / 2 + e.r && Math.abs(across) < z.d / 2 + e.r;
        } else {
          inside = Math.hypot(e.x - z.x, e.z - z.z) < z.w + e.r;
        }
        if (!inside) continue;
        if (z.kind === "blight") {
          e.poisonT = Math.max(e.poisonT, 2);
          e.poisonDps = Math.max(e.poisonDps, z.dps);
        } else if (Math.floor((z.t - dt) * 3) !== Math.floor(z.t * 3)) {
          this.hitEnemy(e, z.dps / 3, { silent: true });
        }
      }
      if (z.t >= z.dur) this.zones.splice(i, 1);
    }
  }

  /** screen position of a world point, for floaters and the boss bar */
  project(p: THREE.Vector3) {
    const v = tmpV.copy(p).project(this.camera);
    const c = this.renderer.domElement;
    return { x: (v.x * 0.5 + 0.5) * c.clientWidth, y: (-v.y * 0.5 + 0.5) * c.clientHeight, visible: v.z < 1 && v.z > -1 };
  }

  /** monster positions relative to the hero's view, for the radar */
  radar() {
    const out: { x: number; z: number; boss: boolean; color: string }[] = [];
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    for (const e of this.alive()) {
      const dx = e.x - this.pos.x;
      const dz = e.z - this.pos.z;
      // rotate so "up" on the radar is where we are looking
      out.push({ x: dx * cos - dz * sin, z: dx * sin + dz * cos, boss: e.behavior === "boss", color: e.def.color });
    }
    return out;
  }
}

function segSphere(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number) {
  const ab = tmpV2.copy(b).sub(a);
  const len2 = ab.lengthSq();
  let t = len2 > 0 ? new THREE.Vector3().copy(c).sub(a).dot(ab) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + ab.x * t - c.x;
  const py = a.y + ab.y * t - c.y;
  const pz = a.z + ab.z * t - c.z;
  return px * px + py * py + pz * pz <= r * r;
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
