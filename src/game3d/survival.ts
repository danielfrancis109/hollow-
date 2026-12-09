// Survival mode, first person. A port of the original game's survival rules:
// timed waves that never stop, a roster that widens with time, elite ranks,
// enemy upgrades every wave, boss waves every fifth wave, mega bosses every ten
// minutes, wave events, the Crossroads, milestones, power-up potions, mythic
// relics, money magnets, relic shards, crates and hidden caches, attack forms
// and ability tiers. Numbers come from the original (px are converted with K).
import * as THREE from "three";
import { playSfx } from "@/game/sfx";
import {
  ENEMIES,
  ELITE_RANKS,
  ENEMY_UPGRADES,
  SURVIVAL_BOSSES,
  MEGA_BOSSES,
  ATTACK_FORMS,
  FORM_CAPS,
  SURVIVAL_FORM_XP,
  type AttackFormId,
  type EnemyDef,
  type EnemyUpgradeId,
} from "@/game/config";
import { BUFFS, BUFF_IDS, RARE_BUFF_IDS, type BuffId } from "@/game/buffs";
import { WAVE_EVENTS, EVENT_EVERY, type WaveEventDef, type WaveEventId } from "@/game/events";
import { rollCrossroads, CROSSROADS_EVERY, milestoneAt, type CrossroadCard } from "@/game/crossroads";
import { PERKS, type PerkDef } from "@/game/perks";
import { HERO_FORMS, formForLevel } from "@/game/heroForms";
import { abilityTier, ABILITY_MAX_LEVEL } from "@/game/abilities";
import { buildProp } from "@/game/render3d";
import { BOW, POWERS, powerArt, xpToNext, type AbilityDef } from "./data";
import { Game, PLAYER_R, rand, type Arrow, type Choice, type Enemy, type Hud, type Input, type Pickup, type Slot } from "./game";
import { buildEndless, type EndlessWorld } from "./endless";
import { makeArrow, makeCoin, makePotion, makeXpShard } from "./models";
import { glowMat } from "./fx";
import type { Breakable } from "./world";

/** original px -> metres */
const K = 0.04;
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

type Beh = "chaser" | "brawler" | "shooter" | "lunger" | "swarmer" | "blinker" | "bomber" | "support" | "artillery" | "boss";

interface Sig {
  name: string;
  windup: number;
  /** ground telegraph shown during the wind-up */
  tele?: "cleave" | "slam" | "line" | "none";
  range?: number;
  run: (e: SE) => void;
}

/** a survival monster: the base enemy plus the original's per-monster state */
interface SE extends Enemy {
  beh: Beh;
  rank: number;
  ranged: boolean;
  canSplit: boolean;
  child: boolean;
  hunted: boolean;
  mega: boolean;
  shootCd: number;
  aimT: number;
  lungeT: number;
  dashT: number;
  dashX: number;
  dashZ: number;
  blinkT: number;
  healT: number;
  fuse: number;
  sigT: number;
  sigIdx: number;
  sig: Sig | null;
  sigTele?: THREE.Object3D;
  summonT: number;
  slamT: number;
  chargeT: number;
  beamT: number;
  phase: number;
  invulnT: number;
  contactCd: number;
  hitCd: number;
  strafe: number;
}

interface Bullet {
  obj: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  dmg: number;
  life: number;
  chill: boolean;
  r: number;
  boss: boolean;
}

interface Lob {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dmg: number;
  r: number;
  color: string;
  zone?: { dur: number; dps: number; chill?: boolean };
  boss: boolean;
}

interface Hazard {
  x: number;
  z: number;
  r: number;
  t: number;
  delay: number;
  dur: number;
  dps: number;
  /** one-off blast when the delay runs out (meteors, eruptions) */
  burst: number;
  chill: boolean;
  color: string;
  obj?: THREE.Mesh;
  tick: number;
  boss: boolean;
}

interface EBeam {
  e: SE;
  t: number;
  dur: number;
  ang: number;
  spin: number;
  dmg: number;
  obj: THREE.Mesh;
}

export interface SurvivalResult {
  time: number;
  wave: number;
  kills: number;
  score: number;
  coins: number;
  level: number;
  best: { score: number; wave: number; time: number };
  newBest: boolean;
}

export interface SurvivalHud extends Hud {
  survivalEnd(r: SurvivalResult): void;
  /** a line in the notification feed under the wave panel */
  notify(text: string, color: string, size?: number): void;
}

const LABEL_CACHE = new Map<string, THREE.SpriteMaterial>();
function iconSprite(icon: string, color: string, size = 0.62) {
  const key = icon + color;
  let m = LABEL_CACHE.get(key);
  if (!m) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, color);
    g.addColorStop(0.55, color + "aa");
    g.addColorStop(1, color + "00");
    x.fillStyle = g;
    x.beginPath();
    x.arc(64, 64, 62, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "rgba(20,12,34,.82)";
    x.beginPath();
    x.arc(64, 64, 38, 0, Math.PI * 2);
    x.fill();
    x.font = "52px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = "#fff";
    x.fillText(icon, 64, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false });
    LABEL_CACHE.set(key, m);
  }
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

const BULLET_GEO = new THREE.SphereGeometry(1, 10, 8);
const BULLET_MATS = new Map<string, THREE.MeshBasicMaterial>();
function bulletMat(color: string) {
  let m = BULLET_MATS.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, fog: false });
    BULLET_MATS.set(color, m);
  }
  return m;
}

const BEST_KEY = "hollowrun3d-survival-best";
function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw) return JSON.parse(raw) as SurvivalResult["best"];
  } catch {
    /* storage unavailable */
  }
  return { score: 0, wave: 0, time: 0 };
}
function saveBest(b: SurvivalResult["best"]) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(b));
  } catch {
    /* storage unavailable */
  }
}

export class SurvivalGame extends Game {
  override readonly mode = "survival" as const;
  override slotCap = 3;
  private ew: EndlessWorld;
  private shud: SurvivalHud;

  // director
  override wave = 0;
  nextWaveT = 20;
  difficulty = 1;
  readonly upgrades: EnemyUpgradeId[] = [];
  private bossTier = 0;
  private megaTier = 0;
  event: WaveEventDef | null = null;
  private lastEvent: WaveEventId | null = null;
  eventBannerT = 0;
  private huntReward = 0;
  private queue: string[] = [];
  private queueT = 0;
  private fieldClear = false;
  private ringAt: { x: number; z: number; r: number } | null = null;

  // run
  score = 0;
  private streak = 0;
  private streakT = 0;
  bestStreak = 0;
  magnets = 0;
  shardsHeld = 0;
  shardsSpawned = 0;
  private shardT = 15;
  revives = 0;
  private shardSetDone = false;
  readonly buffs = new Map<BuffId, { t: number; max: number }>();
  private buffT = rand(14, 24);
  private relicT = rand(60, 180);
  readonly forms: Record<AttackFormId, number> = { multishot: 0, pierce: 0, ricochet: 0, orbit: 0, poison: 0, rapid: 0, crit: 0 };
  readonly cross = { dmgMul: 1, goldMul: 1, xpMul: 1, speedMul: 1, enemySpeed: 1, enemyHp: 1, shots: 0, crit: 0, shoveCd: 1 };
  weaponXp = 0;
  weaponForm = 0;
  heroForm = 0;
  private chillT = 0;
  private auraT = 0;
  private phoenixT = 0;
  private thornT = 0;
  private starT = 0;
  private orbitA = 0;
  private orbitObjs: THREE.Mesh[] = [];
  private clone: { obj: THREE.Group; x: number; z: number; cd: number } | null = null;

  // hostile stuff
  private bullets: Bullet[] = [];
  private lobs: Lob[] = [];
  private hazards: Hazard[] = [];
  private ebeams: EBeam[] = [];

  constructor(canvas: HTMLCanvasElement, hud: SurvivalHud, input: Input) {
    super(canvas, hud, input, (scene) => buildEndless(scene));
    this.shud = hud;
    this.ew = this.world as EndlessWorld;
    this.pos.set(0, 0, 0);
  }

  // ---------------------------------------------------------------- lifecycle

  override async start() {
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
    await this.offerPowers(3, "Choose your first power");
    this.hud.banner("Survival", `${this.ew.biome.name} · survive as long as you can`, "#c08bff");
    // a first pack is already prowling when the run starts
    this.spawnBatch(4);
  }

  // ---------------------------------------------------------------- frame

  override update(dt: number) {
    const slow = this.buffs.has("timewarp") ? 0.2 : 1;
    this.time += dt;
    this.clock += dt;
    const changed = this.ew.follow(this.pos.x, this.pos.z, this.time);
    if (changed) this.hud.banner(changed.name, "The land shifts around you", changed.accent);
    this.world.update(this.clock);
    this.updateHero(dt);
    this.updateWeapon(dt);
    this.updatePowers(dt);
    this.updateDirector(dt);
    this.updateBuffs(dt);
    this.updateEnemies(dt * slow);
    this.updateArrows(dt);
    this.updateHostile(dt * slow);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.fx.update(dt);
    this.placeCamera(dt);
    this.streakT -= dt;
    if (this.streakT <= 0) this.streak = 0;
    if (this.pendingLevels > 0 && !this.choosing) void this.levelUpChoice();
  }

  // ---------------------------------------------------------------- stats

  private get hf() {
    return HERO_FORMS[this.heroForm];
  }
  override moveMul() {
    let m = this.cross.speedMul * this.hf.speed;
    if (this.buffs.has("haste")) m *= 1.45;
    if (this.buffs.has("boots")) m *= 1.75;
    if (this.buffs.has("bloodrage")) m *= 1.6;
    if (this.chillT > 0) m *= 0.6;
    return m;
  }
  override shoveCooldown() {
    return 5 * this.cross.shoveCd;
  }
  override cdRate() {
    if (this.buffs.has("unbound")) return 1000;
    return this.buffs.has("clarity") ? 3 : 1;
  }
  override castCooldown(s: Slot) {
    return s.def.cooldown * abilityTier(s.def, s.lvl).cd;
  }
  override tierMul(s: Slot) {
    return abilityTier(s.def, s.lvl).dmg;
  }

  /** the bow's numbers, exactly as the original computes them */
  weaponStats() {
    const form = this.weaponForm;
    let dmg =
      BOW.damage *
      (1 + form * 0.132) *
      (1 + (this.level - 1) * 0.042) *
      Math.pow(1.12, this.perks.might ?? 0) *
      this.cross.dmgMul *
      this.hf.dmg;
    if (this.buffs.has("power")) dmg *= 1.7;
    if (this.buffs.has("berserk")) dmg *= 3;
    if (this.buffs.has("bloodrage")) dmg *= 2.5;
    let cd = (BOW.cooldown * 1.15) / 1000;
    cd *= Math.pow(0.85, this.forms.rapid) * Math.pow(0.92, this.perks.alacrity ?? 0);
    if (this.buffs.has("rapid")) cd *= 0.55;
    if (this.buffs.has("bloodrage")) cd /= 1.6;
    const count = Math.min(7, 1 + (this.buffs.has("surge") ? 2 : 0) + Math.floor(this.forms.multishot * 0.7) + (form >= 3 ? 1 : 0) + this.cross.shots);
    const crit = 0.03 + (this.buffs.has("fury") ? 0.5 : 0) + this.forms.crit * 0.12 + (this.perks.keen ?? 0) * 0.08 + this.cross.crit + this.hf.crit;
    return { dmg, cd, count, pierce: 1 + this.forms.pierce, crit, speed: 34 * (1 + (this.perks.velocity ?? 0) * 0.14), life: 1.8 * (1 + (this.perks.reach ?? 0) * 0.14) };
  }

  get formName() {
    return BOW.forms[this.weaponForm] ?? BOW.name;
  }

  // ---------------------------------------------------------------- the bow

  override updateWeapon(dt: number) {
    const st = this.weaponStats();
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.drawT += dt;
    const drawn = Math.min(1, this.drawT / Math.max(0.15, st.cd * 0.9));
    this.bow.setDraw(this.drawT < 0.08 ? 0 : drawn, this.drawT > 0.12);
    const silenced = !!this.event?.noAuto;
    this.pickTarget(dt);
    if (this.wantsFire() && this.fireCd <= 0 && !silenced) {
      this.fireCd = st.cd;
      this.drawT = 0;
      const dir = this.aimDir();
      const origin = this.muzzle();
      const yaw = Math.atan2(-dir.x, -dir.z);
      for (let i = 0; i < st.count; i++) {
        const off = (i - (st.count - 1) / 2) * BOW.spread * 0.55;
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
        const a = this.shootArrow(origin.clone(), d, st.dmg, st.pierce - 1, this.buffs.has("bloodrage") ? "#ff2d3d" : BOW.color, st.speed);
        a.ricochet = this.forms.ricochet;
        a.poison = this.forms.poison > 0;
        a.crit = st.crit;
        a.life = st.life;
        void yaw;
      }
      playSfx("shoot");
    }
    this.updateOrbit(dt, st.dmg);
    this.updateClone(dt, st);
  }

  override onArrowHit(a: Arrow, e: Enemy) {
    // Shatter Shot: the arrow throws off fragments where it lands
    const n = this.perks.shatter ?? 0;
    if (!n || a.damage < 1 || (a as Arrow & { frag?: boolean }).frag) return;
    const c = this.centre(e, new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      const ang = Math.atan2(a.vel.x, a.vel.z) + (i % 2 ? 1 : -1) * (0.5 + 0.3 * i);
      const d = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
      const f = this.shootArrow(c.clone().addScaledVector(d, e.model.radius + 0.2), d, a.damage * 0.4, 0, "#ffb37a", 26) as Arrow & { frag?: boolean };
      f.frag = true;
      f.life = 0.5;
      f.hit.add(e);
    }
  }

  private updateOrbit(dt: number, dmg: number) {
    const n = this.forms.orbit;
    while (this.orbitObjs.length < n) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 4), glowMat("#c9e37a", 0.9));
      m.rotation.z = Math.PI / 2;
      this.scene.add(m);
      this.orbitObjs.push(m);
    }
    if (!n) return;
    this.orbitA += dt * 3.2;
    const R = 62 * K;
    this.orbitObjs.forEach((m, i) => {
      const a = this.orbitA + (i * Math.PI * 2) / n;
      const x = this.pos.x + Math.cos(a) * R;
      const z = this.pos.z + Math.sin(a) * R;
      m.position.set(x, this.pos.y + 1, z);
      m.rotation.y = -a;
      for (const e of this.alive() as SE[]) {
        if (e.hitCd > 0 || e.state === "emerge") continue;
        if (Math.hypot(e.x - x, e.z - z) < e.r + 10 * K) {
          this.hitEnemy(e, dmg * 0.5, { silent: true });
          e.hitCd = 0.25;
        }
      }
    });
  }

  private updateClone(dt: number, st: ReturnType<SurvivalGame["weaponStats"]>) {
    if (!this.buffs.has("clone")) {
      if (this.clone) {
        this.scene.remove(this.clone.obj);
        this.clone = null;
      }
      return;
    }
    if (!this.clone) {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: "#3b2a5c", emissive: new THREE.Color(BUFFS.clone.color), emissiveIntensity: 0.9, transparent: true, opacity: 0.75 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 4, 10), mat);
      body.position.y = 0.75;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat);
      head.position.y = 1.5;
      g.add(body, head);
      this.scene.add(g);
      this.clone = { obj: g, x: this.pos.x - 1.6, z: this.pos.z, cd: 0.4 };
    }
    const c = this.clone;
    const target = this.nearest(c.x, c.z, 1, 25)[0];
    const tx = target ? target.x : this.pos.x - 2;
    const tz = target ? target.z : this.pos.z + 1.6;
    const d = Math.hypot(tx - c.x, tz - c.z);
    const keep = target ? 8 : 0.5;
    if (d > keep) {
      const sp = 5 * this.moveMul() * 1.05;
      c.x += ((tx - c.x) / d) * sp * dt;
      c.z += ((tz - c.z) / d) * sp * dt;
    }
    c.obj.position.set(c.x, Math.sin(this.clock * 3) * 0.06, c.z);
    c.obj.rotation.y = Math.atan2(tx - c.x, tz - c.z);
    c.cd -= dt;
    if (target && c.cd <= 0) {
      c.cd = st.cd * 1.15;
      const from = new THREE.Vector3(c.x, 1.3, c.z);
      const to = this.centre(target, new THREE.Vector3());
      const shots = Math.min(3, st.count);
      for (let i = 0; i < shots; i++) {
        const dir = to.clone().sub(from).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (shots - 1) / 2) * 0.14);
        this.shootArrow(from.clone(), dir, st.dmg * 0.7, 0, BUFFS.clone.color, 28);
      }
    }
  }

  // ---------------------------------------------------------------- hero

  override clampArena(p: THREE.Vector3, pad = 0.6) {
    // the Gauntlet Ring is the only wall in survival
    const r = this.ringAt;
    if (r && p === this.pos) {
      const dx = p.x - r.x;
      const dz = p.z - r.z;
      const d = Math.hypot(dx, dz);
      const max = r.r - pad;
      if (d > max) {
        p.x = r.x + (dx / d) * max;
        p.z = r.z + (dz / d) * max;
      }
    }
    return p;
  }

  override damageHero(amount: number, fromX: number, fromZ: number, fromBoss = false) {
    if (this.invuln > 0 || this.over) return;
    if (this.buffs.has("shield")) {
      this.invuln = 0.5;
      this.fx.ring(this.pos.x, this.pos.z, BUFFS.shield.color, 1.4, 0.3, 1);
      playSfx("hit");
      return;
    }
    if (Math.random() < Math.min(0.6, (this.perks.evasion ?? 0) * 0.06)) {
      this.invuln = 0.3;
      this.shud.notify("Dodged", "#a5f3ff", 16);
      return;
    }
    amount *= Math.pow(0.92, this.perks.guard ?? 0);
    if (this.buffs.has("iron")) amount *= 0.5;
    if (this.buffs.has("titan")) amount *= 0.1;
    let dmg = Math.max(1, Math.round(amount));
    if (fromBoss) {
      // bosses can never one-shot the hero: a blow is capped at 45% of max health and leaves 1 hp
      dmg = Math.min(dmg, Math.max(1, Math.floor(this.maxHp * 0.45)));
      if (dmg >= this.hp && this.hp > 1) dmg = this.hp - 1;
    }
    this.hp -= dmg;
    this.invuln = 0.7;
    this.streak = 0;
    this.addShake(0.5);
    playSfx("hurt");
    const ang = Math.atan2(fromX - this.pos.x, fromZ - this.pos.z);
    const ahead = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw));
    this.hud.hurt(ahead - ang);
    if (this.hp <= 0) {
      if (this.revives > 0) {
        // the completed relic pulls you back up once
        this.revives -= 1;
        this.hp = Math.round(this.maxHp * 0.6);
        this.invuln = 3;
        this.hud.banner("Revived", "The relic shatters to save you", "#ffd479");
        this.fx.ring(this.pos.x, this.pos.z, "#ffd479", 8, 0.7, 0.1, 0.5);
        for (const e of this.alive()) {
          const d = Math.max(0.1, Math.hypot(e.x - this.pos.x, e.z - this.pos.z));
          if (d < 8) this.hitEnemy(e, 40, { kx: ((e.x - this.pos.x) / d) * 14, kz: ((e.z - this.pos.z) / d) * 14, stun: 1, silent: true });
        }
        playSfx("evolve");
        return;
      }
      this.hp = 0;
      this.finish(false);
    }
  }

  // ---------------------------------------------------------------- director

  private updateDirector(dt: number) {
    // spawn queue: one monster every 0.18 s
    if (this.queue.length) {
      this.queueT -= dt;
      while (this.queueT <= 0 && this.queue.length) {
        this.queueT += 0.18;
        this.spawnAround(this.queue.shift()!);
      }
    }
    this.nextWaveT -= dt;
    const alive = this.alive().length;
    if (this.wave > 0 && alive === 0 && this.queue.length === 0 && this.nextWaveT > 5 && !this.fieldClear) {
      this.fieldClear = true;
      this.nextWaveT = 5;
      this.hud.banner("Field clear", "Next wave in 5", "#7ee0a8");
    }
    if (this.nextWaveT <= 0) this.nextWave();
    // a megaboss on the clock even mid-wave? no: only when a wave starts, like the original
    this.eventBannerT = Math.max(0, this.eventBannerT - dt);
    // relic shards surface one at a time
    if (!this.shardSetDone && this.shardsSpawned < 5) {
      this.shardT -= dt;
      if (this.shardT <= 0) {
        this.shardT = 15;
        this.shardsSpawned += 1;
        const p = this.around(220, 420);
        this.drop("shard", p, 1);
        this.shud.notify(`Relic shard ${this.shardsSpawned}/5 surfaced!`, "#ffd479", 17);
      }
    }
    // the hunted runner escapes if the wave ends
    if (this.event?.hunt) {
      const h = (this.alive() as SE[]).find((e) => e.hunted);
      if (h && Math.random() < dt * 3) this.fx.burst(tmpV.set(h.x, h.model.top + 0.4, h.z), "#8ff0ff", 2, 1, { up: 2, gravity: 0, life: 0.5 });
    }
  }

  private nextWave() {
    this.fieldClear = false;
    if (this.wave > 0) {
      this.difficulty += 0.22;
      const avail = ENEMY_UPGRADES.filter((u) => !this.upgrades.includes(u.id));
      if (avail.length) {
        const u = pick(avail);
        this.upgrades.push(u.id);
        this.shud.notify(`Monsters gain ${u.name}!`, "#ff8080", 20);
      } else {
        this.shud.notify("Monsters grow stronger!", "#ff8080", 20);
      }
    }
    this.wave += 1;
    // mega bosses are on the clock (every 10 minutes); bosses every fifth wave
    let bossNote = "";
    if (Math.floor(this.time / 600) > this.megaTier) {
      const id = MEGA_BOSSES[this.megaTier % MEGA_BOSSES.length];
      this.megaTier += 1;
      this.queue.push(id);
      bossNote = "mega";
    } else if (this.wave % 5 === 0) {
      const id = SURVIVAL_BOSSES[Math.min(SURVIVAL_BOSSES.length - 1, this.bossTier)];
      this.bossTier += 1;
      this.queue.push(id);
      bossNote = "boss";
    }
    this.rollEvent();
    const base = 4 + Math.floor(this.wave * 2.2);
    this.spawnBatch(Math.max(1, Math.round(base * (this.event?.spawnMul ?? 1))));
    this.nextWaveT = 45;
    if (!bossNote) {
      if (this.event) this.hud.banner(this.event.name, this.event.sub, this.event.color);
      else this.hud.banner(`Wave ${this.wave}`, this.upgrades.length ? `Monsters: ${this.upgrades.map((u) => ENEMY_UPGRADES.find((x) => x.id === u)!.name).join(" · ")}` : "", "#f1ecff");
    }
    if (this.wave % CROSSROADS_EVERY === 0) void this.offerCrossroads();
    this.payMilestone();
  }

  private rollEvent() {
    if (this.event) {
      // surviving an event wave pays its bounty
      this.coins += this.event.reward;
      this.score += this.event.reward;
      this.shud.notify(`${this.event.name} cleared +${this.event.reward}g`, this.event.color, 18);
      if (this.event.card) void this.offerBuild(`${this.event.name} reward`);
      if (this.event.ring) {
        this.ew.clearRing();
        this.ringAt = null;
      }
      for (const e of this.alive() as SE[]) e.hunted = false;
    }
    this.event = null;
    if (this.wave % EVENT_EVERY !== 0) return;
    const pool = WAVE_EVENTS.filter((e) => e.id !== this.lastEvent);
    const ev = pick(pool);
    this.event = ev;
    this.lastEvent = ev.id;
    this.eventBannerT = 7;
    this.huntReward = ev.reward;
    playSfx("evolve");
    if (ev.chests) {
      for (let i = 0; i < ev.chests; i++) {
        const a = (i / ev.chests) * Math.PI * 2 + Math.random();
        const r = rand(220, 480) * K;
        this.placeChest(this.pos.x + Math.cos(a) * r, this.pos.z + Math.sin(a) * r, false);
      }
    }
    if (ev.ring) {
      this.ringAt = { x: this.pos.x, z: this.pos.z, r: ev.ring * K };
      this.ew.setRing(this.pos.x, this.pos.z, ev.ring * K, ev.color);
    }
  }

  private spawnBatch(n: number) {
    for (let i = 0; i < n; i++) this.queue.push(this.rosterId());
  }

  private rosterId() {
    const t = this.time;
    const pool: string[] = ["slime", "rat"];
    if (t > 20) pool.push("mite");
    if (t > 30) pool.push("gnat", "spitter");
    if (t > 60) pool.push("archer", "ghoul", "bomber");
    if (t > 100) pool.push("wisp", "sniper", "harrier");
    if (t > 140) pool.push("stalker");
    if (t > 150) pool.push("brute", "hexer");
    if (t > 190) pool.push("warlock", "mortar");
    if (t > 220) pool.push("knight", "frostshade");
    if (t > 270) pool.push("voidling");
    if (t > 320) pool.push("golem");
    if (t > 380) pool.push("bulwark");
    return pick(pool);
  }

  private rollElite(def: EnemyDef) {
    if (def.boss) return -1;
    const t = this.time;
    const chance = Math.min(0.35, Math.max(0, (t - 90) / 900));
    if (Math.random() >= chance) return -1;
    const roll = Math.random();
    if (t > 420 && roll < 0.2) return 2;
    if (t > 240 && roll < 0.45) return 1;
    return 0;
  }

  /** a point on a ring around the hero, px radii from the original */
  private around(minPx: number, maxPx: number) {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(minPx, maxPx) * K;
      const p = new THREE.Vector3(this.pos.x + Math.cos(a) * r, 0.5, this.pos.z + Math.sin(a) * r);
      if (!this.ew.solidsNear(p.x, p.z, 1).some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r + 0.8)) {
        if (this.ringAt) this.clampToRing(p, 1.2);
        return p;
      }
    }
    return new THREE.Vector3(this.pos.x + 6, 0.5, this.pos.z);
  }

  private clampToRing(p: { x: number; z: number }, pad: number) {
    const r = this.ringAt!;
    const dx = p.x - r.x;
    const dz = p.z - r.z;
    const d = Math.hypot(dx, dz);
    if (d > r.r - pad) {
      p.x = r.x + (dx / Math.max(0.01, d)) * (r.r - pad);
      p.z = r.z + (dz / Math.max(0.01, d)) * (r.r - pad);
    }
  }

  private spawnAround(id: string) {
    const p = this.around(380, 520);
    return this.spawnS(id, p.x, p.z);
  }

  private spawnS(id: string, x: number, z: number, o: { child?: boolean; scale?: number; noElite?: boolean } = {}): SE {
    const def = ENEMIES[id] ?? ENEMIES.slime;
    const rankIdx = o.noElite || o.child ? -1 : this.rollElite(def);
    const rank = rankIdx >= 0 ? ELITE_RANKS[rankIdx] : null;
    const up = this.upgrades;
    const scale = (rank?.scale ?? 1) * (o.scale ?? 1);
    const e = this.spawn(id, x, z, scale) as SE;
    const mega = !!def.mega;
    e.maxHp = e.hp =
      def.hp * this.difficulty * (up.includes("shielded") ? 1.5 : 1) * this.cross.enemyHp * (this.event?.hpMul ?? 1) * (rank?.hp ?? 1) * (o.child ? 0.5 : 1);
    e.speed = def.speed * K * (up.includes("swift") ? 1.28 : 1) * this.cross.enemySpeed * (rank?.speed ?? 1);
    e.damage = def.damage * (up.includes("vicious") ? 1.35 : 1) * (rank?.damage ?? 1) * (1 + (this.difficulty - 1) * 0.4) * (mega ? 0.75 : 1);
    e.beh = def.boss ? "boss" : ((def.behavior ?? "chaser") as Beh);
    e.behavior = def.boss ? "boss" : e.beh === "brawler" ? "brawler" : "chaser";
    e.rank = rankIdx;
    e.ranged = !!def.ranged || up.includes("ranged");
    e.canSplit = up.includes("splitting") && !def.boss && !o.child;
    e.child = !!o.child;
    e.hunted = !!this.event?.hunt && !def.boss && !(this.enemies as SE[]).some((x) => x.hunted && x.state !== "dying");
    e.mega = mega;
    e.shootCd = rand(0.8, 2.2);
    e.aimT = 0;
    e.lungeT = rand(0.5, 2);
    e.dashT = 0;
    e.dashX = e.dashZ = 0;
    e.blinkT = def.blinkEvery ?? 0;
    e.healT = def.healEvery ?? 0;
    e.fuse = 0;
    e.sigT = rand(2.5, 4.5);
    e.sigIdx = Math.floor(Math.random() * 3);
    e.sig = null;
    e.summonT = def.summonEvery ?? 0;
    e.slamT = def.slamEvery ?? 0;
    e.chargeT = def.chargeEvery ?? 0;
    e.beamT = def.beamEvery ?? 0;
    e.phase = 0;
    e.invulnT = mega ? 1.2 : 0;
    e.contactCd = 0.6;
    e.hitCd = 0;
    e.strafe = Math.random() < 0.5 ? 1 : -1;
    if (e.hunted) {
      // the marked runner is always an elite
      e.rank = Math.max(1, e.rank);
      e.maxHp = e.hp = e.hp * 2.5;
      this.hud.banner("THE HUNT", `${def.name} is fleeing — run it down`, "#8ff0ff");
    }
    if (def.boss) {
      this.boss = e;
      if (mega) this.hud.banner(def.name.toUpperCase(), def.title ?? "Raid boss", def.color);
    }
    return e;
  }

  private payMilestone() {
    const m = milestoneAt(this.wave);
    if (!m) return;
    this.coins += m.gold;
    this.score += m.gold;
    this.hud.banner(`Wave ${this.wave} milestone`, `${m.label} · +${m.gold} gold`, "#ffd479");
    if (m.chest) this.placeChest(this.pos.x + this.flatForward().x * 3, this.pos.z + this.flatForward().z * 3, true);
    if (m.xp) this.gainWeaponXp(m.xp);
  }

  private placeChest(x: number, z: number, big: boolean) {
    const g = buildProp("cache", "#ffd479", x * 3 + z);
    const s = big ? 1.05 : 0.8;
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    const light = new THREE.PointLight("#ffd479", 2.5, 6, 1.6);
    light.position.set(0, 1.4 / s, 0);
    g.add(light);
    const b: Breakable & { chest?: "big" | "small" } = { x, z, r: 0.7, hp: big ? 4 : 2, kind: "cache", group: g, rich: true, broken: false, hitT: 0, baseScale: s };
    b.chest = big ? "big" : "small";
    this.ew.addChest(b);
    this.fx.ring(x, z, "#ffd479", 1.6, 0.8);
  }

  // ---------------------------------------------------------------- choices

  override async levelUpChoice() {
    this.pendingLevels -= 1;
    // hero forms every 10 levels
    const f = formForLevel(this.level);
    if (f && f.index > this.heroForm) {
      this.heroForm = f.index;
      const before = this.maxHp;
      this.maxHp = Math.round(this.maxHp * (f.hp / HERO_FORMS[f.index - 1].hp));
      this.hp += this.maxHp - before;
      this.hud.banner(f.name, f.desc, f.color);
      this.hero.setColor(f.color);
      playSfx("evolve");
    }
    // weapon form follows hero level (every 5) or weapon xp, whichever is further
    this.refreshWeaponForm();
    // every third level a special: a new one or a tier up of one you own
    if (this.level % 3 === 0) await this.offerAbility();
    else await this.offerBuild(`Level ${this.level}`);
  }

  private refreshWeaponForm() {
    const byLvl = Math.min(4, Math.floor((this.level - 1) / 5));
    let byXp = 0;
    for (let i = 0; i < SURVIVAL_FORM_XP.length; i++) if (this.weaponXp >= SURVIVAL_FORM_XP[i]) byXp = i;
    const f = Math.max(byLvl, byXp);
    if (f > this.weaponForm) {
      this.weaponForm = f;
      this.hud.banner(BOW.forms[f], "Your bow evolves", BOW.color);
      playSfx("evolve");
    }
  }

  private gainWeaponXp(n: number) {
    this.weaponXp += n;
    this.refreshWeaponForm();
  }

  private async offerAbility() {
    const owned = new Map(this.slots.map((s) => [s.def.id, s]));
    const opts: { def: AbilityDef; up: Slot | null }[] = [];
    if (this.slots.length < this.slotCap) for (const p of POWERS) if (!owned.has(p.id)) opts.push({ def: p, up: null });
    for (const s of this.slots) if (s.lvl < ABILITY_MAX_LEVEL) opts.push({ def: s.def, up: s });
    if (!opts.length) return this.offerBuild(`Level ${this.level}`);
    const chosen = opts.sort(() => Math.random() - 0.5).slice(0, 2);
    this.choosing = true;
    const pickI = await this.hud.choose(
      `Level ${this.level} · special`,
      chosen.map((o) => {
        const tier = abilityTier(o.def, o.up ? o.up.lvl + 1 : 1);
        return {
          kind: "power" as const,
          id: o.def.id,
          name: tier.name,
          desc: o.up ? `Upgrade: ×${tier.dmg} damage, ${Math.round((1 - tier.cd) * 100)}% faster cooldown` : o.def.desc,
          color: tier.color,
          icon: o.def.icon,
          art: powerArt(o.def),
          rank: o.up ? `Level ${o.up.lvl + 1} / ${ABILITY_MAX_LEVEL}` : `New · ${o.def.cooldown}s cooldown`,
        };
      }),
    );
    const c = chosen[pickI];
    if (c.up) c.up.lvl += 1;
    else this.slots.push({ def: c.def, cd: 0, lvl: 1 });
    this.choosing = false;
  }

  /** two build cards: attack forms and perks, both capped like the original */
  private async offerBuild(title: string) {
    type Card = { kind: "form"; id: AttackFormId; name: string; desc: string } | { kind: "perk"; p: PerkDef };
    const pool: Card[] = [];
    for (const f of ATTACK_FORMS) if (this.forms[f.id] < FORM_CAPS[f.id] && (f.id !== "multishot" || this.level >= 8)) pool.push({ kind: "form", id: f.id, name: f.name, desc: f.desc });
    for (const p of PERKS) if ((this.perks[p.id] ?? 0) < p.max) pool.push({ kind: "perk", p });
    if (!pool.length) return;
    const cards = pool.sort(() => Math.random() - 0.5).slice(0, 2);
    this.choosing = true;
    const i = await this.hud.choose(
      title,
      cards.map((c): Choice =>
        c.kind === "form"
          ? { kind: "perk", id: c.id, name: c.name, desc: c.desc, color: "#c9e37a", icon: FORM_ICON[c.id], rank: `Attack form · ${this.forms[c.id] + 1} / ${FORM_CAPS[c.id]}` }
          : { kind: "perk", id: c.p.id, name: c.p.name, desc: c.p.desc, color: c.p.color, icon: c.p.icon, rank: `Rank ${(this.perks[c.p.id] ?? 0) + 1} / ${c.p.max}` },
      ),
    );
    const c = cards[i];
    if (c.kind === "form") this.forms[c.id] += 1;
    else this.applyPerk(c.p);
    this.choosing = false;
  }

  private applyPerk(p: PerkDef) {
    this.perks[p.id] = (this.perks[p.id] ?? 0) + 1;
    if (p.id === "vitality") {
      this.maxHp += 20;
      this.hp = this.maxHp;
    }
  }

  private async offerCrossroads() {
    // wait for any level-up card to close first
    while (this.choosing) await new Promise((r) => setTimeout(r, 120));
    const cards = rollCrossroads();
    this.choosing = true;
    const i = await this.hud.choose(
      "The Crossroads",
      cards.map((c) => ({ kind: "perk" as const, id: c.id, name: c.name, desc: c.desc, color: c.color, icon: c.icon, rank: c.kind === "boon" ? "Boon" : c.kind === "gamble" ? "Gamble" : "Curse" })),
    );
    this.applyCross(cards[i]);
    this.choosing = false;
  }

  private applyCross(c: CrossroadCard) {
    const f = c.effect;
    if (f.dmgMul) this.cross.dmgMul *= f.dmgMul;
    if (f.goldMul) this.cross.goldMul *= f.goldMul;
    if (f.xpMul) this.cross.xpMul *= f.xpMul;
    if (f.speedMul) this.cross.speedMul *= f.speedMul;
    if (f.enemySpeed) this.cross.enemySpeed *= f.enemySpeed;
    if (f.enemyHp) this.cross.enemyHp *= f.enemyHp;
    if (f.shots) this.cross.shots += f.shots;
    if (f.crit) this.cross.crit += f.crit;
    if (f.shoveCd) this.cross.shoveCd *= f.shoveCd;
    if (f.slot) this.slotCap = Math.min(4, this.slotCap + f.slot);
    if (f.hpMul) {
      this.maxHp = Math.max(20, Math.round(this.maxHp * f.hpMul));
      this.hp = Math.min(this.hp, this.maxHp);
    }
    if (f.heal) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * f.heal);
    this.hud.banner(c.name, c.desc, c.color);
  }

  // ---------------------------------------------------------------- buffs & relics

  private updateBuffs(dt: number) {
    for (const [id, b] of this.buffs) {
      b.t -= dt;
      if (b.t <= 0) this.buffs.delete(id);
    }
    this.chillT = Math.max(0, this.chillT - dt);
    // a common potion every 14-24 s, a mythic relic every 1-3 minutes
    this.buffT -= dt;
    if (this.buffT <= 0) {
      this.buffT = rand(14, 24);
      this.drop("buff", this.around(120, 260), 0, pick(BUFF_IDS));
    }
    this.relicT -= dt;
    if (this.relicT <= 0) {
      this.relicT = rand(60, 180);
      const id = pick(RARE_BUFF_IDS);
      const p = this.around(160, 300);
      this.drop("buff", p, 0, id);
      this.fx.ring(p.x, p.z, BUFFS[id].color, 3, 1, 0.1, 0.4);
      this.shud.notify(`${BUFFS[id].name} — mythic relic!`, BUFFS[id].color, 19);
      playSfx("levelup");
    }
    const hx = this.pos.x;
    const hz = this.pos.z;
    const wd = this.weaponStats().dmg;
    if (this.buffs.has("phoenix")) {
      this.phoenixT -= dt;
      if (this.phoenixT <= 0) {
        this.phoenixT = 1;
        this.heal(8);
      }
    }
    if (this.buffs.has("thorns")) {
      this.thornT -= dt;
      if (this.thornT <= 0) {
        this.thornT = 0.35;
        for (const e of this.alive()) if (Math.hypot(e.x - hx, e.z - hz) < 150 * K + e.r) this.hitEnemy(e, wd * 0.7, { silent: true });
        this.fx.ring(hx, hz, BUFFS.thorns.color, 150 * K, 0.3, 0.1, 0.15);
      }
    }
    if (this.buffs.has("starfall")) {
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.55;
        const t = this.nearest(hx, hz, 1, 520 * K)[0];
        if (t) this.comet(t.x, t.z, wd * 2.2);
      }
    }
    // the fourth hero form burns everything close
    if (this.hf.aura > 0) {
      this.auraT -= dt;
      if (this.auraT <= 0) {
        this.auraT = 0.5;
        for (const e of this.alive()) if (Math.hypot(e.x - hx, e.z - hz) < 3.4 + e.r) this.hitEnemy(e, this.hf.aura * 0.5, { silent: true });
      }
    }
  }

  private comet(x: number, z: number, dmg: number) {
    const color = BUFFS.starfall.color;
    const rock = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), glowMat(color, 1));
    const start = new THREE.Vector3(x + 4, 18, z - 4);
    const end = new THREE.Vector3(x, 0, z);
    this.fx.temp(
      rock,
      0.4,
      (k) => {
        rock.position.lerpVectors(start, end, k);
        this.fx.burst(rock.position, color, 1, 0.4, { up: 0, gravity: 0, life: 0.3 });
      },
      () => {
        this.fx.ring(x, z, color, 120 * K, 0.35, 0.1, 0.3);
        this.fx.burst(tmpV.set(x, 0.4, z), color, 18, 5, { up: 4 });
        for (const e of this.alive()) if (Math.hypot(e.x - x, e.z - z) < 120 * K + e.r * 0.5) this.hitEnemy(e, dmg, { silent: true });
        this.addShake(0.15);
      },
    );
  }

  protected override stored(name: string, color: string) {
    this.shud.notify(`${name} stored in bag`, color, 15);
  }
  protected override applyBuff(id: BuffId) {
    this.grantBuff(id);
  }
  private grantBuff(id: BuffId) {
    const def = BUFFS[id];
    const cur = this.buffs.get(id);
    const t = Math.max(cur?.t ?? 0, def.duration);
    this.buffs.set(id, { t, max: def.duration });
    this.hud.banner(def.name, def.desc ?? "", def.color);
    this.fx.ring(this.pos.x, this.pos.z, def.color, 2.4, 0.5, 0.1, 0.3);
    if (id === "vortex") for (const p of this.pickups) p.pulled = true;
  }

  // ---------------------------------------------------------------- pickups

  override drop(kind: Pickup["kind"], at: THREE.Vector3, value: number, tag?: string) {
    let obj: THREE.Object3D;
    if (kind === "xp") obj = makeXpShard();
    else if (kind === "coin") obj = makeCoin();
    else if (kind === "potion") obj = makePotion();
    else {
      const g = new THREE.Group();
      let icon = "?";
      let color = "#ffffff";
      if (kind === "buff") {
        const b = BUFFS[tag as BuffId];
        icon = b.icon;
        color = b.color;
        const bottle = makePotion();
        bottle.scale.setScalar(1.6);
        bottle.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
          if (m && m.emissive && m.color.getHexString() === "ff5a6a") {
            const c = m.clone();
            c.color.set(color);
            c.emissive.set(color);
            (o as THREE.Mesh).material = c;
          }
        });
        g.add(bottle);
        if (b.rare) {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 30), glowMat(color, 0.9));
          halo.rotation.x = Math.PI / 2;
          g.add(halo);
        }
      } else if (kind === "shard") {
        icon = "◆";
        color = "#ffd479";
        g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: 1 })));
        const l = new THREE.PointLight(color, 2, 5, 1.6);
        g.add(l);
      } else if (kind === "magnet") {
        icon = "🧲";
        color = "#ff6b6b";
      } else if (kind === "form") {
        icon = FORM_ICON[tag as AttackFormId] ?? "✦";
        color = "#c9e37a";
      } else if (kind === "wxp") {
        icon = "⚒";
        color = "#9fd8ff";
      }
      const sp = iconSprite(icon, color, kind === "buff" || kind === "shard" ? 0.5 : 0.75);
      sp.position.y = kind === "buff" || kind === "shard" ? 0.62 : 0;
      g.add(sp);
      obj = g;
    }
    const pos = at.clone();
    pos.y = Math.max(0.4, pos.y);
    obj.position.copy(pos);
    this.scene.add(obj);
    const a = Math.random() * Math.PI * 2;
    const s = kind === "xp" || kind === "coin" ? rand(1, 2.6) : rand(0.3, 1);
    const p: Pickup = { obj, kind, value, tag, pos, vel: new THREE.Vector3(Math.cos(a) * s, rand(3, 5), Math.sin(a) * s), t: 0, pulled: false };
    if (this.buffs.has("vortex")) p.pulled = true;
    this.pickups.push(p);
  }

  override updatePickups(dt: number) {
    // xp and gold wait on the ground until you walk over them, or a Money Magnet pulls them
    const lootR = ((40 + 30 + this.magnets * 55) * 0.5 + (this.perks.magnet ?? 0) * 45) * K;
    const otherR = (40 + 40) * K;
    const hero = tmpV2.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      const d = p.pos.distanceTo(hero);
      const r = p.kind === "xp" || p.kind === "coin" ? lootR : otherR;
      if (!p.pulled && p.t > 0.5 && d < r + 0.6) p.pulled = true;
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
      p.obj.position.y += p.pulled ? 0 : Math.sin(p.t * 3 + i) * 0.06 + (p.kind === "buff" ? 0.2 : 0);
      p.obj.rotation.y += dt * 3;
      // far-away loot is left behind as the field streams on
      if (!p.pulled && d > 75) {
        this.scene.remove(p.obj);
        this.pickups.splice(i, 1);
        continue;
      }
      if (d < 0.8 || (p.pulled && d < 1.1)) {
        this.scene.remove(p.obj);
        this.pickups.splice(i, 1);
        this.collect(p);
      }
    }
  }

  private goldMul() {
    let g = this.cross.goldMul * (this.event?.goldMul ?? 1) * (1 + (this.perks.greed ?? 0) * 0.25);
    if (this.buffs.has("fortune")) g *= 2;
    if (this.buffs.has("vortex")) g *= 2;
    return g;
  }

  private collect(p: Pickup) {
    switch (p.kind) {
      case "xp":
        this.gainXp(p.value);
        playSfx("pickup");
        break;
      case "coin": {
        const g = Math.max(1, Math.round(p.value * this.goldMul()));
        this.coins += g;
        playSfx("coin");
        break;
      }
      case "potion":
        this.takePotion(p.value);
        playSfx("levelup");
        break;
      case "buff":
        if (this.settings.potions !== "instant" && this.canStore(p.tag!)) {
          this.bag.push({ kind: "buff", value: 0, buffId: p.tag as BuffId });
          this.stored(BUFFS[p.tag as BuffId].name, BUFFS[p.tag as BuffId].color);
        } else this.grantBuff(p.tag as BuffId);
        playSfx("levelup");
        break;
      case "magnet":
        this.magnets += 1;
        this.shud.notify(`Money Magnet ${this.magnets}`, "#ff6b6b", 18);
        // the first pull sweeps up everything already lying around
        for (const q of this.pickups) if ((q.kind === "xp" || q.kind === "coin") && q.pos.distanceTo(this.pos) < 30) q.pulled = true;
        playSfx("levelup");
        break;
      case "form": {
        const id = p.tag as AttackFormId;
        if (this.forms[id] < FORM_CAPS[id]) {
          this.forms[id] += 1;
          this.shud.notify(ATTACK_FORMS.find((f) => f.id === id)!.name + "!", "#c9e37a", 18);
        } else {
          this.coins += 20;
          this.shud.notify("+20g", "#ffd479", 15);
        }
        playSfx("levelup");
        break;
      }
      case "wxp":
        this.gainWeaponXp(p.value);
        this.shud.notify(`+${p.value} weapon xp`, "#9fd8ff", 15);
        playSfx("pickup");
        break;
      case "shard":
        this.shardsHeld += 1;
        if (this.shardsHeld >= 5) {
          this.shardsHeld = 0;
          this.shardSetDone = true;
          this.revives += 1;
          this.hud.banner("RELIC COMPLETE", "Revive granted!", "#ffd479");
          playSfx("evolve");
        } else {
          this.shud.notify(`Relic shard ${this.shardsHeld}/5`, "#ffd479", 17);
          playSfx("pickup");
        }
        break;
    }
  }

  override gainXp(n: number) {
    super.gainXp(n);
  }

  /** the original's bonus roll: magnets first while you have few, then forms, potions, weapon xp, gold */
  private dropRandomBonus(at: THREE.Vector3) {
    const magnetChance = this.magnets === 0 ? 0.34 : this.magnets < 4 ? 0.14 : 0.05;
    if (Math.random() < magnetChance) return this.drop("magnet", at, 1);
    const r = Math.random();
    if (r < 0.3) {
      const open = ATTACK_FORMS.filter((f) => this.forms[f.id] < FORM_CAPS[f.id] && (f.id !== "multishot" || this.level >= 8));
      if (open.length) return this.drop("form", at, 1, pick(open).id);
    }
    if (r < 0.5) return this.drop("buff", at, 0, pick(BUFF_IDS));
    if (r < 0.75) return this.drop("wxp", at, 40);
    this.drop("coin", at, Math.round(rand(8, 24)));
  }

  // ---------------------------------------------------------------- props

  override hitBreakable(b: Breakable) {
    b.hp -= 1;
    b.hitT = 0.2;
    playSfx("hit");
    this.fx.burst(tmpV.set(b.x, 0.7, b.z), "#c9a06a", 8, 3, { up: 2 });
    if (b.hp > 0) return;
    this.ew.breakProp(b);
    this.fx.burst(tmpV.set(b.x, 0.6, b.z), b.kind === "cache" ? "#ffd479" : "#b08a5a", 26, 5, { up: 4, life: 0.9 });
    const p = new THREE.Vector3(b.x, 0.6, b.z);
    const chest = (b as Breakable & { chest?: "big" | "small" }).chest;
    if (chest) {
      // treasure-run and milestone chests
      const n = chest === "big" ? 4 : 2;
      for (let i = 0; i < n; i++) this.dropRandomBonus(p);
      for (let i = 0; i < n * 2; i++) this.drop("coin", p, Math.round(rand(12, 30)));
      this.drop("xp", p, 25 * n);
      this.score += 400 * n;
      this.hud.floater(tmpV.set(b.x, 1.6, b.z), chest === "big" ? "Mega chest!" : "Chest!", "#ffd479", 20);
      playSfx("evolve");
      return;
    }
    if (b.rich) {
      // hidden cache
      this.dropRandomBonus(p);
      this.drop("coin", p, Math.round(rand(20, 45)));
      this.drop("xp", p, 25);
      this.score += 250;
      this.hud.floater(tmpV.set(b.x, 1.4, b.z), "Hidden cache!", "#ffd479", 19);
      playSfx("evolve");
      return;
    }
    // common crate loot: 30% empty
    if (Math.random() < 0.3) return;
    const r = Math.random();
    if (r < 0.35) this.drop("coin", p, Math.round(rand(4, 14)));
    else if (r < 0.65) this.drop("xp", p, 8);
    else if (r < 0.8) this.drop("potion", p, 16);
    else if (r < 0.94) this.drop("wxp", p, 25);
    else this.dropRandomBonus(p);
  }

  // ---------------------------------------------------------------- damage & death

  override hitEnemy(en: Enemy, dmg: number, o: { crit?: boolean; kx?: number; kz?: number; stun?: number; slow?: number; silent?: boolean } = {}) {
    const e = en as SE;
    if (e.state === "dying") return;
    if (e.invulnT > 0) {
      if (!o.silent && Math.random() < 0.3) this.hud.floater(tmpV.set(e.x, e.y + e.model.top + 0.3, e.z), "IMMUNE", "#c9b8ff", 14);
      return;
    }
    if ((e.def.boss || e.rank >= 0) && this.perks.executioner) dmg *= 1 + this.perks.executioner * 0.2;
    const d = Math.max(1, Math.round(dmg));
    e.hp -= d;
    e.flash = 1;
    if (o.kx || o.kz) {
      const res = e.beh === "boss" ? 0.15 : e.rank >= 0 ? 0.6 : 1;
      e.kx += (o.kx ?? 0) * res;
      e.kz += (o.kz ?? 0) * res;
    }
    if (o.stun) e.stunT = Math.max(e.stunT, e.beh === "boss" ? o.stun * 0.4 : o.stun);
    if (o.slow) e.slowT = Math.max(e.slowT, o.slow);
    if (!o.silent) playSfx(o.crit ? "crit" : "hit");
    this.hud.floater(tmpV.set(e.x, e.y + e.model.top + 0.2, e.z), o.crit ? `${d}!` : `${d}`, o.crit ? "#ffe066" : "#ffffff", o.crit ? 22 : 15);
    if (e.hp <= 0) {
      this.killEnemy(e);
      return;
    }
    // splitting upgrade: at 35% health it tears in two, each part smaller
    if (e.canSplit && e.hp < e.maxHp * 0.35) {
      e.canSplit = false;
      e.child = true;
      const s = 0.65;
      e.model.root.scale.multiplyScalar(s);
      e.r *= s;
      const c = this.spawnS(e.def.id, e.x + rand(-0.8, 0.8), e.z + rand(-0.8, 0.8), { child: true, scale: s });
      c.hp = c.maxHp = e.hp;
      c.y = 0;
      c.state = "move";
      this.fx.burst(this.centre(e, new THREE.Vector3()), e.def.color, 16, 3, { up: 2 });
    }
    // mega bosses: a phase at 66% and 33% — invulnerable, faster, and a summon
    if (e.mega) {
      const next = e.phase === 0 ? 0.66 : e.phase === 1 ? 0.33 : -1;
      if (next > 0 && e.hp < e.maxHp * next) {
        e.phase += 1;
        e.invulnT = 2.2;
        e.speed *= 1.15;
        this.summon(e, e.def.summon ?? "mite", 4 + e.phase * 2);
        this.hud.banner(`${e.def.name}`, `Phase ${e.phase + 1}`, e.def.color);
        this.addShake(0.8);
        playSfx("die");
      }
    }
  }

  override killEnemy(en: Enemy) {
    const e = en as SE;
    e.state = "dying";
    e.stateT = 0;
    this.clearSig(e);
    this.kills += 1;
    this.streak += 1;
    this.streakT = 2.5;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (this.streak % 5 === 0) this.shud.notify(`${this.streak} kill streak!`, "#ff8f5c", 20);
    const rank = e.rank >= 0 ? ELITE_RANKS[e.rank] : null;
    const streakMul = 1 + Math.min(50, this.streak) * 0.02;
    this.score += Math.round(e.def.xp * (rank?.xp ?? 1) * 10 * this.difficulty * streakMul);
    if (this.perks.lifesteal) this.heal(this.perks.lifesteal * 2);
    if (this.buffs.has("leech")) this.heal(3);
    const c = this.centre(e, new THREE.Vector3());
    this.fx.burst(c, e.def.color, e.def.boss ? 80 : 22, e.def.boss ? 8 : 4, { up: 3, life: 0.9 });
    playSfx(e.def.boss ? "die" : "pickup");
    // bombers go off when they die too, a little weaker
    if (e.beh === "bomber") this.explode(e, 0.6);
    // voidlings burst into mites
    if (e.def.splitInto) for (let i = 0; i < (e.def.splitCount ?? 2); i++) this.spawnS(e.def.splitInto, e.x + rand(-1, 1), e.z + rand(-1, 1), { child: true, noElite: true });
    const xpMul = (rank?.xp ?? 1) * (this.event?.xpMul ?? 1) * this.cross.xpMul * (1 + (this.perks.windfall ?? 0) * 0.2);
    const xp = e.def.xp * xpMul;
    if (e.def.boss) {
      const piles = e.mega ? 10 : 6;
      for (let i = 0; i < piles; i++) this.drop("coin", c, Math.max(1, Math.round(e.def.coins / 3)));
      for (let i = 0; i < (e.mega ? 4 : 2); i++) this.dropRandomBonus(c);
      this.drop("potion", c, 60);
      const shards = 6;
      for (let i = 0; i < shards; i++) this.drop("xp", c, xp / shards);
      if (e === this.boss) {
        this.boss = null;
        this.addShake(1);
        this.hud.banner(e.mega ? "Mega boss defeated" : "Boss defeated", e.def.name, "#ffd479");
      }
      this.score += e.mega ? 5000 : 1500;
      const other = (this.alive() as SE[]).find((o) => o.def.boss);
      if (other) this.boss = other;
      return;
    }
    this.drop("xp", c, xp);
    if (Math.random() < 0.5) this.drop("coin", c, e.def.coins * (rank ? 2 : 1));
    if (Math.random() < 0.12) this.drop("potion", c, 18);
    if (Math.random() < 0.07 || rank) this.dropRandomBonus(c);
    const trickle = this.magnets === 0 ? 0.05 : this.magnets < 6 ? 0.012 : 0.004;
    if (Math.random() < trickle) this.drop("magnet", c, 1);
    if (e.hunted) {
      const bounty = this.huntReward * 2;
      this.coins += bounty;
      this.score += bounty;
      this.hud.banner("Hunt complete", `Bounty +${bounty} gold`, "#8ff0ff");
      for (let i = 0; i < 6; i++) this.drop("coin", c, 10);
    }
  }

  override finish(won: boolean) {
    if (this.over) return;
    this.over = true;
    const best = loadBest();
    const newBest = this.score > best.score;
    const nb = { score: Math.max(best.score, this.score), wave: Math.max(best.wave, this.wave), time: Math.max(best.time, this.time) };
    saveBest(nb);
    void won;
    this.shud.survivalEnd({ time: this.time, wave: this.wave, kills: this.kills, score: this.score, coins: this.coins, level: this.level, best: nb, newBest });
  }

  // ---------------------------------------------------------------- monsters

  override updateEnemies(dt: number) {
    const px = this.pos.x;
    const pz = this.pos.z;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i] as SE;
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 6);
      e.slowT = Math.max(0, e.slowT - dt);
      e.stunT = Math.max(0, e.stunT - dt);
      e.invulnT = Math.max(0, e.invulnT - dt);
      e.hitCd = Math.max(0, e.hitCd - dt);
      e.contactCd -= dt;
      if (e.poisonT > 0) {
        e.poisonT -= dt;
        if (Math.floor((e.poisonT + dt) * 2) !== Math.floor(e.poisonT * 2)) this.hitEnemy(e, e.poisonDps * 0.5, { silent: true });
      }
      if (e.state === "dying") {
        e.stateT += dt;
        const k = Math.min(1, e.stateT / 0.45);
        const s0 = e.child ? 0.65 : 1;
        e.model.root.scale.setScalar(s0 * (1 - k * 0.9));
        e.model.root.position.y = e.y + e.model.hover - k * 0.4;
        e.model.root.rotation.z = k * 0.8;
        if (k >= 1) {
          this.scene.remove(e.model.root);
          e.model.dispose();
          this.enemies.splice(i, 1);
        }
        continue;
      }
      let dx = px - e.x;
      let dz = pz - e.z;
      let dist = Math.hypot(dx, dz);
      // stragglers left far behind circle back in front of the hero
      if (dist > 46 && e.beh !== "boss" && !e.hunted) {
        const p = this.around(380, 480);
        e.x = p.x;
        e.z = p.z;
        dx = px - e.x;
        dz = pz - e.z;
        dist = Math.hypot(dx, dz);
      }
      const nx = dx / Math.max(0.01, dist);
      const nz = dz / Math.max(0.01, dist);
      let mx = nx;
      let mz = nz;
      let moveMul = 0;
      if (e.state === "emerge") {
        e.stateT += dt;
        e.y = -e.model.top * (1 - Math.min(1, e.stateT / 0.6));
        if (e.stateT >= 0.6) {
          e.y = 0;
          e.state = "move";
        }
      } else if (e.stunT > 0) {
        if (Math.random() < dt * 6) this.fx.burst(tmpV.set(e.x, e.model.top + 0.2, e.z), "#fff2a0", 1, 1, { up: 0.5, gravity: 0, life: 0.4 });
      } else if (e.hunted) {
        // the marked runner flees
        moveMul = 1.1;
        mx = -nx;
        mz = -nz;
      } else if (e.beh === "boss") {
        moveMul = this.bossAI(e, dt, dist, nx, nz);
        if (e.dashT > 0) {
          mx = e.dashX;
          mz = e.dashZ;
        }
      } else {
        const r = this.minion(e, dt, dist, nx, nz);
        moveMul = r.mul;
        mx = r.x;
        mz = r.z;
      }
      // shooting (minions with ranged, all bosses)
      if (e.state === "move" && e.ranged && e.stunT <= 0 && !e.hunted) this.shooter(e, dt, dist);
      const sp = e.speed * (e.slowT > 0 ? 0.45 : 1) * moveMul;
      e.vx = mx * sp;
      e.vz = mz * sp;
      e.x += (e.vx + e.kx) * dt;
      e.z += (e.vz + e.kz) * dt;
      e.kx *= Math.max(0, 1 - dt * 7);
      e.kz *= Math.max(0, 1 - dt * 7);
      for (const o of this.enemies) {
        if (o === e || o.state === "dying") continue;
        const ox = e.x - o.x;
        const oz = e.z - o.z;
        if (Math.abs(ox) > 3 || Math.abs(oz) > 3) continue;
        const d = Math.hypot(ox, oz);
        const min = (e.r + o.r) * 0.85;
        if (d < min && d > 1e-4) {
          const push = ((min - d) / d) * ((o as SE).beh === "boss" ? 1 : 0.5);
          e.x += ox * push;
          e.z += oz * push;
        }
      }
      for (const c of this.ew.solidsNear(e.x, e.z, e.r + 2)) this.pushOut(e, e.r * 0.8, c.x, c.z, c.r);
      if (this.ringAt && !e.def.boss) this.clampToRing(e, e.r);
      // contact damage
      const reach = e.r + PLAYER_R + 14 * K;
      if (e.state === "move" && dist < reach && e.contactCd <= 0 && this.pos.y < 0.9 && e.stunT <= 0 && !e.hunted) {
        if (e.beh === "bomber") {
          if (e.fuse <= 0) e.fuse = 0.35;
        } else {
          e.contactCd = 0.9;
          e.state = "strike";
          e.stateT = 0;
          const mul = e.beh === "brawler" ? 1.2 : e.beh === "shooter" || e.beh === "artillery" ? 0.4 : e.dashT > 0 && e.beh === "boss" ? 1.3 : 1;
          this.damageHero(e.damage * mul, e.x, e.z, !!e.def.boss);
          if (e.def.chill) this.chillT = 1.6;
        }
      }
      if (e.fuse > 0) {
        e.fuse -= dt;
        e.flash = Math.sin(e.t * 40) > 0 ? 1 : 0;
        if (e.fuse <= 0) {
          this.explode(e, 1);
          e.hp = 0;
          e.state = "dying";
          e.stateT = 0;
          this.kills += 1;
        }
      }
      if (e.state === "strike") {
        e.stateT += dt;
        if (e.stateT > 0.3) e.state = "move";
      }
      // face the hero (or the way it runs)
      const want = e.hunted ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
      e.face += angDiff(want, e.face) * Math.min(1, dt * (e.beh === "boss" ? 3 : 8));
      const m = e.model;
      m.root.position.set(e.x, e.y + m.hover, e.z);
      m.root.rotation.y = e.face;
      const windup = e.sig ? Math.min(1, e.stateT / e.sig.windup) : e.aimT > 0 ? 1 - e.aimT / 0.32 : e.fuse > 0 ? 1 : 0;
      const strike = e.state === "strike" ? 1 - Math.min(1, e.stateT / 0.3) : 0;
      m.pose({ t: e.t * (e.slowT > 0 ? 0.5 : 1), move: e.stunT > 0 || e.state === "emerge" ? 0 : Math.min(1, moveMul + 0.15), windup, strike, cast: e.healT < 0.4 && e.beh === "support" ? 1 : 0 });
      const extra = e.invulnT > 0 ? INVULN_COL : e.hunted ? HUNT_COL : e.rank >= 0 ? RANK_COLS[e.rank] : null;
      m.tint(e.flash, e.stunT > 0 ? "stun" : e.slowT > 0 ? "frozen" : e.poisonT > 0 ? "poison" : "none", extra);
    }
  }

  /** the original's minion behaviours; returns speed multiplier and heading */
  private minion(e: SE, dt: number, dist: number, nx: number, nz: number) {
    const def = e.def;
    let x = nx;
    let z = nz;
    let mul = 1;
    switch (e.beh) {
      case "shooter":
      case "artillery": {
        const stand = (def.standRange ?? 260) * K;
        if (dist < stand) {
          mul = e.beh === "artillery" ? 0.12 : 0.35;
          // strafe sideways while firing
          x = -nz * e.strafe;
          z = nx * e.strafe;
          if (Math.random() < dt * 0.3) e.strafe *= -1;
        } else mul = 1.1;
        break;
      }
      case "brawler":
        mul = 0.9;
        break;
      case "lunger": {
        e.lungeT -= dt;
        if (e.dashT > 0) {
          e.dashT -= dt;
          x = e.dashX;
          z = e.dashZ;
          mul = def.lungeMul ?? 3;
        } else if (e.lungeT <= 0 && dist < 240 * K) {
          e.dashT = 0.45;
          e.dashX = nx;
          e.dashZ = nz;
          e.lungeT = rand(1.8, 3.2);
          this.fx.burst(tmpV.set(e.x, 0.3, e.z), def.color, 6, 2, { up: 1 });
          mul = 0;
        } else mul = 0.75;
        break;
      }
      case "swarmer": {
        const w = Math.sin(e.t * 6 + e.strafe * 2) * (def.zigzag ?? 0.6);
        x = nx - nz * w;
        z = nz + nx * w;
        const l = Math.hypot(x, z);
        x /= l;
        z /= l;
        mul = 1.15;
        break;
      }
      case "bomber":
        mul = dist < 220 * K ? 1.6 : 1.1;
        if (e.fuse > 0) mul = 0;
        break;
      case "blinker":
        mul = 0.7;
        e.blinkT -= dt;
        if (e.blinkT <= 0 && dist > 3) {
          e.blinkT = def.blinkEvery ?? 3;
          this.blink(e, Math.min(190 * K, dist - 2));
        }
        break;
      case "support": {
        // hang back behind the pack and mend it
        if (dist < 300 * K) {
          mul = 0.25;
          x = -nz * e.strafe;
          z = nx * e.strafe;
        } else mul = 1;
        e.healT -= dt;
        if (e.healT <= 0) {
          e.healT = def.healEvery ?? 3.5;
          const R = (def.healRadius ?? 200) * K;
          let any = false;
          for (const o of this.alive()) {
            if (o === e || Math.hypot(o.x - e.x, o.z - e.z) > R || o.hp >= o.maxHp) continue;
            o.hp = Math.min(o.maxHp, o.hp + (def.healAmount ?? 25));
            any = true;
          }
          if (any) {
            this.fx.ring(e.x, e.z, "#7ee0a8", R, 0.6, 0.1, 0.3);
            this.hud.floater(tmpV.set(e.x, e.model.top + 0.4, e.z), "Mend", "#7ee0a8", 14);
          }
        }
        break;
      }
      default:
        mul = 1;
    }
    return { mul, x, z };
  }

  private blink(e: SE, hop: number) {
    const from = new THREE.Vector3(e.x, 0.8, e.z);
    const a = Math.atan2(this.pos.x - e.x, this.pos.z - e.z) + rand(-0.9, 0.9);
    e.x += Math.sin(a) * hop;
    e.z += Math.cos(a) * hop;
    this.fx.burst(from, e.def.color, 14, 3, { up: 1 });
    this.fx.burst(tmpV.set(e.x, 0.8, e.z), e.def.color, 14, 3, { up: 1 });
    playSfx("swing");
  }

  /** ranged monsters: a short aim (they flash), then a bolt; artillery lobs instead */
  private shooter(e: SE, dt: number, dist: number) {
    if (e.aimT > 0) {
      e.aimT -= dt;
      if (e.aimT <= 0) {
        if (e.beh === "artillery") this.lob(e, this.pos.x + this.hvx * 0.6, this.pos.z + this.hvz * 0.6, e.damage * 0.8, 1.4, 1.2);
        else this.fireBolt(e, Math.atan2(this.pos.x - e.x, this.pos.z - e.z), 230 * K, e.damage * 0.8, !!e.def.chill);
        e.shootCd = ((e.def.shootCooldown ?? 1800) / 1000) * rand(0.55, 1.8);
      }
      return;
    }
    e.shootCd -= dt;
    if (e.shootCd > 0 || dist > 26 || e.sig) return;
    if (this.bullets.length >= 34) return;
    e.aimT = 0.32;
    if (e.beh !== "boss") this.aimLine(e);
  }

  private aimLine(e: SE) {
    const from = this.centre(e, new THREE.Vector3());
    const to = new THREE.Vector3(this.pos.x, this.pos.y + 1, this.pos.z);
    const len = from.distanceTo(to);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 4), glowMat("#ff5a6a", 0.5));
    line.position.copy(from).lerp(to, 0.5);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    this.fx.temp(line, 0.32, (k) => ((line.material as THREE.MeshBasicMaterial).opacity = 0.15 + k * 0.5));
  }

  private fireBolt(e: SE, ang: number, speed: number, dmg: number, chill = false, color?: string, r = 0.2) {
    const c = color ?? (chill ? "#8fe6ff" : e.def.color);
    const obj = new THREE.Mesh(BULLET_GEO, bulletMat(c));
    obj.scale.setScalar(r);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fx.glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.scale.setScalar(5);
    obj.add(glow);
    const y = Math.min(1.3, e.model.centre);
    obj.position.set(e.x + Math.sin(ang) * e.r, y, e.z + Math.cos(ang) * e.r);
    this.scene.add(obj);
    this.bullets.push({ obj, x: obj.position.x, y, z: obj.position.z, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, dmg, life: 2.4, chill, r, boss: !!e.def.boss });
  }

  private lob(e: SE, tx: number, tz: number, dmg: number, r: number, flight: number, zone?: Lob["zone"], color?: string) {
    const c = color ?? e.def.color;
    const obj = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: 1.1 }));
    const from = new THREE.Vector3(e.x, e.model.top * 0.8, e.z);
    const vel = new THREE.Vector3((tx - from.x) / flight, 0, (tz - from.z) / flight);
    vel.y = (0 - from.y + 0.5 * 14 * flight * flight) / flight;
    obj.position.copy(from);
    this.scene.add(obj);
    this.lobs.push({ obj, pos: from, vel, dmg, r, color: c, zone, boss: !!e.def.boss });
    this.fx.telegraph(tx, tz, "#ff5a4a", r, flight);
  }

  private hazard(x: number, z: number, r: number, delay: number, dur: number, dps: number, color: string, o: { burst?: number; chill?: boolean; boss?: boolean } = {}) {
    if (delay > 0) this.fx.telegraph(x, z, "#ff5a4a", r, delay);
    this.hazards.push({ x, z, r, t: 0, delay, dur, dps, burst: o.burst ?? 0, chill: !!o.chill, color, tick: 0, boss: o.boss ?? true });
  }

  private explode(e: SE, mul: number) {
    const R = (e.def.explodeRadius ?? 70) * K;
    const dmg = (e.def.explodeDamage ?? e.damage * 2) * mul * (1 + (this.difficulty - 1) * 0.4);
    this.fx.ring(e.x, e.z, "#ff8a3a", R, 0.4, 0.1, 0.4);
    this.fx.burst(tmpV.set(e.x, 0.6, e.z), "#ffb050", 36, 6, { up: 4 });
    this.addShake(0.4);
    playSfx("die");
    if (Math.hypot(this.pos.x - e.x, this.pos.z - e.z) < R + PLAYER_R) this.damageHero(dmg, e.x, e.z);
  }

  private summon(e: SE, id: string, n: number) {
    for (let k = 0; k < n; k++) {
      const a = e.face + ((k + 0.5) / n - 0.5) * Math.PI * 1.4 + Math.PI;
      const c = this.spawnS(id, e.x + Math.sin(a) * (e.r + 1.6), e.z + Math.cos(a) * (e.r + 1.6), { noElite: true });
      c.state = "emerge";
    }
    this.fx.ring(e.x, e.z, e.def.color, e.r + 2, 0.8, 0.1, 0.4);
  }

  // ---------------------------------------------------------------- bosses

  private bossAI(e: SE, dt: number, dist: number, nx: number, nz: number) {
    const def = e.def;
    // an attack in progress
    if (e.sig) {
      e.stateT += dt;
      if (e.stateT >= e.sig.windup) {
        const s = e.sig;
        this.clearSig(e);
        e.sig = null;
        s.run(e);
        e.state = "strike";
        e.stateT = 0;
      }
      return 0;
    }
    if (e.dashT > 0) {
      e.dashT -= dt;
      if (Math.random() < 0.6) this.fx.burst(tmpV.set(e.x, 0.3, e.z), def.color, 2, 2, { up: 1 });
      return 4.6;
    }
    if (e.state !== "move") return 0;
    // def-driven timers
    if (def.summonEvery) {
      e.summonT -= dt;
      if (e.summonT <= 0) {
        e.summonT = def.summonEvery;
        return this.begin(e, { name: "Summon", windup: 0.8, run: (b) => this.summon(b, b.def.summon ?? "slime", b.mega ? 3 : 2) });
      }
    }
    if (def.slamEvery) {
      e.slamT -= dt;
      if (e.slamT <= 0 && dist < (def.slamRadius ?? 160) * K + 2) {
        e.slamT = def.slamEvery;
        const R = (def.slamRadius ?? 160) * K;
        return this.begin(e, { name: "Slam", windup: 1, tele: "slam", range: R, run: (b) => this.slam(b, R, 1) });
      }
    }
    if (def.chargeEvery) {
      e.chargeT -= dt;
      if (e.chargeT <= 0 && dist > 3) {
        e.chargeT = def.chargeEvery;
        return this.begin(e, {
          name: "Charge",
          windup: 0.7,
          tele: "line",
          range: 4.6 * e.speed * 0.7,
          run: (b) => {
            b.dashT = 0.7;
            b.dashX = Math.sin(b.face);
            b.dashZ = Math.cos(b.face);
            b.contactCd = 0;
            playSfx("swing");
          },
        });
      }
    }
    if (def.beamEvery) {
      e.beamT -= dt;
      if (e.beamT <= 0) {
        e.beamT = def.beamEvery;
        return this.begin(e, { name: "Beam", windup: 0.6, run: (b) => this.beam(b) });
      }
    }
    if (def.blinkEvery) {
      e.blinkT -= dt;
      if (e.blinkT <= 0 && dist > 4) {
        e.blinkT = def.blinkEvery;
        this.blink(e, Math.min(190 * K, dist - 3));
      }
    }
    // signature moves alternate
    e.sigT -= dt;
    if (e.sigT <= 0) {
      const moves = e.mega ? MEGA_MOVES[def.id] ?? DEFAULT_MOVES : DEFAULT_MOVES;
      const mv = moves[e.sigIdx % moves.length];
      e.sigIdx += 1;
      e.sigT = mv.cd;
      this.hud.floater(tmpV.set(e.x, e.model.top + 0.6, e.z), mv.name, def.color, 18);
      return this.begin(e, mv.make(this, e));
    }
    return dist > 4 ? 1 : 0.35;
  }

  private begin(e: SE, s: Sig) {
    e.sig = s;
    e.state = "windup";
    e.stateT = 0;
    const R = s.range ?? 6;
    if (s.tele === "slam") e.sigTele = this.fx.telegraph(e.x, e.z, "#ff5a4a", R, s.windup);
    else if (s.tele === "cleave") e.sigTele = this.sector(e, R, 1.2, s.windup);
    else if (s.tele === "line") e.sigTele = this.lineTele(e, R, s.windup);
    return 0;
  }

  private clearSig(e: SE) {
    if (e.sigTele) {
      e.sigTele.parent?.remove(e.sigTele);
      e.sigTele = undefined;
    }
    if (e.state === "windup") e.state = "move";
  }

  private sector(e: SE, r: number, arc: number, dur: number) {
    const g = new THREE.Mesh(new THREE.CircleGeometry(r, 28, -arc, arc * 2), new THREE.MeshBasicMaterial({ color: "#ff5a4a", transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    g.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(g);
    holder.position.set(e.x, 0.06, e.z);
    // circle starts on +x; turn it to face where the boss faces
    holder.rotation.y = e.face - Math.PI / 2;
    this.fx.temp(holder, dur, (k) => ((g.material as THREE.MeshBasicMaterial).opacity = 0.18 + k * 0.4));
    return holder;
  }

  private lineTele(e: SE, len: number, dur: number) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(e.r * 2, len), new THREE.MeshBasicMaterial({ color: "#ff5a4a", transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    g.rotation.x = -Math.PI / 2;
    g.position.z = len / 2;
    const holder = new THREE.Group();
    holder.add(g);
    holder.position.set(e.x, 0.06, e.z);
    holder.rotation.y = e.face;
    this.fx.temp(holder, dur, (k) => {
      (g.material as THREE.MeshBasicMaterial).opacity = 0.18 + k * 0.4;
      holder.position.set(e.x, 0.06, e.z);
      holder.rotation.y = e.face;
    });
    return holder;
  }

  /** cleave: everything in front, inside the arc */
  cleave(e: SE, rangePx: number, dmg: number, arc = 1.2) {
    const R = rangePx * K + e.r * 0.5;
    const d = Math.hypot(this.pos.x - e.x, this.pos.z - e.z);
    const a = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
    this.swoosh(e, R, arc);
    if (d < R + PLAYER_R && Math.abs(angDiff(a, e.face)) < arc) this.damageHero(e.damage * dmg, e.x, e.z, true);
    playSfx("swing");
  }

  private swoosh(e: SE, r: number, arc: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.6, r, 28, 1, -arc, arc * 2), glowMat(e.def.color, 0.8));
    m.material.side = THREE.DoubleSide;
    m.rotation.x = -Math.PI / 2;
    const h = new THREE.Group();
    h.add(m);
    h.position.set(e.x, 0.9, e.z);
    h.rotation.y = e.face - Math.PI / 2;
    this.fx.temp(h, 0.3, (k) => ((m.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k)));
  }

  /** slam: a shockwave you can jump over */
  slam(e: SE, R: number, dmg: number) {
    this.addShake(0.9);
    this.fx.ring(e.x, e.z, e.def.color, R, 0.55, 0.1, 0.4);
    this.fx.burst(tmpV.set(e.x, 0.3, e.z), "#7a6a4a", 40, 7, { up: 3 });
    playSfx("die");
    if (Math.hypot(this.pos.x - e.x, this.pos.z - e.z) < R + PLAYER_R && this.pos.y < 0.5) this.damageHero(e.damage * dmg, e.x, e.z, true);
  }

  ring(e: SE, n: number, speedPx: number, dmg: number, o: { chill?: boolean; offset?: number; color?: string } = {}) {
    for (let k = 0; k < n; k++) this.fireBolt(e, (o.offset ?? 0) + (k / n) * Math.PI * 2, speedPx * K, e.damage * dmg, o.chill, o.color);
  }

  fan(e: SE, n: number, spread: number, speedPx: number, dmg: number, o: { chill?: boolean; color?: string; r?: number } = {}) {
    const a0 = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
    for (let k = 0; k < n; k++) this.fireBolt(e, a0 + (k - (n - 1) / 2) * spread, speedPx * K, e.damage * dmg, o.chill, o.color, o.r);
  }

  lobAt(e: SE, x: number, z: number, dmg: number, rPx: number, zone?: Lob["zone"]) {
    this.lob(e, x, z, e.damage * dmg, rPx * K, 1.1, zone);
  }

  zoneAt(e: SE, x: number, z: number, rPx: number, delay: number, dur: number, dmg: number, o: { burst?: number; chill?: boolean; color?: string } = {}) {
    this.hazard(x, z, rPx * K, delay, dur, e.damage * dmg, o.color ?? e.def.color, { burst: o.burst ? e.damage * o.burst : 0, chill: o.chill });
  }

  get heroXZ() {
    return { x: this.pos.x, z: this.pos.z, vx: this.hvx, vz: this.hvz };
  }

  pull(e: SE, px: number) {
    const dx = e.x - this.pos.x;
    const dz = e.z - this.pos.z;
    const d = Math.max(0.1, Math.hypot(dx, dz));
    const s = Math.min(d - e.r - 1, px * K);
    this.pos.x += (dx / d) * s;
    this.pos.z += (dz / d) * s;
    this.fovKick = 1;
  }

  teleportBehind(e: SE) {
    const f = this.flatForward();
    this.fx.burst(tmpV.set(e.x, 1, e.z), e.def.color, 30, 4, { up: 2 });
    e.x = this.pos.x - f.x * 3.5;
    e.z = this.pos.z - f.z * 3.5;
    e.face = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
    this.fx.burst(tmpV.set(e.x, 1, e.z), e.def.color, 30, 4, { up: 2 });
    playSfx("swing");
  }

  spawnMinions(e: SE, ids: string[]) {
    ids.forEach((id, k) => {
      const a = (k / ids.length) * Math.PI * 2;
      const c = this.spawnS(id, e.x + Math.sin(a) * (e.r + 1.5), e.z + Math.cos(a) * (e.r + 1.5), { noElite: true });
      c.state = "emerge";
    });
  }

  private beam(e: SE) {
    const dur = e.mega ? 2.2 : 1.4;
    const len = 16;
    const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, len, 10, 1, true), glowMat(e.def.color, 0.75));
    obj.rotation.z = Math.PI / 2;
    const holder = new THREE.Mesh();
    holder.add(obj);
    obj.position.x = len / 2;
    this.scene.add(holder);
    const ang = Math.atan2(this.pos.x - e.x, this.pos.z - e.z);
    this.ebeams.push({ e, t: 0, dur, ang, spin: (e.mega ? 0.9 : 0.6) * (Math.random() < 0.5 ? 1 : -1), dmg: e.damage * 0.5, obj: holder });
    playSfx("evolve");
  }

  // ---------------------------------------------------------------- hostile projectiles

  private updateHostile(dt: number) {
    const hx = this.pos.x;
    const hz = this.pos.z;
    const hy = this.pos.y;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.obj.position.set(b.x, b.y, b.z);
      let gone = b.life <= 0;
      if (!gone && Math.hypot(b.x - hx, b.z - hz) < PLAYER_R + b.r + 0.1 && b.y > hy && b.y < hy + 1.9) {
        this.damageHero(b.dmg, b.x - b.vx, b.z - b.vz, b.boss);
        if (b.chill) this.chillT = 1.6;
        gone = true;
      }
      if (!gone) for (const c of this.ew.solidsNear(b.x, b.z, 0.3)) if (Math.hypot(c.x - b.x, c.z - b.z) < c.r) gone = true;
      if (gone) {
        this.scene.remove(b.obj);
        this.bullets.splice(i, 1);
      }
    }
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      l.vel.y -= 14 * dt;
      l.pos.addScaledVector(l.vel, dt);
      l.obj.position.copy(l.pos);
      l.obj.rotation.x += dt * 5;
      if (l.pos.y <= 0.1) {
        this.fx.burst(l.pos, l.color, 24, 4, { up: 2 });
        this.fx.ring(l.pos.x, l.pos.z, l.color, l.r, 0.4);
        if (Math.hypot(l.pos.x - hx, l.pos.z - hz) < l.r + PLAYER_R && hy < 1) this.damageHero(l.dmg, l.pos.x, l.pos.z, l.boss);
        if (l.zone) this.hazard(l.pos.x, l.pos.z, l.r, 0, l.zone.dur, l.zone.dps, l.color, { chill: l.zone.chill, boss: l.boss });
        this.scene.remove(l.obj);
        this.lobs.splice(i, 1);
      }
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const z = this.hazards[i];
      z.t += dt;
      if (z.t < z.delay) continue;
      if (!z.obj) {
        z.obj = new THREE.Mesh(new THREE.CircleGeometry(z.r, 28), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        z.obj.rotation.x = -Math.PI / 2;
        z.obj.position.set(z.x, 0.05, z.z);
        this.scene.add(z.obj);
        if (z.burst) {
          this.fx.burst(tmpV.set(z.x, 0.5, z.z), z.color, 30, 6, { up: 5 });
          this.addShake(0.3);
          if (Math.hypot(hx - z.x, hz - z.z) < z.r + PLAYER_R && hy < 1) this.damageHero(z.burst, z.x, z.z, z.boss);
        }
      }
      const k = (z.t - z.delay) / Math.max(0.01, z.dur);
      (z.obj.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k) * (0.8 + Math.sin(this.clock * 8) * 0.2);
      z.tick -= dt;
      if (z.dps > 0 && z.tick <= 0 && Math.hypot(hx - z.x, hz - z.z) < z.r + PLAYER_R * 0.5 && hy < 0.5) {
        z.tick = 0.5;
        this.damageHero(z.dps * 0.5, z.x, z.z, z.boss);
        if (z.chill) this.chillT = 1.6;
      }
      if (k >= 1) {
        this.scene.remove(z.obj);
        z.obj.geometry.dispose();
        this.hazards.splice(i, 1);
      }
    }
    for (let i = this.ebeams.length - 1; i >= 0; i--) {
      const b = this.ebeams[i];
      b.t += dt;
      b.ang += b.spin * dt;
      const e = b.e;
      b.obj.position.set(e.x, 1, e.z);
      b.obj.rotation.y = b.ang - Math.PI / 2;
      e.face = b.ang;
      const ex = e.x + Math.sin(b.ang) * 16;
      const ez = e.z + Math.cos(b.ang) * 16;
      if (distSeg(hx, hz, e.x, e.z, ex, ez) < 0.35 + PLAYER_R && hy < 1.2) this.damageHero(b.dmg, e.x, e.z, true);
      if (b.t >= b.dur || e.state === "dying") {
        this.scene.remove(b.obj);
        this.ebeams.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- HUD info

  get tint() {
    return this.event?.tint ?? "";
  }
  buffList() {
    return [...this.buffs.entries()].map(([id, b]) => ({ id, icon: BUFFS[id].icon, color: BUFFS[id].color, name: BUFFS[id].name, t: b.t, max: b.max, rare: !!BUFFS[id].rare }));
  }
  get upgradeNames() {
    return this.upgrades.map((u) => ENEMY_UPGRADES.find((x) => x.id === u)!.name);
  }
  get monstersLeft() {
    return this.alive().length + this.queue.length;
  }
  get xpNeed() {
    return xpToNext(this.level);
  }
}

const RANK_COLS = ELITE_RANKS.map((r) => new THREE.Color(r.tint));
const INVULN_COL = new THREE.Color("#c9b8ff");
const HUNT_COL = new THREE.Color("#8ff0ff");

const FORM_ICON: Record<AttackFormId, string> = {
  multishot: "✳",
  pierce: "➶",
  ricochet: "↯",
  orbit: "◎",
  poison: "☠",
  rapid: "⏩",
  crit: "✦",
};

function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// ---------------------------------------------------------------- boss move tables

interface Move {
  name: string;
  cd: number;
  make: (g: SurvivalGame, e: SE) => Sig;
}

const cleaveMove = (name: string, rangePx: number, dmg: number, extra?: (g: SurvivalGame, e: SE) => void): Move => ({
  name,
  cd: 7,
  make: (g) => ({ name, windup: 0.65, tele: "cleave", range: rangePx * K, run: (e) => (g.cleave(e, rangePx, dmg), extra?.(g, e)) }),
});

/** every survival boss: Cleave, Volley, Shockwave */
const DEFAULT_MOVES: Move[] = [
  cleaveMove("Cleave", 150, 0.7),
  { name: "Volley", cd: 6.5, make: (g) => ({ name: "Volley", windup: 0.5, run: (e) => g.fan(e, 5, 0.17, 235, 0.35) }) },
  {
    name: "Shockwave",
    cd: 8,
    make: (g) => ({
      name: "Shockwave",
      windup: 0.9,
      tele: "slam",
      range: 170 * K,
      run: (e) => {
        g.slam(e, 170 * K, 0.7);
        g.ring(e, 10, 165, 0.3);
        const h = g.heroXZ;
        g.zoneAt(e, h.x, h.z, 66, 0, 4, 0.1);
      },
    }),
  },
];

const MEGA_MOVES: Record<string, Move[]> = {
  behemoth: [
    {
      name: "Boulder Toss",
      cd: 6.5,
      make: (g) => ({
        name: "Boulder Toss",
        windup: 0.7,
        run: (e) => {
          const h = g.heroXZ;
          for (let k = -1; k <= 1; k++) g.lobAt(e, h.x + h.vx * 0.8 + k * 2.2, h.z + h.vz * 0.8 - k * 1.2, 0.6, 70);
        },
      }),
    },
    { name: "Ground Slam", cd: 7.5, make: (g) => ({ name: "Ground Slam", windup: 1, tele: "slam", range: 200 * K, run: (e) => (g.slam(e, 200 * K, 0.8), g.ring(e, 10, 165, 0.3)) }) },
    cleaveMove("Sweeping Arm", 170, 0.75),
  ],
  overlord: [
    {
      name: "Meteor Storm",
      cd: 7,
      make: (g) => ({
        name: "Meteor Storm",
        windup: 0.6,
        run: (e) => {
          const h = g.heroXZ;
          for (let k = 0; k < 5; k++) g.zoneAt(e, h.x + rand(-4, 4), h.z + rand(-4, 4), 60, 1 + k * 0.15, 1.2, 0.15, { burst: 0.6, color: "#ff8a3a" });
        },
      }),
    },
    { name: "Arcane Judgment", cd: 6.5, make: (g) => ({ name: "Arcane Judgment", windup: 0.5, run: (e) => g.fan(e, 7, 0.16, 240, 0.35) }) },
    cleaveMove("Tyrant's Cleave", 185, 0.8),
  ],
  leviathan: [
    {
      name: "Singularity",
      cd: 8,
      make: (g) => ({
        name: "Singularity",
        windup: 0.9,
        run: (e) => {
          g.pull(e, 70);
          g.zoneAt(e, e.x, e.z, 120, 0, 3.5, 0.18, { color: "#7b5cff" });
          g.ring(e, 12, 160, 0.3);
        },
      }),
    },
    { name: "Void Lance", cd: 6, make: (g) => ({ name: "Void Lance", windup: 0.6, run: (e) => g.fan(e, 4, 0.08, 380, 0.45, { r: 0.28 }) }) },
    cleaveMove("Abyssal Cleave", 190, 0.8),
  ],
  glacierking: [
    {
      name: "Permafrost",
      cd: 8,
      make: (g) => ({
        name: "Permafrost",
        windup: 0.8,
        run: (e) => {
          g.ring(e, 16, 160, 0.3, { chill: true });
          const h = g.heroXZ;
          for (let k = 0; k < 3; k++) g.zoneAt(e, h.x + rand(-3, 3), h.z + rand(-3, 3), 70, 0.6, 4, 0.12, { chill: true, color: "#8fe6ff" });
        },
      }),
    },
    { name: "Glacial Lance", cd: 6, make: (g) => ({ name: "Glacial Lance", windup: 0.6, run: (e) => g.fan(e, 3, 0.1, 360, 0.45, { chill: true, r: 0.28 }) }) },
    cleaveMove("Rime Cleave", 175, 0.75, (g, e) => {
      const h = g.heroXZ;
      g.zoneAt(e, h.x, h.z, 80, 0.3, 4, 0.12, { chill: true, color: "#8fe6ff" });
    }),
  ],
  dreadreaper: [
    {
      name: "Soul Harvest",
      cd: 7.5,
      make: (g) => ({ name: "Soul Harvest", windup: 0.6, run: (e) => (g.teleportBehind(e), g.fan(e, 3, 0.25, 260, 0.4)) }),
    },
    {
      name: "Grave Spiral",
      cd: 7,
      make: (g) => ({
        name: "Grave Spiral",
        windup: 0.6,
        run: (e) => {
          for (let k = 0; k < 14; k++) setTimeout(() => e.state !== "dying" && g.ring(e, 1, 170, 0.3, { offset: k * 0.45 }), k * 70);
        },
      }),
    },
    cleaveMove("Reaping Cleave", 185, 0.8),
  ],
  magmaexecutioner: [
    {
      name: "Eruption",
      cd: 7.5,
      make: (g) => ({
        name: "Eruption",
        windup: 0.7,
        run: (e) => {
          const h = g.heroXZ;
          const dx = h.x - e.x;
          const dz = h.z - e.z;
          const d = Math.max(0.1, Math.hypot(dx, dz));
          for (let k = 1; k <= 5; k++) g.zoneAt(e, e.x + (dx / d) * k * 3, e.z + (dz / d) * k * 3, 60, 0.5 + k * 0.18, 2.5, 0.15, { burst: 0.55, color: "#ff5c2e" });
        },
      }),
    },
    {
      name: "Magma Volley",
      cd: 6.5,
      make: (g) => ({
        name: "Magma Volley",
        windup: 0.6,
        run: (e) => {
          const h = g.heroXZ;
          for (let k = 0; k < 3; k++) g.lobAt(e, h.x + rand(-2.5, 2.5), h.z + rand(-2.5, 2.5), 0.5, 60, { dur: 2.5, dps: e.damage * 0.12 });
        },
      }),
    },
    cleaveMove("Executioner's Arc", 180, 0.8, (g, e) => g.ring(e, 8, 170, 0.3)),
  ],
  broodqueen: [
    {
      name: "Venom Spray",
      cd: 7,
      make: (g) => ({
        name: "Venom Spray",
        windup: 0.6,
        run: (e) => {
          g.fan(e, 9, 0.14, 220, 0.3, { color: "#8ddb5a" });
          const h = g.heroXZ;
          g.zoneAt(e, h.x, h.z, 80, 0.4, 4, 0.12, { color: "#8ddb5a" });
          g.spawnMinions(e, ["mite", "mite"]);
        },
      }),
    },
    {
      name: "Brood Burst",
      cd: 8,
      make: (g) => ({ name: "Brood Burst", windup: 0.8, run: (e) => (g.ring(e, 12, 160, 0.3, { color: "#8ddb5a" }), g.spawnMinions(e, ["mite", "spitter", "mite"])) }),
    },
    cleaveMove("Acid Lash", 175, 0.75, (g, e) => {
      const h = g.heroXZ;
      g.zoneAt(e, h.x, h.z, 70, 0.3, 3.5, 0.12, { color: "#8ddb5a" });
    }),
  ],
};

