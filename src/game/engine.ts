import { heroById } from "./heroes";
import { getSprite, projectileSprite } from "./sprites";
import { ABILITIES, abilityById, abilityTier, ABILITY_MAX_LEVEL, type AbilityDef, type AbilityId } from "./abilities";
import { BUFFS, BUFF_IDS, ALL_BUFF_IDS, RARE_BUFF_IDS, type BuffId } from "./buffs";
import { PERKS, emptyPerks, perkById, type PerkId } from "./perks";
import { evolutionFor, type EvolutionDef } from "./evolutions";
import { playSfx, weaponSfx } from "./sfx";
import { showDeathAd } from "../lib/ads";
import { relicEffects, type RelicEffects } from "./relics";
import { mergeVaultPerks } from "./vault";
import { COMPANIONS, COMPANION_IDS, type CompanionId } from "./companions";
import { HERO_FORMS, OVERDRIVE, formForLevel, heroFormArt } from "./heroForms";
import { grantRelicShard, type ShardId } from "./merge";

/** Relic shard flavours a run pickup can hand to the Hollow Bazaar. */
const RELIC_SHARD_IDS: ShardId[] = ["ember", "frost", "volt", "lumen", "aether"];

import {
  BIOMES,
  PROPS,
  biomeForLevel,
  BIOME_IDS,
  drawProp,
  hash2,
  mulberry32,
  weightedPropId,
  type Biome,
  type PropLoot,
} from "./props";
import {
  boonById,
  type BoonId,
  ATTACK_FORMS,
  FORM_CAPS,
  ENEMIES,
  ELITE_RANKS,
  ENEMY_UPGRADES,
  LEVELS,
  SURVIVAL_BOSSES,
  SURVIVAL_FORM_XP,
  formFromHeroLevel,
  nextFormLevel,
  LARGE_ELITES,
  MEGA_BOSSES,
  formFromWeaponLevel,
  weaponXpToNext,
  pathBonusFor,
  weaponById,
  type AttackFormId,
  type EnemyDef,
  type EnemyUpgradeId,
  type PathBonus,
  type UpgradeId,
  JUGGERNAUT,
} from "./config";


import { Particles } from "./particles";
import { pose as animPose, applyPose } from "./anim";
import { Renderer3D, webglAvailable, type SpriteCmd } from "./render3d";
import { PAINTED } from "./painted";
import { Hype, NUM_FONT } from "./hype";
import { loadPrefs } from "./view3d";
import { trekLevel } from "./trek";
import { WAVE_EVENTS, type WaveEventDef } from "./events";
import { rollTrial, TRIAL_GAP, type TrialDef, type TrialId } from "./trials";
import {
  rollCrossroads,
  crossroadById,
  rollObjectives,
  nextMilestone,
  milestoneAt,
  threatMul,
  THREAT_MAX,
  CROSSROADS_EVERY,
  type CrossroadCard,
  type ObjectiveDef,
  type ObjectiveStat,
} from "./crossroads";

/** Survival world streams in CHUNK-sized tiles. */
const CHUNK = 700;



export type Mode = "campaign" | "survival" | "savage" | "supersavage" | "trek";

export interface GameOptions {
  mode: Mode;
  levelIndex: number;
  weaponId: string;
  weaponLevel: number;
  /** stored weapon xp progress towards the next weapon level */
  weaponXpStart?: number;
  /** account hero level, used when the run carries progress */
  heroLevel?: number;
  /**
   * Endless modes only: carry the saved weapon level / form and hero level into
   * the run instead of starting from scratch. Campaign and trek always carry.
   */
  carryProgress?: boolean;
  /** up to 2 consumables kept from the previous run, placed in the bag at start */
  carriedItems?: CarriedItem[];
  /** sprite key for the chosen protagonist */
  heroArt?: string;
  /** chosen protagonist id — decides hp / speed / crit flavour */
  heroId?: string;
  upgrades: Record<UpgradeId, number>;
  /** Purchased weapon upgrade-path node ids. */
  pathNodes?: string[];
  /** Legendary relics equipped for this run. */
  relics?: string[];
  /** Campaign boons spent on this level. */
  boons?: BoonId[];
  /** One-time-use vault relics spent on this campaign level. */
  chestPerks?: string[];
  /** best endless wave reached so far, shown as a chase line in the HUD */
  bestWave?: number;
  /** permanent bonuses earned by mastering Hollow Bazaar merge families */
  mastery?: {
    dmgMul: number;
    hpMul: number;
    goldMul: number;
    xpMul: number;
    speedMul: number;
  };
  onEnd: (result: RunResult) => void;
  /**
   * WebGL canvas to draw the 3D view into. When given (and WebGL works) the
   * main canvas becomes a transparent overlay for numbers and screen flashes.
   */
  view3d?: HTMLCanvasElement | null;
}

/** A consumable that survives a run and shows up in the next one's bag. */
export interface CarriedItem {
  kind: "health" | "buff";
  value: number;
  buffId?: BuffId;
}

export interface RunResult {
  mode: Mode;
  levelIndex: number;
  win: boolean;
  time: number;
  score: number;
  kills: number;
  xpEarned: number;
  coins: number;
  weaponXp: number;
  secretsFound: number;
  secretsTotal: number;
  damageTaken: number;
  waveReached: number;
  bossKills: number;
  /** every monster / boss id met during the run (for the glossary) */
  discovered: string[];
  /** up to 2 unused bag consumables carried into the next run */
  carried: CarriedItem[];
}

export interface HudAbility {
  index: number;
  id: AbilityId | null;
  /** upgrade tier 1-3 (0 when the slot is empty) */
  level: number;
  name: string;
  icon: string;
  art: string | null;
  color: string;
  cooldown: number;
  cdLeft: number;
  ready: boolean;
  locked: boolean;
  /** second special stored behind this button (hold 2s to fire it) */
  back?: HudAbility | null;
}

export interface HudBuff {
  id: BuffId;
  name: string;
  icon: string;
  color: string;
  left: number;
  duration: number;
}

export interface ChoiceOption {
  key: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
}

export interface HudItem {
  slot: number;
  kind: "health" | "buff";
  name: string;
  icon: string;
  color: string;
  value: number;
}

export interface HudCompanion {
  id: CompanionId;
  name: string;
  icon: string;
  color: string;
  art: string;
  element: string;
  rank: number;
  maxRank: number;
  unleashed: boolean;
  /** evolved deployed name */
  evolvedName: string;
  evolvedArt: string;
  /** rank 5 — can be deployed */
  ready: boolean;
  /** rank is high enough to appear in the unleash roster */
  canDeploy: boolean;
  /** seconds of deployment left (0 when idle) */
  left: number;
  /** seconds until it can be deployed again */
  cdLeft: number;
}


export interface PendingChoice {
  kind: "ability" | "perk" | "form" | "cross";
  level: number;
  options: ChoiceOption[];
}

export interface Hud {
  hp: number;
  maxHp: number;
  time: number;
  score: number;
  kills: number;
  coins: number;
  wave: number;
  waves: number;
  enemiesLeft: number;
  nextWaveIn: number;
  form: number;
  formName: string;
  runXp: number;
  formProgress: number;
  /** hero level at which the next weapon form unlocks (null once maxed) */
  nextFormLevel: number | null;
  /** cinematic boss banner, shown briefly */
  banner: { name: string; sub: string; color: string } | null;
  /** health bars for every boss / large elite on the field */
  bosses: { name: string; color: string; hp: number; mega: boolean; shielded: boolean }[];

  forms: { id: AttackFormId; name: string; count: number }[];
  enemyUpgrades: string[];
  secretsFound: number;
  secretsTotal: number;
  weaponName: string;
  zoneName: string;
  /** trek mode: journey progress toward the finish line */
  trek: { progress: number; name: string; bossOut: boolean; mega: boolean } | null;
  heroLevel: number;
  xpProgress: number;
  abilities: HudAbility[];
  buffs: HudBuff[];
  items: HudItem[];
  companions: HudCompanion[];
  /** maxed-companion unleash ability */
  unleash: {
    available: boolean;
    active: boolean;
    left: number;
    cdLeft: number;
    ready: boolean;
    /** evolved forms that are (or would be) deployed */
    names: string[];
  };
  /** main character evolution forms */
  heroForm: {
    index: number;
    name: string;
    color: string;
    next: { level: number; name: string } | null;
  };
  /** kill-charged juggernaut meter */
  juggernaut: { charge: number; need: number; ready: boolean; active: boolean; left: number };
  /** level 15+ power state */
  overdrive: {
    available: boolean;
    unlock: number;
    active: boolean;
    left: number;
    cdLeft: number;
    ready: boolean;
  };
  sigilsFound: number;
  sigilsTotal: number;
  /** scattered revival relic (survival + savage) */
  relicShards: { held: number; total: number; spawned: number; revives: number; done: boolean };
  /** aegis armour fragments dropped alongside mega bosses */
  armor: { held: number; total: number; sets: number; spawned: number };
  /** panic push-back button (5s cooldown) */
  shove: { ready: boolean; cdLeft: number; tier: number };
  /** the wave event currently running (endless modes) */
  event: { name: string; sub: string; color: string; left: number; fresh: boolean } | null;
  /** bonus reward trial currently running (endless modes) */
  trial: {
    name: string;
    sub: string;
    color: string;
    left: number;
    done: number;
    target: number;
    fresh: boolean;
  } | null;
  /** threat ladder — rises while untouched, drops when you take a hit */
  threat: { level: number; max: number; progress: number; mul: number };
  /** run objectives rolled at the start of an endless run */
  objectives: { id: string; name: string; value: number; target: number; reward: number; done: boolean }[];
  /** next wave milestone reward */
  milestone: { wave: number; label: string; gold: number } | null;
  /** best wave reached before this run */
  bestWave: number;


  perks: { id: PerkId; name: string; icon: string; color: string; count: number }[];
  evolution: string | null;
  evolutionHint: string | null;
  streak: number;
  choice: PendingChoice | null;
  paused: boolean;
  over: boolean;
}


interface Vec {
  x: number;
  y: number;
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  def: EnemyDef;
  radius: number;
  speed: number;
  damage: number;
  flash: number;
  shootT: number;
  /** wind-up timer before a shooter looses its projectile */
  aimT?: number;
  /** marked runner during a Hunt event */
  hunted?: boolean;
  /** per-enemy fire-rate variance so shooters do not volley in lockstep */
  shootMul: number;
  ranged: boolean;
  poison: number;
  poisonT: number;
  canSplit: boolean;
  scale: number;
  hitT: number;
  /** visual hurt-reaction timer (animation only) */
  hurtT: number;
  slowT: number;
  lungeT: number;
  /** Divine Touch ram cooldown for this enemy */
  ramT?: number;
  orbitDir?: number;
  elite?: number;
  eliteName?: string;
  /** boss timers */
  summonT: number;
  slamT: number;
  phase: number;
  invulnT: number;
  /** boss charge attack: windup then a committed dash */
  chargeT: number;
  windupT: number;
  chargeVx: number;
  chargeVy: number;
  /** boss beam attack timer */
  beamT: number;
  /** signature (per-boss unique) attack timer */
  sigT: number;
  /** which move of the boss rotation comes next */
  sigIdx?: number;

  dashT: number;
  /** Time spent unable to advance around scenery. */
  stuckT: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  pierce: number;
  life: number;
  friendly: boolean;
  color: string;
  radius: number;
  ricochet: number;
  poison: boolean;
  crit: boolean;
  sprite: string | null;
  /** blast radius on impact (staff orbs) */
  explode: number;
  /** seconds until the projectile turns around (thrown axes) */
  boomerang: number;
  spin: number;
  /** chain lightning jumps left on impact */
  chain: number;
  /** fired by a boss or mega boss — capped so it can never one-shot */
  boss?: boolean;
  /** leaves burning ground where it lands */
  burn: boolean;
  /** rendered as a stretched beam */
  beam: boolean;
  /** slows whatever it hits (frost companion) */
  chill?: boolean;
  /** splits into fragments on impact */
  split: number;
  /** which 3D projectile to draw (weapon id, or "wind" for the sword's wind blade) */
  kind?: string;
  /** shoves whatever it hits backwards */
  knock: number;
  hitIds: Set<Enemy>;
}

type SlashFx =
  | "blade"
  | "spin"
  | "frost"
  | "impact"
  | "rift"
  | "bosscleave"
  | "toxic"
  | "burn"
  | "shock"
  | "ring";

interface Slash {
  x: number;
  y: number;
  angle: number;
  life: number;
  max: number;
  range: number;
  color: string;
  /** which unique pattern to paint (defaults to the sword crescent) */
  fx?: SlashFx;
}

interface Zap {
  /** tint (defaults to the chain-bolt gold) */
  color?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

type PickupKind =
  | "xp"
  | "coin"
  | "health"
  | "weapon"
  | "form"
  | "buff"
  | "sigil"
  | "shard"
  | "relicshard"
  | "armor"
  | "magnet";

interface Pickup {
  x: number;
  y: number;
  kind: PickupKind;
  value: number;
  formId?: AttackFormId;
  buffId?: BuffId;
  compId?: CompanionId;
  t: number;
  dead?: boolean;
}



interface Prop {
  x: number;
  y: number;
  kind: string;
  hp: number;
  solid: boolean;
  loot: PropLoot;
  radius: number;
  broken: boolean;
  accent: string;
  chunk: string;
  /** remaining hit-reaction time (shake + red flash) */
  hitT: number;
  maxHp: number;
}


interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
  size?: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: GameOptions;
  /** 3D presentation layer; null = classic 2D top-down view */
  private r3d: Renderer3D | null = null;
  private fxCtx: CanvasRenderingContext2D | null = null;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private running = false;
  paused = false;
  over = false;

  private input: Vec = { x: 0, y: 0 };

  // world
  private world = 1000;
  private cam: Vec = { x: 0, y: 0 };
  /** smoothed camera look-ahead offset */
  private biome: Biome = BIOMES.hollowwood;
  private seed = Math.floor(Math.random() * 1e9);
  private chunks = new Set<string>();
  /** current five-minute survival stage */
  private stage = 0;


  // hero
  private hx = 0;
  private hy = 0;
  private hp = 100;
  private maxHp = 100;
  private moveSpeed = 126;
  /** seconds of frost-shade chill still slowing the hero. */
  private chillT = 0;

  private crit = 0.03;
  private pickupRadius = 46;
  /** Money Magnets collected this run — 0 means xp/gold never fly to the hero. */
  private magnets = 0;
  private aimAngle = -Math.PI / 2;
  private attackT = 0;
  /** cooldown of the last attack, for the 3D hero's draw / swing animation */
  private lastCd = 1;
  /** stick input as the player gives it; turned to match the 3D camera */
  private rawIn = { x: 0, y: 0 };
  /** player options: lock onto the nearest monster / shoot without the button */
  private prefs = loadPrefs();
  private invuln = 0;
  private hurtFlash = 0;

  // weapon / forms
  private formIndex = 0;
  private runXp = 0;
  private forms: Record<AttackFormId, number> = {
    multishot: 0,
    pierce: 0,
    ricochet: 0,
    orbit: 0,
    poison: 0,
    rapid: 0,
    crit: 0,
  };
  private orbitAngle = 0;

  // hero progression during the run
  private heroLvl = 1;
  private lvlXp = 0;
  private choice: PendingChoice | null = null;
  /** main character evolution form (0-3) */
  private heroForm = 0;
  private pendingForms: number[] = [];
  /** overdrive power state */
  private overT = 0;
  private overCd = 0;
  /** juggernaut: kill-charged meter -> 8s of 3x size and speed */
  private jugCharge = 0;
  private jugT = 0;
  private auraT = 0;
  private perks = emptyPerks();
  private evolved: EvolutionDef | null = null;

  // juice
  private hitStop = 0;
  private levelFlash = 0;
  private streak = 0;
  private streakT = 0;
  private regenAcc = 0;

  // attack buttons: slot 0 = main weapon, slots 1-3 = unlockable abilities
  private firing = false;
  // slots 0-2 are the front buttons, 3-5 are stored behind them (hold to cast)
  private abilitySlots: (AbilityId | null)[] = [null, null, null, null, null, null];
  private abilityCd = [0, 0, 0, 0, 0, 0];
  /** upgrade level (1-3) per ability slot; 0 = empty */
  private abilityLvl = [0, 0, 0, 0, 0, 0];
  private buffs: Partial<Record<BuffId, number>> = {};
  /** countdown to the next mythic relic drop (1-3 minutes) */
  private relicT = rand(60, 150);
  private phoenixT = 0;
  private thornT = 0;
  private starT = 0;
  /** shadow twin summoned by the Shadow Clone relic */
  private clone: { x: number; y: number; t: number; cd: number; nova: number } | null = null;
  private powerupT = 12;
  private relic: RelicEffects = relicEffects([]);
  private revives = 0;
  private bossTier = 0;
  private megaTier = 0;
  /* ---- wave events, crossroads, threat ladder, objectives ---- */
  /** the event running for the current wave (endless modes only) */
  private event: WaveEventDef | null = null;
  /** countdown on the big event banner */
  private eventBannerT = 0;
  /** centre of the GAUNTLET RING arena while that event runs */
  private ringCx = 0;
  private ringCy = 0;
  /** how many event waves have been cleared this run */
  private eventsCleared = 0;
  /* ---- bonus reward trials (mini-games on a clock) ---- */
  private trial: {
    def: TrialDef;
    left: number;
    done: number;
    props: Prop[];
    spots: { x: number; y: number; taken: boolean }[];
    killBase: number;
  } | null = null;
  private trialT = rand(TRIAL_GAP[0] * 0.6, TRIAL_GAP[1] * 0.6);
  private trialBannerT = 0;
  private lastTrial: TrialId | null = null;
  private trialsDone = 0;
  /** stacked crossroads effects picked during the run */
  private cross = {
    dmgMul: 1,
    goldMul: 1,
    xpMul: 1,
    speedMul: 1,
    shots: 0,
    shoveCd: 1,
    enemySpeed: 1,
    enemyHp: 1,
    slot: 0,
    crit: 0,
  };
  /** threat ladder, 0..THREAT_MAX — climbs while you stay untouched */
  private threat = 0;
  /** run objectives, paid out in gold at the end of the run */
  private objectives: ObjectiveDef[] = [];
  private elitesKilled = 0;
  private bossesKilled = 0;
  private chestsBroken = 0;
  /** best wave the player has ever reached, for the HUD chase line */
  private bestWave = 0;
  /** cards currently on the crossroads table */
  private crossCards: CrossroadCard[] = [];
  /** a crossroads waiting for the level-up card to be picked first */
  private queuedCross: PendingChoice | null = null;
  /** panic push-back cooldown, in seconds */
  private shoveCd = 0;
  private readonly endless: boolean;
  private readonly savage: boolean;
  /** super savage: bosses from the first wave, mega bosses every third */
  private readonly hyper: boolean;
  private bossBanner: { name: string; sub: string; color: string; t: number } | null = null;
  private shocks: { x: number; y: number; r: number; max: number; color: string }[] = [];
  /** lingering ground hazards left by boss signature attacks */
  private zones: {
    x: number;
    y: number;
    r: number;
    life: number;
    max: number;
    color: string;
    dmg: number;
    chill: boolean;
    tick: number;
  }[] = [];
  /** boss sweeping beams: telegraph, then a damaging line */
  private beams: {
    x: number;
    y: number;
    angle: number;
    rot: number;
    t: number;
    windup: number;
    life: number;
    dmg: number;
    color: string;
  }[] = [];
  private stormT = 4;
  private droneAngle = 0;
  private droneT = 0;

  // mini companions summoned by finding magical sigils
  private companions: CompanionId[] = [];
  private compCd: Partial<Record<CompanionId, number>> = {};
  private compAngle = 0;
  private compRank: Partial<Record<CompanionId, number>> = {};
  private sigilT = 20;
  // scattered revival relic shards (survival + savage): 5 appear, one every 15s
  private shardT = 15;
  private shardsSpawned = 0;
  private shardsHeld = 0;
  /** survival grants the revive only once; savage can re-collect forever */
  private shardSetsDone = 0;
  /** aegis armour: 3 fragments scatter with every mega boss */
  readonly armorTotal = 3;
  private armorHeld = 0;
  private armorSets = 0;
  private armorSpawned = 0;
  /** monsters / bosses met this run, recorded into the glossary at the end */
  private seen = new Set<string>();

  /** unleashed (detached) companions: id -> free-roaming position */
  private detachPos: Partial<Record<CompanionId, { x: number; y: number }>> = {};
  /** per-companion deployment timers — each runs on its own clock */
  private detachT: Partial<Record<CompanionId, number>> = {};
  private detachCd: Partial<Record<CompanionId, number>> = {};
  /** seconds a deployed companion waits between signature attacks */
  private sigCd: Partial<Record<CompanionId, number>> = {};


  // in-run backpack of consumables the hero can trigger when they want
  private inv: { kind: "health" | "buff"; value: number; buffId?: BuffId }[] = [];
  private readonly invMax = 42;
  /** how many copies of a single item the bag holds */
  private readonly stackMax = 7;
  private splitRank = 0;
  private burstRank = 0;
  private forceRank = 0;

  // entities
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private pickups: Pickup[] = [];
  private props: Prop[] = [];
  private floaters: Floater[] = [];
  /** painted build: big announcements, kill streaks and pooled XP / gold popups */
  private hype = new Hype();
  private xpPop = 0;
  private goldPop = 0;
  private popT = 0;
  private hypeStarted = false;
  private odFx = 0;
  private slashes: Slash[] = [];
  private zaps: Zap[] = [];
  /** one-shot 3D effects queued by the simulation for the next 3D frame */
  private fxQ: { k: "muzzle" | "hit" | "crit" | "boom" | "fire" | "death" | "loot"; x: number; y: number; c: string; a: number; r: number }[] = [];
  private fxSeen = new WeakSet<object>();
  /** last level / forms the 3D view celebrated */
  private auraSeen = { lvl: -1, form: -1, wform: -1 };
  /** kill-count milestones that have already paid out (100/250/500/750/1000) */
  private milestoneIdx = 0;
  /** permanent damage bonus earned from kill milestones */
  private assistDmg = 1;
  /** unlocked battlefield assists */
  private assist = { storm: false, ember: false, wards: false, wrath: false };
  private assistT = { storm: 0, ember: 0, wards: 0, wrath: 0 };



  // run state
  private time = 0;
  private score = 0;
  private kills = 0;
  private bossKills = 0;
  /** forward lunge played while attacking */
  private lungeT = 0;
  private lungeAngle = 0;
  private coins = 0;
  private weaponXp = 0;
  /** live weapon level for this run — rises mid-run as the weapon earns xp */
  private weaponLvl = 1;
  /** live weapon xp progress towards the next weapon level */
  private wxp = 0;
  /** level-up cards still owed to the player */
  private pendingChoices = 0;
  private damageTaken = 0;
  private secretsFound = 0;
  private secretsTotal = 0;
  private wave = 0;
  private waveCount = 1;
  private waveTimer = 0;
  private spawnQueue: string[] = [];
  private spawnT = 0;
  private enemyUpgrades: EnemyUpgradeId[] = [];
  private pathBonus: PathBonus | null = null;
  private burst: { left: number; t: number; angle: number } | null = null;
  /** campaign: seconds of breathing room before the next wave rolls in */
  private waveBreak = 0;
  private difficulty = 1;
  /** player-set enemy aggression: easy 0.75, normal 1, hard 1.35 */
  private aggro = 1;
  /** player preference: drink potions/buffs instantly instead of bagging them */
  private autoUse = false;
  /** true = heal only when hurt, otherwise keep the potion for later */
  private preserve = false;
  private shake = 0;
  /** pooled particle field: sparks, dust, embers, shards, soul wisps */
  private fxp = new Particles();
  /** footstep dust timer */
  private footT = 0;
  /** trek mode: how far east the finish line sits */
  private readonly trek: boolean;
  private trekGoal = 0;
  private trekBossOut = false;
  /** last x position that paid out a reinforcement pack */
  private trekMarkX = 0;
  private trekCleared = false;
  private trekChests = 0;
  /** merged effect of the campaign boons brought into this run */
  private boon = { hpMul: 1, dmgMul: 1, speedMul: 1, critBonus: 0, pickup: 0, revives: 0 };
  /** merged effect of the one-time vault relics brought into this run */
  private vault = mergeVaultPerks([]);

  constructor(canvas: HTMLCanvasElement, opts: GameOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d unavailable");
    this.ctx = ctx;
    this.opts = opts;
    if (opts.view3d && webglAvailable()) {
      try {
        this.r3d = new Renderer3D(opts.view3d);
        this.fxCtx = this.r3d.effectsCanvas.getContext("2d");
      } catch (err) {
        console.warn("3D view unavailable, falling back to 2D", err);
        this.r3d = null;
      }
    }
    for (const id of opts.boons ?? []) {
      const e = boonById(id).effect;
      this.boon.hpMul *= e.hpMul ?? 1;
      this.boon.dmgMul *= e.dmgMul ?? 1;
      this.boon.speedMul *= e.speedMul ?? 1;
      this.boon.critBonus += e.critBonus ?? 0;
      this.boon.pickup += e.pickup ?? 0;
      this.boon.revives += e.revives ?? 0;
    }
    this.vault = mergeVaultPerks(opts.chestPerks ?? []);
    this.boon.hpMul *= this.vault.hpMul;
    this.boon.dmgMul *= this.vault.dmgMul;
    this.boon.speedMul *= this.vault.speedMul;
    this.boon.critBonus += this.vault.critBonus;
    this.boon.revives += this.vault.revives;
    // merge mastery pays permanent power into every run
    const m = opts.mastery;
    if (m) {
      this.boon.hpMul *= m.hpMul;
      this.boon.dmgMul *= m.dmgMul;
      this.boon.speedMul *= m.speedMul;
      this.cross.goldMul *= m.goldMul;
      this.cross.xpMul *= m.xpMul;
    }
    this.endless = opts.mode !== "campaign";
    this.hyper = opts.mode === "supersavage";
    this.trek = opts.mode === "trek";
    this.savage = opts.mode === "savage" || this.hyper;
    this.bestWave = opts.bestWave ?? 0;
    // endless runs get three goals to chase, paid out in gold at the end
    if (this.endless && !this.trek) this.objectives = rollObjectives();
    this.setup();
  }

  private setup() {
    const u = this.opts.upgrades;
    this.relic = relicEffects(this.opts.relics ?? []);
    this.revives = this.relic.revives;
    const hd = heroById(this.opts.heroId ?? "kael");
    const bn = this.boon;
    this.revives += bn.revives;
    // veteran vitality: the saved campaign level keeps its toughness even when
    // the in-run level restarts at 1
    const vet = 1 + (Math.max(1, Math.min(30, Math.round(this.opts.heroLevel ?? 1))) - 1) * 0.02;
    this.maxHp = Math.round((100 + u.hp * 15 + this.relic.bonusHp) * hd.hpMul * bn.hpMul * vet);
    this.hp = this.maxHp;

    this.crit = 0.03 + u.crit * 0.04 + hd.critBonus + bn.critBonus;
    this.pickupRadius = 46 + u.pickup * 18 + bn.pickup;
    this.moveSpeed = 126 * (1 + u.speed * 0.06) * hd.speedMul * bn.speedMul;
    this.splitRank = u.split ?? 0;
    this.burstRank = u.burst ?? 0;
    this.forceRank = u.force ?? 0;

    // Campaign and trek always fight with the saved weapon. Endless modes only
    // carry the saved weapon level / hero level when the player chose to.
    const carry = this.opts.mode === "campaign" || this.trek || this.opts.carryProgress === true;
    this.weaponLvl = carry ? Math.max(1, this.opts.weaponLevel) : 1;
    this.wxp = carry ? Math.max(0, this.opts.weaponXpStart ?? 0) : 0;
    // Hero level, perks and abilities are always earned inside the run in
    // campaign and trek — only an opted-in endless run starts levelled up.
    if (this.opts.carryProgress === true && !this.trek && this.opts.mode !== "campaign" && (this.opts.heroLevel ?? 1) > 1) {
      this.heroLvl = this.opts.heroLevel!;
      // hand back the build cards those levels are worth, capped so the run
      // still starts promptly
      this.pendingChoices = Math.min(8, this.heroLvl - 1);
    }


    // consumables rescued from the previous run start in the bag
    for (const c of (this.opts.carriedItems ?? []).slice(0, 2)) {
      this.inv.push({ kind: c.kind, value: c.value, buffId: c.buffId });
    }

    if (this.opts.mode === "campaign") {
      const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, this.opts.levelIndex - 1))];
      this.world = lvl.arena;
      this.biome = biomeForLevel(lvl.index, lvl.theme);
      this.waveCount = lvl.waves.length;
      this.formIndex = formFromWeaponLevel(this.weaponLvl);
      this.buildProps(lvl.crates * 4, lvl.secrets);
      // levels 10+ are a real step up: much tougher, hungrier enemies
      this.difficulty =
        (1 + (lvl.index - 1) * 0.06) *
        (lvl.index >= 10 ? 1.55 + (lvl.index - 10) * 0.09 : 1);
      this.startWave(0);
    } else if (this.trek) {
      // the long trek: an open road running east to a finish line
      const lvl = trekLevel(this.opts.levelIndex);
      this.world = Infinity;
      this.waveCount = 0;
      this.formIndex = formFromWeaponLevel(this.weaponLvl);
      this.difficulty = lvl.difficulty;
      this.trekGoal = lvl.distance;
      this.trekChests = lvl.chests;
      this.waveTimer = 26;
      this.bossBanner = {
        name: lvl.name.toUpperCase(),
        sub: `March east — ${lvl.mega ? "a Mega Boss guards the far end" : "a guardian waits at the end"}`,
        color: "#ffd479",
        t: 3.2,
      };
      this.spawnBatch(4);
    } else {
      // endless world: props stream in around the hero, forever
      this.world = Infinity;
      this.waveCount = 0;
      this.formIndex = formFromWeaponLevel(this.weaponLvl);
      this.secretsTotal = 0;
      this.waveTimer = this.savage ? 12 : 20;
      this.difficulty = this.savage ? 2.6 : 1;
      if (this.savage) {
        this.spawnQueue.push(pick(LARGE_ELITES));
        this.bossBanner = this.hyper
          ? { name: "SUPER SAVAGE", sub: "Bosses now — mega bosses every third wave", color: "#ff2f6d", t: 3.5 }
          : { name: "SAVAGE MODE", sub: "Only elites and bosses walk here", color: "#ff4fd8", t: 3 };
      } else this.spawnBatch(4);
    }
    this.hx = Number.isFinite(this.world) ? this.world / 2 : 0;
    this.hy = Number.isFinite(this.world) ? this.world / 2 : 0;
    if (this.endless) this.streamChunks();
    if (this.trek) this.buildTrekRoad();
    // vault relics: free companions, ranks and build cards
    if (this.vault.companions > 0) {
      const pool = COMPANION_IDS.filter((id) => !this.companions.includes(id));
      for (let i = 0; i < this.vault.companions && pool.length; i++) {
        const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
        this.companions.push(id);
        this.compCd[id] = 0;
        this.compRank[id] = Math.max(1, this.vault.companionRank || 1);
      }
    }
    if (this.vault.companionRank > 0) {
      for (const id of this.companions)
        this.compRank[id] = Math.max(this.compRank[id] ?? 1, this.vault.companionRank);
    }
    if (this.vault.cards > 0) this.pendingChoices += this.vault.cards;
    // vault relic: enter the level with mythic relic powers already burning
    for (let i = 0; i < this.vault.relicStart; i++) {
      const id = pick(RARE_BUFF_IDS) as BuffId;
      this.buffs[id] = Math.max(this.buffs[id] ?? 0, BUFFS[id].duration * 2);
      this.addFloater(this.hx, this.hy - 40 - i * 16, `${BUFFS[id].name}!`, BUFFS[id].color, 16);
    }
    // carried hero levels hand back their build cards straight away
    if (this.pendingChoices > 0) {
      this.pendingChoices -= 1;
      this.offerChoice();
    }
  }

  /**
   * Biome of the stage the hero is fighting in. Survival is one single stage at
   * a time — the whole world shares it — and it rotates to a fresh stage every
   * five minutes as the monster roster widens.
   */
  private activeBiome(): Biome {
    if (this.opts.mode === "campaign") return this.biome;
    const idx = (this.stageIndex() + Math.floor(this.seed / 7)) % BIOME_IDS.length;
    return BIOMES[BIOME_IDS[idx]] ?? this.biome;
  }

  /** Which five-minute survival stage the run is on (0-based). */
  private stageIndex() {
    return Math.floor(this.time / 300);
  }

  /** Survival rolls over to a brand-new stage every five minutes. */
  private updateStage() {
    if (!this.endless) return;
    const stage = this.stageIndex();
    if (stage === this.stage) return;
    this.stage = stage;
    // wipe streamed props so the new stage's scenery grows in around the hero
    this.chunks.clear();
    this.props = this.props.filter((p) => p.chunk === "arena");
    this.streamChunks();
    const b = this.activeBiome();
    this.bossBanner = { name: b.name.toUpperCase(), sub: `Stage ${stage + 1} — new horrors roam here`, color: b.accent, t: 3 };
    playSfx("levelup");
  }

  private makeProp(kind: string, x: number, y: number, accent: string, chunk: string): Prop {
    const def = PROPS[kind] ?? PROPS.crate;
    return {
      x,
      y,
      kind,
      radius: def.radius,
      hp: def.hp,
      solid: def.solid,
      loot: def.loot,
      broken: false,
      accent,
      chunk,
      hitT: 0,
      maxHp: Math.max(1, def.hp),
    };
  }

  /**
   * Clamp any gameplay spawn into the traversable area: inside the campaign
   * arena and never inside solid scenery. Everything that appears in the world
   * (chests, pickups, trial props, events, secrets) goes through this.
   */
  private safeSpawn(x: number, y: number, radius = 18) {
    const clamp = (v: number) =>
      Number.isFinite(this.world) ? Math.max(radius + 8, Math.min(this.world - radius - 8, v)) : v;
    let sx = clamp(x);
    let sy = clamp(y);
    if (this.blocked(sx, sy, radius)) {
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2 * 3;
        const reach = 34 + Math.floor(i / 8) * 36;
        const nx = clamp(sx + Math.cos(a) * reach);
        const ny = clamp(sy + Math.sin(a) * reach);
        if (!this.blocked(nx, ny, radius)) {
          sx = nx;
          sy = ny;
          break;
        }
      }
    }
    return { x: sx, y: sy };
  }

  /** Drops a treasure cache in the world (events, milestones). */
  private spawnChestAt(x: number, y: number) {
    const p = this.safeSpawn(x, y, 22);
    this.props.push(this.makeProp("cache", p.x, p.y, this.activeBiome().accent, "arena"));
    this.secretsTotal += 1;
  }




  /** Shoves a body out of every solid prop it overlaps, including prop clusters. */
  private pushOutOfProps(x: number, y: number, r: number, set: (nx: number, ny: number) => void) {
    let px = x;
    let py = y;
    let moved = false;
    for (let pass = 0; pass < 4; pass++) {
      let overlap = false;
      for (const p of this.props) {
        if (p.broken || !p.solid) continue;
        const min = p.radius * 0.7 + r;
        const d = dist(px, py, p.x, p.y);
        if (d >= min) continue;
        const a = d < 0.001 ? Math.random() * Math.PI * 2 : Math.atan2(py - p.y, px - p.x);
        px = p.x + Math.cos(a) * (min + 1);
        py = p.y + Math.sin(a) * (min + 1);
        moved = true;
        overlap = true;
      }
      if (!overlap) break;
    }
    if (moved) set(px, py);
  }

  private blocked(x: number, y: number, radius = 12) {
    for (const p of this.props) {
      if (p.broken || !p.solid) continue;
      if (dist(x, y, p.x, p.y) < p.radius * 0.7 + radius) return true;
    }
    return false;
  }

  /** Finds a nearby open point when local sliding cannot escape a scenery cluster. */
  private clearEnemySpot(e: Enemy) {
    const radius = Math.min(e.radius, 26);
    const towardHero = Math.atan2(this.hy - e.y, this.hx - e.x);
    for (let ring = 1; ring <= 5; ring++) {
      const reach = 18 + ring * (radius + 10);
      for (let i = 0; i < 16; i++) {
        const a = towardHero + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8);
        const nx = e.x + Math.cos(a) * reach;
        const ny = e.y + Math.sin(a) * reach;
        if (
          Number.isFinite(this.world) &&
          (nx < radius || ny < radius || nx > this.world - radius || ny > this.world - radius)
        )
          continue;
        if (!this.blocked(nx, ny, radius)) {
          e.x = nx;
          e.y = ny;
          e.stuckT = 0;
          return;
        }
      }
    }
  }

  /** Campaign arena decoration: biome prop mix + hidden caches. */
  private buildProps(count: number, secrets: number) {
    this.props = [];
    this.secretsTotal = secrets;
    const biome = this.biome;
    const place = (kind: string | null) => {
      for (let i = 0; i < 40; i++) {
        const x = rand(60, this.world - 60);
        const y = rand(60, this.world - 60);
        if (dist(x, y, this.world / 2, this.world / 2) < 120) continue;
        if (this.props.some((p) => dist(x, y, p.x, p.y) < 44)) continue;
        this.props.push(
          this.makeProp(kind ?? weightedPropId(biome.set, Math.random), x, y, biome.accent, "arena"),
        );
        return;
      }
    };
    for (let i = 0; i < count; i++) place(null);
    for (let i = 0; i < secrets; i++) place("cache");
  }

  /** Survival: generate/prune prop chunks around the hero so the map never ends. */
  private streamChunks() {
    const cx = Math.floor(this.hx / CHUNK);
    const cy = Math.floor(this.hy / CHUNK);
    const span = 2;
    for (let i = cx - span; i <= cx + span; i++) {
      for (let j = cy - span; j <= cy + span; j++) {
        const key = `${i},${j}`;
        if (this.chunks.has(key)) continue;
        this.chunks.add(key);
        const rng = mulberry32(hash2(i, j, this.seed));
        // one stage for the whole survival world; it changes every five minutes
        const biome = this.activeBiome();
        const count = 11 + Math.floor(rng() * 8);
        for (let k = 0; k < count; k++) {
          const x = i * CHUNK + rng() * CHUNK;
          const y = j * CHUNK + rng() * CHUNK;
          if (dist(x, y, this.hx, this.hy) < 140) continue;
          const kind = rng() < 0.05 ? "cache" : weightedPropId(biome.set, rng);
          if (kind === "cache") this.secretsTotal += 1;
          this.props.push(this.makeProp(kind, x, y, biome.accent, key));
        }
      }
    }
    // drop far-away chunks to keep the loop cheap
    if (this.props.length > 420) {
      const limit = CHUNK * (span + 2);
      this.props = this.props.filter(
        (p) => Math.abs(p.x - this.hx) < limit && Math.abs(p.y - this.hy) < limit,
      );
      for (const key of Array.from(this.chunks)) {
        const [i, j] = key.split(",").map(Number);
        if (Math.abs(i - cx) > span + 2 || Math.abs(j - cy) > span + 2) this.chunks.delete(key);
      }
    }
  }


  /** Trek: line the road east with treasure chests, some off the beaten path. */
  private buildTrekRoad() {
    const n = this.trekChests;
    for (let i = 0; i < n; i++) {
      const x = ((i + 1) / (n + 1)) * this.trekGoal + rand(-120, 120);
      // half sit on the road, half are hidden out in the wilds either side
      const y = Math.random() < 0.5 ? rand(-70, 70) : rand(-460, 460);
      this.props.push(this.makeProp("cache", x, y, this.activeBiome().accent, "arena"));
      this.secretsTotal += 1;
    }
  }

  /** 0..1 progress toward the finish line. */
  private trekProgress() {
    return Math.max(0, Math.min(1, this.hx / this.trekGoal));
  }

  /** Trek: ramp the pressure with distance, then hand over to the guardian. */
  private updateTrek(dt: number) {
    const k = this.trekProgress();
    const lvl = trekLevel(this.opts.levelIndex);
    // enemies get meaningfully stronger the closer the finish line gets
    this.difficulty = lvl.difficulty * (1 + k * 1.5);

    // Ground gained is what summons the opposition: clearing the screen never
    // buys peace, marching east always brings a fresh pack in from ahead.
    if (!this.trekBossOut) {
      if (this.trekMarkX === 0) this.trekMarkX = this.hx;
      const stride = 240;
      while (this.hx - this.trekMarkX >= stride) {
        this.trekMarkX += stride;
        const pack = 2 + Math.round(k * 4) + (Math.random() < 0.35 ? 1 : 0);
        this.spawnBatch(Math.min(9, pack));
      }
    }

    if (!this.trekBossOut && k >= 1) {
      this.trekBossOut = true;
      this.spawnQueue.push(lvl.boss);
      this.waveTimer = Math.max(this.waveTimer, 40);
      this.bossBanner = {
        name: "THE FAR END",
        sub: lvl.mega ? "A Mega Boss blocks the road" : "The road's guardian awakens",
        color: "#ff4fd8",
        t: 3,
      };
    }
    if (this.trekBossOut && !this.trekCleared) {
      const bossAlive =
        this.enemies.some((e) => e.def.id === lvl.boss) || this.spawnQueue.includes(lvl.boss);
      if (!bossAlive) {
        this.trekCleared = true;
        this.end(true);
      }
    }
    void dt;
  }


  // ---------- waves ----------

  private startWave(index: number) {
    const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, this.opts.levelIndex - 1))];
    const wave = lvl.waves[index];
    if (!wave) return;
    this.wave = index + 1;
    if (PAINTED) this.hype.push(index + 1 === lvl.waves.length ? "FINAL WAVE!" : "WAVE INCOMING!", "gold", { sub: `WAVE ${index + 1} / ${lvl.waves.length}` });
    this.spawnQueue = [];
    // the painted build fights bigger, softer hordes, like the trailer
    const horde = PAINTED ? 1.5 : 1;
    for (const group of wave) {
      const big = ENEMIES[group.enemy]?.boss || ENEMIES[group.enemy]?.large;
      const n = big ? group.count : Math.round(group.count * horde);
      for (let i = 0; i < n; i++) this.spawnQueue.push(group.enemy);
    }
    this.spawnT = 0;
  }

  private spawnBatch(count: number) {
    if (PAINTED) count = Math.round(count * 1.5);
    for (let i = 0; i < count; i++) this.spawnQueue.push(this.survivalEnemyId());
  }

  private survivalEnemyId() {
    if (this.trek) {
      const roster = trekLevel(this.opts.levelIndex).roster;
      // the deeper you march, the more of the roster is in play
      const depth = 1 + Math.floor(this.trekProgress() * (roster.length - 1) + 0.5);
      return pick(roster.slice(0, Math.max(1, depth)));
    }
    if (this.savage) return pick(LARGE_ELITES);
    // roster widens as the run drags on: swarmers first, armour and casters later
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

  /** Elite roll — tougher, bigger, worth far more, and more likely deeper in. */
  private rollElite(): number {
    if (!this.endless) return -1;
    if (this.savage) {
      if (this.time > 300) return 2;
      if (this.time > 120) return 1;
      return 0;
    }
    const chance = Math.min(0.35, Math.max(0, (this.time - 90) / 900));
    if (Math.random() > chance) return -1;
    const roll = Math.random();
    if (this.time > 420 && roll < 0.2) return 2;
    if (this.time > 240 && roll < 0.45) return 1;
    return 0;
  }

  /**
   * Late campaign stages promote every monster a whole tier:
   * past stage 5 everything has double health, and from stage 10 minions are
   * as tough as regular bosses, bosses as tough as mega bosses, and mega
   * bosses get double their raid health.
   */
  private tierHpMul(def: EnemyDef) {
    if (this.opts.mode !== "campaign") return 1;
    const BOSS_TIER_HP = 1400;
    const MEGA_TIER_HP = 9000;
    const lvl = this.opts.levelIndex;
    if (lvl >= 10) {
      if (def.mega) return 2;
      if (def.boss || def.large) return Math.max(2, MEGA_TIER_HP / Math.max(1, def.hp));
      return Math.max(2, BOSS_TIER_HP / Math.max(1, def.hp));
    }
    if (lvl > 5) return 2;
    return 1;
  }

  private spawnEnemy(id: string) {
    const def = ENEMIES[id] ?? ENEMIES.slime;
    this.seen.add(def.id);
    let x = 0;
    let y = 0;
    if (this.opts.mode === "campaign") {
      for (let i = 0; i < 30; i++) {
        x = rand(50, this.world - 50);
        y = rand(50, this.world - 50);
        if (dist(x, y, this.hx, this.hy) > 260) break;
      }
    } else {
      // trek: most of the opposition marches in from ahead (the east)
      const a = this.trek && Math.random() < 0.78 ? rand(-1.05, 1.05) : Math.random() * Math.PI * 2;
      const r = rand(380, 520);
      x = this.hx + Math.cos(a) * r;
      y = this.hy + Math.sin(a) * r;
    }

    // Never create a monster inside scenery. This is especially important for
    // summoned and streamed enemies whose spawn point can be off camera.
    const spawnRadius = Math.min(def.radius, 26);
    if (this.blocked(x, y, spawnRadius)) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const reach = 36 + Math.floor(i / 8) * 34;
        const nx = x + Math.cos(a) * reach;
        const ny = y + Math.sin(a) * reach;
        if (!this.blocked(nx, ny, spawnRadius)) {
          x = nx;
          y = ny;
          break;
        }
      }
    }

    const up = this.enemyUpgrades;
    // crossroads curses and the running wave event bend the monster stats
    const hpMul =
      this.difficulty *
      (up.includes("shielded") ? 1.5 : 1) *
      this.cross.enemyHp *
      (this.event?.hpMul ?? 1);
    const spMul = (up.includes("swift") ? 1.28 : 1) * this.cross.enemySpeed;
    const dmgMul = up.includes("vicious") ? 1.35 : 1;
    const eliteIdx = def.boss ? -1 : this.rollElite();
    const elite = eliteIdx >= 0 ? ELITE_RANKS[eliteIdx] : null;
    const soft = PAINTED && !def.boss && !def.large && !def.mega ? 0.75 : 1;
    const hp = Math.round(def.hp * hpMul * soft * (elite?.hp ?? 1) * this.tierHpMul(def));
    if (PAINTED && (def.boss || def.mega)) {
      // a boss lands in a cloud of dust
      this.fx3("boom", x, y, "#c8b090", 0, def.mega ? 170 : 120);
      this.shake = Math.max(this.shake, def.mega ? 1.6 : 1.1);
    }
    this.enemies.push({
      x,
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      def,
      radius: def.radius * (elite?.scale ?? 1),
      speed: def.speed * spMul * (elite?.speed ?? 1),
      damage:
        def.damage *
        dmgMul *
        (elite?.damage ?? 1) *
        (1 + (this.difficulty - 1) * 0.4) *
        // mega bosses hit a little softer than their size suggests
        (def.mega ? 0.75 : 1),
      flash: 0,
      shootT: rand(0, 1.2),
      shootMul: rand(0.55, 1.8),
      ranged: !!def.ranged || up.includes("ranged"),
      poison: 0,
      poisonT: 0,
      canSplit: up.includes("splitting") && !def.boss,
      scale: 1,
      hitT: 0,
      hurtT: 0,
      slowT: 0,
      lungeT: rand(0.5, 2),
      dashT: 0,
      elite: eliteIdx >= 0 ? eliteIdx : undefined,
      // the Hunt marks one runner: catch it before the wave ends
      hunted: !!this.event?.hunt && !this.enemies.some((x) => x.hunted),
      eliteName: elite?.name,
      summonT: def.summonEvery ?? 0,
      slamT: def.slamEvery ?? 0,
      chargeT: def.chargeEvery ?? 0,
      windupT: 0,
      chargeVx: 0,
      chargeVy: 0,
      beamT: def.beamEvery ?? 0,
      sigT: rand(2.5, 4.5),
      phase: 0,
      invulnT: def.mega ? 1.2 : 0,
      stuckT: 0,
    });
    if (def.mega) {
      if (this.endless) this.scatterArmor();
      this.bossBanner = { name: def.name.toUpperCase(), sub: def.title ?? "Raid boss", color: def.color, t: 3.5 };
      this.shake = 2;
      this.hitStop = Math.max(this.hitStop, 0.3);
      playSfx("die");
    } else if (def.boss || def.large) {
      this.addFloater(x, y - def.radius - 10, def.name, def.color, 17);
      this.shake = Math.max(this.shake, 1);
    }
  }

  private nextSurvivalWave() {
    this.difficulty += 0.22;
    const avail = ENEMY_UPGRADES.filter((u) => !this.enemyUpgrades.includes(u.id));
    if (avail.length) {
      const chosen = pick(avail);
      this.enemyUpgrades.push(chosen.id);
      this.addFloater(this.hx, this.hy - 40, `Monsters gain ${chosen.name}!`, "#ff8080");
    } else {
      this.addFloater(this.hx, this.hy - 40, "Monsters grow stronger!", "#ff8080");
    }
    this.wave += 1;
    if (this.trek) {
      // the trek has exactly one guardian, at the finish line
      this.spawnBatch(3 + Math.floor(this.wave * 1.1));
      this.waveTimer = 34;
      return;
    }
    const bossEvery = this.hyper ? 1 : this.savage ? 3 : 5;
    // mega bosses are on the clock, not the wave count: 10, 20, 30 minutes...
    // super savage instead throws one every third wave, right from the start
    const megaDue = this.hyper
      ? this.wave % 3 === 0
      : Math.floor(this.time / 600) > this.megaTier;
    if (PAINTED) {
      if (megaDue) this.hype.push("MEGA BOSS INCOMING!", "boss", { sub: "3...2...1...", countdown: true });
      else if (this.wave % bossEvery === 0) this.hype.push("BOSS INCOMING!", "boss", { sub: `WAVE ${this.wave}` });
      else this.hype.push("WAVE INCOMING!", "gold", { sub: `WAVE ${this.wave}` });
    }
    if (megaDue) {
      const id = MEGA_BOSSES[this.megaTier % MEGA_BOSSES.length];
      this.megaTier += 1;
      this.spawnQueue.push(id);
    } else if (this.wave % bossEvery === 0) {
      const id = SURVIVAL_BOSSES[Math.min(SURVIVAL_BOSSES.length - 1, this.bossTier)];
      this.bossTier += 1;
      this.spawnQueue.push(id);
      if (this.savage) this.spawnQueue.push(pick(LARGE_ELITES));
    }

    // every third wave runs an event; the event bends the spawn count too
    this.rollWaveEvent();
    const base = this.savage ? 1 + Math.floor(this.wave * 0.7) : 4 + Math.floor(this.wave * 2.2);
    this.spawnBatch(Math.max(1, Math.round(base * (this.event?.spawnMul ?? 1))));
    this.waveTimer = 45;
    // the Crossroads pauses the run every five waves with three build cards
    if (this.wave % CROSSROADS_EVERY === 0) this.offerCrossroads();
    this.payMilestone();
  }

  /** Rolls (or clears) the wave event for the wave that just started. */
  private rollWaveEvent() {
    if (this.event) {
      // surviving an event wave pays its bounty
      this.eventsCleared += 1;
      this.coins += this.event.reward;
      this.addFloater(this.hx, this.hy - 60, `${this.event.name} cleared +${this.event.reward}g`, this.event.color, 16);
      if (this.event.card) this.offerChoice();
    }
    this.event = null;
    if (!this.endless || this.trek) return;
    if (this.wave % 3 !== 0) return;
    const def = WAVE_EVENTS[Math.floor(Math.random() * WAVE_EVENTS.length)];
    this.event = def;
    this.eventBannerT = 7;
    this.coins += 0; // reward is paid when the wave clears
    this.addFloater(this.hx, this.hy - 70, def.name, def.color, 20);
    playSfx("evolve");
    if (def.chests) {
      // treasure run: scatter guarded caches around the hero
      for (let i = 0; i < def.chests; i++) {
        const a = (i / def.chests) * Math.PI * 2 + Math.random();
        const r = 220 + Math.random() * 260;
        this.spawnChestAt(this.hx + Math.cos(a) * r, this.hy + Math.sin(a) * r);
      }
    }
    if (def.ring) {
      this.ringCx = this.hx;
      this.ringCy = this.hy;
    }
  }

  /* ---------- bonus reward trials ---------- */

  /** True when the field is calm enough to drop a bonus trial on the player. */
  private trialAllowed() {
    if (this.over) return false;
    if (this.event) return false; // never on top of a wave event
    if (this.choice || this.crossCards.length) return false;
    // boss and mega-boss modes keep their mini-games — elsewhere we wait for
    // the field to clear of bosses first.
    if (!this.savage && this.enemies.some((e) => e.def.boss || e.def.mega)) return false;
    return true;
  }

  /** Clock + progress for the bonus trials. */
  private updateTrials(dt: number) {
    if (this.trial) {
      const t = this.trial;
      t.left -= dt;
      if (t.def.id === "shatter") {
        t.done = t.props.filter((p) => p.broken).length;
      } else if (t.def.id === "cull") {
        t.done = Math.min(t.def.target, this.kills - t.killBase);
      } else {
        for (const s of t.spots) {
          if (s.taken) continue;
          if (dist(this.hx, this.hy, s.x, s.y) < 34) {
            s.taken = true;
            this.fxp.embers(s.x, s.y, t.def.color, 8);
            playSfx("pickup");
            if (t.def.id === "goldrush") {
              const g = Math.round(rand(12, 26));
              this.coins += g;
              this.addFloater(s.x, s.y - 12, `+${g}g`, "#ffd479", 12);
            }
          }
        }
        t.done = t.spots.filter((s) => s.taken).length;
      }
      if (t.done >= t.def.target) this.finishTrial(true);
      else if (t.left <= 0) this.finishTrial(false);
      return;
    }
    this.trialT -= dt;
    if (this.trialT > 0) return;
    if (!this.trialAllowed()) {
      this.trialT = 6; // field is busy — try again shortly
      return;
    }
    this.startTrial();
  }

  private startTrial() {
    const def = rollTrial(this.lastTrial);
    this.lastTrial = def.id;
    const t = {
      def,
      left: def.time,
      done: 0,
      props: [] as Prop[],
      spots: [] as { x: number; y: number; taken: boolean }[],
      killBase: this.kills,
    };
    const accent = this.activeBiome().accent;
    const place = (i: number, n: number, min: number, max: number) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.7;
      const r = rand(min, max);
      // trial objects must land somewhere the player can actually reach
      return this.safeSpawn(this.hx + Math.cos(a) * r, this.hy + Math.sin(a) * r, 22);
    };
    if (def.id === "shatter") {
      for (let i = 0; i < def.target; i++) {
        const { x, y } = place(i, def.target, 180, 430);
        const p = this.makeProp("urn", x, y, def.color, "arena");
        p.hp = 1;
        t.props.push(p);
        this.props.push(p);
        this.fxp.embers(x, y, def.color, 6);
      }
    } else if (def.id === "goldrush") {
      for (let i = 0; i < def.target; i++) {
        const { x, y } = place(i, def.target, 140, 460);
        t.spots.push({ x, y, taken: false });
      }
    } else if (def.id === "beacons") {
      for (let i = 0; i < def.target; i++) {
        const { x, y } = place(i, def.target, 260, 520);
        t.spots.push({ x, y, taken: false });
      }
    } else if (def.id === "cull") {
      if (this.endless) this.spawnBatch(Math.round(def.target * 1.3));
    }
    this.trial = t;
    this.trialBannerT = 7;
    this.addFloater(this.hx, this.hy - 70, def.name, def.color, 20);
    playSfx("evolve");
  }

  private finishTrial(won: boolean) {
    const t = this.trial;
    if (!t) return;
    this.trial = null;
    this.trialT = rand(TRIAL_GAP[0], TRIAL_GAP[1]);
    // clean up anything left standing so the arena stays readable
    for (const p of t.props) if (!p.broken) p.broken = true;
    if (won) {
      this.trialsDone += 1;
      const gold = Math.round(t.def.gold * threatMul(Math.floor(this.threat)));
      this.coins += gold;
      this.runXp += t.def.xp;
      this.gainXp(t.def.xp);
      this.score += 400;
      this.addFloater(this.hx, this.hy - 60, `${t.def.name} cleared +${gold}g`, t.def.color, 18);
      this.addFloater(this.hx, this.hy - 40, `+${t.def.xp} XP`, "#8ff0ff", 14);
      if (t.def.chest) this.spawnChestAt(this.hx + 70, this.hy - 30);
      this.fxp.embers(this.hx, this.hy, t.def.color, 20);
      playSfx("levelup");
    } else {
      this.addFloater(this.hx, this.hy - 56, `${t.def.name} failed`, "#8d84a6", 15);
    }
  }

  /** Milestone waves hand out a purse, a chest and sometimes a sigil. */
  private payMilestone() {
    if (!this.endless || this.trek) return;
    const m = milestoneAt(this.wave);
    if (!m) return;
    this.coins += m.gold;
    this.addFloater(this.hx, this.hy - 84, `${m.label} +${m.gold}g`, "#ffd479", 20);
    if (m.chest) this.spawnChestAt(this.hx + 60, this.hy - 40);
    if (m.xp) {
      this.runXp += m.xp;
      this.gainXp(m.xp);
    }
    playSfx("evolve");
  }

  /** How many enemy projectiles are in the air right now. */
  private enemyShotCount() {
    let n = 0;
    for (const b of this.bullets) if (!b.friendly) n++;
    return n;
  }

  /** Shared cap on enemy projectiles so late waves stop turning into fog. */
  private shotBudget() {
    return this.hyper ? 46 : this.savage ? 40 : 34;
  }

  /** Current value of an objective's tracked stat. */
  private objValue(stat: ObjectiveStat) {
    switch (stat) {
      case "kills":
        return this.kills;
      case "elites":
        return this.elitesKilled;
      case "events":
        return this.eventsCleared;
      case "waves":
        return this.wave;
      case "bosses":
        return this.bossesKilled;
      case "chests":
        return this.chestsBroken;
    }
  }

  // ---------- loop ----------

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.levelFlash = Math.max(0, this.levelFlash - dt * 1.8);
      if (this.hitStop > 0) {
        // brief freeze on crits/kills so big hits land with weight
        this.hitStop -= dt;
        this.acc = 0;
      } else if (!this.paused && !this.over && !this.choice) {
        this.acc += dt;
        while (this.acc >= 1 / 60) {
          this.update(1 / 60);
          this.acc -= 1 / 60;
        }
      }
      this.render();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** release GPU resources held by the 3D view */
  dispose() {
    this.stop();
    this.r3d?.dispose();
    this.r3d = null;
  }

  setInput(x: number, y: number) {
    this.rawIn.x = x;
    this.rawIn.y = y;
    this.applyInput();
  }

  /** stick input is camera-relative in the 3D chase view */
  private applyInput() {
    const w = this.r3d ? this.r3d.inputToWorld(this.rawIn.x, this.rawIn.y) : this.rawIn;
    this.input.x = w.x;
    this.input.y = w.y;
  }

  /** turn the 3D chase camera around the hero (radians) */
  turnCamera(d: number) {
    if (!this.r3d || this.r3d.camMode === "overhead") return;
    this.r3d.yaw += d;
    this.applyInput();
  }

  /** "chase" or "overhead" in 3D; null in the classic 2D view */
  get cameraMode() {
    return this.r3d ? this.r3d.camMode : null;
  }

  /** live difficulty knob from the in-game menu */
  setAggression(a: number) {
    this.aggro = a;
  }

  /** live item-handling knob: true = use consumables the moment they drop */
  setAutoUse(v: boolean) {
    this.autoUse = v;
    this.preserve = false;
  }

  /** item handling: store everything / use instantly / heal-then-preserve */
  setPickupMode(m: "store" | "auto" | "preserve") {
    this.autoUse = m === "auto";
    this.preserve = m === "preserve";
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.last = performance.now();
  }

  /** Main attack button: hold to keep swinging/shooting. */
  setFiring(on: boolean) {
    this.firing = on;
  }

  /** Ability buttons 0-2 (front) and 3-5 (stored behind, cast by holding). */
  useAbility(slot: number) {
    if (this.over || this.paused || this.choice) return;
    const id = this.abilitySlots[slot];
    if (!id || this.abilityCd[slot] > 0) return;
    const def = abilityById(id);
    const tier = abilityTier(def, this.abilityLvl[slot] || 1);
    this.abilityCd[slot] = def.cooldown * tier.cd;
    this.castAbility(def, this.abilityLvl[slot] || 1);
  }

  /** Push-back tier 1-5: grows every 4 hero levels this run. */
  private shoveTier() {
    return Math.max(1, Math.min(5, 1 + Math.floor((this.heroLvl - 1) / 4)));
  }

  /** Push-back reach — starts around a tenth of a shot, widens with each tier. */
  private shoveRange() {
    const tier = this.shoveTier();
    const { range } = this.weaponStats();
    return range * (0.1 + (tier - 1) * 0.07);
  }

  /** Panic button: hurl every nearby monster away from you. 5s cooldown. */
  shove() {
    if (this.over || this.paused || this.choice) return;
    if (this.shoveCd > 0) return;
    this.shoveCd = 5 * this.cross.shoveCd;
    const tier = this.shoveTier();
    const R = this.shoveRange();
    const { dmg } = this.weaponStats();
    let shoved = 0;
    for (const e of this.enemies) {
      const d = dist(e.x, e.y, this.hx, this.hy);
      if (d > R + e.radius) continue;
      shoved++;
      const a = Math.atan2(e.y - this.hy, e.x - this.hx);
      const base = e.def.boss || e.def.large ? 26 : 64;
      const power = base * (1 + (tier - 1) * 0.35);
      e.x += Math.cos(a) * power;
      e.y += Math.sin(a) * power;
      e.slowT = Math.max(e.slowT, 1);
      this.damageEnemy(e, dmg * 0.4, false, false);
    }
    if (PAINTED && shoved >= 3)
      this.hype.push(shoved >= 8 ? "PERFECT SHOVE!" : "SHOVE!", "gold", { sub: `COMBO ×${shoved}!`, at: 0.7, small: true, life: 1.5 });
    this.slashes.push({
      x: this.hx,
      y: this.hy,
      angle: 0,
      life: 0.35,
      max: 0.35,
      range: R,
      color: "#8fe6ff",
      fx: "shock",
    });
    this.shake = Math.max(this.shake, 0.8);
    playSfx("hit");
  }

  /** Pick one of the two level-up cards. */
  chooseOption(index: number) {
    const c = this.choice;
    if (!c) return;
    const opt = c.options[index];
    if (!opt) return;
    if (c.kind === "cross") {
      const card = crossroadById(opt.key.slice(6));
      if (card) this.applyCrossroad(card);
      this.choice = null;
      this.paused = false;
      this.last = performance.now();
      return;
    }
    if (c.kind === "form") {
      const index = Number(opt.key.slice(5));
      const def = HERO_FORMS[index];
      const prev = HERO_FORMS[this.heroForm];
      this.heroForm = index;
      const hpMul = def.hp / prev.hp;
      this.maxHp = Math.round(this.maxHp * hpMul);
      this.hp = this.maxHp;
      this.levelFlash = Math.max(this.levelFlash, 1.6);
      this.shake = Math.max(this.shake, 1);
      this.shocks.push({ x: this.hx, y: this.hy, r: 12, max: 240, color: def.color });
      this.fxp.sparks(this.hx, this.hy, def.color, 30, 1.6);
      if (PAINTED)
        this.hype.push("HERO EVOLVED!", "evolve", {
          img: getSprite(heroFormArt(this.opts.heroArt ?? "hero", index)) ?? getSprite(this.opts.heroArt ?? "hero"),
          sub: `${def.name.toUpperCase()} — FORM ${index + 1}`,
          color: def.color,
          stats: [
            def.dmg > prev.dmg ? "DAMAGE" : "",
            def.speed > prev.speed ? "SPEED" : "",
            def.hp > prev.hp ? "MAX HEALTH" : "",
            def.crit > prev.crit ? "CRITICAL CHANCE" : "",
            def.aura > prev.aura ? "AURA" : "",
          ].filter(Boolean),
        });
      else this.addFloater(this.hx, this.hy - 52, `${def.name}!`, def.color, 18);
      playSfx("evolve");
      this.choice = null;
      if (this.pendingForms.length) this.offerForm(this.pendingForms.shift()!);
      else if (this.pendingChoices > 0) {
        this.pendingChoices -= 1;
        this.offerChoice();
      }
      this.last = performance.now();
      return;
    }
    if (c.kind === "ability") {
      if (opt.key.startsWith("abilup:")) {
        const slot = Number(opt.key.slice(7));
        if (this.abilitySlots[slot] && this.abilityLvl[slot] < ABILITY_MAX_LEVEL) {
          this.abilityLvl[slot] += 1;
          const def = abilityById(this.abilitySlots[slot]!);
          const t = abilityTier(def, this.abilityLvl[slot]);
          this.abilityCd[slot] = 0;
          if (PAINTED) this.hype.push("POWER UPGRADED!", "gold", { sub: t.name.toUpperCase() });
          else this.addFloater(this.hx, this.hy - 40, `${t.name}!`, t.color);
        }
      } else {
        const slot = this.abilitySlots.findIndex((s) => s === null);
        if (slot >= 0) {
          this.abilitySlots[slot] = opt.key as AbilityId;
          this.abilityLvl[slot] = Math.max(1, this.vault.abilityRank || 1);
          const owned = this.abilitySlots.filter(Boolean).length;
          if (PAINTED)
            this.hype.push("NEW POWER UNLOCKED!", "gold", {
              sub: owned >= 2 ? `POWER COMBO! · ${opt.name.toUpperCase()} · ${owned} POWERS` : opt.name.toUpperCase(),
            });
          else this.addFloater(this.hx, this.hy - 40, `${opt.name} unlocked!`, opt.color);
        }
      }
    } else if (opt.key.startsWith("perk:")) {
      const id = opt.key.slice(5) as PerkId;
      this.perks[id] += 1;
      if (id === "vitality") {
        this.maxHp += 20;
        this.hp = Math.min(this.maxHp, this.hp + 20);
      }
      if (id === "shatter") this.splitRank += 1;
      if (id === "bulldozer") this.forceRank += 1;
      this.addFloater(this.hx, this.hy - 40, `${opt.name} +1`, opt.color);
    } else {
      this.forms[opt.key as AttackFormId] += 1;
      this.addFloater(this.hx, this.hy - 40, `${opt.name} +1`, opt.color);
    }
    this.choice = null;
    if (this.pendingForms.length) this.offerForm(this.pendingForms.shift()!);
    else if (this.pendingChoices > 0) {
      this.pendingChoices -= 1;
      this.offerChoice();
    } else if (this.queuedCross) {
      this.choice = this.queuedCross;
      this.queuedCross = null;
      this.paused = true;
    }
    this.checkEvolution();
    this.last = performance.now();
  }

  /** Late form + the right stacked attack form transforms the weapon. */
  private checkEvolution() {
    if (this.evolved) return;
    const evo = evolutionFor(this.opts.weaponId);
    if (!evo) return;
    if (this.formIndex < evo.form) return;
    if (this.forms[evo.requires] < evo.stacks) return;
    this.evolved = evo;
    this.levelFlash = 1.4;
    this.shake = 1.4;
    this.hitStop = Math.max(this.hitStop, 0.22);
    playSfx("evolve");
    this.addFloater(this.hx, this.hy - 52, `EVOLVED: ${evo.name}`, evo.color, 20);
  }


  private addFloater(x: number, y: number, text: string, color: string, size?: number) {
    this.floaters.push({ x, y, text, life: 1.1, color, size });
    if (this.floaters.length > 40) this.floaters.shift();
  }

  /** Storm Core zaps and the Guardian Drone tick outside normal combat. */
  private updateRelics(dt: number) {
    if (this.relic.stormCore) {
      this.stormT -= dt;
      if (this.stormT <= 0) {
        this.stormT = 4;
        const t = this.nearestEnemy(320);
        if (t) {
          this.zaps.push({ x1: this.hx, y1: this.hy, x2: t.x, y2: t.y, life: 0.18 });
          this.damageEnemy(t, this.weaponStats().dmg * 1.4, true, false);
        }
      }
    }
    if (this.relic.drone) {
      this.droneAngle += dt * 1.6;
      this.droneT -= dt;
      const dx = this.hx + Math.cos(this.droneAngle) * 46;
      const dy = this.hy + Math.sin(this.droneAngle) * 46;
      if (this.droneT <= 0) {
        const t = this.nearestEnemy(300);
        if (t) {
          this.droneT = 0.7;
          this.zaps.push({ x1: dx, y1: dy, x2: t.x, y2: t.y, life: 0.12 });
          this.damageEnemy(t, this.weaponStats().dmg * 0.5, false, false);
        }
      }
    }
  }

  private update(dt: number) {
    this.time += dt;
    this.updateRelicShards(dt);
    this.shoveCd = Math.max(0, this.shoveCd - dt);
    this.shake = Math.max(0, this.shake - dt * 6);
    this.eventBannerT = Math.max(0, this.eventBannerT - dt);
    this.trialBannerT = Math.max(0, this.trialBannerT - dt);
    this.updateTrials(dt);
    this.updateAssists(dt);
    // the threat ladder climbs the longer you stay untouched; a hit knocks it back
    if (this.endless && !this.over) this.threat = Math.min(THREAT_MAX, this.threat + dt / 12);
    this.fxp.update(dt);

    // hero movement
    const mag = Math.hypot(this.input.x, this.input.y);
    const moving = mag > 0.12;
    // timed power-ups, ability cooldowns, slash/zap effects
    for (const id of ALL_BUFF_IDS) {
      const left = this.buffs[id];
      if (left !== undefined) {
        const next = left - dt;
        if (next <= 0) delete this.buffs[id];
        else this.buffs[id] = next;
      }
    }
    const cdRate = this.buffs.clarity ? 3 : 1;
    for (let i = 0; i < this.abilityCd.length; i++)
      this.abilityCd[i] = this.buffs.unbound ? 0 : Math.max(0, this.abilityCd[i] - dt * cdRate);
    for (const s of this.slashes) s.life -= dt;
    this.slashes = this.slashes.filter((s) => s.life > 0);
    for (const z of this.zaps) z.life -= dt;
    this.zaps = this.zaps.filter((z) => z.life > 0);
    this.powerupT -= dt;
    if (this.powerupT <= 0) {
      this.powerupT = rand(14, 24);
      this.spawnPowerup();
    }
    // mythic relics surface on their own, much slower clock (1-3 minutes)
    this.relicT -= dt;
    if (this.relicT <= 0) {
      this.relicT = rand(60, 180);
      this.spawnRareRelic();
    }
    this.updateMythic(dt);

    if (moving) {
      const nx = this.input.x / (mag || 1);
      const ny = this.input.y / (mag || 1);
      const haste = (this.buffs.haste ? 1.45 : 1) * (this.buffs.boots ? 1.75 : 1) * (this.buffs.bloodrage ? 1.6 : 1);
      const sp = this.currentMoveSpeed() * haste * Math.min(1, mag);
      const lim = Number.isFinite(this.world) ? this.world - 16 : Infinity;
      const min = Number.isFinite(this.world) ? 16 : -Infinity;
      const tryX = Math.max(min, Math.min(lim, this.hx + nx * sp * dt));
      const tryY = Math.max(min, Math.min(lim, this.hy + ny * sp * dt));
      if (!this.blocked(tryX, this.hy)) this.hx = tryX;
      if (!this.blocked(this.hx, tryY)) this.hy = tryY;
      // GAUNTLET RING: the arena closes into a small circle
      const ring = this.event?.ring;
      if (ring) {
        const dx = this.hx - this.ringCx;
        const dy = this.hy - this.ringCy;
        const d = Math.hypot(dx, dy);
        if (d > ring) {
          this.hx = this.ringCx + (dx / d) * ring;
          this.hy = this.ringCy + (dy / d) * ring;
        }
      }
      // footfall dust puffs, timed to the run cycle
      this.footT -= dt * (0.7 + Math.min(1, mag));
      if (this.footT <= 0) {
        this.footT = 0.19;
        this.fxp.dust(this.hx, this.hy + 12, nx);
      }
    }


    // survival wave clock + endless world streaming
    if (this.endless) {
      this.streamChunks();
      // clearing the field early starts a 5 second countdown to the next wave
      if (!this.enemies.length && !this.spawnQueue.length && this.waveTimer > 5) {
        this.waveTimer = 5;
        this.addFloater(this.hx, this.hy - 46, "Field clear — next wave in 5", "#ffd479");
      }
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.nextSurvivalWave();
      this.updateRelics(dt);
      // the weapon evolves every three hero levels
      const targetForm = Math.max(formFromHeroLevel(this.heroLvl), formFromWeaponLevel(this.weaponLvl));
      if (targetForm > this.formIndex) {
        this.formIndex = targetForm;
        const wd = weaponById(this.opts.weaponId);
        this.addFloater(this.hx, this.hy - 34, `Form ${this.formIndex + 1}: ${wd.forms[this.formIndex]}`, "#ffd479");
        this.checkEvolution();
      }
    }


    // spawn drip
    if (this.spawnQueue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnEnemy(this.spawnQueue.shift()!);
        this.spawnT = this.opts.mode === "campaign" ? 0.28 : 0.18;
      }
    }

    // campaign wave progression — 5 second breather between waves
    if (this.opts.mode === "campaign" && !this.spawnQueue.length && this.enemies.length === 0) {
      if (this.wave >= this.waveCount) return this.end(true);
      if (this.waveBreak <= 0) {
        this.waveBreak = 5;
        this.addFloater(this.hx, this.hy - 46, "Wave cleared!", "#7ee0a8");
      } else {
        this.waveBreak -= dt;
        if (this.waveBreak <= 0) {
          this.waveBreak = 0;
          this.startWave(this.wave);
        }
      }
    }

    // shockwaves and cinematic banner
    for (const sh of this.shocks) sh.r += (sh.max / 0.45) * dt;
    this.shocks = this.shocks.filter((sh) => sh.r < sh.max);
    for (const z of this.zones) {
      z.life -= dt;
      z.tick -= dt;
      if (z.tick <= 0 && dist(this.hx, this.hy, z.x, z.y) < z.r) {
        z.tick = 0.5;
        if (this.invuln <= 0) this.hurtHero(z.dmg);
        if (z.chill) this.chillT = Math.max(this.chillT, 0.6);
      }
    }
    this.zones = this.zones.filter((z) => z.life > 0);
    this.updateBeams(dt);
    if (this.bossBanner) {
      this.bossBanner.t -= dt;
      if (this.bossBanner.t <= 0) this.bossBanner = null;
    }
    this.updateAttack(dt, moving);
    this.updateCompanions(dt);
    this.updateSigils(dt);
    this.updateShards(dt);
    this.updateStage();
    if (this.trek) this.updateTrek(dt);

    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);

    // floaters
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 26 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    this.invuln = Math.max(0, this.invuln - dt);
    this.lungeT = Math.max(0, this.lungeT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3);

    // kill streak decays if you stop killing
    if (this.streakT > 0) {
      this.streakT -= dt;
      if (this.streakT <= 0) this.streak = 0;
    }
    // Renewal perk + Lifewell upgrade regeneration
    const regenRate = 0.5 * this.perks.regen + 0.3 * (this.opts.upgrades.regen ?? 0);
    if (regenRate > 0 && this.hp < this.maxHp) {
      this.regenAcc += dt * regenRate;
      if (this.regenAcc >= 1) {
        const heal = Math.floor(this.regenAcc);
        this.regenAcc -= heal;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }
    }

    // camera — locked follow, no look-ahead
    const vw = this.canvas.clientWidth;
    const vh = this.canvas.clientHeight;
    let tx = this.hx - vw / 2;
    let ty = this.hy - vh / 2;
    if (Number.isFinite(this.world)) {
      tx = Math.max(0, Math.min(this.world - vw, tx));
      ty = Math.max(0, Math.min(this.world - vh, ty));
    }
    this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 6);
    this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 6);



    if (this.hp <= 0) {
      if (this.revives > 0) {
        this.revives -= 1;
        this.hp = this.maxHp;
        this.invuln = 2.5;
        this.levelFlash = 1;
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 220) this.damageEnemy(e, this.maxHp, true, false);
        this.addFloater(this.hx, this.hy - 40, "PHOENIX REVIVAL", "#ff9f43", 20);
      } else this.end(false);
    }
  }

  /** Permanent bonuses bought on the weapon's upgrade paths. */
  private paths(): PathBonus {
    if (!this.pathBonus) this.pathBonus = pathBonusFor(this.opts.pathNodes ?? []);
    return this.pathBonus;
  }

  /**
   * The saved campaign hero level, clamped to 30. Strength, attack rate and
   * speed never drop below what this level is worth — even in campaign runs
   * where the in-run level restarts at 1 to re-earn specials.
   */
  private accountLevel() {
    return Math.max(1, Math.min(30, Math.round(this.opts.heroLevel ?? 1)));
  }

  /**
   * Endless modes cannot out-level the campaign hero until it reaches 30, at
   * which point the cap is removed. Campaign / trek are never capped.
   */
  private levelCap(): number | null {
    if (this.opts.mode === "campaign" || this.trek) return null;
    const acc = Math.max(1, Math.round(this.opts.heroLevel ?? 1));
    return acc >= 30 ? null : acc;
  }

  /** Level used for raw power scaling — never below the account level. */
  private mightLevel() {
    return Math.max(this.heroLvl, this.accountLevel());
  }

  private weaponStats() {
    const wd = weaponById(this.opts.weaponId);
    const lvl = this.weaponLvl;
    const pb = this.paths();
    // hero level raises attack power, projectile speed and attack frequency —
    // deliberately gradual: the pace you used to hit at level 3 now lands near level 7
    const hero = this.mightLevel() - 1;
    const heroDmg = 1 + hero * 0.042;
    const heroRate = Math.max(0.68, 1 - hero * 0.0073);
    const heroSpeed = 1 + hero * 0.01;


    const formMul = 1 + this.formIndex * 0.132;
    // cheap, weak weapons start feeble but gain much more from every level, so
    // levelling a starter weapon really pays off (growth trimmed 40% so late
    // levels no longer trivialise bosses)
    const perLevel = (0.1 + Math.max(0, 6 - wd.power) * 0.022) * 0.3;
    const lvlMul = 1 + (lvl - 1) * perLevel;

    const powerMul = (this.buffs.power ? 1.7 : 1) * (this.buffs.berserk ? 3 : 1) * (this.buffs.bloodrage ? 2.5 : 1);
    // in-run perk build
    const pk = this.perks;
    const evo = this.evolved;
    const up = this.opts.upgrades;
    const perkDmg = Math.pow(1.12, pk.might) * Math.pow(1.06, up.power ?? 0) * (evo?.bonus.dmg ?? 1);
    const perkCd = Math.pow(0.92, pk.alacrity) * Math.pow(0.96, up.haste ?? 0) * (evo?.bonus.cd ?? 1);
    const perkSpeed = Math.pow(1.14, pk.velocity);
    const perkRange = Math.pow(1.14, pk.reach);
    const formPower =
      HERO_FORMS[this.heroForm].dmg *
      (this.overT > 0 ? OVERDRIVE.dmg : 1) *
      (this.jugT > 0 ? JUGGERNAUT.dmg : 1);
    const dmg =
      wd.damage *
      formMul *
      lvlMul *
      powerMul *
      heroDmg *
      (pb.dmg ?? 1) *
      perkDmg *
      formPower *
      this.relic.dmgMul *
      this.boon.dmgMul *
      this.assistDmg *
      this.cross.dmgMul;
    const meleeCd = 1;
    const cooldown =
      ((wd.cooldown / (1 + this.formIndex * 0.03)) *
        meleeCd *
        1.15 * // slower base fire rate
        Math.pow(0.85, this.forms.rapid) *
        heroRate *
        perkCd *
        (pb.cd ?? 1) *
        (this.buffs.rapid ? 0.55 : 1) *
        (this.buffs.bloodrage ? 0.62 : 1) *
        (this.overT > 0 ? OVERDRIVE.rate : 1) *
        this.relic.cdMul) /
      1000;
    // projectile count ramps up far more slowly now and can never exceed 7
    const rawCount =
      wd.count +
      (this.buffs.surge ? 2 : 0) +
      Math.floor(this.forms.multishot * 0.7) +
      (this.formIndex >= 3 ? 1 : 0) +
      (pb.count ?? 0) +
      this.cross.shots +
      (evo?.bonus.count ?? 0);
    const melee0 = wd.fireStyle === "melee";
    // the blade swings hard, so it never fans past 3 arcs
    const count = Math.max(1, Math.min(melee0 ? 3 : 7, rawCount));
    const pierce = wd.pierce + this.forms.pierce + (pb.pierce ?? 0) + (evo?.bonus.pierce ?? 0);
    const speed = wd.projectileSpeed * 0.85 * heroSpeed * (pb.speed ?? 1) * perkSpeed;
    // shots start short and reach further slowly as the hero levels
    const rangeGrowth = Math.min(0.78, 0.4 + (this.heroLvl - 1) * 0.0064);
    const range = wd.range * (pb.range ?? 1) * perkRange * rangeGrowth;

    const melee = wd.fireStyle === "melee";
    return { wd, dmg, cooldown, count, pierce, speed, range, melee };
  }

  /** Total crit chance from shop upgrades, forms, paths and perks. */
  private critChance() {
    return (this.buffs.fury ? 0.5 : 0) + this.crit + (weaponById(this.opts.weaponId).critBonus ?? 0) + this.forms.crit * 0.12 + (this.paths().crit ?? 0) + this.perks.keen * 0.08 + HERO_FORMS[this.heroForm].crit + this.cross.crit;
  }

  /** Current move speed including hero level, haste, upgrades, perks and chill. */
  private currentMoveSpeed() {
    return (
      this.moveSpeed *
      0.88 *
      (1 + (this.mightLevel() - 1) * 0.01) *
      Math.pow(1.07, this.perks.swift) *
      this.relic.speedMul *
      HERO_FORMS[this.heroForm].speed *
      (this.overT > 0 ? OVERDRIVE.speed : 1) *
      (this.jugT > 0 ? JUGGERNAUT.speed : 1) *
      (this.chillT > 0 ? 0.62 : 1) *
      this.cross.speedMul
    );
  }



  /** One random companion sigil surfaces every 20s; duplicates rank them up. */
  private updateSigils(dt: number) {
    this.sigilT -= dt;
    if (this.sigilT > 0) return;
    this.sigilT = 20;
    const id = COMPANION_IDS[Math.floor(Math.random() * COMPANION_IDS.length)];
    const a = Math.random() * Math.PI * 2;
    const r = rand(170, 300);
    let x = this.hx + Math.cos(a) * r;
    let y = this.hy + Math.sin(a) * r;
    if (Number.isFinite(this.world)) {
      x = Math.max(40, Math.min(this.world - 40, x));
      y = Math.max(40, Math.min(this.world - 40, y));
    }
    this.dropPickup(x, y, "sigil", 0, undefined, undefined, id);
    if (PAINTED) this.hype.push("RARE COMPANION SIGIL!", "green", { sub: "COLLECT IT!" });
    else this.addFloater(this.hx, this.hy - 40, "A sigil surfaced!", "#c08bff", 15);
  }

  /** How many revival relic shards make a full set. */
  readonly shardTotal = 5;

  /**
   * Survival and savage scatter five revival relic shards, one surfacing every
   * 15 seconds. Gathering all five grants a revive — once per survival run, but
   * endlessly repeatable in savage mode.
   */
  private updateShards(dt: number) {
    if (this.opts.mode === "campaign") return;
    if (!this.savage && this.shardSetsDone > 0) return;
    if (this.shardsSpawned >= this.shardTotal) return;
    this.shardT -= dt;
    if (this.shardT > 0) return;
    this.shardT = 15;
    this.shardsSpawned += 1;
    const a = Math.random() * Math.PI * 2;
    const r = rand(220, 420);
    let x = this.hx + Math.cos(a) * r;
    let y = this.hy + Math.sin(a) * r;
    if (Number.isFinite(this.world)) {
      x = Math.max(40, Math.min(this.world - 40, x));
      y = Math.max(40, Math.min(this.world - 40, y));
    }
    this.dropPickup(x, y, "shard", 0);
    this.addFloater(
      this.hx,
      this.hy - 40,
      `Relic shard ${this.shardsSpawned}/${this.shardTotal} surfaced!`,
      "#ffd479",
      15,
    );
  }

  private collectShard(x: number, y: number) {
    this.shardsHeld += 1;
    if (this.shardsHeld >= this.shardTotal) {
      this.shardsHeld = 0;
      this.shardSetsDone += 1;
      this.revives += 1;
      this.addFloater(x, y - 24, "RELIC COMPLETE — revive granted!", "#ffd479", 19);
      playSfx("levelup");
      if (this.savage) {
        // the relic scatters again so savage runs can revive over and over
        this.shardsSpawned = 0;
        this.shardT = 15;
      }
    } else {
      this.addFloater(x, y - 20, `Relic shard ${this.shardsHeld}/${this.shardTotal}`, "#ffd479", 15);
      playSfx("pickup");
    }
  }


  /** Scatter the three aegis fragments that come with every mega boss. */
  private scatterArmor() {
    this.armorSpawned += this.armorTotal;
    for (let i = 0; i < this.armorTotal; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(240, 460);
      let x = this.hx + Math.cos(a) * r;
      let y = this.hy + Math.sin(a) * r;
      if (Number.isFinite(this.world)) {
        x = Math.max(40, Math.min(this.world - 40, x));
        y = Math.max(40, Math.min(this.world - 40, y));
      }
      this.dropPickup(x, y, "armor", 0);
    }
    this.addFloater(this.hx, this.hy - 46, "Aegis fragments scattered — find 3!", "#ffd479", 16);
  }

  private collectArmor(x: number, y: number) {
    this.armorHeld += 1;
    if (this.armorHeld >= this.armorTotal) {
      this.armorHeld = 0;
      this.armorSets += 1;
      this.maxHp += 20;
      this.hp = Math.min(this.maxHp, this.hp + 20);
      this.addFloater(x, y - 26, "AEGIS FORGED — armour up!", "#ffd479", 19);
      playSfx("levelup");
    } else {
      this.addFloater(x, y - 20, `Aegis ${this.armorHeld}/${this.armorTotal}`, "#ffd479", 15);
      playSfx("pickup");
    }
  }

  /** Damage soaked by every completed aegis set (15% each, capped). */
  private armorGuard() {
    return Math.max(0.4, Math.pow(0.85, this.armorSets));
  }

  /** Max companion rank; at max the sprite evolves while deployed. */
  readonly compRankMax = 5;
  /** Rank at which a sprite can be sent off-leash (evolved look waits for max rank). */
  readonly compDeployRank = 3;
  /** Rank a companion needs before it can be sent out (vault relic can waive it). */
  private deployRank() {
    return this.vault.freeUnleash ? 1 : this.compDeployRank;
  }
  /** Whether a deployed companion wears (and hits like) its evolved form. */
  isEvolved(id: CompanionId) {
    return this.vault.preEvolved || (this.compRank[id] ?? 1) >= this.compRankMax;
  }
  /**
   * Juggernaut: every kill feeds the meter. Once it is full the hero can burst
   * into an 8 second titan — double the size, faster, harder-hitting, half damage taken, and ramming
   * anything he runs through.
   */
  activateJuggernaut() {
    if (this.over || this.choice) return;
    if (this.jugT > 0 || this.jugCharge < JUGGERNAUT.kills) return;
    this.jugCharge = 0;
    this.jugT = JUGGERNAUT.duration;
    this.shocks.push({ x: this.hx, y: this.hy, r: 16, max: 260, color: JUGGERNAUT.color });
    this.fxp.sparks(this.hx, this.hy, JUGGERNAUT.color, 34, 1.9);
    this.addFloater(this.hx, this.hy - 54, "DIVINE TOUCH!", JUGGERNAUT.color, 20);
    this.shake = Math.max(this.shake, 1.2);
    playSfx("levelup");
  }

  /** Level 15+: burn into Overdrive — harder hits, faster feet, near-immunity. */
  activateOverdrive() {
    if (this.over || this.choice) return;
    if (!this.vault.overdriveFree && this.heroLvl < OVERDRIVE.unlock) return;
    if (this.overT > 0 || this.overCd > 0) return;
    this.overT = OVERDRIVE.duration;
    this.shocks.push({ x: this.hx, y: this.hy, r: 12, max: 220, color: OVERDRIVE.color });
    this.fxp.sparks(this.hx, this.hy, OVERDRIVE.color, 28, 1.6);
    if (PAINTED) this.hype.push("OVERDRIVE ACTIVATED!", "gold", { sub: `${OVERDRIVE.duration} SECONDS OF POWER!` });
    else this.addFloater(this.hx, this.hy - 50, "OVERDRIVE!", OVERDRIVE.color, 18);
    this.shake = Math.max(this.shake, 1);
    playSfx("levelup");
  }

  /** Deploy one maxed companion; each keeps its own 5s timer and 20s cooldown. */
  unleashCompanion(id: CompanionId) {
    if (this.over || this.choice) return;
    if (!this.companions.includes(id)) return;
    if ((this.compRank[id] ?? 1) < this.deployRank()) return;
    if ((this.detachT[id] ?? 0) > 0 || (this.detachCd[id] ?? 0) > 0) return;
    const def = COMPANIONS[id];
    this.detachPos[id] = { x: this.hx, y: this.hy };
    this.detachT[id] = 5;
    this.sigCd[id] = 0.3;
    this.compCd[id] = 0;
    this.fxp.sparks(this.hx, this.hy, def.color, 20, 1.4);
    this.shake = Math.max(this.shake, 0.9);
    const evolved = this.isEvolved(id);
    this.addFloater(
      this.hx,
      this.hy - 46,
      `${evolved ? def.evolvedName : def.name}!`,
      def.color,
      16,
    );
    playSfx("levelup");
  }

  /** Deploy every ready companion at once. */
  unleashCompanions() {
    const ready = this.companions.filter(
      (id) =>
        (this.compRank[id] ?? 1) >= this.deployRank() &&
        (this.detachT[id] ?? 0) <= 0 &&
        (this.detachCd[id] ?? 0) <= 0,
    );
    for (const id of ready) this.unleashCompanion(id);
  }

  private updateDetach(dt: number) {
    for (const id of COMPANION_IDS) {
      const t = this.detachT[id] ?? 0;
      if (t > 0) {
        const left = t - dt;
        const p = this.detachPos[id];
        if (p) {
          const target = this.nearestEnemyTo(p.x, p.y, 900);
          const tx = target ? target.x : this.hx;
          const ty = target ? target.y : this.hy;
          const a = Math.atan2(ty - p.y, tx - p.x);
          const d = Math.hypot(tx - p.x, ty - p.y);
          if (d > 90) {
            p.x += Math.cos(a) * 240 * dt;
            p.y += Math.sin(a) * 240 * dt;
          }
          this.fxp.sparks(p.x, p.y, COMPANIONS[id].color, 1, 0.5);
          // signature attack on its own rhythm
          const sc = (this.sigCd[id] ?? 0) - dt;
          if (sc <= 0) {
            this.sigCd[id] = this.companionSignature(id, p.x, p.y) ? 1.5 : 0.3;
          } else {
            this.sigCd[id] = sc;
          }
        }
        if (left <= 0) {
          this.detachT[id] = 0;
          delete this.detachPos[id];
          this.detachCd[id] = 20;
        } else {
          this.detachT[id] = left;
        }
      } else if ((this.detachCd[id] ?? 0) > 0) {
        this.detachCd[id] = Math.max(0, (this.detachCd[id] ?? 0) - dt);
      }
    }
  }

  private compBullet(
    cx: number,
    cy: number,
    ang: number,
    speed: number,
    dmg: number,
    color: string,
    o: Partial<Bullet> = {},
  ) {
    this.bullets.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      dmg,
      pierce: 2,
      life: 1,
      friendly: true,
      color,
      radius: 9,
      ricochet: 0,
      poison: false,
      crit: false,
      sprite: null,
      explode: 0,
      boomerang: 0,
      spin: 0,
      chain: 0,
      burn: false,
      beam: false,
      chill: false,
      split: 0,
      knock: 0,
      hitIds: new Set(),
      ...o,
    } as Bullet);
  }

  /**
   * Evolved companions cast a full special-attack style move with its own
   * pattern and effects. Returns false when there was nothing to hit.
   */
  private companionSignature(id: CompanionId, cx: number, cy: number) {
    const def = COMPANIONS[id];
    const rank = this.compRank[id] ?? 1;
    const power =
      def.damage *
      (1 + (this.heroLvl - 1) * 0.04) *
      (1 + (rank - 1) * 0.2) *
      (this.isEvolved(id) ? 3 : 1);
    const target = this.nearestEnemyTo(cx, cy, 1200);
    if (!target && id !== "lumen") return false;

    if (id === "ember") {
      // Emberwing Phoenix — a diving firestorm that detonates on the target
      const ang = Math.atan2(target!.y - cy, target!.x - cx);
      this.slashes.push({
        x: cx,
        y: cy,
        angle: ang,
        life: 0.32,
        max: 0.32,
        range: 150,
        color: "#ff7a3c",
        fx: "burn",
      });
      for (let i = -1; i <= 1; i++)
        this.compBullet(cx, cy, ang + i * 0.18, 620, power * 1.2, "#ff7a3c", {
          radius: 12,
          explode: 70,
          burn: true,
        });
      this.shocks.push({ x: target!.x, y: target!.y, r: 12, max: 170, color: "#ff9f43" });
      for (const e of this.enemies)
        if (dist(e.x, e.y, target!.x, target!.y) < 170) this.damageEnemy(e, power * 2, true, false);
      this.fxp.embers(target!.x, target!.y, "#ff7a3c", 16);
      this.shake = Math.max(this.shake, 0.8);
      playSfx("evolve");
      return true;
    }

    if (id === "frost") {
      // Rimefox Sovereign — shard fan plus a freezing shockwave
      const ang = Math.atan2(target!.y - cy, target!.x - cx);
      for (let i = -3; i <= 3; i++)
        this.compBullet(cx, cy, ang + i * 0.15, 640, power * 1.1, "#8fe6ff", { chill: true, spin: 8 });
      this.shocks.push({ x: cx, y: cy, r: 12, max: 200, color: "#8fe6ff" });
      for (const e of this.enemies)
        if (dist(e.x, e.y, cx, cy) < 200) {
          this.damageEnemy(e, power * 1.2, false, false);
          e.slowT = Math.max(e.slowT, 2.5);
        }
      this.fxp.shards(cx, cy, "#8fe6ff", 14);
      playSfx("evolve");
      return true;
    }

    if (id === "storm") {
      // Thunderclaw Volt — chained lightning across five monsters
      let fx = cx;
      let fy = cy;
      let prev: Enemy | undefined;
      for (let i = 0; i < 5; i++) {
        const t: Enemy | null = i === 0 ? target : this.nearestEnemy(380, prev);
        if (!t) break;
        this.zaps.push({ x1: fx, y1: fy, x2: t.x, y2: t.y, life: 0.22, color: "#ffd479" });
        this.damageEnemy(t, power * (1.8 - i * 0.2), i === 0, false);
        this.fxp.sparks(t.x, t.y, "#ffd479", 10, 1.2);
        fx = t.x;
        fy = t.y;
        prev = t;
      }
      this.shake = Math.max(this.shake, 0.6);
      playSfx("crit");
      return true;
    }

    if (id === "lumen") {
      // Seraph Lumen — healing bloom plus holy pillars
      const heal = Math.round(this.maxHp * 0.06);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.addFloater(this.hx, this.hy - 34, `+${heal}`, "#7ee0a8", 16);
      this.fxp.souls(this.hx, this.hy, "#7ee0a8", 12, 1);
      const near = [...this.enemies]
        .sort((p, q) => dist(p.x, p.y, cx, cy) - dist(q.x, q.y, cx, cy))
        .slice(0, 4);
      for (const e of near) {
        this.shocks.push({ x: e.x, y: e.y, r: 8, max: 100, color: "#fff1a8" });
        this.fxp.sparks(e.x, e.y, "#fff1a8", 10, 1);
        this.damageEnemy(e, power + this.maxHp * 0.04, true, false);
      }
      playSfx("levelup");
      return true;
    }

    // Astral Aether — a spiral of arcane darts with a void implosion
    for (let i = 0; i < 10; i++)
      this.compBullet(cx, cy, (i / 10) * Math.PI * 2 + this.time * 2, 540, power * 0.9, "#c08bff", {
        pierce: 1,
        life: 1.1,
      });
    this.shocks.push({ x: target!.x, y: target!.y, r: 10, max: 175, color: "#c08bff" });
    for (const e of this.enemies)
      if (dist(e.x, e.y, target!.x, target!.y) < 175) {
        this.damageEnemy(e, power * 1.4, false, false);
        e.x += (target!.x - e.x) * 0.22;
        e.y += (target!.y - e.y) * 0.22;
      }
    this.fxp.sparks(target!.x, target!.y, "#c08bff", 16, 1.2);
    playSfx("evolve");
    return true;
  }

  private nearestEnemyTo(x: number, y: number, range: number) {
    let best: Enemy | null = null;
    let bd = range * range;
    for (const e of this.enemies) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** Mini companions circle the hero and act on their own cooldowns. */
  private updateCompanions(dt: number) {
    this.updateDetach(dt);
    // juggernaut: tick the timer and crush anything the colossus walks through
    if (this.jugT > 0) {
      this.jugT = Math.max(0, this.jugT - dt);
      this.fxp.embers(this.hx, this.hy - 10, JUGGERNAUT.color, 1);
      // DIVINE TOUCH: ramming damage — only enemies the colossus body actually
      // touches get hit, each one on its own short cooldown.
      for (const e of this.enemies) {
        e.ramT = Math.max(0, (e.ramT ?? 0) - dt);
        if (e.ramT > 0) continue;
        const d = dist(e.x, e.y, this.hx, this.hy);
        if (d > JUGGERNAUT.contact + e.radius) continue;
        e.ramT = JUGGERNAUT.ramCd;
        this.damageEnemy(e, (40 + this.heroLvl * 10) * JUGGERNAUT.ram, true, false);
        // impact: golden flash, sparks and a shove away from the hero
        const nx = (e.x - this.hx) / (d || 1);
        const ny = (e.y - this.hy) / (d || 1);
        this.fxp.sparks(e.x, e.y, JUGGERNAUT.color, 12, 1.5);
        this.fxp.ring(e.x, e.y, JUGGERNAUT.color, 22, 0.26);
        if (!e.def.boss && !e.def.mega) {
          const push = JUGGERNAUT.knock / (e.def.large ? 3 : 1) * 0.06;
          if (!this.blocked(e.x + nx * push, e.y + ny * push)) {
            e.x += nx * push;
            e.y += ny * push;
          }
        }
      }
      if (this.jugT === 0) this.addFloater(this.hx, this.hy - 46, "Divine Touch fades", "#c9c9d8", 14);
    }
    // overdrive power state
    if (this.overT > 0) {
      this.overT = Math.max(0, this.overT - dt);
      this.fxp.sparks(this.hx, this.hy, OVERDRIVE.color, 1, 0.6);
      if (this.overT === 0) this.overCd = OVERDRIVE.cooldown;
    } else if (this.overCd > 0) {
      this.overCd = Math.max(0, this.overCd - dt);
    }
    // radiant sovereign aura chips anything standing on top of the hero
    const aura = HERO_FORMS[this.heroForm].aura;
    if (aura > 0) {
      this.auraT -= dt;
      if (this.auraT <= 0) {
        this.auraT = 0.5;
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 120)
            this.damageEnemy(e, aura * (1 + (this.heroLvl - 1) * 0.05), false, false);
      }
    }
    if (!this.companions.length) return;
    this.compAngle += dt * 1.1;
    const n = this.companions.length;
    this.companions.forEach((id, i) => {
      const def = COMPANIONS[id];
      const cd = (this.compCd[id] ?? 0) - dt;
      if (cd > 0) {
        this.compCd[id] = cd;
        return;
      }
      const loose = this.detachPos[id];
      const a = this.compAngle + (i * Math.PI * 2) / n;
      const cx = loose ? loose.x : this.hx + Math.cos(a) * 74;
      const cy = loose ? loose.y : this.hy + Math.sin(a) * 74;
      const rank = this.compRank[id] ?? 1;
      const scale = (1 + (this.heroLvl - 1) * 0.03) * (1 + (rank - 1) * 0.2);
      // companions are support damage only — roughly half of what they used to hit for
      const evoMul = loose && this.isEvolved(id) ? 3 : 1;
      const dmg = def.damage * 0.5 * scale * (loose ? 1.4 : 1) * evoMul;
      // and they act less often; unleashed ones speed up
      const cdMul = Math.pow(0.94, rank - 1) * 2.8 * (loose ? 0.45 : 1);



      if (id === "lumen") {
        if (this.hp < this.maxHp) {
          const heal = Math.round((4 + this.maxHp * 0.015) * (1 + (rank - 1) * 0.2));
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.addFloater(this.hx, this.hy - 30, `+${heal}`, def.color);
          this.compCd[id] = def.cooldown * cdMul;
        } else {
          this.compCd[id] = 1;
        }
        return;
      }

      // deployed (evolved) sprites hunt anything on screen, not just point blank
      const target = loose ? this.nearestEnemyTo(cx, cy, 1400) : this.nearestEnemy(def.range);
      if (!target) {
        this.compCd[id] = 0.2;
        return;
      }
      this.compCd[id] = def.cooldown * cdMul;
      const ang = Math.atan2(target.y - cy, target.x - cx);

      if (id === "storm") {
        // lightning: strikes the target and forks to a neighbour
        this.zaps.push({ x1: cx, y1: cy, x2: target.x, y2: target.y, life: 0.16 });
        this.damageEnemy(target, dmg, false, false);
        const nxt = this.nearestEnemy(200, target);
        if (nxt) {
          this.zaps.push({ x1: target.x, y1: target.y, x2: nxt.x, y2: nxt.y, life: 0.16 });
          this.damageEnemy(nxt, dmg * 0.45, false, false);
        }
        return;
      }

      this.bullets.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * 460,
        vy: Math.sin(ang) * 460,
        dmg,
        pierce: id === "aether" ? 1 : 0,
        life: def.range / 460,
        friendly: true,
        color: def.color,
        radius: id === "ember" ? 10 : 7,
        ricochet: 0,
        poison: false,
        crit: false,
        sprite: null,
        explode: id === "ember" ? 52 : 0,
        boomerang: 0,
        spin: id === "frost" ? 8 : 0,
        chain: 0,
        burn: id === "ember",
        beam: false,
        chill: id === "frost",
        split: 0,
        knock: 0,
        hitIds: new Set(),
      });
    });
  }

  /** The bag holds up to 7 of each distinct item. */
  private canStore(key: string) {
    if (this.inv.length >= this.invMax) return false;
    const n = this.inv.filter((it) => (it.kind === "health" ? "health" : it.buffId) === key).length;
    return n < this.stackMax;
  }

  /** Use a stored consumable from the in-run backpack. */
  useItem(slot: number) {
    if (this.over || this.choice) return;
    const it = this.inv[slot];
    if (!it) return;
    this.inv.splice(slot, 1);
    if (it.kind === "health") {
      this.hp = Math.min(this.maxHp, this.hp + it.value);
      this.addFloater(this.hx, this.hy - 30, `+${it.value} hp`, "#7ee0a8");
      playSfx("pickup");
    } else if (it.buffId) {
      const def = BUFFS[it.buffId];
      this.buffs[it.buffId] = def.duration;
      this.addFloater(this.hx, this.hy - 30, `${def.name} ${def.duration}s`, def.color);
      playSfx("levelup");
    }
  }

  private updateAttack(dt: number, moving: boolean) {
    this.attackT -= dt;
    // orbit blades
    if (this.forms.orbit > 0) {
      this.orbitAngle += dt * 3.2;
      const { dmg } = this.weaponStats();
      for (let i = 0; i < this.forms.orbit; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / this.forms.orbit;
        const ox = this.hx + Math.cos(a) * 62;
        const oy = this.hy + Math.sin(a) * 62;
        for (const e of this.enemies) {
          if (e.hitT > 0) continue;
          if (dist(ox, oy, e.x, e.y) < e.radius + 10) {
            this.damageEnemy(e, dmg * 0.5, false, false);
            e.hitT = 0.25;
          }
        }
      }
    }
    for (const e of this.enemies) {
      e.hitT = Math.max(0, e.hitT - dt);
      e.hurtT = Math.max(0, e.hurtT - dt);
    }

    const stats = this.weaponStats();
    const target = this.nearestEnemy(stats.range + 40);
    if (this.prefs.autoAim && target) this.aimAngle = Math.atan2(target.y - this.hy, target.x - this.hx);
    else if (!this.prefs.autoAim && this.r3d?.camMode === "first") this.aimAngle = this.r3d.facing;
    else if (moving) this.aimAngle = Math.atan2(this.input.y, this.input.x);

    // crossbow burst: keep firing the queued bolts
    if (this.burst && this.burst.left > 0) {
      this.burst.t -= dt;
      if (this.burst.t <= 0) {
        this.burst.left -= 1;
        this.burst.t = 0.09;
        this.fireProjectile(this.burst.angle + rand(-0.03, 0.03), stats);
        playSfx("crossbow");
      }
      if (this.burst.left <= 0) this.burst = null;
    }

    // main attack button repeats while held; standing still still auto-attacks
    // no free auto-attack: hold the button, or equip the Autoloader relic
    if (this.event?.noAuto) return; // SILENCE: weapon muted, specials only
    // fire only on the button unless the player switched Auto-fire on
    const wantsAttack = this.firing || (this.prefs.autoFire && (!!target || !!stats.wd.auto || this.relic.autofire));
    if (!wantsAttack || this.attackT > 0) return;
    const { wd, dmg, cooldown, count, range, melee } = stats;
    this.attackT = cooldown;
    this.lastCd = Math.max(0.05, cooldown);
    // every attack throws the hero forward a little so swings/shots have weight
    this.lungeT = melee ? 0.2 : 0.13;
    this.lungeAngle = this.aimAngle;
    playSfx(weaponSfx(wd.id));
    if (!melee) this.fx3("muzzle", this.hx, this.hy, wd.color, this.aimAngle, wd.fireStyle === "orb" || wd.fireStyle === "flame" ? 1 : 0);

    if (melee) {
      // sword: one arc per swing, extra arcs from multishot alternate sides
      const arcs = Math.max(1, Math.min(3, count));
      for (let i = 0; i < arcs; i++) {
        const off = arcs === 1 ? 0 : (i - (arcs - 1) / 2) * 0.55;
        this.slashAt(this.aimAngle + off, dmg, range, wd.color);
      }
      return;
    }

    switch (wd.fireStyle) {
      case "bolt": {
        // crossbow: heavy bolts loosed one after another in a tight burst
        this.fireProjectile(this.aimAngle, stats);
        if (count > 1) this.burst = { left: count - 1, t: 0.09, angle: this.aimAngle };
        break;
      }
      case "orb": {
        // staff: multishot really adds orbs, fanned out, each one detonating
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset, stats, {
            explode: 60 + this.forms.multishot * 6,
            radius: 11,
          });
        }
        break;
      }
      case "fan": {
        // axes: thrown wide and spinning, they arc back toward the hero
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * (wd.spread * 2.1);
          this.fireProjectile(this.aimAngle + offset, stats, { boomerang: 0.32, spin: 14 });
        }
        break;
      }
      case "beam": {
        // prism: hyper-fast crystal lances that skewer a whole line
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset, stats, { radius: 9 });
        }
        break;
      }
      case "spark": {
        // storm rod: forked bolts that chain to a second target on impact
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset + rand(-0.05, 0.05), stats, {
            chain: 2,
            radius: 8,
          });
        }
        break;
      }
      case "flame": {
        // censer: lobbed fire that bursts and leaves the ground burning
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset, stats, {
            explode: 70,
            burn: true,
            radius: 12,
            dmgMul: 0.9,
          });
        }
        break;
      }
      case "knife": {
        // throwing knives: auto-thrown, tight alternating fan
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset, stats, { spin: 18, radius: 7 });
        }
        break;
      }
      default: {
        // bow: fast, flat arrows in a tight fan
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * wd.spread;
          this.fireProjectile(this.aimAngle + offset + rand(-0.02, 0.02), stats);
        }
      }
    }
  }

  private fx3(k: "muzzle" | "hit" | "crit" | "boom" | "fire" | "death" | "loot", x: number, y: number, c: string, a = 0, r = 0) {
    if (this.r3d && this.fxQ.length < 160) this.fxQ.push({ k, x, y, c, a, r });
  }

  private fireProjectile(
    angle: number,
    stats: ReturnType<Game["weaponStats"]>,
    extra?: {
      dmgMul?: number;
      explode?: number;
      radius?: number;
      boomerang?: number;
      spin?: number;
      chain?: number;
      burn?: boolean;
      beam?: boolean;
      chill?: boolean;
      split?: number;
      knock?: number;
    },
  ) {
    const { wd, dmg, pierce, speed, range } = stats;
    const isCrit = Math.random() < this.critChance();
    const volatile = this.burstRank > 0 && Math.random() < this.burstRank * 0.18;
    this.bullets.push({
      x: this.hx + Math.cos(angle) * 14,
      y: this.hy + Math.sin(angle) * 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg: dmg * (extra?.dmgMul ?? 1) * (isCrit ? 2 : 1),
      pierce,
      life: range / speed,
      friendly: true,
      color: wd.color,
      radius: extra?.radius ?? (wd.id === "staff" ? 10 : 7),
      ricochet: this.forms.ricochet,
      poison: this.forms.poison > 0,
      crit: isCrit,
      sprite: projectileSprite(wd.id, this.formIndex),
      kind: wd.id,
      explode: extra?.explode ?? (volatile ? 54 : 0),
      boomerang: extra?.boomerang ?? 0,
      spin: extra?.spin ?? 0,
      chain: extra?.chain ?? 0,
      burn: extra?.burn ?? false,
      beam: extra?.beam ?? false,
      chill: extra?.chill ?? false,
      split: extra?.split ?? this.splitRank,
      knock: (extra?.knock ?? 0) + this.forceRank * 90,
      hitIds: new Set(),
    });
  }

  /** Splinter Shot: a struck projectile bursts into fragments that fly outward. */
  private splitBullet(b: Bullet, ex: number, ey: number) {
    const n = 1 + b.split;
    const base = Math.atan2(b.vy, b.vx);
    const sp = Math.max(280, Math.hypot(b.vx, b.vy) * 0.8);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.7 + (n === 1 ? 0.7 : 0);
      this.bullets.push({
        ...b,
        x: ex,
        y: ey,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        dmg: b.dmg * 0.55,
        life: 0.5,
        pierce: 0,
        ricochet: 0,
        explode: 0,
        boomerang: 0,
        chain: 0,
        split: 0,
        radius: Math.max(4, b.radius * 0.7),
        hitIds: new Set(),
      });
    }
  }


  /** Painted projectile art + tint for a monster's shot. */
  private enemyShot(def: EnemyDef): { sprite: string; color: string } {
    const id = def.id;
    if (def.chill || id === "frostshade" || id === "glacierking")
      return { sprite: "eproj-ice", color: "#8fe6ff" };
    if (id === "spitter" || id === "bomber" || id === "broodqueen" || id === "warlock")
      return { sprite: "eproj-poison", color: "#8ddb5a" };
    if (id === "mortar" || id === "archer" || id === "sniper" || id === "revenant")
      return { sprite: "eproj-bone", color: "#f2e2bd" };
    if (id === "wisp" || id === "hexer" || id === "voidling" || id === "dreadreaper" || id === "warden" || id === "overlord" || id === "arcaneguardian")
      return { sprite: "eproj-void", color: "#c661ff" };
    return { sprite: "eproj-flame", color: "#ff9d5c" };
  }

  /** Fire one monster bullet using that archetype's painted art. */
  private enemyBullet(
    e: Enemy,
    angle: number,
    speed: number,
    dmgMul: number,
    extra?: Partial<Bullet>,
  ) {
    const shot = this.enemyShot(e.def);
    this.bullets.push({
      x: e.x,
      y: e.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg: e.damage * dmgMul,
      pierce: 0,
      life: 2.8,
      friendly: false,
      color: shot.color,
      radius: 4.2,
      ricochet: 0,
      poison: false,
      crit: false,
      sprite: shot.sprite,
      explode: 0,
      boomerang: 0,
      spin: 0,
      chain: 0,
      burn: false,
      beam: false,
      split: 0,
      knock: 0,
      boss: !!(e.def.boss || e.def.mega),
      hitIds: new Set(),
      ...extra,
    });
  }


  private addZone(x: number, y: number, r: number, life: number, color: string, dmg: number, chill = false) {
    this.zones.push({ x, y, r, life, max: life, color, dmg, chill, tick: 0.25 });
  }

  /**
   * Boss signature attacks. Every boss owns a small rotation of moves and
   * alternates through them, so no fight is a single repeated pattern.
   */
  private bossSignature(e: Enemy, dt: number, d: number) {
    e.sigT -= dt;
    if (e.sigT > 0) return;
    const a = Math.atan2(this.hy - e.y, this.hx - e.x);
    const say = (t: string) => this.addFloater(e.x, e.y - e.radius - 14, t, e.def.color, 15);
    const moves = this.bossMoves(e.def.id);
    const idx = (e.sigIdx ?? 0) % moves.length;
    e.sigIdx = idx + 1;
    moves[idx](e, a, d, say);
  }

  /** Crimson cleave used by several bosses — painted arc plus a wide hit. */
  private bossCleave(e: Enemy, angle: number, range: number, dmgMul: number, color?: string) {
    this.slashes.push({
      x: e.x,
      y: e.y,
      angle,
      life: 0.34,
      max: 0.34,
      range,
      color: color ?? e.def.color,
      fx: "bosscleave",
    });
    const d = dist(e.x, e.y, this.hx, this.hy);
    if (d < range + 20 && this.invuln <= 0) {
      let diff = Math.abs(Math.atan2(this.hy - e.y, this.hx - e.x) - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.2) this.hurtHero(e.damage * dmgMul, true);
    }
    this.shake = Math.max(this.shake, 1);
  }

  private ringBurst(e: Enemy, n: number, speed: number, dmgMul: number, extra?: Partial<Bullet>) {
    for (let i = 0; i < n; i++) this.enemyBullet(e, (i / n) * Math.PI * 2, speed, dmgMul, extra);
  }

  private bossMoves(
    id: string,
  ): ((e: Enemy, a: number, d: number, say: (t: string) => void) => void)[] {
    switch (id) {
      case "glacierking":
        return [
          (e, a, _d, say) => {
            e.sigT = 7;
            say("Permafrost!");
            for (let i = 0; i < 16; i++)
              this.enemyBullet(e, (i / 16) * Math.PI * 2 + a, 175, 0.35, { chill: true });
            for (let i = 0; i < 3; i++)
              this.addZone(this.hx + rand(-110, 110), this.hy + rand(-110, 110), 62, 6, "#8fe6ff", e.damage * 0.12, true);
            this.shake = Math.max(this.shake, 1);
            playSfx("hurt");
          },
          (e, a, _d, say) => {
            // Glacial Lance: a spear of ice shards down one line
            e.sigT = 5.5;
            say("Glacial Lance!");
            for (let i = 0; i < 5; i++)
              this.enemyBullet(e, a + rand(-0.06, 0.06), 330 + i * 18, 0.4, {
                chill: true,
                pierce: 2,
                radius: 6,
              });
          },
          (e, a, _d, say) => {
            // Rime Cleave: close crescent that leaves a freezing pool
            e.sigT = 6;
            say("Rime Cleave!");
            this.bossCleave(e, a, 150, 0.7, "#8fe6ff");
            this.addZone(e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90, 78, 5, "#8fe6ff", e.damage * 0.14, true);
          },
        ];
      case "dreadreaper":
        return [
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Soul Harvest!");
            this.slashes.push({ x: e.x, y: e.y, angle: a, life: 0.3, max: 0.3, range: 50, color: e.def.color, fx: "rift" });
            e.x = this.hx - Math.cos(a) * 70;
            e.y = this.hy - Math.sin(a) * 70;
            const na = Math.atan2(this.hy - e.y, this.hx - e.x);
            for (let k = 0; k < 3; k++) {
              this.slashes.push({ x: e.x, y: e.y, angle: na + (k - 1) * 0.5, life: 0.35, max: 0.35, range: 130, color: e.def.color, fx: "blade" });
              this.enemyBullet(e, na + (k - 1) * 0.5, 300, 0.5, { pierce: 2 });
            }
            if (dist(e.x, e.y, this.hx, this.hy) < 130 && this.invuln <= 0) this.hurtHero(e.damage * 0.8, true);
            this.shake = Math.max(this.shake, 1.1);
          },
          (e, _a, _d, say) => {
            // Grave Spiral: an expanding spiral of void bolts
            e.sigT = 5.5;
            say("Grave Spiral!");
            for (let i = 0; i < 14; i++)
              this.enemyBullet(e, (i / 14) * Math.PI * 2 + i * 0.12, 180 + i * 6, 0.3, {
                sprite: "eproj-arcane",
                color: "#c661ff",
              });
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Reaping Cleave!");
            this.bossCleave(e, a, 165, 0.85, "#c661ff");
            this.enemyBullet(e, a, 340, 0.5, { pierce: 3, sprite: "eproj-arcane", color: "#c661ff", radius: 7 });
          },
        ];
      case "magmaexecutioner":
        return [
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Eruption!");
            for (let i = 1; i <= 5; i++) {
              const r = i * 70;
              this.addZone(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 52, 5, "#ff5c2e", e.damage * 0.16);
              this.slashes.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, angle: a, life: 0.4, max: 0.4, range: 54, color: "#ff8a3d", fx: "burn" });
            }
            this.shake = Math.max(this.shake, 1.2);
            playSfx("hurt");
          },
          (e, a, _d, say) => {
            // Magma Volley: heavy exploding cinders
            e.sigT = 5.5;
            say("Magma Volley!");
            for (let i = -2; i <= 2; i++)
              this.enemyBullet(e, a + i * 0.18, 210, 0.45, {
                sprite: "eproj-magma",
                color: "#ff8a3d",
                radius: 8,
                explode: 62,
                life: 3,
              });
          },
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Executioner's Arc!");
            this.bossCleave(e, a, 175, 0.9, "#ff5c2e");
            this.ringBurst(e, 8, 165, 0.3, { sprite: "eproj-magma", color: "#ff8a3d" });
          },
        ];
      case "broodqueen":
        return [
          (e, a, _d, say) => {
            e.sigT = 5;
            say("Venom Spray!");
            for (let i = -4; i <= 4; i++) this.enemyBullet(e, a + i * 0.13, 215, 0.32);
            this.addZone(this.hx, this.hy, 74, 5.5, "#9ce03f", e.damage * 0.14);
            for (let i = 0; i < 2; i++) this.spawnQueue.push("mite");
          },
          (e, _a, _d, say) => {
            e.sigT = 6;
            say("Brood Burst!");
            this.ringBurst(e, 12, 190, 0.3);
            for (let i = 0; i < 3; i++) this.spawnQueue.push(pick(["mite", "spitter"]));
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Acid Lash!");
            this.bossCleave(e, a, 150, 0.75, "#9ce03f");
            this.addZone(e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110, 80, 6, "#9ce03f", e.damage * 0.16);
          },
        ];
      case "overlord":
        return [
          (e, _a, _d, say) => {
            e.sigT = 8;
            say("Meteor Storm!");
            for (let i = 0; i < 5; i++) {
              const mx = this.hx + rand(-150, 150);
              const my = this.hy + rand(-150, 150);
              this.slashes.push({ x: mx, y: my, angle: 0, life: 0.5, max: 0.5, range: 60, color: "#ff5c2e", fx: "impact" });
              this.shocks.push({ x: mx, y: my, r: 0, max: 90, color: "#ff5c2e" });
              this.addZone(mx, my, 46, 3.5, "#ff7a3d", e.damage * 0.12);
              if (dist(mx, my, this.hx, this.hy) < 80 && this.invuln <= 0) this.hurtHero(e.damage * 0.5, true);
            }
            this.shake = Math.max(this.shake, 1.4);
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Arcane Judgment!");
            for (let i = -3; i <= 3; i++)
              this.enemyBullet(e, a + i * 0.16, 260, 0.35, { sprite: "eproj-arcane", color: "#c661ff", pierce: 1 });
          },
          (e, a, _d, say) => {
            e.sigT = 7;
            say("Tyrant's Cleave!");
            this.bossCleave(e, a, 185, 0.9);
            this.shocks.push({ x: e.x, y: e.y, r: 0, max: 180, color: e.def.color });
          },
        ];
      case "leviathan":
        return [
          (e, _a, _d, say) => {
            e.sigT = 9;
            say("Singularity!");
            const gx = this.hx + rand(-40, 40);
            const gy = this.hy + rand(-40, 40);
            this.slashes.push({ x: gx, y: gy, angle: 0, life: 1.1, max: 1.1, range: 130, color: "#a24bff", fx: "rift" });
            this.addZone(gx, gy, 96, 3.2, "#a24bff", e.damage * 0.18);
            const pull = Math.atan2(gy - this.hy, gx - this.hx);
            this.hx += Math.cos(pull) * 70;
            this.hy += Math.sin(pull) * 70;
            this.ringBurst(e, 12, 150, 0.3);
            this.shake = Math.max(this.shake, 1.5);
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Void Lance!");
            for (let i = 0; i < 4; i++)
              this.enemyBullet(e, a + rand(-0.1, 0.1), 320, 0.4, { sprite: "eproj-arcane", color: "#a24bff", pierce: 3, radius: 7 });
          },
          (e, a, _d, say) => {
            e.sigT = 7.5;
            say("Abyssal Cleave!");
            this.bossCleave(e, a, 190, 0.95, "#a24bff");
          },
        ];
      case "behemoth":
        return [
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Boulder Toss!");
            for (let i = -1; i <= 1; i++)
              this.enemyBullet(e, a + i * 0.22, 190, 0.7, {
                radius: 9,
                explode: 70,
                life: 3,
                sprite: "eproj-boulder",
                color: "#cfd3d8",
              });
            this.shocks.push({ x: e.x, y: e.y, r: 0, max: 120, color: e.def.color });
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Ground Slam!");
            this.shocks.push({ x: e.x, y: e.y, r: 0, max: 200, color: e.def.color });
            this.ringBurst(e, 10, 160, 0.32, { sprite: "eproj-boulder", color: "#cfd3d8" });
            if (dist(e.x, e.y, this.hx, this.hy) < 200 && this.invuln <= 0) this.hurtHero(e.damage * 0.6, true);
          },
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Sweeping Arm!");
            this.bossCleave(e, a, 170, 0.8);
          },
        ];
      case "colossus":
        return [
          (e, _a, d, say) => {
            e.sigT = 7;
            say("Quake!");
            this.shocks.push({ x: e.x, y: e.y, r: 0, max: 220, color: e.def.color });
            this.ringBurst(e, 8, 165, 0.35);
            if (d < 220 && this.invuln <= 0) this.hurtHero(e.damage * 0.7, true);
          },
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Stone Volley!");
            for (let i = -2; i <= 2; i++)
              this.enemyBullet(e, a + i * 0.2, 200, 0.4, { sprite: "eproj-boulder", color: "#cfd3d8", radius: 7 });
          },
        ];
      case "revenant":
        return [
          (e, a, _d, say) => {
            e.sigT = 6;
            say("Soul Volley!");
            for (let i = 0; i < 6; i++) this.enemyBullet(e, a + rand(-0.5, 0.5), 250, 0.4, { pierce: 1 });
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Grave Cleave!");
            this.bossCleave(e, a, 145, 0.7, "#c661ff");
          },
        ];
      case "warden":
        return [
          (e, _a, _d, say) => {
            e.sigT = 8;
            say("Swarm Call!");
            for (let i = 0; i < 3; i++) this.spawnQueue.push("gnat");
            this.ringBurst(e, 8, 160, 0.3);
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Warden's Arc!");
            this.bossCleave(e, a, 150, 0.7);
            this.enemyBullet(e, a, 300, 0.4, { sprite: "eproj-arcane", color: "#c661ff", pierce: 2 });
          },
        ];
      default:
        // every other named boss still alternates three generic-but-real moves
        return [
          (e, a, _d, say) => {
            e.sigT = 7;
            say("Cleave!");
            this.bossCleave(e, a, 150, 0.7);
          },
          (e, a, _d, say) => {
            e.sigT = 6.5;
            say("Volley!");
            for (let i = -2; i <= 2; i++) this.enemyBullet(e, a + i * 0.17, 235, 0.35);
          },
          (e, _a, _d, say) => {
            e.sigT = 8;
            say("Shockwave!");
            this.shocks.push({ x: e.x, y: e.y, r: 0, max: 170, color: e.def.color });
            this.ringBurst(e, 10, 165, 0.3);
            this.addZone(this.hx, this.hy, 66, 4, e.def.color, e.damage * 0.1);
          },
        ];
    }
  }

  /**
   * How far the flying wind blade travels, measured in swing-arc lengths.
   * This is earned fresh inside each stage — it keys off the in-run hero level,
   * so it resets on every new stage while the saved weapon level/form is kept.
   * It grows from 1 arc at in-run level 3 up to 5 arcs at level 11.
   */
  private windReachMul() {
    const lvl = this.heroLvl;
    if (lvl < 3) return 0;
    return Math.min(5, 1 + (lvl - 3) * 0.5);
  }

  /** Sword swing: arc of damage in front of the hero plus a slash effect. */
  private slashAt(angle: number, dmg: number, range: number, color: string) {
    const lvl = this.weaponLvl;
    // the blade's reach grows with every sword level
    const arcRange = range + 34 + this.formIndex * 6 + (lvl - 1) * 7;
    this.slashes.push({
      x: this.hx,
      y: this.hy,
      angle,
      life: 0.26,
      max: 0.26,
      range: arcRange,
      color,
      fx: "blade",
    });
    // from level 3 the swing releases a slow wind blade that drifts further with each level
    const reachMul = this.windReachMul();
    if (reachMul > 0) {
      const speed = 190;

      const isCrit = Math.random() < this.critChance();
      this.bullets.push({
        x: this.hx + Math.cos(angle) * 18,
        y: this.hy + Math.sin(angle) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        dmg: dmg * 0.75 * (isCrit ? 2 : 1),
        pierce: 99,
        life: (arcRange * reachMul) / speed,
        friendly: true,
        color: "#bff3ff",
        radius: 13,
        ricochet: 0,
        poison: this.forms.poison > 0,
        crit: isCrit,
        sprite: "slash-arc",
        kind: "wind",
        explode: 0,
        boomerang: 0,
        spin: 0,
        chain: 0,
        burn: false,
        beam: false,
        split: 0,
        knock: 40,
        hitIds: new Set(),
      });
    }


    for (const e of this.enemies) {
      const d = dist(e.x, e.y, this.hx, this.hy);
      if (d > arcRange + e.radius) continue;
      const a = Math.atan2(e.y - this.hy, e.x - this.hx);
      let diff = Math.abs(a - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.1) continue;
      const isCrit = Math.random() < this.critChance();
      this.damageEnemy(e, dmg * (isCrit ? 2.2 : 1) * 2.6, isCrit, false);
      if (this.forms.poison > 0) e.poison = Math.max(e.poison, 4);
    }
    // sword swings also smash props
    for (const p of this.props) {
      if (p.broken) continue;
      if (dist(p.x, p.y, this.hx, this.hy) < arcRange) {
        p.hp -= 1;
        p.hitT = 0.18;
        if (p.hp <= 0) this.breakProp(p);
      }
    }
    this.shake = Math.max(this.shake, 0.2);
  }

  // ---------- abilities ----------

  private castAbility(def: AbilityDef, level = 1) {
    const tier = abilityTier(def, level);
    if (PAINTED) this.addFloater(this.hx + rand(-40, 40), this.hy - 64, `${tier.name.toUpperCase()}!`, "#ffd34a", 14);
    const slashStart = this.slashes.length;
    const bulletStart = this.bullets.length;
    const { dmg: baseDmg } = this.weaponStats();
    const dmg = baseDmg * tier.dmg;
    switch (def.id) {
      case "whirlwind": {
        for (let k = 0; k < 3; k++) {
          this.slashes.push({
            x: this.hx,
            y: this.hy,
            angle: (k * Math.PI * 2) / 3,
            life: 0.34,
            max: 0.34,
            range: 150,
            color: def.color,
            fx: "spin",
          });
        }
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) < 150 + e.radius)
            this.damageEnemy(e, dmg * 2.4, true, false);
        }
        this.shake = 1;
        break;
      }
      case "arrowstorm": {
        const wd = weaponById(this.opts.weaponId);
        const sprite = projectileSprite(wd.id, this.formIndex);
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          this.bullets.push({
            x: this.hx + Math.cos(a) * 14,
            y: this.hy + Math.sin(a) * 14,
            vx: Math.cos(a) * 420,
            vy: Math.sin(a) * 420,
            dmg: dmg * 1.1,
            pierce: 1,
            life: 1.1,
            friendly: true,
            color: def.color,
            radius: 8,
            ricochet: 0,
            poison: this.forms.poison > 0,
            crit: false,
            sprite,
            explode: 0,
            boomerang: 0,
            spin: 0,
            chain: 0,
            burn: false,
            beam: false,
            split: 0,
            knock: 0,
            hitIds: new Set(),
          });
        }
        break;
      }
      case "dash": {
        const d = 190;
        const tx = this.hx + Math.cos(this.aimAngle) * d;
        const ty = this.hy + Math.sin(this.aimAngle) * d;
        for (const e of this.enemies) {
          const near =
            dist(e.x, e.y, this.hx, this.hy) < d && dist(e.x, e.y, tx, ty) < d;
          if (near) this.damageEnemy(e, dmg * 1.6, false, false);
        }
        if (!this.blocked(tx, ty)) {
          this.hx = Number.isFinite(this.world) ? Math.max(16, Math.min(this.world - 16, tx)) : tx;
          this.hy = Number.isFinite(this.world) ? Math.max(16, Math.min(this.world - 16, ty)) : ty;
        }
        this.invuln = Math.max(this.invuln, 0.6);
        break;
      }
      case "nova": {
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) < 240 + e.radius) {
            this.damageEnemy(e, dmg * 0.9, false, false);
            e.slowT = 4;
          }
        }
        this.slashes.push({
          x: this.hx,
          y: this.hy,
          angle: 0,
          life: 0.4,
          max: 0.4,
          range: 240,
          color: def.color,
          fx: "frost",
        });
        break;
      }
      case "mend": {
        this.hp = Math.min(this.maxHp, this.hp + 35);
        this.addFloater(this.hx, this.hy - 30, "+35 hp", "#7ee0a8");
        break;
      }
      case "chain": {
        let fromX = this.hx;
        let fromY = this.hy;
        const hit = new Set<Enemy>();
        for (let i = 0; i < 5; i++) {
          let best: Enemy | null = null;
          let bd = 300;
          for (const e of this.enemies) {
            if (hit.has(e)) continue;
            const d = dist(e.x, e.y, fromX, fromY);
            if (d < bd) {
              bd = d;
              best = e;
            }
          }
          if (!best) break;
          hit.add(best);
          this.zaps.push({ x1: fromX, y1: fromY, x2: best.x, y2: best.y, life: 0.25 });
          this.damageEnemy(best, dmg * 1.8, true, false);
          fromX = best.x;
          fromY = best.y;
        }
        break;
      }
      case "meteor": {
        // three rocks crash down on the nearest clusters
        for (let i = 0; i < 3; i++) {
          const t = this.nearestEnemy(420);
          const mx = t ? t.x + rand(-40, 40) : this.hx + rand(-120, 120);
          const my = t ? t.y + rand(-40, 40) : this.hy + rand(-120, 120);
          this.slashes.push({ x: mx, y: my, angle: 0, life: 0.45, max: 0.45, range: 96, color: def.color, fx: "impact" });
          for (const e of this.enemies)
            if (dist(e.x, e.y, mx, my) < 96 + e.radius) this.damageEnemy(e, dmg * 1.4, true, false);
        }
        this.shake = 1.1;
        break;
      }
      case "firewall": {
        // a burning line laid down along your aim
        for (let i = 1; i <= 5; i++) {
          const fx = this.hx + Math.cos(this.aimAngle) * i * 52;
          const fy = this.hy + Math.sin(this.aimAngle) * i * 52;
          this.igniteGround(fx, fy, dmg * 1.2, def.color);
        }
        break;
      }
      case "prismbeam": {
        // a long lance of light through everything in front of you
        const len = 520;
        const ex = this.hx + Math.cos(this.aimAngle) * len;
        const ey = this.hy + Math.sin(this.aimAngle) * len;
        this.zaps.push({ x1: this.hx, y1: this.hy, x2: ex, y2: ey, life: 0.3, color: def.color });
        for (const e of this.enemies) {
          const t =
            ((e.x - this.hx) * (ex - this.hx) + (e.y - this.hy) * (ey - this.hy)) / (len * len);
          if (t < 0 || t > 1) continue;
          const px = this.hx + (ex - this.hx) * t;
          const py = this.hy + (ey - this.hy) * t;
          if (dist(e.x, e.y, px, py) < 34 + e.radius) this.damageEnemy(e, dmg * 2.2, true, false);
        }
        this.shake = 0.7;
        break;
      }
      case "voidrift": {
        // a rift drags monsters in and crushes them
        const rx = this.hx + Math.cos(this.aimAngle) * 150;
        const ry = this.hy + Math.sin(this.aimAngle) * 150;
        this.slashes.push({ x: rx, y: ry, angle: 0, life: 0.8, max: 0.8, range: 150, color: def.color, fx: "rift" });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, rx, ry);
          if (d < 190 + e.radius) {
            const a = Math.atan2(ry - e.y, rx - e.x);
            e.x += Math.cos(a) * Math.min(70, d);
            e.y += Math.sin(a) * Math.min(70, d);
            e.slowT = 3;
            this.damageEnemy(e, dmg * 1.3, false, false);
          }
        }
        break;
      }
      case "thunderclap": {
        // stuns and blasts everything at close range
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) < 200 + e.radius) {
            this.damageEnemy(e, dmg * 1.7, true, false);
            e.slowT = 2.5;
            this.zaps.push({ x1: this.hx, y1: this.hy, x2: e.x, y2: e.y, life: 0.2, color: def.color });
          }
        }
        this.slashes.push({
          x: this.hx,
          y: this.hy,
          angle: 0,
          life: 0.45,
          max: 0.45,
          range: 200,
          color: def.color,
          fx: "shock",
        });
        this.shake = 1;
        break;
      }
      case "blight": {
        // spreads a wasting poison across the field
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) < 300 + e.radius) {
            e.poison = Math.max(e.poison, 8);
            this.damageEnemy(e, dmg * 0.5, false, false);
          }
        }
        this.slashes.push({ x: this.hx, y: this.hy, angle: 0, life: 0.5, max: 0.5, range: 300, color: def.color, fx: "toxic" });
        break;
      }
      case "tempest": {
        // a cyclone at your aim point sucks monsters in and shreds them
        const cx = this.hx + Math.cos(this.aimAngle) * 130;
        const cy = this.hy + Math.sin(this.aimAngle) * 130;
        for (let k = 0; k < 3; k++)
          this.slashes.push({
            x: cx, y: cy, angle: k * 2.1, life: 0.6 + k * 0.12, max: 0.6 + k * 0.12,
            range: 170, color: def.color, fx: "spin",
          });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, cx, cy);
          if (d > 200 + e.radius) continue;
          const a = Math.atan2(cy - e.y, cx - e.x);
          e.x += Math.cos(a) * Math.min(60, d);
          e.y += Math.sin(a) * Math.min(60, d);
          e.slowT = Math.max(e.slowT, 2.5);
          this.damageEnemy(e, dmg * 1.8, true, false);
        }
        this.shake = Math.max(this.shake, 0.9);
        break;
      }
      case "judgment": {
        // pillars of light hammer the five nearest monsters
        const targets = [...this.enemies]
          .filter((e) => dist(e.x, e.y, this.hx, this.hy) < 520)
          .sort((a, b) => dist(a.x, a.y, this.hx, this.hy) - dist(b.x, b.y, this.hx, this.hy))
          .slice(0, 5);
        for (const t of targets) {
          this.slashes.push({
            x: t.x, y: t.y, angle: 0, life: 0.5, max: 0.5, range: 80, color: def.color, fx: "impact",
          });
          this.zaps.push({ x1: t.x, y1: t.y - 400, x2: t.x, y2: t.y, life: 0.3, color: def.color });
          for (const e of this.enemies)
            if (dist(e.x, e.y, t.x, t.y) < 80 + e.radius) this.damageEnemy(e, dmg * 2.1, true, false);
        }
        this.shake = Math.max(this.shake, 1);
        break;
      }
      case "rimespikes": {
        // a walking line of ice spikes that freezes everything it clips
        for (let i = 1; i <= 6; i++) {
          const sx = this.hx + Math.cos(this.aimAngle) * i * 62;
          const sy = this.hy + Math.sin(this.aimAngle) * i * 62;
          this.slashes.push({
            x: sx, y: sy, angle: 0, life: 0.28 + i * 0.06, max: 0.28 + i * 0.06,
            range: 70, color: def.color, fx: "frost",
          });
          for (const e of this.enemies) {
            if (dist(e.x, e.y, sx, sy) < 70 + e.radius) {
              this.damageEnemy(e, dmg * 1.3, false, false);
              e.slowT = Math.max(e.slowT, 4);
            }
          }
        }
        break;
      }
      case "lifedrain": {
        // siphon the life out of everything around you
        let healed = 0;
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) > 260 + e.radius) continue;
          this.damageEnemy(e, dmg * 1.2, false, false);
          this.zaps.push({ x1: e.x, y1: e.y, x2: this.hx, y2: this.hy, life: 0.25, color: def.color });
          healed += 5;
        }
        if (healed > 0) {
          healed = Math.min(60, healed);
          this.hp = Math.min(this.maxHp, this.hp + healed);
          this.addFloater(this.hx, this.hy - 30, `+${healed} hp`, "#7ee0a8");
        }
        break;
      }
      case "quake": {
        // three expanding shockwaves that hurl monsters away
        for (let k = 0; k < 3; k++) {
          const r = 140 + k * 80;
          this.slashes.push({
            x: this.hx, y: this.hy, angle: 0, life: 0.35 + k * 0.14, max: 0.35 + k * 0.14,
            range: r, color: def.color, fx: "shock",
          });
        }
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, this.hx, this.hy);
          if (d > 300 + e.radius) continue;
          const a = Math.atan2(e.y - this.hy, e.x - this.hx);
          const push = e.def.boss || e.def.large ? 40 : 110;
          e.x += Math.cos(a) * push;
          e.y += Math.sin(a) * push;
          this.damageEnemy(e, dmg * 1.6, true, false);
        }
        this.shake = 1.4;
        break;
      }
      case "mirrorblades": {
        // twelve spectral blades burst out and boomerang back
        const n = 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          this.bullets.push({
            x: this.hx + Math.cos(a) * 16,
            y: this.hy + Math.sin(a) * 16,
            vx: Math.cos(a) * 360,
            vy: Math.sin(a) * 360,
            dmg: dmg * 1.3,
            pierce: 3,
            life: 1.4,
            friendly: true,
            color: def.color,
            radius: 12,
            ricochet: 0,
            poison: false,
            crit: false,
            sprite: "slash-arc",
            explode: 0,
            boomerang: 1,
            spin: 12,
            chain: 0,
            burn: false,
            beam: false,
            split: 0,
            knock: 20,
            hitIds: new Set(),
          });
        }
        break;
      }
      case "emberbomb": {
        // lobbed blast that leaves the ground burning
        const bx = this.hx + Math.cos(this.aimAngle) * 170;
        const by = this.hy + Math.sin(this.aimAngle) * 170;
        this.slashes.push({
          x: bx, y: by, angle: 0, life: 0.45, max: 0.45, range: 150, color: def.color, fx: "impact",
        });
        for (const e of this.enemies)
          if (dist(e.x, e.y, bx, by) < 150 + e.radius) this.damageEnemy(e, dmg * 2.6, true, false);
        this.igniteGround(bx, by, dmg * 1.1, def.color);
        this.shake = 1.2;
        break;
      }
      case "timewarp": {
        // time crawls: everything on the field is slowed hard
        for (const e of this.enemies) e.slowT = Math.max(e.slowT, 5);
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.7, max: 0.7, range: 380, color: def.color, fx: "frost",
        });
        this.addFloater(this.hx, this.hy - 40, "Time slows!", def.color);
        break;
      }
      case "starfall": {
        // six stars crash down in a ring around the hero
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.random() * 0.4;
          const r = 90 + Math.random() * 150;
          const sx = this.hx + Math.cos(a) * r;
          const sy = this.hy + Math.sin(a) * r;
          this.slashes.push({
            x: sx, y: sy, angle: 0, life: 0.4 + k * 0.06, max: 0.4 + k * 0.06,
            range: 95, color: def.color, fx: "impact",
          });
          for (const e of this.enemies)
            if (dist(e.x, e.y, sx, sy) < 95 + e.radius) this.damageEnemy(e, dmg * 1.8, true, false);
        }
        this.shake = 1.1;
        break;
      }
      case "gravitywell": {
        // pull everything nearby into a crushing singularity
        const wx = this.hx + Math.cos(this.aimAngle) * 140;
        const wy = this.hy + Math.sin(this.aimAngle) * 140;
        this.slashes.push({
          x: wx, y: wy, angle: 0, life: 0.8, max: 0.8, range: 240, color: def.color, fx: "spin",
        });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, wx, wy);
          if (d > 300 + e.radius) continue;
          const a = Math.atan2(wy - e.y, wx - e.x);
          const pull = e.def.boss || e.def.large ? 26 : 90;
          e.x += Math.cos(a) * pull;
          e.y += Math.sin(a) * pull;
          this.damageEnemy(e, dmg * 2.0, true, false);
          e.slowT = Math.max(e.slowT, 2.5);
        }
        this.shake = 0.8;
        break;
      }
      case "sanctuary": {
        this.hp = Math.min(this.maxHp, this.hp + 45);
        this.invuln = Math.max(this.invuln, 3);
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.6, max: 0.6, range: 200, color: def.color, fx: "shock",
        });
        this.addFloater(this.hx, this.hy - 30, "Sanctuary!", def.color);
        break;
      }
      case "solarflare": {
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.55, max: 0.55, range: 300, color: def.color, fx: "impact",
        });
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 300 + e.radius)
            this.damageEnemy(e, dmg * 2.2, true, false);
        this.igniteGround(this.hx, this.hy, dmg * 0.9, def.color);
        this.shake = 1.2;
        break;
      }
      case "phantomstrike": {
        // spectral daggers hunt the eight nearest monsters
        const targets = [...this.enemies]
          .sort((a, b) => dist(a.x, a.y, this.hx, this.hy) - dist(b.x, b.y, this.hx, this.hy))
          .slice(0, 8);
        for (const e of targets) {
          this.zaps.push({ x1: this.hx, y1: this.hy, x2: e.x, y2: e.y, life: 0.22, color: def.color });
          this.slashes.push({
            x: e.x, y: e.y, angle: Math.random() * Math.PI, life: 0.28, max: 0.28,
            range: 46, color: def.color, fx: "spin",
          });
          this.damageEnemy(e, dmg * 2.1, true, false);
        }
        break;
      }
      case "abyssmaw": {
        // a shadow maw erupts ahead, dragging monsters into its teeth
        const mx = this.hx + Math.cos(this.aimAngle) * 150;
        const my = this.hy + Math.sin(this.aimAngle) * 150;
        this.slashes.push({
          x: mx, y: my, angle: this.aimAngle, life: 0.6, max: 0.6, range: 190, color: def.color, fx: "impact",
        });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, mx, my);
          if (d > 210 + e.radius) continue;
          const a = Math.atan2(my - e.y, mx - e.x);
          const pull = e.def.boss || e.def.large ? 18 : 60;
          e.x += Math.cos(a) * pull;
          e.y += Math.sin(a) * pull;
          this.damageEnemy(e, dmg * 2.8, true, false);
          e.slowT = Math.max(e.slowT, 2);
        }
        this.shake = 1.2;
        break;
      }
      case "spiritwolves": {
        // three spectral wolves charge out and return
        for (let k = -1; k <= 1; k++) {
          const a = this.aimAngle + k * 0.3;
          this.bullets.push({
            x: this.hx, y: this.hy,
            vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
            dmg: dmg * 1.9, pierce: 6, life: 1.5, friendly: true, color: def.color,
            radius: 18, ricochet: 0, poison: false, crit: false, sprite: "slash-arc",
            explode: 0, boomerang: 1, spin: 8, chain: 0, burn: false, beam: false,
            split: 0, knock: 30, hitIds: new Set(),
          });
        }
        break;
      }
      case "runechains": {
        // binding chains lock down the six nearest monsters
        const targets2 = [...this.enemies]
          .sort((a, b) => dist(a.x, a.y, this.hx, this.hy) - dist(b.x, b.y, this.hx, this.hy))
          .slice(0, 6);
        for (const e of targets2) {
          this.zaps.push({ x1: this.hx, y1: this.hy, x2: e.x, y2: e.y, life: 0.3, color: def.color });
          this.damageEnemy(e, dmg * 1.7, true, false);
          e.slowT = Math.max(e.slowT, 3.5);
        }
        this.addFloater(this.hx, this.hy - 34, "Bound!", def.color);
        break;
      }
      case "cometlance": {
        // a piercing comet spear that tears straight through the field
        this.bullets.push({
          x: this.hx, y: this.hy,
          vx: Math.cos(this.aimAngle) * 700, vy: Math.sin(this.aimAngle) * 700,
          dmg: dmg * 3.2, pierce: 99, life: 1.1, friendly: true, color: def.color,
          radius: 22, ricochet: 0, poison: false, crit: true, sprite: "slash-arc",
          explode: 60, boomerang: 0, spin: 0, chain: 0, burn: true, beam: true,
          split: 0, knock: 40, hitIds: new Set(),
        });
        this.shake = 0.9;
        break;
      }
      case "eclipse": {
        // the sun goes dark: everything on screen is scorched and slowed
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.9, max: 0.9, range: 460, color: def.color, fx: "spin",
        });
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) > 460 + e.radius) continue;
          this.damageEnemy(e, dmg * 2.5, true, false);
          e.slowT = Math.max(e.slowT, 3);
        }
        this.invuln = Math.max(this.invuln, 1.5);
        this.shake = 1.4;
        this.addFloater(this.hx, this.hy - 40, "Eclipse!", def.color);
        break;
      }

      case "tidalwrath": {
        // a rolling wave that drowns and shoves everything ahead
        for (let k = -2; k <= 2; k++) {
          const a = this.aimAngle + k * 0.18;
          this.bullets.push({
            x: this.hx, y: this.hy,
            vx: Math.cos(a) * 420, vy: Math.sin(a) * 420,
            dmg: dmg * 1.7, pierce: 99, life: 1.1, friendly: true, color: def.color,
            radius: 30, ricochet: 0, poison: false, crit: false, sprite: "slash-arc",
            explode: 0, boomerang: 0, spin: 0, chain: 0, burn: false, beam: false,
            split: 0, knock: 70, hitIds: new Set(),
          });
        }
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) > 300 + e.radius) continue;
          e.slowT = Math.max(e.slowT, 2.5);
        }
        this.slashes.push({
          x: this.hx, y: this.hy, angle: this.aimAngle, life: 0.45, max: 0.45,
          range: 230, color: def.color, fx: "impact",
        });
        this.shake = 0.8;
        break;
      }
      case "seraphwings": {
        // soar untouched while feather blades scatter outward
        this.invuln = Math.max(this.invuln, 2.5);
        this.hp = Math.min(this.maxHp, this.hp + 30);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.bullets.push({
            x: this.hx, y: this.hy,
            vx: Math.cos(a) * 480, vy: Math.sin(a) * 480,
            dmg: dmg * 1.3, pierce: 3, life: 1, friendly: true, color: def.color,
            radius: 14, ricochet: 0, poison: false, crit: false, sprite: "slash-arc",
            explode: 0, boomerang: 1, spin: 0, chain: 0, burn: false, beam: false,
            split: 0, knock: 14, hitIds: new Set(),
          });
        }
        this.fxp.sparks(this.hx, this.hy, def.color, 24, 1.3);
        this.addFloater(this.hx, this.hy - 40, "Seraph Wings!", def.color, 16);
        break;
      }
      case "stormcall": {
        // ten bolts hammer random points around the hero
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = rand(50, 380);
          const bx = this.hx + Math.cos(a) * r;
          const by = this.hy + Math.sin(a) * r;
          this.zaps.push({ x1: bx, y1: by - 260, x2: bx, y2: by, life: 0.22, color: def.color });
          this.shocks.push({ x: bx, y: by, r: 6, max: 90, color: def.color });
          for (const e of this.enemies)
            if (dist(e.x, e.y, bx, by) < 90 + e.radius) {
              this.damageEnemy(e, dmg * 1.6, true, false);
              e.slowT = Math.max(e.slowT, 1.2);
            }
        }
        this.shake = 1.1;
        break;
      }
      case "obsidianspire": {
        // a ring of black spires erupts, impaling and stunning
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const sx = this.hx + Math.cos(a) * 170;
          const sy = this.hy + Math.sin(a) * 170;
          this.shocks.push({ x: sx, y: sy, r: 4, max: 110, color: def.color });
          this.fxp.sparks(sx, sy, def.color, 8, 1);
          for (const e of this.enemies)
            if (dist(e.x, e.y, sx, sy) < 110 + e.radius) {
              this.damageEnemy(e, dmg * 2, true, false);
              e.slowT = Math.max(e.slowT, 2.5);
            }
        }
        this.shake = 1;
        this.addFloater(this.hx, this.hy - 38, "Spires!", def.color);
        break;
      }
      case "wyrmbreath": {
        // a scorching cone of dragonfire that leaves burning ground
        for (let k = -3; k <= 3; k++) {
          const a = this.aimAngle + k * 0.14;
          this.bullets.push({
            x: this.hx, y: this.hy,
            vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
            dmg: dmg * 1.5, pierce: 6, life: 0.6, friendly: true, color: def.color,
            radius: 20, ricochet: 0, poison: false, crit: false, sprite: "slash-arc",
            explode: 0, boomerang: 0, spin: 0, chain: 0, burn: true, beam: false,
            split: 0, knock: 12, hitIds: new Set(),
          });
        }
        for (let i = 1; i <= 3; i++) {
          const fx2 = this.hx + Math.cos(this.aimAngle) * (110 * i);
          const fy2 = this.hy + Math.sin(this.aimAngle) * (110 * i);
          this.igniteGround(fx2, fy2, dmg * 0.8, def.color);
          this.fxp.embers(fx2, fy2, def.color, 8);
        }
        this.shake = 0.8;
        break;
      }
      case "hexcircle": {
        // a cursed sigil that saps and rots everything caught inside
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 1.1, max: 1.1, range: 300, color: def.color, fx: "shock",
        });
        let cursed = 0;
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) > 300 + e.radius) continue;
          this.damageEnemy(e, dmg * 1.8, true, true);
          e.slowT = Math.max(e.slowT, 4);
          cursed++;
        }
        if (cursed > 0) this.hp = Math.min(this.maxHp, this.hp + Math.min(40, cursed * 3));
        this.addFloater(this.hx, this.hy - 40, "Hexed!", def.color, 16);
        break;
      }

      /* ---------------- mythic attack forms ---------------- */
      case "ragnarok": {
        // a world-splitting beam: three stacked lances down the aim line
        for (let k = -1; k <= 1; k++) {
          const a = this.aimAngle + k * 0.06;
          this.bullets.push({
            x: this.hx, y: this.hy,
            vx: Math.cos(a) * 900, vy: Math.sin(a) * 900,
            dmg: dmg * 4.2, pierce: 99, life: 1.3, friendly: true, color: def.color,
            radius: 30, ricochet: 0, poison: false, crit: true, sprite: "slash-arc",
            explode: 80, boomerang: 0, spin: 0, chain: 0, burn: true, beam: true,
            split: 0, knock: 60, hitIds: new Set(),
          });
        }
        this.slashes.push({
          x: this.hx, y: this.hy, angle: this.aimAngle, life: 0.5, max: 0.5,
          range: 260, color: def.color, fx: "impact",
        });
        this.shake = 1.6;
        this.addFloater(this.hx, this.hy - 44, "RAGNAROK", def.color, 18);
        break;
      }
      case "singularity": {
        // collapse a black star ahead, then detonate it
        const sx = this.hx + Math.cos(this.aimAngle) * 160;
        const sy = this.hy + Math.sin(this.aimAngle) * 160;
        this.shocks.push({ x: sx, y: sy, r: 10, max: 300, color: def.color });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, sx, sy);
          if (d > 340 + e.radius) continue;
          const a = Math.atan2(sy - e.y, sx - e.x);
          const pull = e.def.boss || e.def.large ? 26 : 90;
          e.x += Math.cos(a) * pull;
          e.y += Math.sin(a) * pull;
          e.slowT = Math.max(e.slowT, 3);
          this.damageEnemy(e, dmg * 3.6, true, false);
        }
        this.fxp.sparks(sx, sy, def.color, 26, 1.5);
        this.shake = 1.5;
        break;
      }
      case "dragonfall": {
        // twelve meteors hammer the field around the hero
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = rand(60, 430);
          const mx = this.hx + Math.cos(a) * r;
          const my = this.hy + Math.sin(a) * r;
          this.shocks.push({ x: mx, y: my, r: 6, max: 130, color: def.color });
          this.fxp.embers(mx, my, def.color, 8);
          for (const e of this.enemies)
            if (dist(e.x, e.y, mx, my) < 130 + e.radius) this.damageEnemy(e, dmg * 1.9, true, false);
          this.igniteGround(mx, my, dmg * 0.6, def.color);
        }
        this.shake = 1.8;
        this.addFloater(this.hx, this.hy - 48, "Cataclysm!", def.color, 18);
        break;
      }
      case "aegisruin": {
        // untouchable while a ruin ring scours everything around you
        this.invuln = Math.max(this.invuln, 5);
        this.buffs.thorns = Math.max(this.buffs.thorns ?? 0, 5);
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.8, max: 0.8, range: 250, color: def.color, fx: "shock",
        });
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 250 + e.radius)
            this.damageEnemy(e, dmg * 2.2, true, false);
        this.addFloater(this.hx, this.hy - 40, "Aegis of Ruin!", def.color, 16);
        break;
      }
      case "soulharvest": {
        // reap the whole field, drinking a little life from every soul struck
        let reaped = 0;
        for (const e of this.enemies) {
          if (dist(e.x, e.y, this.hx, this.hy) > 520 + e.radius) continue;
          this.zaps.push({ x1: this.hx, y1: this.hy, x2: e.x, y2: e.y, life: 0.25, color: def.color });
          this.damageEnemy(e, dmg * 3, true, false);
          reaped++;
        }
        const heal = Math.min(90, reaped * 4);
        if (heal > 0) {
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.addFloater(this.hx, this.hy - 34, `+${heal} hp`, def.color);
        }
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.7, max: 0.7, range: 340, color: def.color, fx: "spin",
        });
        this.shake = 1.1;
        break;
      }
      case "chronosever": {
        // time snaps — everything is held still and struck at once
        for (const e of this.enemies) {
          e.slowT = Math.max(e.slowT, 4);
          if (dist(e.x, e.y, this.hx, this.hy) > 560 + e.radius) continue;
          this.damageEnemy(e, dmg * 3.4, true, false);
        }
        this.buffs.timewarp = Math.max(this.buffs.timewarp ?? 0, 4);
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 1, max: 1, range: 480, color: def.color, fx: "shock",
        });
        this.shake = 1.4;
        this.addFloater(this.hx, this.hy - 46, "Chrono Sever!", def.color, 18);
        break;
      }
      case "celestialrain": {
        // twenty golden stars pour down, mending you with each strike
        let hits = 0;
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = rand(40, 470);
          const sx = this.hx + Math.cos(a) * r;
          const sy = this.hy + Math.sin(a) * r;
          this.shocks.push({ x: sx, y: sy, r: 5, max: 105, color: def.color });
          this.fxp.sparks(sx, sy, def.color, 6, 1.1);
          for (const e of this.enemies)
            if (dist(e.x, e.y, sx, sy) < 105 + e.radius) {
              this.damageEnemy(e, dmg * 2.1, true, false);
              hits++;
            }
        }
        const mend = Math.min(80, hits * 3);
        if (mend > 0) this.hp = Math.min(this.maxHp, this.hp + mend);
        this.shake = 1.5;
        this.addFloater(this.hx, this.hy - 46, "Celestial Rain!", def.color, 18);
        break;
      }
      case "oblivionrift": {
        // a devouring rift: everything is dragged in and the weak are erased
        this.shocks.push({ x: this.hx, y: this.hy, r: 14, max: 520, color: def.color });
        for (const e of this.enemies) {
          const d = dist(e.x, e.y, this.hx, this.hy);
          if (d > 520 + e.radius) continue;
          const a = Math.atan2(this.hy - e.y, this.hx - e.x);
          const pull = e.def.boss || e.def.large ? 20 : 110;
          e.x += Math.cos(a) * pull;
          e.y += Math.sin(a) * pull;
          e.slowT = Math.max(e.slowT, 4);
          this.damageEnemy(e, dmg * 3.8, true, false);
        }
        this.slashes.push({
          x: this.hx, y: this.hy, angle: 0, life: 0.9, max: 0.9, range: 420, color: def.color, fx: "spin",
        });
        this.fxp.sparks(this.hx, this.hy, def.color, 30, 1.6);
        this.shake = 1.7;
        this.addFloater(this.hx, this.hy - 48, "OBLIVION", def.color, 18);
        break;
      }
    }

    // ---- tier transform: recolour, widen and multiply the pattern ----
    if (tier.level > 1) {
      const newSlashes = this.slashes.slice(slashStart);
      for (const sl of newSlashes) {
        sl.color = tier.color;
        sl.range *= tier.scale;
      }
      for (let k = 0; k < tier.extra; k++) {
        const rot = ((k + 1) * Math.PI * 2) / (tier.extra + 1);
        for (const sl of newSlashes)
          this.slashes.push({ ...sl, angle: sl.angle + rot, range: sl.range * 0.9 });
      }
      const newBullets = this.bullets.slice(bulletStart);
      for (const b of newBullets) b.color = tier.color;
      for (let k = 0; k < tier.extra; k++) {
        const spread = (k + 1) * 0.16 * (k % 2 === 0 ? 1 : -1);
        for (const b of newBullets) {
          const a = Math.atan2(b.vy, b.vx) + spread;
          const sp = Math.hypot(b.vx, b.vy);
          this.bullets.push({ ...b, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
      }
      this.shake = Math.max(this.shake, 0.6 + tier.level * 0.25);
    }
  }

  // ---------- level ups & power-ups ----------

  private xpToNext() {
    return Math.round(42 * Math.pow(1.4, this.heroLvl - 1));
  }

  private gainXp(amount: number) {
    this.lvlXp += amount;
    let guard = 0;
    while (this.lvlXp >= this.xpToNext() && guard++ < 20) {
      // Endless modes are capped at the campaign hero level until that account
      // level reaches 30 — past 30 the cap lifts entirely.
      if (this.levelCap() !== null && this.heroLvl >= this.levelCap()!) {
        this.lvlXp = Math.min(this.lvlXp, this.xpToNext());
        break;
      }
      this.lvlXp -= this.xpToNext();
      this.heroLvl += 1;
      const form = formForLevel(this.heroLvl);
      if (form) this.offerForm(form.index);
      this.offerChoice();
    }
  }


  /**
   * Weapon xp earned mid-run. The weapon levels and evolves live, so upgrades
   * take effect during the round instead of only on the next one.
   */
  private addWeaponXp(amount: number) {
    this.weaponXp += amount;
    this.wxp += amount;
    let guard = 0;
    while (this.wxp >= weaponXpToNext(this.weaponLvl) && guard++ < 30) {
      this.wxp -= weaponXpToNext(this.weaponLvl);
      this.weaponLvl += 1;
      const wd = weaponById(this.opts.weaponId);
      const nextForm = formFromWeaponLevel(this.weaponLvl);
      if (nextForm > this.formIndex) {
        this.formIndex = nextForm;
        this.levelFlash = Math.max(this.levelFlash, 1.2);
        this.addFloater(
          this.hx,
          this.hy - 46,
          `${wd.forms[this.formIndex]} — form ${this.formIndex + 1}!`,
          wd.color,
        );
        this.checkEvolution();
      } else {
        this.addFloater(this.hx, this.hy - 34, `${wd.name} Lv. ${this.weaponLvl}`, wd.color);
      }
    }
  }

  /** Every 10 hero levels the main character can evolve into its next form. */
  private offerForm(index: number) {
    if (index <= this.heroForm || index >= HERO_FORMS.length) return;
    if (this.choice) {
      this.pendingForms.push(index);
      return;
    }
    const def = HERO_FORMS[index];
    this.levelFlash = Math.max(this.levelFlash, 1.4);
    playSfx("evolve");
    this.choice = {
      kind: "form",
      level: this.heroLvl,
      options: [
        {
          key: `form:${index}`,
          name: def.name,
          desc: def.desc,
          icon: "✦",
          color: def.color,
        },
      ],
    };
  }

  /** Every 3rd level offers a new ability (until 3 slots are filled), else a build card. */
  /** The Crossroads: three run-steering cards every five waves. */
  private offerCrossroads() {
    if (this.trek) return;
    const cards = rollCrossroads();
    this.crossCards = cards;
    const choice: PendingChoice = {
      kind: "cross",
      level: this.wave,
      options: cards.map((c) => ({
        key: `cross:${c.id}`,
        name: c.name,
        desc: c.desc,
        icon: c.icon,
        color: c.color,
      })),
    };
    if (this.choice) {
      this.queuedCross = choice;
      return;
    }
    this.choice = choice;
    this.paused = true;
  }

  /** Applies a picked crossroads card to the run. */
  private applyCrossroad(card: CrossroadCard) {
    const e = card.effect;
    this.cross.dmgMul *= e.dmgMul ?? 1;
    this.cross.goldMul *= e.goldMul ?? 1;
    this.cross.xpMul *= e.xpMul ?? 1;
    this.cross.speedMul *= e.speedMul ?? 1;
    this.cross.shoveCd *= e.shoveCd ?? 1;
    this.cross.enemySpeed *= e.enemySpeed ?? 1;
    this.cross.enemyHp *= e.enemyHp ?? 1;
    this.cross.shots += e.shots ?? 0;
    this.cross.slot += e.slot ?? 0;
    this.cross.crit += e.crit ?? 0;
    if (e.hpMul) {
      this.maxHp = Math.max(20, Math.round(this.maxHp * e.hpMul));
      this.hp = Math.min(this.hp, this.maxHp);
    }
    if (e.heal) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * e.heal);
    this.addFloater(this.hx, this.hy - 46, card.name, card.color, 18);
    this.fxp.sparks(this.hx, this.hy, card.color, 24, 1.4);
    playSfx("evolve");
  }

  private offerChoice() {
    if (this.choice) {
      this.pendingChoices += 1;
      return;
    }
    this.levelFlash = Math.max(this.levelFlash, 1);
    playSfx("levelup");
    const freeSlot = this.abilitySlots.some((s) => s === null);
    const upgradable = this.abilitySlots
      .map((id, i) => ({ id, i }))
      .filter((x) => x.id && this.abilityLvl[x.i] < ABILITY_MAX_LEVEL);
    const abilityLevel = this.heroLvl % 3 === 0;
    if (abilityLevel && (freeSlot || upgradable.length)) {
      const taken = new Set(this.abilitySlots.filter(Boolean) as AbilityId[]);
      const pool: ChoiceOption[] = ABILITIES.filter(
        (a) =>
          !taken.has(a.id) &&
          (!a.mythic || this.vault.mythicUnlock || this.kills >= (a.killReq ?? 0)),
      ).map((a) => ({
        key: a.id,
        name: a.mythic ? `${a.name} · MYTHIC` : a.name,
        desc: a.mythic
          ? `${a.desc} · ${a.cooldown}s cooldown · earned at ${a.killReq} kills`
          : `${a.desc} · ${a.cooldown}s cooldown`,
        icon: a.icon,
        color: a.color,
      }));
      for (const u of upgradable) {
        const def = abilityById(u.id!);
        const next = abilityTier(def, this.abilityLvl[u.i] + 1);
        pool.push({
          key: `abilup:${u.i}`,
          name: `${next.name} · Lv ${next.level}`,
          desc: `Transform ${def.name}: ${Math.round((next.dmg - 1) * 100)}% more damage, bigger blast, faster cooldown`,
          icon: def.icon,
          color: next.color,
        });
      }
      const options: ChoiceOption[] = [];
      while (options.length < 2 && pool.length) {
        const idx = Math.floor(Math.random() * pool.length);
        options.push(pool.splice(idx, 1)[0]);
      }
      if (options.length) {
        this.choice = { kind: "ability", level: this.heroLvl, options };
        return;
      }
    }
    // build cards: attack forms mixed with stacking stat perks
    const evo = evolutionFor(this.opts.weaponId);
    const pool: ChoiceOption[] = [
      // Multishot shows up late and stops once the 7-shot cap is in reach
      ...ATTACK_FORMS.filter(
        (f) =>
          this.forms[f.id] < FORM_CAPS[f.id] &&
          (f.id !== "multishot" || this.heroLvl >= 8),
      ).map((f) => ({
        key: f.id,
        name: f.name,
        desc:
          evo && evo.requires === f.id && !this.evolved
            ? `${f.desc} · leads to ${evo.name}`
            : f.desc,
        icon: "★",
        color: evo && evo.requires === f.id ? "#ffe066" : "#ffd479",
      })),
      ...PERKS.filter((p) => this.perks[p.id] < p.max).map((p) => ({
        key: `perk:${p.id}`,
        name: `${p.name} ${this.perks[p.id] > 0 ? `Lv ${this.perks[p.id] + 1}` : ""}`.trim(),
        desc: p.desc,
        icon: p.icon,
        color: p.color,
      })),
    ];
    const options: ChoiceOption[] = [];
    while (options.length < 2 && pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      options.push(pool.splice(idx, 1)[0]);
    }
    this.choice = { kind: "perk", level: this.heroLvl, options };
  }

  private spawnPowerup() {
    const a = Math.random() * Math.PI * 2;
    const r = rand(120, 260);
    let x = this.hx + Math.cos(a) * r;
    let y = this.hy + Math.sin(a) * r;
    if (Number.isFinite(this.world)) {
      x = Math.max(30, Math.min(this.world - 30, x));
      y = Math.max(30, Math.min(this.world - 30, y));
    }
    this.dropPickup(x, y, "buff", 0, undefined, pick(BUFF_IDS));
  }

  /** Mythic relic drop — rare, powerful, lands close enough to be spotted. */
  private spawnRareRelic() {
    const a = Math.random() * Math.PI * 2;
    const r = rand(130, 240);
    let x = this.hx + Math.cos(a) * r;
    let y = this.hy + Math.sin(a) * r;
    if (Number.isFinite(this.world)) {
      x = Math.max(30, Math.min(this.world - 30, x));
      y = Math.max(30, Math.min(this.world - 30, y));
    }
    const id = pick(RARE_BUFF_IDS) as BuffId;
    this.dropPickup(x, y, "buff", 0, undefined, id);
    this.addFloater(x, y - 30, BUFFS[id].name + " — mythic relic!", BUFFS[id].color, 16);
    this.shocks.push({ x, y, r: 8, max: 120, color: BUFFS[id].color });
    playSfx("levelup");
  }

  /** Per-frame work for the mythic relics that need it. */
  private updateMythic(dt: number) {
    if (this.buffs.phoenix) {
      this.phoenixT -= dt;
      if (this.phoenixT <= 0) {
        this.phoenixT = 1;
        this.hp = Math.min(this.maxHp, this.hp + 8);
        this.addFloater(this.hx, this.hy - 30, "+8 hp", BUFFS.phoenix.color);
        this.fxp.embers(this.hx, this.hy, BUFFS.phoenix.color, 6);
      }
    } else this.phoenixT = 0;

    if (this.buffs.thorns) {
      this.thornT -= dt;
      if (this.thornT <= 0) {
        this.thornT = 0.35;
        const dmg = this.weaponStats().dmg * 0.7;
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 150) this.damageEnemy(e, dmg, false, false);
        this.fxp.embers(this.hx, this.hy, BUFFS.thorns.color, 5);
      }
    } else this.thornT = 0;

    if (this.buffs.starfall) {
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.55;
        const t = this.nearestEnemy(520);
        if (t) {
          const dmg = this.weaponStats().dmg * 2.2;
          this.shocks.push({ x: t.x, y: t.y, r: 6, max: 120, color: BUFFS.starfall.color });
          for (const e of this.enemies)
            if (dist(e.x, e.y, t.x, t.y) < 120) this.damageEnemy(e, dmg, false, false);
          this.fxp.shards(t.x, t.y, BUFFS.starfall.color, 10);
          this.shake = Math.max(this.shake, 0.35);
        }
      }
    } else this.starT = 0;

    if (this.buffs.clone) {
      if (!this.clone) this.clone = { x: this.hx - 40, y: this.hy, t: 0, cd: 0.4, nova: 4 };
      const c = this.clone;
      c.t += dt;
      const target = this.nearestEnemy(620);
      const stats = this.weaponStats();
      const tx = target ? target.x : this.hx - 50;
      const ty = target ? target.y : this.hy + 40;
      const d = dist(c.x, c.y, tx, ty);
      const keep = target ? Math.min(260, stats.range * 0.7) : 0;
      if (d > keep) {
        const sp = this.currentMoveSpeed() * 1.05;
        c.x += ((tx - c.x) / (d || 1)) * sp * dt;
        c.y += ((ty - c.y) / (d || 1)) * sp * dt;
      }
      c.cd -= dt;
      if (target && c.cd <= 0) {
        c.cd = stats.cooldown * 1.15;
        const ang = Math.atan2(target.y - c.y, target.x - c.x);
        const shots = Math.min(3, stats.count);
        for (let i = 0; i < shots; i++)
          this.compBullet(c.x, c.y, ang + (i - (shots - 1) / 2) * 0.14, 620, stats.dmg * 0.7, BUFFS.clone.color, {
            radius: 8,
          });
      }
      c.nova -= dt;
      if (target && c.nova <= 0) {
        c.nova = 4;
        this.shocks.push({ x: c.x, y: c.y, r: 10, max: 190, color: BUFFS.clone.color });
        for (const e of this.enemies)
          if (dist(e.x, e.y, c.x, c.y) < 190) this.damageEnemy(e, stats.dmg * 1.6, false, false);
        this.fxp.embers(c.x, c.y, BUFFS.clone.color, 12);
        playSfx("evolve");
      }
    } else this.clone = null;
  }


  /** Closest living enemy to a point that a projectile has not already struck. */
  private bounceTarget(x: number, y: number, range: number, hit: Set<Enemy>) {
    let best: Enemy | null = null;
    let bd = range;
    for (const e of this.enemies) {
      if (hit.has(e) || e.hp <= 0) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }
  private nearestEnemy(range: number, except?: Enemy) {
    let best: Enemy | null = null;
    let bd = range;
    for (const e of this.enemies) {
      if (e === except) continue;
      const d = dist(e.x, e.y, this.hx, this.hy);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      const d = dist(e.x, e.y, this.hx, this.hy);
      // monsters always press the attack — they never run away
      const mx = (this.hx - e.x) / (d || 1);
      const my = (this.hy - e.y) / (d || 1);
      e.slowT = Math.max(0, e.slowT - dt);
      let speed = e.speed * this.aggro * (e.slowT > 0 ? 0.35 : 1) * (this.buffs.timewarp ? 0.2 : 1);
      if (e.invulnT > 0) {
        e.invulnT -= dt;
        speed *= 0.25;
      }
      // ---- boss / large elite mechanics ----
      if (e.def.boss) this.bossSignature(e, dt, d);
      if (e.def.mega) {
        // multi-phase: at 66% and 33% health it shields itself and calls a wave
        const frac = e.hp / e.maxHp;
        const wantPhase = frac <= 0.33 ? 2 : frac <= 0.66 ? 1 : 0;
        if (wantPhase > e.phase) {
          e.phase = wantPhase;
          e.invulnT = 2.2;
          e.speed *= 1.15;
          this.shake = 1.6;
          this.addFloater(e.x, e.y - e.radius - 12, `${e.def.name} — Phase ${e.phase + 1}!`, e.def.color, 18);
          for (let i = 0; i < 4 + e.phase * 2; i++) this.spawnQueue.push(e.def.summon ?? "ghoul");
          playSfx("die");
        }
      }
      if (e.def.summonEvery) {
        e.summonT -= dt;
        if (e.summonT <= 0) {
          e.summonT = e.def.summonEvery;
          const n = e.def.mega ? 3 : 2;
          for (let i = 0; i < n; i++) this.spawnQueue.push(e.def.summon ?? "rat");
          this.addFloater(e.x, e.y - e.radius - 8, "Minions!", e.def.color, 13);
        }
      }
      if (e.def.slamEvery) {
        e.slamT -= dt;
        if (e.slamT <= 0 && d < (e.def.slamRadius ?? 140) + 120) {
          e.slamT = e.def.slamEvery;
          const rr = e.def.slamRadius ?? 140;
          this.shocks.push({ x: e.x, y: e.y, r: 0, max: rr, color: e.def.color });
          this.shake = Math.max(this.shake, e.def.mega ? 1.4 : 0.8);
          playSfx("hurt");
          if (d < rr && this.invuln <= 0) this.hurtHero(e.damage * (e.def.mega ? 1.4 : 1), !!(e.def.boss || e.def.mega));
        }
      }
      // ---- telegraphed charge: winds up, then commits in a straight line ----
      if (e.def.chargeEvery) {
        if (e.windupT > 0) {
          e.windupT -= dt;
          speed = 0;
          if (e.windupT <= 0) {
            const a = Math.atan2(this.hy - e.y, this.hx - e.x);
            e.chargeVx = Math.cos(a);
            e.chargeVy = Math.sin(a);
            e.dashT = 0.7;
            playSfx("hurt");
          }
        } else if (e.dashT > 0 && e.chargeVx !== 0) {
          e.dashT -= dt;
          e.x += e.chargeVx * e.speed * 4.6 * dt;
          e.y += e.chargeVy * e.speed * 4.6 * dt;
          if (dist(e.x, e.y, this.hx, this.hy) < e.radius + 16 && this.invuln <= 0) {
            this.hurtHero(e.damage * 1.3, !!(e.def.boss || e.def.mega));
            this.shake = Math.max(this.shake, 0.9);
            e.dashT = 0;
          }
          if (e.dashT <= 0) {
            e.chargeVx = 0;
            e.chargeVy = 0;
            e.chargeT = e.def.chargeEvery;
          }
          continue;
        } else {
          e.chargeT -= dt;
          if (e.chargeT <= 0 && d < 520) {
            e.windupT = 0.7;
            this.addFloater(e.x, e.y - e.radius - 10, "Charging!", e.def.color, 14);
          }
        }
      }
      // ---- sweeping energy beam ----
      if (e.def.beamEvery) {
        e.beamT -= dt;
        if (e.beamT <= 0) {
          e.beamT = e.def.beamEvery;
          this.beams.push({
            x: e.x,
            y: e.y,
            angle: Math.atan2(this.hy - e.y, this.hx - e.x),
            rot: (Math.random() < 0.5 ? -1 : 1) * (e.def.mega ? 0.9 : 0.6),
            t: 0,
            windup: 0.6,
            life: e.def.mega ? 2.2 : 1.4,
            dmg: e.damage * 0.5,
            color: e.def.color,
          });
          this.addFloater(e.x, e.y - e.radius - 10, "Beam!", e.def.color, 14);
        }
      }
      const behavior = e.def.behavior ?? "chaser";
      // tangential component, used to circle the hero instead of ever backing off
      let strafe = 0;
      let weave = 0;
      if (behavior === "shooter" || behavior === "artillery") {
        const stand = e.def.standRange ?? 250;
        if (d <= stand) {
          // in firing range: hold the distance and orbit, never retreat
          speed *= behavior === "artillery" ? 0.12 : 0.35;
          strafe = 1;
        } else speed *= 1.1;
      } else if (behavior === "brawler") {
        // slow and heavy: only swings once it is right on top of you
        speed *= 0.9;
      } else if (behavior === "lunger") {
        e.lungeT -= dt;
        if (e.dashT > 0) {
          e.dashT -= dt;
          speed *= e.def.lungeMul ?? 2.4;
        } else if (e.lungeT <= 0 && d < 240) {
          e.dashT = 0.45;
          e.lungeT = rand(1.8, 3.2);
        } else {
          speed *= 0.75;
        }
      } else if (behavior === "swarmer") {
        // erratic weaving rush: hard to line up a shot on
        weave = Math.sin(this.time * (e.def.zigzag ?? 4) + (e.orbitDir ?? 1) * 2) * 0.9;
        speed *= 1.15;
      } else if (behavior === "bomber") {
        // sprints in and detonates once it reaches you
        speed *= d < 220 ? 1.6 : 1.1;
        if (d < e.radius + 26) {
          this.blowUp(e);
          continue;
        }
      } else if (behavior === "blinker") {
        // teleports in short hops instead of walking a straight line
        e.lungeT -= dt;
        if (e.lungeT <= 0) {
          e.lungeT = e.def.blinkEvery ?? 3.5;
          const a = Math.atan2(this.hy - e.y, this.hx - e.x) + rand(-0.7, 0.7);
          const hop = Math.min(d - 40, 190);
          if (hop > 40) {
            this.slashes.push({ x: e.x, y: e.y, angle: 0, life: 0.25, max: 0.25, range: 34, color: e.def.color });
            e.x += Math.cos(a) * hop;
            e.y += Math.sin(a) * hop;
          }
        }
        speed *= 0.7;
      } else if (behavior === "support") {
        // hangs back behind the pack and mends it
        e.summonT -= dt;
        if (e.summonT <= 0) {
          e.summonT = e.def.healEvery ?? 3.5;
          const rr = e.def.healRadius ?? 200;
          let healed = 0;
          for (const o of this.enemies) {
            if (o === e || o.hp <= 0 || o.hp >= o.maxHp) continue;
            if (dist(o.x, o.y, e.x, e.y) > rr) continue;
            o.hp = Math.min(o.maxHp, o.hp + (e.def.healAmount ?? 25));
            healed += 1;
          }
          if (healed) this.addFloater(e.x, e.y - e.radius - 8, "Mend", e.def.color, 13);
        }
        speed *= d < 300 ? 0.25 : 1;
        strafe = d < 300 ? 1 : 0;
      }

      // desired direction: always toward the hero, plus optional orbit
      const side = e.orbitDir ?? (e.orbitDir = Math.random() < 0.5 ? -1 : 1);
      let dx = mx;
      let dy = my;
      if (strafe || weave) {
        dx = mx * (strafe ? 0.25 : 1) + -my * (strafe ? side : weave);
        dy = my * (strafe ? 0.25 : 1) + mx * (strafe ? side : weave);
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
      }

      const eLim = Number.isFinite(this.world) ? this.world - 12 : Infinity;
      const eMin = Number.isFinite(this.world) ? 12 : -Infinity;
      const step = speed * dt;
      const collisionRadius = Math.min(e.radius, 26);
      const tryMove = (ax: number, ay: number) => {
        const nx = Math.max(eMin, Math.min(eLim, e.x + ax * step));
        const ny = Math.max(eMin, Math.min(eLim, e.y + ay * step));
        let moved = false;
        if (!this.blocked(nx, e.y, collisionRadius)) {
          e.x = nx;
          moved = true;
        }
        if (!this.blocked(e.x, ny, collisionRadius)) {
          e.y = ny;
          moved = true;
        }
        return moved;
      };
      let advanced = step <= 0;
      if (step > 0) advanced = tryMove(dx, dy);
      if (step > 0 && !advanced) {
        // stuck on a prop: slide around it sideways rather than stall or drift off
        advanced = tryMove(-dy * side, dx * side) || tryMove(dy * side, -dx * side);
      }
      // hard un-stick: never let a monster settle inside a prop
      this.pushOutOfProps(e.x, e.y, collisionRadius, (nx, ny) => {
        e.x = nx;
        e.y = ny;
        advanced = true;
      });
      e.stuckT = advanced ? Math.max(0, e.stuckT - dt * 2) : e.stuckT + dt;
      if (e.stuckT > 0.65) this.clearEnemySpot(e);


      if (e.ranged) {
        e.shootT -= dt;
        // wind-up telegraph: shooters flash before they loose, so the volley
        // reads as something you can step around instead of noise
        let fires = false;
        if ((e.aimT ?? 0) > 0) {
          e.aimT = (e.aimT ?? 0) - dt;
          if ((e.aimT ?? 0) <= 0) {
            e.aimT = 0;
            fires = true;
          }
        } else if (e.shootT <= 0 && d < (e.def.standRange ?? 250) + 170) {
          // the arena has a shared shot budget — once the sky is full of
          // projectiles the rest of the shooters hold their fire
          if (this.enemyShotCount() >= this.shotBudget()) {
            e.shootT = 0.35;
          } else {
            e.aimT = 0.32;
            e.flash = Math.max(e.flash, 0.35);
          }
        }
        if (fires) {
          e.shootT = (((e.def.shootCooldown ?? 1500) / 1000) * e.shootMul) / this.aggro;
          const a = Math.atan2(this.hy - e.y, this.hx - e.x);
          const shot = this.enemyShot(e.def);
          this.bullets.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 230,
            vy: Math.sin(a) * 230,
            dmg: e.damage * 0.8,
            pierce: 0,
            life: 2.4,
            friendly: false,
            color: shot.color,
            radius: 4.2,
            ricochet: 0,
            poison: false,
            crit: false,
            sprite: shot.sprite,
            explode: 0,
            boomerang: 0,
            spin: 0,
            chain: 0,
            burn: false,
            beam: false,
            split: 0,
        knock: 0,
        hitIds: new Set(),

          });
        }
      }


      // contact damage — shooters barely touch you, brawlers hit hard up close
      if (d < e.radius + 14 && this.invuln <= 0) {
        this.hurtHero(
          e.damage * (behavior === "shooter" ? 0.4 : behavior === "brawler" ? 1.2 : 1),
          !!(e.def.boss || e.def.mega),
        );
        if (e.def.chill) {
          this.chillT = 1.6;
          this.addFloater(this.hx, this.hy - 30, "Chilled!", "#9fe6ff", 12);
        }
      }

      // poison dot
      if (e.poison > 0) {
        e.poisonT -= dt;
        if (e.poisonT <= 0) {
          e.poisonT = 0.5;
          e.poison -= 1;
          this.damageEnemy(e, Math.max(2, this.weaponStats().dmg * 0.18), false, true);
        }
      }
      e.flash = Math.max(0, e.flash - dt * 5);
    }
    this.chillT = Math.max(0, this.chillT - dt);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** Bomber blast: hurts the hero and everything close, then kills the bomber. */
  private blowUp(e: Enemy) {
    const rr = e.def.explodeRadius ?? 100;
    this.shocks.push({ x: e.x, y: e.y, r: 0, max: rr, color: e.def.color });
    this.shake = Math.max(this.shake, 1);
    playSfx("hurt");
    if (dist(this.hx, this.hy, e.x, e.y) < rr && this.invuln <= 0)
      this.hurtHero(e.def.explodeDamage ?? e.damage * 2);
    e.hp = 0;
    this.killEnemy(e);
  }


  private hurtHero(rawAmount: number, fromBoss = false) {
    const amount = rawAmount * this.aggro * (this.overT > 0 ? OVERDRIVE.guard : 1);
    if (this.buffs.shield) {
      this.invuln = 0.5;
      this.addFloater(this.hx, this.hy - 26, "blocked", "#8fe6ff");
      return;
    }
    // Phantom Step perk: a chance to slip the blow entirely
    const dodge = Math.min(0.6, 0.06 * (this.perks.evasion ?? 0));
    if (dodge > 0 && Math.random() < dodge) {
      this.addFloater(this.hx, this.hy - 26, "dodged", "#a5f3ff");
      return;
    }
    const guard =
      Math.pow(0.92, this.perks.guard) *
      Math.pow(0.95, this.opts.upgrades.ward ?? 0) *
      (1 - this.relic.damageReduction) *
      (this.buffs.iron ? 0.5 : 1) *
      (this.buffs.titan ? 0.1 : 1) *
      (this.jugT > 0 ? JUGGERNAUT.guard : 1) *
      this.armorGuard();
    let dmg = Math.max(1, Math.round(amount * guard));
    if (fromBoss) {
      // bosses and mega bosses can never one-shot the hero: a single blow is
      // capped at 45% of max health and always leaves at least 1 hp.
      dmg = Math.min(dmg, Math.max(1, Math.floor(this.maxHp * 0.45)));
      if (dmg >= this.hp && this.hp > 1) dmg = this.hp - 1;
    }
    this.hp -= dmg;
    this.damageTaken += dmg;
    this.invuln = 0.7;
    this.hurtFlash = 1;
    this.shake = fromBoss ? 1.6 : 1;
    this.fxp.sparks(this.hx, this.hy, "#ff6b6b", 10, 1.2);
    this.streak = 0;
    // taking a hit knocks you down a rung of the threat ladder
    if (this.threat >= 1) {
      this.threat = Math.max(0, Math.floor(this.threat) - 1);
      this.addFloater(this.hx, this.hy - 60, "Threat down", "#ff8f5c", 12);
    } else {
      this.threat = 0;
    }
    playSfx("hurt");
  }


  private damageEnemy(e: Enemy, amount: number, crit: boolean, silent: boolean) {
    if (e.hp <= 0) return;
    if (e.invulnT > 0) {
      if (!silent) this.addFloater(e.x, e.y - e.radius - 4, "shielded", "#8fe6ff", 12);
      return;
    }
    const wd = weaponById(this.opts.weaponId);
    const pen = wd.armorPen ?? 0;
    const tough = e.def.boss || e.def.large || e.elite !== undefined;
    // heavy legendaries punch through elite and boss toughness
    const penMul = pen > 0 && tough ? 1 + pen : 1;
    // Executioner perk hits bosses and elites much harder
    const execMul = tough ? Math.pow(1.2, this.perks.executioner ?? 0) : 1;
    const dmg = Math.max(1, Math.round(amount * penMul * execMul));
    if (wd.impact) this.shake = Math.max(this.shake, wd.impact * 0.4);
    e.hp -= dmg;
    e.flash = 1;
    e.hurtT = Math.max(e.hurtT, crit ? 0.26 : 0.16);
    this.fxp.sparks(e.x, e.y, crit ? "#ffd479" : "#fff2c4", crit ? 12 : 6, crit ? 1.4 : 1);
    if (crit) this.fxp.ring(e.x, e.y, "#ffd479", e.radius * 0.9, 0.26);
    if (!silent) {
      // damage numbers read by kind: crits big and gold, poison green
      const color = crit ? "#ffd479" : dmg >= 60 ? "#ff9d5c" : "#ffffff";
      this.addFloater(e.x, e.y - e.radius - 4, crit ? `${dmg}!` : `${dmg}`, color, crit ? 19 : 13);
    }
    if (crit) {
      this.hitStop = Math.max(this.hitStop, 0.06);
      this.shake = Math.max(this.shake, 0.5);
      playSfx("crit");
    } else if (!silent) playSfx("hit");
    if (e.hp <= 0) this.killEnemy(e);
  }

  /**
   * Battlefield assists: at 100, 250, 500, 750 and 1000 kills the arena itself
   * starts fighting alongside the hero, each milestone stacking a lasting boost.
   */
  private checkKillMilestone() {
    const marks = [100, 250, 500, 750, 1000];
    while (this.milestoneIdx < marks.length && this.kills >= marks[this.milestoneIdx]) {
      const i = this.milestoneIdx++;
      if (i === 0) {
        this.assistDmg *= 1.1;
        this.bossBanner = { name: "LEY SURGE", sub: "100 kills — the field feeds you +10% damage", color: "#9d7bff", t: 2.6 };
      } else if (i === 1) {
        this.assist.storm = true;
        this.assistT.storm = 4;
        this.bossBanner = { name: "STORM SENTINELS", sub: "250 kills — lightning hunts your foes", color: "#7fd8ff", t: 2.6 };
      } else if (i === 2) {
        this.assist.ember = true;
        this.assistDmg *= 1.1;
        this.bossBanner = { name: "EMBER FIELD", sub: "500 kills — scorched ground burns anything near you", color: "#ff9a4d", t: 2.6 };
      } else if (i === 3) {
        this.assist.wards = true;
        this.assistT.wards = 12;
        this.bossBanner = { name: "GUARDIAN WARDS", sub: "750 kills — the ruins shield you", color: "#ffd479", t: 2.6 };
      } else {
        this.assist.wrath = true;
        this.assistDmg *= 1.25;
        this.assistT.wrath = 18;
        this.bossBanner = { name: "WRATH OF THE FIELD", sub: "1000 kills — the world itself strikes back", color: "#ff4fd8", t: 3 };
      }
      this.shake = Math.max(this.shake, 1.2);
      playSfx("levelup");
    }
  }

  /** Runs the unlocked battlefield assists each frame. */
  private updateAssists(dt: number) {
    if (this.assist.storm) {
      this.assistT.storm -= dt;
      if (this.assistT.storm <= 0) {
        this.assistT.storm = 4;
        const t = this.nearestEnemy(520);
        if (t) {
          this.damageEnemy(t, 60 + this.kills * 0.25, true, false);
          t.slowT = 1.5;
          this.zaps.push({ x1: t.x, y1: t.y - 260, x2: t.x, y2: t.y, life: 0.22, color: "#7fd8ff" });
          this.fxp.sparks(t.x, t.y, "#7fd8ff", 8, 1);
        }
      }
    }
    if (this.assist.ember) {
      this.assistT.ember -= dt;
      if (this.assistT.ember <= 0) {
        this.assistT.ember = 1;
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 160 + e.radius) this.damageEnemy(e, 22, false, true);
        this.fxp.ring(this.hx, this.hy, "#ff9a4d", 160, 0.3);
      }
    }
    if (this.assist.wards) {
      this.assistT.wards -= dt;
      if (this.assistT.wards <= 0) {
        this.assistT.wards = 12;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.08));
        this.fxp.ring(this.hx, this.hy, "#ffd479", 90, 0.4);
        this.addFloater(this.hx, this.hy - 42, "WARD", "#ffd479", 15);
      }
    }
    if (this.assist.wrath) {
      this.assistT.wrath -= dt;
      if (this.assistT.wrath <= 0) {
        this.assistT.wrath = 18;
        for (const e of this.enemies)
          if (dist(e.x, e.y, this.hx, this.hy) < 420 + e.radius) this.damageEnemy(e, 180, true, false);
        this.slashes.push({ x: this.hx, y: this.hy, angle: 0, life: 0.5, max: 0.5, range: 420, color: "#ff4fd8", fx: "shock" });
        this.shake = Math.max(this.shake, 1.6);
      }
    }
  }

  private killEnemy(e: Enemy) {
    this.fx3("death", e.x, e.y, e.def.color, 0, e.radius);
    this.kills += 1;

    if (this.jugT <= 0 && this.jugCharge < JUGGERNAUT.kills) {
      this.jugCharge += e.def.mega ? 8 : e.def.boss ? 5 : e.elite ? 2 : 1;
      if (this.jugCharge >= JUGGERNAUT.kills)
        this.addFloater(this.hx, this.hy - 50, "JUGGERNAUT READY", JUGGERNAUT.color, 16);
    }
    this.checkKillMilestone();
    // death burst: soul wisps, a shock ring and debris
    const big = e.def.mega ? 2.2 : e.def.boss || e.def.large ? 1.5 : 1;
    this.fxp.souls(e.x, e.y, e.def.color, Math.round(7 * big), big);
    this.fxp.ring(e.x, e.y, e.def.color, e.radius * 1.1 * big, 0.36);
    this.fxp.sparks(e.x, e.y, "#ffffff", Math.round(8 * big), big);
    if (e.def.boss || e.def.mega) {
      this.bossKills += 1;
      this.bossesKilled += 1;
    }
    if (e.elite) this.elitesKilled += 1;
    if (e.hunted && this.event?.hunt) {
      // running down the marked elite pays the hunt bounty immediately
      this.coins += this.event.reward * 2;
      this.addFloater(e.x, e.y - 30, `HUNT +${this.event.reward * 2}g`, this.event.color, 18);
      e.hunted = false;
    }
    // kill streak: chained kills add a score multiplier and a callout
    this.streak += 1;
    this.streakT = 3;
    if (PAINTED) {
      // one big streak banner instead of a pile of small callouts
      if ([10, 18, 25, 40, 60, 80, 100, 150, 200, 300].includes(this.streak))
        this.hype.push(`${this.streak} ENEMIES DEFEATED!`, "streak", { sub: this.streak >= 40 ? "UNSTOPPABLE!" : this.streak >= 25 ? "RAMPAGE!" : undefined });
    } else if (this.streak > 1 && this.streak % 5 === 0)
      this.addFloater(this.hx, this.hy - 46, `${this.streak} KILL STREAK`, "#ffd479", 17);
    const streakMul = 1 + Math.min(1, this.streak * 0.04);
    if (this.buffs.leech)
      this.hp = Math.min(this.maxHp, this.hp + Math.max(2, Math.round(this.maxHp * 0.01)));
    if (this.perks.lifesteal > 0)
      this.hp = Math.min(this.maxHp, this.hp + 2 * this.perks.lifesteal);
    if (this.relic.lifesteal > 0)
      this.hp = Math.min(this.maxHp, this.hp + this.relic.lifesteal);
    const wls = weaponById(this.opts.weaponId).lifesteal ?? 0;
    if (wls > 0) this.hp = Math.min(this.maxHp, this.hp + wls);
    if (this.relic.voidsigil && !e.def.boss && Math.random() < 0.2) {
      this.slashes.push({ x: e.x, y: e.y, angle: 0, life: 0.3, max: 0.3, range: 90, color: "#ff4fd8" });
      for (const o of this.enemies)
        if (o !== e && dist(o.x, o.y, e.x, e.y) < 90) this.damageEnemy(o, e.maxHp * 0.5, false, false);
    }
    this.score += Math.round(e.def.xp * 10 * this.difficulty * streakMul);
    this.addWeaponXp(Math.max(1, Math.round(e.def.xp * 0.6)));
    if (e.def.boss) {
      this.hitStop = Math.max(this.hitStop, 0.25);
      playSfx("die");
    }
    if (e.def.boss || e.def.large) {
      // bosses burst with loot: gold, relaxed drops and guaranteed bonuses
      const drops = e.def.mega ? 10 : e.def.boss ? 6 : 4;
      for (let i = 0; i < drops; i++)
        this.dropPickup(e.x + rand(-40, 40), e.y + rand(-40, 40), "coin", Math.round(e.def.coins / 3));
      const bonuses = e.def.mega ? 4 : 2;
      for (let i = 0; i < bonuses; i++) this.dropRandomBonus(e.x + rand(-30, 30), e.y + rand(-30, 30));
      this.dropPickup(e.x, e.y + 18, "health", 60);
      if (e.def.mega) {
        this.bossBanner = { name: `${e.def.name} DOWN`, sub: "Legendary cache recovered", color: "#ffd479", t: 3 };
        this.score += 5000;
      }
    }
    this.dropPickup(e.x, e.y, "xp", e.def.xp);
    if (Math.random() < 0.5) this.dropPickup(e.x + rand(-8, 8), e.y + rand(-8, 8), "coin", e.def.coins);
    if (Math.random() < 0.12) this.dropPickup(e.x, e.y, "health", 18);
    if (this.endless && Math.random() < 0.07) this.dropRandomBonus(e.x, e.y);
    // steady trickle of magnets so pickup range keeps growing through a run
    if (Math.random() < (this.magnets === 0 ? 0.05 : this.magnets < 6 ? 0.012 : 0.004))
      this.dropPickup(e.x + rand(-10, 10), e.y + rand(-10, 10), "magnet", 0);
    // bombers leave a parting blast even when shot down
    if (e.def.explodeRadius && e.def.behavior === "bomber") {
      const rr = e.def.explodeRadius;
      this.shocks.push({ x: e.x, y: e.y, r: 0, max: rr, color: e.def.color });
      if (dist(this.hx, this.hy, e.x, e.y) < rr && this.invuln <= 0)
        this.hurtHero((e.def.explodeDamage ?? e.damage * 2) * 0.6);
    }
    // voidlings burst into a litter of smaller monsters
    if (e.def.splitInto) for (let i = 0; i < (e.def.splitCount ?? 2); i++) this.spawnQueue.push(e.def.splitInto);

    if (e.canSplit && e.maxHp > 20) {
      for (let i = 0; i < 2; i++) {
        const hp = Math.round(e.maxHp * 0.35);
        this.enemies.push({
          ...e,
          x: e.x + rand(-14, 14),
          y: e.y + rand(-14, 14),
          hp,
          maxHp: hp,
          radius: Math.max(7, e.radius * 0.65),
          canSplit: false,
          poison: 0,
          flash: 0,
          hitT: 0.2,
          hurtT: 0,
        });
      }
    }
    this.shake = Math.max(this.shake, e.def.boss ? 1 : 0.35);
  }

  /** After 5 minutes in a run, roll a 2% relic-shard drop every 10 seconds. */
  private relicShardCd = 10;
  private updateRelicShards(dt: number) {
    if (this.over || this.time < 300) return;
    this.relicShardCd -= dt;
    if (this.relicShardCd > 0) return;
    this.relicShardCd = 10;
    if (Math.random() > 0.02) return;
    this.dropPickup(
      this.hx + rand(-120, 120),
      this.hy + rand(-120, 120),
      "relicshard",
      15 + Math.floor(this.time / 120) * 5,
    );
  }


  private dropPickup(
    x: number,
    y: number,
    kind: PickupKind,
    value: number,
    formId?: AttackFormId,
    buffId?: BuffId,
    compId?: CompanionId,
  ) {
    const p = this.safeSpawn(x, y, 12);
    this.pickups.push({ x: p.x, y: p.y, kind, value, formId, buffId, compId, t: 0 });
  }


  private dropRandomBonus(x: number, y: number) {
    const roll = Math.random();
    // the first magnet shows up often so loot starts flowing early
    const magnetChance = this.magnets === 0 ? 0.34 : this.magnets < 4 ? 0.14 : 0.05;
    if (roll < magnetChance) {
      this.dropPickup(x, y, "magnet", 0);
    } else if (roll < magnetChance + 0.3) {
      this.dropPickup(x, y, "form", 1, pick(ATTACK_FORMS).id);
    } else if (roll < magnetChance + 0.5) {
      this.dropPickup(x, y, "buff", 0, undefined, pick(BUFF_IDS));
    } else if (roll < magnetChance + 0.75) {
      this.dropPickup(x, y, "weapon", 40);
    } else {
      this.dropPickup(x, y, "coin", Math.round(rand(8, 24)));
    }
  }


  private updateBullets(dt: number) {
    const slow = this.buffs.timewarp ? 0.2 : 1;
    for (const b of this.bullets) {
      const bdt = b.friendly ? dt : dt * slow;
      b.x += b.vx * bdt;
      b.y += b.vy * bdt;
      b.life -= dt;
      // thrown axes arc back toward the hero
      if (b.boomerang > 0) {
        b.boomerang -= dt;
        if (b.boomerang <= 0) {
          const a = Math.atan2(this.hy - b.y, this.hx - b.x);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(a) * sp;
          b.vy = Math.sin(a) * sp;
          b.life = Math.max(b.life, 0.5);
          b.hitIds.clear();
        }
      }
      if (Number.isFinite(this.world) && (b.x < 0 || b.y < 0 || b.x > this.world || b.y > this.world))
        b.life = 0;


      if (b.friendly) {
        for (const e of this.enemies) {
          if (b.life <= 0) break;
          if (b.hitIds.has(e)) continue;
          if (dist(b.x, b.y, e.x, e.y) < e.radius + b.radius) {
            b.hitIds.add(e);
            this.damageEnemy(e, b.dmg, b.crit, false);
            this.fx3(b.crit ? "crit" : "hit", b.x, b.y, b.color);
            if (b.knock > 0 && !e.def.boss && !e.def.mega) {
              const sp = Math.hypot(b.vx, b.vy) || 1;
              const push = b.knock / (e.def.large ? 3 : 1);
              const kx = (b.vx / sp) * push * dt * 12;
              const ky = (b.vy / sp) * push * dt * 12;
              if (!this.blocked(e.x + kx, e.y + ky)) {
                e.x += kx;
                e.y += ky;
              }
            }
            if (b.split > 0) this.splitBullet(b, e.x, e.y);
            if (b.poison) e.poison = Math.max(e.poison, 4);
            if (b.chill) e.slowT = Math.max(e.slowT, 2.5);
            if (b.pierce > 0) {
              b.pierce -= 1;
            } else if (b.ricochet > 0) {
              // bounce off this enemy toward the closest one it has not hit yet
              const nxt = this.bounceTarget(e.x, e.y, 340, b.hitIds);
              if (nxt) {
                b.ricochet -= 1;
                const a = Math.atan2(nxt.y - e.y, nxt.x - e.x);
                const sp = Math.hypot(b.vx, b.vy) || 300;
                b.x = e.x;
                b.y = e.y;
                b.vx = Math.cos(a) * sp;
                b.vy = Math.sin(a) * sp;
                b.life = Math.max(b.life, dist(e.x, e.y, nxt.x, nxt.y) / sp + 0.25);
                // visible arc of the ricochet
                this.zaps.push({ x1: e.x, y1: e.y, x2: nxt.x, y2: nxt.y, life: 0.1 });
                break;
              }
              b.life = 0;
            } else {
              b.life = 0;
            }
            if (b.chain > 0) {
              const nxt = this.bounceTarget(e.x, e.y, 260, b.hitIds);
              if (nxt) {
                b.chain -= 1;
                this.zaps.push({ x1: e.x, y1: e.y, x2: nxt.x, y2: nxt.y, life: 0.14 });
                playSfx("zap");
                this.damageEnemy(nxt, b.dmg * 0.7, false, false);
              }
            }
            if (b.burn) this.igniteGround(b.x, b.y, b.dmg, b.color);
            if (b.explode > 0) {
              this.detonate(b);
              break;
            }
          }
        }
        // break props
        for (const p of this.props) {
          if (p.broken || b.life <= 0) continue;
          if (dist(b.x, b.y, p.x, p.y) < p.radius + b.radius) {
            p.hp -= 1;
            p.hitT = 0.18;
            b.life = 0;
            if (p.hp <= 0) this.breakProp(p);
          }
        }
      } else if (this.invuln <= 0 && dist(b.x, b.y, this.hx, this.hy) < 14 + b.radius) {
        this.hurtHero(b.dmg, !!b.boss);
        b.life = 0;
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }

  /** Censer fire leaves a burning patch that keeps searing whatever walks in. */
  private igniteGround(x: number, y: number, dmg: number, color: string) {
    this.fx3("fire", x, y, color);
    this.slashes.push({ x, y, angle: 0, life: 0.9, max: 0.9, range: 62, color, fx: "burn" });
    for (const e of this.enemies) {
      if (dist(e.x, e.y, x, y) < 62 + e.radius) {
        e.poison = Math.max(e.poison, 3);
        this.damageEnemy(e, dmg * 0.4, false, true);
      }
    }
  }

  /** Staff orbs burst on impact, hitting everything in the blast. */
  private detonate(b: Bullet) {
    b.life = 0;
    this.fx3("boom", b.x, b.y, b.color, 0, b.explode);
    playSfx("explode");
    this.slashes.push({ x: b.x, y: b.y, angle: 0, life: 0.24, max: 0.24, range: b.explode, color: b.color, fx: "impact" });
    for (const e of this.enemies) {
      if (b.hitIds.has(e)) continue;
      if (dist(b.x, b.y, e.x, e.y) < b.explode + e.radius) this.damageEnemy(e, b.dmg * 0.6, false, false);
    }
    for (const p of this.props) {
      if (p.broken) continue;
      if (dist(b.x, b.y, p.x, p.y) < b.explode) {
        p.hp -= 1;
        p.hitT = 0.18;
        if (p.hp <= 0) this.breakProp(p);
      }
    }
    this.shake = Math.max(this.shake, 0.35);
  }

  /** Boss beams telegraph briefly, then sweep and sear anything in the line. */
  private updateBeams(dt: number) {
    for (const b of this.beams) {
      b.t += dt;
      if (b.t < b.windup) continue;
      b.angle += b.rot * dt;
      if (this.invuln > 0) continue;
      const dx = this.hx - b.x;
      const dy = this.hy - b.y;
      const along = dx * Math.cos(b.angle) + dy * Math.sin(b.angle);
      if (along < 0 || along > 900) continue;
      const perp = Math.abs(-dx * Math.sin(b.angle) + dy * Math.cos(b.angle));
      if (perp < 18) this.hurtHero(b.dmg * dt * 2.5);
    }
    this.beams = this.beams.filter((b) => b.t < b.windup + b.life);
  }

  private breakProp(p: Prop) {
    p.broken = true;
    this.fxp.shards(p.x, p.y, p.accent, p.loot === "rich" ? 14 : p.loot === "huge" ? 26 : 9);
    this.fxp.dust(p.x, p.y + 6, 0);
    if (p.loot === "rich" || p.loot === "huge") this.fxp.embers(p.x, p.y - 6, "#ffd479", 10);
    if (p.loot === "huge") {
      // juggernaut prop: several times the payout of a cache, varying wildly
      this.chestsBroken += 1;
      this.secretsFound += 1;
      this.score += 900;
      this.shake = Math.max(this.shake, 8);
      this.fxp.ring(p.x, p.y - 8, "#ffd479", 40, 0.45);
      this.fxp.souls(p.x, p.y - 10, p.accent, 14, 1.3);
      this.addFloater(p.x, p.y - 28, `${PROPS[p.kind]?.name ?? "Vault"} shattered!`, "#ffd479", 14);
      const rolls = 3 + Math.floor(rand(0, 3));
      for (let i = 0; i < rolls; i++) {
        const a = (i / rolls) * Math.PI * 2;
        const ox = Math.cos(a) * 22;
        const oy = Math.sin(a) * 18;
        this.dropPickup(p.x + ox, p.y + oy, "coin", Math.round(rand(60, 140)));
        this.dropPickup(p.x - ox, p.y - oy, "xp", Math.round(rand(45, 90)));
      }
      const bonuses = 1 + (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0);
      for (let i = 0; i < bonuses; i++) this.dropRandomBonus(p.x + rand(-18, 18), p.y + rand(-14, 14));
      if (Math.random() < 0.5) this.dropPickup(p.x, p.y + 16, "health", 40);
      playSfx("levelup");
      return;
    }
    if (p.loot === "rich") {
      this.chestsBroken += 1;
      this.secretsFound += 1;
      this.score += 250;
      if (PAINTED) this.hype.push("SECRET REWARD!", "gold", { sub: `SECRETS ${this.secretsFound} / ${this.secretsTotal}` });
      else this.addFloater(p.x, p.y - 20, "Hidden cache!", "#c08bff");
      this.dropRandomBonus(p.x, p.y);
      this.dropPickup(p.x + 14, p.y, "coin", Math.round(rand(20, 45)));
      this.dropPickup(p.x - 14, p.y, "xp", 25);
    } else if (p.loot === "common") {
      // roughly 3 in 10 crates are simply empty
      if (Math.random() < 0.3) {
        this.addFloater(p.x, p.y - 16, "Empty…", "#8d84a6", 11);
        return;
      }
      const roll = Math.random();
      if (roll < 0.35) this.dropPickup(p.x, p.y, "coin", Math.round(rand(4, 14)));
      else if (roll < 0.65) this.dropPickup(p.x, p.y, "xp", 8);
      else if (roll < 0.8) this.dropPickup(p.x, p.y, "health", 16);
      else if (roll < 0.94) this.dropPickup(p.x, p.y, "weapon", 25);
      else this.dropRandomBonus(p.x, p.y);
    }
  }


  private updatePickups(dt: number) {
    for (const pr of this.props) if (pr.hitT > 0) pr.hitT = Math.max(0, pr.hitT - dt);
    // Endless arenas are huge; loot that drifts too far behind is quietly
    // relocated to a nearby off-screen spot instead of being lost forever.
    const endless =
      this.opts.mode === "survival" || this.opts.mode === "savage" || this.opts.mode === "supersavage";
    for (const p of this.pickups) {
      p.t += dt;
      if (endless) {
        const far = dist(p.x, p.y, this.hx, this.hy);
        if (far > 1300) {
          // respawn just outside the current view so it never "pops" on screen
          const a = Math.random() * Math.PI * 2;
          const r = 760 + Math.random() * 320;
          p.x = this.hx + Math.cos(a) * r;
          p.y = this.hy + Math.sin(a) * r;
          if (isFinite(this.world)) {
            p.x = Math.max(30, Math.min(this.world - 30, p.x));
            p.y = Math.max(30, Math.min(this.world - 30, p.y));
          }
        }
      }
      const d = dist(p.x, p.y, this.hx, this.hy);

      // xp + gold sit where they drop until a Money Magnet is picked up; each
      // extra magnet widens the pull radius.
      const isLoot = p.kind === "xp" || p.kind === "coin";
      // Lodestone perk stacks widen the pull on top of collected magnets
      const perkPull = this.perks.magnet * 45;
      const magnet = this.buffs.vortex
        ? 4000
        : isLoot
        ? this.magnets > 0
          ? (this.pickupRadius + 30 + this.magnets * 55) * 0.5 + perkPull
          : perkPull
        : this.pickupRadius + 40 + perkPull;

      if (magnet > 0 && d < magnet) {
        const k = Math.min(1, dt * (d > this.pickupRadius + 40 ? 3.2 : 7));
        p.x += (this.hx - p.x) * k;
        p.y += (this.hy - p.y) * k;
      }

      if (dist(p.x, p.y, this.hx, this.hy) < 20) {
        this.collect(p);
        p.dead = true;
      }
    }
    this.pickups = this.pickups.filter((p) => !p.dead && p.t < 900);
  }

  private collect(p: Pickup) {
    if (p.kind !== "xp" && p.kind !== "coin") this.fx3("loot", p.x, p.y, "#ffe9a8");
    switch (p.kind) {
      case "xp": {
        const xp = Math.round(
          p.value *
            this.relic.xpMul *
            (1 + 0.2 * (this.perks.windfall ?? 0)) *
            this.cross.xpMul *
            (this.event?.xpMul ?? 1),
        );
        this.runXp += xp;
        if (PAINTED) this.xpPop += xp;
        this.gainXp(xp);
        this.score += xp * 4;
        break;
      }
      case "coin": {
        const gold = Math.round(
          p.value *
            (1 + this.perks.greed * 0.25 + 0.12 * (this.opts.upgrades.fortune ?? 0)) *
            this.relic.goldMul *
            this.cross.goldMul *
            (this.event?.goldMul ?? 1) *
            this.vault.goldMul *
            (this.buffs.fortune ? 2 : 1) *
            (this.buffs.vortex ? 2 : 1) *
            threatMul(Math.floor(this.threat)),
        );
        this.coins += gold;
        if (PAINTED) this.goldPop += gold;
        else this.addFloater(p.x, p.y, `+${gold}g`, "#f0c14b");
        playSfx("coin");
        break;
      }
      case "health":
        // preserve: drink only while hurt, bank the flask once health is full
        if (this.preserve && this.hp >= this.maxHp && this.canStore("health")) {
          this.inv.push({ kind: "health", value: p.value });
          this.addFloater(p.x, p.y, "Potion preserved", "#7ee0a8");
        } else if (!this.autoUse && !this.preserve && this.canStore("health")) {
          this.inv.push({ kind: "health", value: p.value });
          this.addFloater(p.x, p.y, "Potion stored", "#7ee0a8");
        } else {
          this.hp = Math.min(this.maxHp, this.hp + p.value);
          this.addFloater(p.x, p.y, `+${p.value} hp`, "#7ee0a8");
        }
        playSfx("pickup");
        break;
      case "magnet":
        this.magnets += 1;
        this.addFloater(
          p.x,
          p.y - 18,
          this.magnets === 1 ? "Money Magnet!" : `Magnet Lv. ${this.magnets}`,
          "#c08bff",
          15,
        );
        playSfx("pickup");
        break;
      case "shard":
        this.collectShard(p.x, p.y);
        break;
      case "relicshard": {
        const id = RELIC_SHARD_IDS[Math.floor(Math.random() * RELIC_SHARD_IDS.length)]!;
        grantRelicShard(id, p.value);
        this.addFloater(p.x, p.y - 18, `+${p.value} ${id} shards`, "#c08bff", 15);
        playSfx("pickup");
        break;
      }

      case "armor":
        this.collectArmor(p.x, p.y);
        break;
      case "sigil": {

        const id = p.compId ?? "ember";
        const def = COMPANIONS[id];
        if (!this.companions.includes(id)) {
          this.companions.push(id);
          this.compCd[id] = 0;
          this.compRank[id] = 1;
          if (PAINTED)
            this.hype.push("COMPANION FOUND!", "rank", { sub: `${def.name.toUpperCase()} JOINED YOUR TEAM!`, rank: 1, max: this.compRankMax, color: def.color, life: 2.6 });
          else this.addFloater(p.x, p.y - 20, `${def.itemName} — ${def.name} joins you!`, def.color, 16);
        } else {
          const rank = Math.min(this.compRankMax, (this.compRank[id] ?? 1) + 1);
          this.compRank[id] = rank;
          if (PAINTED)
            this.hype.push(`RANK ${rank} — ${rank >= this.compRankMax ? "EVOLUTION READY!" : rank >= this.deployRank() ? "UNLEASH READY!" : "RANK UP!"}`, "rank", {
              sub: def.name.toUpperCase(),
              rank,
              max: this.compRankMax,
              color: def.color,
              life: 2.4,
            });
          else this.addFloater(
            p.x,
            p.y - 20,
            rank >= this.compRankMax ? `${def.name} MAX — can be unleashed!` : `${def.name} rank ${rank}!`,
            def.color,
            15,
          );

        }
        playSfx("levelup");
        break;
      }
      case "weapon":
        this.runXp += p.value;
        this.gainXp(Math.round(p.value * 0.5));
        this.addWeaponXp(Math.round(p.value * 0.5));
        this.addFloater(p.x, p.y, "Weapon XP", "#9fd8ff");
        break;
      case "form": {
        const id = p.formId ?? "multishot";
        this.forms[id] = Math.min(FORM_CAPS[id], this.forms[id] + 1);
        const def = ATTACK_FORMS.find((f) => f.id === id)!;
        this.addFloater(p.x, p.y, `${def.name} +1`, "#ffd479");
        playSfx("pickup");
        this.checkEvolution();
        break;
      }
      case "buff": {
        const id = p.buffId ?? "power";
        const def = BUFFS[id];
        if ((!this.autoUse || this.preserve) && this.canStore(id)) {
          this.inv.push({ kind: "buff", value: 0, buffId: id });
          this.addFloater(p.x, p.y, `${def.name} stored`, def.color);
        } else {
          this.buffs[id] = def.duration;
          this.addFloater(p.x, p.y, `${def.name} ${def.duration}s`, def.color);
        }
        break;
      }
    }
  }


  private end(win: boolean) {
    if (this.over) return;
    this.over = true;
    // Loss only. A clear is not "after death", and a missing ad must not delay this screen.
    if (!win) showDeathAd();
    // run objectives pay out in gold when the run finishes
    if (this.endless) {
      for (const o of this.objectives) {
        if (this.objValue(o.stat) >= o.target) this.coins += o.reward;
      }
    }
    const xpEarned = Math.round(this.runXp + this.score / 25 + (win ? 40 : 0));
    this.opts.onEnd({
      mode: this.opts.mode,
      levelIndex: this.opts.levelIndex,
      win,
      time: this.time,
      score: this.score,
      kills: this.kills,
      xpEarned,
      coins: this.coins,
      weaponXp: this.weaponXp,
      secretsFound: this.secretsFound,
      secretsTotal: this.secretsTotal,
      damageTaken: this.damageTaken,
      waveReached: this.wave,
      bossKills: this.bossKills,
      discovered: [...this.seen],
      carried: this.inv.slice(0, 2).map((i) => ({ kind: i.kind, value: i.value, buffId: i.buffId })),
    });
  }

  getHud(): Hud {
    const wd = weaponById(this.opts.weaponId);
    const nextThreshold = SURVIVAL_FORM_XP[this.formIndex + 1];
    return {
      hp: Math.max(0, Math.ceil(this.hp)),
      maxHp: this.maxHp,
      time: this.time,
      score: this.score,
      kills: this.kills,
      coins: this.coins,
      wave: this.wave,
      waves: this.waveCount,
      enemiesLeft: this.enemies.length + this.spawnQueue.length,
      nextWaveIn:
        this.opts.mode === "campaign"
          ? Math.max(0, Math.ceil(this.waveBreak))
          : Math.max(0, Math.ceil(this.waveTimer)),
      form: this.formIndex + 1,
      formName: wd.forms[this.formIndex],
      runXp: Math.round(this.runXp),
      formProgress: this.endless
        ? nextFormLevel(this.heroLvl) === null
          ? 1
          : Math.min(1, (((this.heroLvl - 1) % 3) + Math.min(1, this.lvlXp / this.xpToNext())) / 3)
        : nextThreshold
          ? Math.min(1, (this.runXp - SURVIVAL_FORM_XP[this.formIndex]) / (nextThreshold - SURVIVAL_FORM_XP[this.formIndex]))
          : 1,
      nextFormLevel: nextFormLevel(this.heroLvl),
      banner: this.bossBanner ? { name: this.bossBanner.name, sub: this.bossBanner.sub, color: this.bossBanner.color } : null,
      bosses: this.enemies
        .filter((e) => e.def.boss || e.def.large)
        .map((e) => ({
          name: e.def.name,
          color: e.def.color,
          hp: Math.max(0, e.hp / e.maxHp),
          mega: !!e.def.mega,
          shielded: e.invulnT > 0,
        })),
      forms: ATTACK_FORMS.filter((f) => this.forms[f.id] > 0).map((f) => ({
        id: f.id,
        name: f.name,
        count: this.forms[f.id],
      })),
      enemyUpgrades: this.enemyUpgrades.map((id) => ENEMY_UPGRADES.find((u) => u.id === id)!.name),
      secretsFound: this.secretsFound,
      secretsTotal: this.secretsTotal,
      weaponName: wd.name,
      zoneName: this.trek ? trekLevel(this.opts.levelIndex).name : this.activeBiome().name,
      trek: this.trek
        ? {
            progress: this.trekProgress(),
            name: trekLevel(this.opts.levelIndex).name,
            bossOut: this.trekBossOut,
            mega: trekLevel(this.opts.levelIndex).mega,
          }
        : null,
      heroLevel: this.heroLvl,
      xpProgress: Math.min(1, this.lvlXp / this.xpToNext()),
      abilities: [0, 1, 2].map((i) => {
        const mk = (slot: number): HudAbility => {
          const id = this.abilitySlots[slot];
          const def = id ? abilityById(id) : null;
          const tier = def ? abilityTier(def, this.abilityLvl[slot] || 1) : null;
          return {
            index: slot,
            id,
            level: this.abilityLvl[slot],
            name: tier?.name ?? `Locked · Lv ${(slot + 1) * 3}`,
            icon: def?.icon ?? "🔒",
            art: def?.art ?? null,
            color: tier?.color ?? "#6b6b7b",
            cooldown: def ? def.cooldown * (tier?.cd ?? 1) : 0,
            cdLeft: this.abilityCd[slot],
            ready: !!def && this.abilityCd[slot] <= 0,
            locked: !def,
          };
        };
        const front = mk(i);
        const back = this.abilitySlots[i + 3] ? mk(i + 3) : null;
        return { ...front, back };
      }),
      buffs: (Object.keys(this.buffs) as BuffId[]).map((id) => ({
        id,
        name: BUFFS[id].name,
        icon: BUFFS[id].icon,
        color: BUFFS[id].color,
        left: this.buffs[id] ?? 0,
        duration: BUFFS[id].duration,
      })),
      items: this.inv.map((it, i) => ({
        slot: i,
        kind: it.kind,
        name: it.kind === "health" ? `Potion +${it.value}` : BUFFS[it.buffId ?? "power"].name,
        icon: it.kind === "health" ? "🧪" : BUFFS[it.buffId ?? "power"].icon,
        color: it.kind === "health" ? "#7ee0a8" : BUFFS[it.buffId ?? "power"].color,
        value: it.value,
      })),
      companions: this.companions.map((id) => ({
        id,
        name: COMPANIONS[id].name,
        icon: COMPANIONS[id].icon,
        color: COMPANIONS[id].color,
        art: COMPANIONS[id].art,
        element: COMPANIONS[id].element,
        rank: this.compRank[id] ?? 1,
        canDeploy: (this.compRank[id] ?? 1) >= this.deployRank(),
        maxRank: this.compRankMax,
        unleashed: !!this.detachPos[id],
        evolvedName: COMPANIONS[id].evolvedName,
        evolvedArt: COMPANIONS[id].evolvedArt,
        ready:
          (this.compRank[id] ?? 1) >= this.deployRank() &&
          (this.detachT[id] ?? 0) <= 0 &&
          (this.detachCd[id] ?? 0) <= 0,
        left: this.detachT[id] ?? 0,
        cdLeft: this.detachCd[id] ?? 0,
      })),
      unleash: {
        available: this.companions.some((id) => (this.compRank[id] ?? 1) >= this.deployRank()),
        active: COMPANION_IDS.some((id) => (this.detachT[id] ?? 0) > 0),
        left: Math.max(...COMPANION_IDS.map((id) => this.detachT[id] ?? 0), 0),
        cdLeft: Math.min(
          ...this.companions
            .filter((id) => (this.compRank[id] ?? 1) >= this.deployRank())
            .map((id) => this.detachCd[id] ?? 0),
          0,
        ),
        ready: this.companions.some(
          (id) =>
            (this.compRank[id] ?? 1) >= this.deployRank() &&
            (this.detachT[id] ?? 0) <= 0 &&
            (this.detachCd[id] ?? 0) <= 0,
        ),
        names: this.companions
          .filter((id) =>
            COMPANION_IDS.some((c) => (this.detachT[c] ?? 0) > 0)
              ? (this.detachT[id] ?? 0) > 0
              : (this.compRank[id] ?? 1) >= this.deployRank(),
          )
          .map((id) =>
            this.isEvolved(id)
              ? COMPANIONS[id].evolvedName
              : COMPANIONS[id].name,
          ),
      },
      sigilsFound: this.companions.length,
      heroForm: {
        index: this.heroForm,
        name: HERO_FORMS[this.heroForm].name,
        color: HERO_FORMS[this.heroForm].color,
        next:
          this.heroForm < HERO_FORMS.length - 1
            ? {
                level: HERO_FORMS[this.heroForm + 1].level,
                name: HERO_FORMS[this.heroForm + 1].name,
              }
            : null,
      },
      juggernaut: {
        charge: Math.min(JUGGERNAUT.kills, this.jugCharge),
        need: JUGGERNAUT.kills,
        ready: this.jugT <= 0 && this.jugCharge >= JUGGERNAUT.kills,
        active: this.jugT > 0,
        left: this.jugT,
      },
      overdrive: {
        available: this.vault.overdriveFree || this.heroLvl >= OVERDRIVE.unlock,
        unlock: OVERDRIVE.unlock,
        active: this.overT > 0,
        left: this.overT,
        cdLeft: this.overCd,
        ready:
          (this.vault.overdriveFree || this.heroLvl >= OVERDRIVE.unlock) &&
          this.overT <= 0 &&
          this.overCd <= 0,
      },
      sigilsTotal: COMPANION_IDS.length,
      relicShards: {
        held: this.shardsHeld,
        total: this.shardTotal,
        spawned: this.shardsSpawned,
        revives: this.revives,
        done: !this.savage && this.shardSetsDone > 0,
      },
      armor: {
        held: this.armorHeld,
        total: this.armorTotal,
        sets: this.armorSets,
        spawned: this.armorSpawned,
      },
      shove: { ready: this.shoveCd <= 0, cdLeft: this.shoveCd, tier: this.shoveTier() },
      event: this.event
        ? {
            name: this.event.name,
            sub: this.event.sub,
            color: this.event.color,
            left: Math.max(0, Math.ceil(this.waveTimer)),
            fresh: this.eventBannerT > 0,
          }
        : null,
      trial: this.trial
        ? {
            name: this.trial.def.name,
            sub: this.trial.def.sub,
            color: this.trial.def.color,
            left: Math.max(0, Math.ceil(this.trial.left)),
            done: this.trial.done,
            target: this.trial.def.target,
            fresh: this.trialBannerT > 0,
          }
        : null,
      threat: {
        level: Math.floor(this.threat),
        max: THREAT_MAX,
        progress: this.threat / THREAT_MAX,
        mul: threatMul(Math.floor(this.threat)),
      },
      objectives: this.endless
        ? this.objectives.map((o) => ({
            id: o.id,
            name: o.name,
            value: Math.min(o.target, this.objValue(o.stat)),
            target: o.target,
            reward: o.reward,
            done: this.objValue(o.stat) >= o.target,
          }))
        : [],
      milestone: this.endless && !this.trek ? nextMilestone(this.wave) : null,
      bestWave: this.bestWave,


      perks: PERKS.filter((p) => this.perks[p.id] > 0).map((p) => ({
        id: p.id,
        name: perkById(p.id).name,
        icon: p.icon,
        color: p.color,
        count: this.perks[p.id],
      })),
      evolution: this.evolved?.name ?? null,
      evolutionHint: (() => {
        if (this.evolved) return null;
        const evo = evolutionFor(this.opts.weaponId);
        if (!evo) return null;
        const form = ATTACK_FORMS.find((f) => f.id === evo.requires)!.name;
        return `${evo.name}: Form ${evo.form + 1} + ${form} ×${evo.stacks}`;
      })(),
      streak: this.streak,
      choice: this.choice,
      paused: this.paused,
      over: this.over,
    };
  }


  // ---------- render ----------

  private render() {
    const ctx = this.ctx;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const sx = this.shake > 0 ? rand(-3, 3) * this.shake : 0;
    const sy = this.shake > 0 ? rand(-3, 3) * this.shake : 0;
    if (this.r3d && this.fxCtx) {
      this.render3d(sx, sy);
      return;
    }
    this.renderScene(ctx, w, h, -this.cam.x + sx, -this.cam.y + sy, false);
  }

  /**
   * The original 2D scene pass. With `layer` set it paints only what lies flat
   * on the ground (effects, pickups, particles) into the 3D view's ground
   * texture; standing things (hero, monsters, props, projectiles) and screen
   * overlays are drawn by render3d instead.
   */
  private renderScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    ox: number,
    oy: number,
    layer: boolean,
  ) {
    // ground
    const biome = this.activeBiome();
    if (!layer) {
      ctx.fillStyle = biome.ground;
      ctx.fillRect(0, 0, w, h);
    }
    // GAUNTLET RING boundary
    if (this.event?.ring) {
      ctx.save();
      ctx.strokeStyle = this.event.color;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 4) * 0.15;
      ctx.beginPath();
      ctx.arc(this.ringCx + ox, this.ringCy + oy, this.event.ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // bonus trial markers (gold rush coins / soul beacons)
    if (this.trial?.spots.length) {
      const col = this.trial.def.color;
      const beacon = this.trial.def.id === "beacons";
      for (const sp of this.trial.spots) {
        if (sp.taken) continue;
        const px = sp.x + ox;
        const py = sp.y + oy;
        if (px < -60 || py < -60 || px > w + 60 || py > h + 60) continue;
        const pulse = 0.6 + Math.sin(this.time * 5 + sp.x * 0.01) * 0.25;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, beacon ? 16 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pulse * 0.5;
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, beacon ? 32 : 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (!layer) {
    // painted biome tile laid over the base colour
    const art = biome.tile ? getSprite(biome.tile) : null;
    if (art) {
      const ts = 256;
      const bx = Math.floor(this.cam.x / ts) * ts;
      const by = Math.floor(this.cam.y / ts) * ts;
      ctx.globalAlpha = biome.tileAlpha ?? 0.7;
      for (let x = bx; x < this.cam.x + w + ts; x += ts) {
        for (let y = by; y < this.cam.y + h + ts; y += ts) {
          ctx.drawImage(art, x + ox, y + oy, ts, ts);
        }
      }
      ctx.globalAlpha = 1;
      // darken so sprites keep reading clearly on top
      ctx.fillStyle = "rgba(10,7,18,0.34)";
      ctx.fillRect(0, 0, w, h);
    }
    const tile = 60;
    const startX = Math.floor(this.cam.x / tile) * tile;
    const startY = Math.floor(this.cam.y / tile) * tile;
    // subtle checker so ground reads as terrain
    ctx.globalAlpha = art ? 0.1 : 1;
    ctx.fillStyle = biome.groundAlt;
    for (let x = startX; x < this.cam.x + w + tile; x += tile) {
      for (let y = startY; y < this.cam.y + h + tile; y += tile) {
        if ((Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0) continue;
        ctx.fillRect(x + ox, y + oy, tile, tile);
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = biome.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x < this.cam.x + w + tile; x += tile) {
      ctx.moveTo(x + ox, 0);
      ctx.lineTo(x + ox, h);
    }
    for (let y = startY; y < this.cam.y + h + tile; y += tile) {
      ctx.moveTo(0, y + oy);
      ctx.lineTo(w, y + oy);
    }
    ctx.stroke();

    // world border (campaign arenas only — survival is endless)
    if (Number.isFinite(this.world)) {
      ctx.strokeStyle = "rgba(200,140,255,0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(ox, oy, this.world, this.world);
    }

    // props (sorted so nearer ones overlap correctly)
    const visible = this.props
      .filter(
        (p) =>
          !p.broken &&
          p.x + ox > -80 &&
          p.x + ox < w + 80 &&
          p.y + oy > -120 &&
          p.y + oy < h + 120,
      )
      .sort((a, b) => a.y - b.y);
    for (const p of visible) {
      drawProp(ctx, p.kind, p.x + ox, p.y + oy, p.radius, p.accent, this.time, p.hitT, p.hp / p.maxHp);
    }
    }


    // pickups
    for (const p of this.pickups) {
      const px = p.x + ox;
      const py = p.y + oy;
      if (p.kind === "sigil") {
        const def = COMPANIONS[p.compId ?? "ember"];
        const pulse = 1 + Math.sin(p.t * 4) * 0.16;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(p.t * 2) * 0.25);
        ctx.scale(pulse, pulse);
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(18,12,32,0.92)";
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 - Math.PI / 2;
          const rr = 15;
          if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = "600 15px ui-sans-serif, system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = def.color;
        ctx.fillText(def.icon, 0, 1);
        ctx.restore();
        ctx.textBaseline = "alphabetic";
        continue;
      } else if (p.kind === "buff") {
        const def = BUFFS[p.buffId ?? "power"];
        const pulse = 1 + Math.sin(p.t * 5) * 0.12;
        const art = getSprite(`potion-${def.id}`);
        ctx.save();
        ctx.translate(px, py + Math.sin(p.t * 3) * 2);
        ctx.scale(pulse, pulse);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (art) {
          ctx.shadowColor = def.color;
          ctx.shadowBlur = 14;
          ctx.drawImage(art, -17, -19, 34, 38);
          ctx.shadowBlur = 0;
        } else {
          ctx.fillStyle = "rgba(18,12,32,0.9)";
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = def.color;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.font = "600 14px ui-sans-serif, system-ui";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = def.color;
          ctx.fillText(def.icon, 0, 1);
          ctx.textBaseline = "alphabetic";
        }
        ctx.restore();
        continue;
      }
      if (p.kind === "armor") {
        const art = getSprite("armor-shard");
        ctx.save();
        ctx.translate(px, py + Math.sin(p.t * 3) * 2.5);
        const pulse = 1 + Math.sin(p.t * 5) * 0.1;
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = "#ffd479";
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (art) ctx.drawImage(art, -16 * pulse, -16 * pulse, 32 * pulse, 32 * pulse);
        else {
          ctx.fillStyle = "#ffd479";
          ctx.fillRect(-8, -9, 16, 18);
        }
        ctx.restore();
        continue;
      }
      if (p.kind === "shard") {
        // golden revival relic shard: a spinning faceted crystal
        const pulse = 1 + Math.sin(p.t * 5) * 0.14;
        ctx.save();
        ctx.translate(px, py + Math.sin(p.t * 3) * 2);
        ctx.rotate(p.t * 1.2);
        ctx.scale(pulse, pulse);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = "#ffd479";
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fillStyle = "#ffd479";
        ctx.fill();
        ctx.strokeStyle = "#fff3c4";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, 13);
        ctx.strokeStyle = "rgba(120,70,0,0.55)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      if (p.kind === "coin" || p.kind === "xp") {
        if (PAINTED && this.r3d) continue;

        const art = getSprite(p.kind === "coin" ? "pickup-coin" : "pickup-xp");
        const bobY = Math.sin(p.t * 5) * 2;
        if (art) {
          const size = p.kind === "coin" ? 26 : 24;
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = p.kind === "coin" ? "#ffd479" : "#5cc8ff";
          ctx.beginPath();
          ctx.arc(px, py + bobY, size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.drawImage(art, px - size / 2, py + bobY - size / 2, size, size);
          ctx.restore();
          continue;
        }
      }
      if (p.kind === "magnet") {
        const pulse = 1 + Math.sin(p.t * 5) * 0.14;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(pulse, pulse);
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = "#c08bff";
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(18,12,32,0.9)";
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#c08bff";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = "600 14px ui-sans-serif, system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🧲", 0, 1);
        ctx.restore();
        ctx.textBaseline = "alphabetic";
        continue;
      }
      const colors: Record<PickupKind, string> = {
        xp: "#7cd6ff",
        coin: "#f0c14b",
        health: "#7ee0a8",
        weapon: "#9fd8ff",
        form: "#ffd479",
        buff: "#ffffff",
        sigil: "#c08bff",
        shard: "#ffd479",
        relicshard: "#c08bff",

        armor: "#ffd479",
        magnet: "#c08bff",
      };
      ctx.fillStyle = colors[p.kind];
      const size = p.kind === "form" ? 9 : 6;
      ctx.beginPath();
      ctx.arc(px, py, size + Math.sin(p.t * 6) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // sword slash arcs / ability shockwaves — each move paints its own pattern in its icon colour
    const arcArt = getSprite("slash-arc");
    for (const s of this.slashes) {
      const t = 1 - s.life / s.max;
      const fade = Math.max(0, 1 - t);
      const fx = s.fx ?? "ring";
      ctx.save();
      ctx.translate(s.x + ox, s.y + oy);
      ctx.rotate(s.angle);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 20 * fade;

      if (fx === "blade" || fx === "spin") {
        // painted crescent sweeping outward, doubled for the whirlwind spin
        const passes = fx === "spin" ? 2 : 1;
        for (let k = 0; k < passes; k++) {
          const spread = fx === "spin" ? t * 3.4 + k * 0.7 : 0;
          ctx.save();
          ctx.rotate(spread);
          if (arcArt) {
            const w = s.range * (1.35 + t * 0.55) * (fx === "spin" ? 0.9 : 1);
            const h = w * (arcArt.naturalHeight / arcArt.naturalWidth);
            ctx.save();
            ctx.globalAlpha = fade * (k === 0 ? 1 : 0.55);
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(arcArt, -w / 2, -h * 0.62, w, h);
            ctx.restore();
          }
          // razor edge + trailing ghost blades
          ctx.globalAlpha = fade * 0.95;
          ctx.lineWidth = 8 * fade + 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, s.range * (0.6 + t * 0.42), -1.05, 1.05);
          ctx.stroke();
          for (let g = 1; g <= 3; g++) {
            ctx.globalAlpha = fade * (0.32 / g);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, s.range * (0.6 + t * 0.42) - g * 9, -0.95 + g * 0.06, 0.95 - g * 0.06);
            ctx.stroke();
          }
          ctx.restore();
        }
        // sparks thrown off the cutting edge
        ctx.globalAlpha = fade * 0.8;
        for (let i = 0; i < 7; i++) {
          const a = -1.1 + (i / 6) * 2.2;
          const r = s.range * (0.75 + t * 0.7);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.6 * fade + 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (fx === "frost") {
        // crystalline hex ring with shards spiking outward
        const r = s.range * (0.4 + t * 0.6);
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2 + t * 0.5;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.globalAlpha = fade * 0.7;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const r0 = r * 0.55;
          const r1 = r * (0.9 + (i % 3) * 0.12);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.stroke();
        }
        ctx.globalAlpha = fade * 0.25;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx === "impact") {
        // crater flash, expanding dust ring and flung debris
        const r = s.range * (0.5 + t * 0.8);
        ctx.globalAlpha = fade * 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, s.range * 0.5 * fade, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 7 * fade + 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = fade * 0.8;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + 0.3;
          const d = r * (1 + t * 0.5);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 3.4 * fade + 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (fx === "bosscleave") {
        // boss crescent: painted crimson arc sweeping out from the body
        const art = getSprite("slash-boss-arc");
        ctx.globalAlpha = fade;
        if (art) {
          const w = s.range * (1.5 + t * 0.6);
          const h = w * (art.naturalHeight / art.naturalWidth);
          ctx.save();
          ctx.rotate(-Math.PI / 2);
          ctx.drawImage(art, -w / 2, -h * 0.6, w, h);
          ctx.restore();
        }
        ctx.lineWidth = 9 * fade + 3;
        ctx.globalAlpha = fade * 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, s.range * (0.55 + t * 0.5), -1.15, 1.15);
        ctx.stroke();
      } else if (fx === "rift") {
        // inward spiral arms collapsing into a dark core
        ctx.globalAlpha = fade * 0.85;
        ctx.lineWidth = 4;
        for (let arm = 0; arm < 4; arm++) {
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const p = i / 24;
            const a = (arm / 4) * Math.PI * 2 + p * 3.6 - t * 5;
            const r = s.range * (1 - p) * (0.35 + fade * 0.65);
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = "#120018";
        ctx.beginPath();
        ctx.arc(0, 0, s.range * 0.22 * (0.6 + fade * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx === "toxic") {
        // roiling cloud of blobs
        const r = s.range * (0.55 + t * 0.45);
        ctx.globalAlpha = fade * 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade * 0.55;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + t * 1.2;
          const d = r * (0.45 + ((i * 37) % 55) / 100);
          const bs = 6 + ((i * 13) % 9) + Math.sin(this.time * 6 + i) * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, bs * fade, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (fx === "burn") {
        // licking flame tongues rising off the ground
        const r = s.range;
        ctx.globalAlpha = fade * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = fade * 0.8;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const fxp = Math.cos(a) * r * 0.7;
          const fyp = Math.sin(a) * r * 0.38;
          const h = r * (0.45 + Math.abs(Math.sin(this.time * 9 + i)) * 0.5);
          ctx.beginPath();
          ctx.moveTo(fxp - 5, fyp);
          ctx.quadraticCurveTo(fxp - 2, fyp - h * 0.6, fxp, fyp - h);
          ctx.quadraticCurveTo(fxp + 2, fyp - h * 0.6, fxp + 5, fyp);
          ctx.closePath();
          ctx.fill();
        }
      } else if (fx === "shock") {
        // concentric blast rings with jagged bolts
        for (let k = 0; k < 3; k++) {
          ctx.globalAlpha = fade * (0.75 - k * 0.2);
          ctx.lineWidth = 6 - k * 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, s.range * (0.35 + t * 0.7) - k * 16), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = fade;
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + t;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          for (let j = 1; j <= 3; j++) {
            const r = (s.range * j) / 3;
            const jitter = (j % 2 === 0 ? 0.18 : -0.18) * (1 - t);
            ctx.lineTo(Math.cos(a + jitter) * r, Math.sin(a + jitter) * r);
          }
          ctx.stroke();
        }
      } else {
        // generic expanding ring
        ctx.globalAlpha = fade * 0.9;
        ctx.lineWidth = 6 * fade + 2;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, s.range * (0.5 + t * 0.5)), 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "source-over";
    }



    // chain lightning
    for (const z of this.zaps) {
      ctx.globalAlpha = Math.max(0, z.life / 0.25);
      ctx.strokeStyle = z.color ?? "#ffe066";
      ctx.shadowColor = z.color ?? "#ffe066";
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(z.x1 + ox, z.y1 + oy);
      const midx = (z.x1 + z.x2) / 2 + rand(-12, 12);
      const midy = (z.y1 + z.y2) / 2 + rand(-12, 12);
      ctx.lineTo(midx + ox, midy + oy);
      ctx.lineTo(z.x2 + ox, z.y2 + oy);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }


    // orbit blades — a real mini blade spins around the hero
    if (this.forms.orbit > 0) {
      const blade = getSprite("orbit-blade");
      for (let i = 0; i < this.forms.orbit; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / this.forms.orbit;
        const bx = this.hx + Math.cos(a) * 62 + ox;
        const by = this.hy + Math.sin(a) * 62 + oy;
        if (blade) {
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(a + Math.PI / 2);
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = "#c08bff";
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.drawImage(blade, -18, -18, 36, 36);
          ctx.restore();
        } else {
          ctx.fillStyle = "#e8e2c8";
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // mini companions circling the hero
    if (this.companions.length && !layer) {
      const n = this.companions.length;
      this.companions.forEach((id, i) => {
        const def = COMPANIONS[id];
        const loose = this.detachPos[id];
        const a = this.compAngle + (i * Math.PI * 2) / n;
        const cx = (loose ? loose.x : this.hx + Math.cos(a) * 74) + ox;
        const cy =
          (loose ? loose.y : this.hy + Math.sin(a) * 74) + oy + Math.sin(this.time * 3 + i) * 4;
        if (loose) {
          ctx.globalAlpha = 0.5 + 0.3 * Math.sin(this.time * 8);
          ctx.strokeStyle = def.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        // deployed sprites only wear the evolved form once they hit max rank
        const evolvedLook = loose && this.isEvolved(id);
        const art = getSprite(evolvedLook ? def.evolvedArt : def.art) ?? getSprite(def.art);
        const size = loose ? 66 : 40;

        ctx.globalAlpha = 0.28;
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(cx, cy, loose ? 28 : 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (art) ctx.drawImage(art, cx - size / 2, cy - size / 2 - 2, size, size);
        else {
          ctx.fillStyle = def.color;
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    // boss ground hazards (lava, frost, venom)
    for (const z of this.zones) {
      const a = Math.min(1, z.life / 0.8) * (0.25 + 0.12 * Math.sin(this.time * 6 + z.x));
      ctx.globalAlpha = a + 0.15;
      ctx.fillStyle = z.color;
      ctx.beginPath();
      ctx.arc(z.x + ox, z.y + oy, z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, z.life / 0.8) * 0.7;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x + ox, z.y + oy, z.r * (0.86 + 0.06 * Math.sin(this.time * 4 + z.y)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // boss shockwaves
    for (const sh of this.shocks) {
      const a = Math.max(0, 1 - sh.r / sh.max);
      ctx.globalAlpha = 0.25 + a * 0.5;
      ctx.strokeStyle = sh.color;
      ctx.lineWidth = 6 * a + 2;
      ctx.beginPath();
      ctx.arc(sh.x + ox, sh.y + oy, sh.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // boss beams
    for (const b of this.beams) {
      const charging = b.t < b.windup;
      const bx = b.x + ox;
      const by = b.y + oy;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.angle);
      ctx.globalAlpha = charging ? 0.35 + Math.sin(b.t * 30) * 0.15 : 0.85;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = charging ? 3 : 26;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(900, 0);
      ctx.stroke();
      if (!charging) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(900, 0);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // enemies
    for (const e of this.enemies) {
      const spr = getSprite(e.def.id);
      const ex = e.x + ox;
      const ey = e.y + oy;
      if (layer) {
        this.enemyRings(ctx, e, ex, ey);
        continue;
      }
      // soft ground shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(ex, ey + e.radius * 0.85, e.radius * 0.8, e.radius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      if (spr) {
        const size = e.radius * 3.1;
        const mag = Math.min(1, Math.hypot(e.vx, e.vy) / Math.max(1, e.speed));
        const ap = animPose({
          time: this.time,
          phase: (e.x + e.y) * 0.013,
          speed: mag,
          attackT: e.windupT > 0 ? e.windupT : 0,
          attackMax: 0.6,
          hurtT: e.hurtT,
          weight: Math.max(0.7, e.radius / 18),
        });
        const facing = e.vx < -1 ? -1 : 1;
        ctx.save();
        applyPose(ctx, ex, ey, ap, facing);
        if (e.flash > 0 || ap.flash > 0) ctx.filter = "brightness(2.4) saturate(0.4)";
        ctx.drawImage(spr, -size / 2, -size * 0.62, size, size);
        ctx.filter = "none";
        ctx.restore();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = e.flash > 0 ? "#ffffff" : e.def.color;
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      if (e.invulnT > 0) {
        ctx.globalAlpha = 0.5 + Math.sin(this.time * 18) * 0.2;
        ctx.strokeStyle = "#8fe6ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (e.def.boss || e.def.large) {
        ctx.font = "700 11px ui-sans-serif, system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = e.def.color;
        ctx.fillText(e.def.name, ex, ey - e.radius - 16);
      }
      if (e.poison > 0) {
        ctx.strokeStyle = "#8dff9e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      // hp bar
      if (e.hp < e.maxHp) {
        const bw = e.radius * 2.2;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(e.x - bw / 2 + ox, e.y - e.radius - 9 + oy, bw, 4);
        ctx.fillStyle = "#ff6b6b";
        ctx.fillRect(e.x - bw / 2 + ox, e.y - e.radius - 9 + oy, (bw * e.hp) / e.maxHp, 4);
      }
    }

    // bullets — each weapon (and tier) has its own projectile art
    for (const b of layer ? [] : this.bullets) {
      const bx = b.x + ox;
      const by = b.y + oy;
      const spr = b.sprite ? getSprite(b.sprite) : null;
      if (spr) {
        const size = b.radius * (b.friendly ? 5.2 : 4.3);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.drawImage(spr, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }


    // pooled particles (sparks, dust, embers, debris, soul wisps)
    this.fxp.draw(ctx, ox, oy, w, h);

    // shadow twin (Shadow Clone relic) — drawn as a violet after-image
    if (this.clone && !layer) {
      const c = this.clone;
      const art =
        getSprite(heroFormArt(this.opts.heroArt ?? "hero", this.heroForm)) ??
        getSprite(this.opts.heroArt ?? "hero");
      const cx = c.x + ox;
      const cy = c.y + oy;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.shadowColor = BUFFS.clone.color;
      ctx.shadowBlur = 20;
      if (art) {
        const size = 56 * (this.jugT > 0 ? JUGGERNAUT.scale : 1);
        const aspect = art.naturalWidth > 0 ? art.naturalWidth / art.naturalHeight : 1;
        ctx.filter = "brightness(0.5) saturate(1.8) hue-rotate(35deg)";
        ctx.drawImage(art, cx - (size * aspect) / 2, cy - size * 0.72 + Math.sin(c.t * 6) * 2, size * aspect, size);
        ctx.filter = "none";
      } else {
        ctx.fillStyle = BUFFS.clone.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // hero
    const hx = this.hx + ox;
    const hy = this.hy + oy;
    // Ravager Aura — searing ring around the hero
    if (this.buffs.thorns) {
      ctx.save();
      ctx.globalAlpha = 0.28 + Math.sin(this.time * 8) * 0.07;
      ctx.strokeStyle = BUFFS.thorns.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(this.hx + ox, this.hy + oy, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Chrono Halt — pale time ripple over the field
    if (this.buffs.timewarp && !layer) {
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = BUFFS.timewarp.color;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (!layer) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(hx, hy + 13, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // attack lunge + walk bob so the hero visibly moves when acting
    const lunge = this.lungeT > 0 ? Math.sin((this.lungeT / 0.2) * Math.PI) * 11 : 0;
    const bob =
      Math.hypot(this.input.x, this.input.y) > 0.1 ? Math.sin(this.time * 14) * 2.2 : 0;
    const lx = Math.cos(this.lungeAngle) * lunge;
    const ly = Math.sin(this.lungeAngle) * lunge;
    const hero =
      getSprite(heroFormArt(this.opts.heroArt ?? "hero", this.heroForm)) ??
      getSprite(this.opts.heroArt ?? "hero");
    const blink = this.invuln > 0 && Math.floor(this.time * 20) % 2 === 0;
    if (hero) {
      // keep the painted art's real aspect ratio so nothing is squashed or clipped
      const size = 56;
      const aspect = hero.naturalWidth > 0 ? hero.naturalWidth / hero.naturalHeight : 1;
      const dh = size;
      const dw = size * aspect;
      const ap = animPose({
        time: this.time,
        phase: 0,
        speed: Math.min(1, Math.hypot(this.input.x, this.input.y)),
        attackT: this.lungeT,
        attackMax: 0.2,
        hurtT: this.hurtFlash > 0.55 ? (this.hurtFlash - 0.55) * 0.6 : 0,
      });
      if (blink || ap.flash > 0.3) ctx.filter = "brightness(2.6) saturate(0.3)";
      ctx.save();
      const facing = Math.cos(this.aimAngle) < 0 ? -1 : 1;
      applyPose(ctx, hx + lx, hy + ly + bob, ap, facing);
      ctx.drawImage(hero, -dw / 2, -dh * 0.72, dw, dh);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.filter = "none";
    } else {
      ctx.fillStyle = blink ? "#ffffff" : "#c08bff";
      ctx.beginPath();
      ctx.arc(hx, hy, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    }
    if (this.jugT > 0) {
      const rr = 70 + Math.sin(this.time * 8) * 6;
      const g = ctx.createRadialGradient(hx, hy, 8, hx, hy, rr);
      g.addColorStop(0, "rgba(255,180,80,0.35)");
      g.addColorStop(1, "rgba(255,90,30,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    // weapon flare pointing at the target
    ctx.fillStyle = weaponById(this.opts.weaponId).color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(this.aimAngle) * 24, hy + Math.sin(this.aimAngle) * 24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // active power-up auras
    if (this.buffs.shield) {
      ctx.strokeStyle = BUFFS.shield.color;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hx, hy - 4, 26 + Math.sin(this.time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.buffs.bloodrage) {
      // crimson frenzy: pulsing red halo + rising embers
      const pulse = 0.6 + 0.4 * Math.sin(this.time * 9);
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(hx, hy - 2, 4, hx, hy - 2, 46 + pulse * 8);
      g.addColorStop(0, "rgba(255,60,60,0.55)");
      g.addColorStop(1, "rgba(255,20,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, 46 + pulse * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,80,70,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, 28 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      if (Math.random() < 0.5) this.fxp.embers(hx - ox, hy - oy, "#ff4b3a", 1);
    }
    if (this.buffs.power) {
      ctx.strokeStyle = BUFFS.power.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy + 12, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }



    if (layer) return;
    this.drawScreenFx(ctx, w, h, (x, y) => ({ x: x + ox, y: y + oy }));
  }

  /** status rings painted on the ground under a monster (3D ground layer) */
  private enemyRings(ctx: CanvasRenderingContext2D, e: Enemy, ex: number, ey: number) {
    if (e.invulnT > 0) {
      ctx.globalAlpha = 0.5 + Math.sin(this.time * 18) * 0.2;
      ctx.strokeStyle = "#8fe6ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (e.poison > 0) {
      ctx.strokeStyle = "#8dff9e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (e.def.boss || e.def.large) {
      // boss marker ring so big threats read from far away
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = e.def.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, ey, e.radius * 1.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /** first frame each monster was drawn, for a short fade-in out of the fog */
  private seen3d = new WeakMap<object, number>();

  /** 3D frame: ground layer texture, billboards, props, then the screen overlay */
  private render3d(sx: number, sy: number) {
    const r = this.r3d!;
    const fx = this.fxCtx!;
    this.applyInput();
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const cx = this.cam.x + w / 2;
    const cy = this.cam.y + h / 2;
    const biome = this.activeBiome();
    const SCALE = 1.2; // characters read a touch bigger in perspective
    r.begin(
      {
        time: this.time,
        cx,
        cy,
        shakeX: sx,
        shakeY: sy,
        biome,
        world: this.world,
        hero: { x: this.hx, y: this.hy },
        heroLight: this.buffs.bloodrage ? "#ff5a48" : this.jugT > 0 ? "#ffb050" : "#ffc890",
      },
      biome.tile ? getSprite(biome.tile) : null,
    );

    // ground-effects texture, painted by the original 2D effect code
    const rect = r.effectsRect(cx, cy);
    fx.setTransform(1, 0, 0, 1, 0, 0);
    fx.clearRect(0, 0, fx.canvas.width, fx.canvas.height);
    fx.setTransform(rect.scale, 0, 0, rect.scale, 0, 0);
    this.renderScene(fx, rect.w, rect.h, -rect.x, -rect.y, true);
    fx.setTransform(1, 0, 0, 1, 0, 0);

    r.syncProps(this.props, rect, this.time);
    const inView = (x: number, y: number, pad = 120) =>
      x > rect.x - pad && x < rect.x + rect.w + pad && y > rect.y - pad && y < rect.y + rect.h + pad;

    // monsters
    const bars: { x: number; y: number; top: number; e: Enemy }[] = [];
    for (const e of this.enemies) {
      if (!inView(e.x, e.y)) continue;
      let t0 = this.seen3d.get(e);
      if (t0 === undefined) {
        t0 = this.time;
        this.seen3d.set(e, t0);
      }
      const fade = Math.min(1, (this.time - t0) / 0.35);
      const spr = getSprite(e.def.id);
      const size = e.radius * 3.1 * SCALE * (PAINTED ? (e.def.mega ? 2.1 : e.def.boss ? 1.7 : 1.3) : 1);
      const mag = Math.min(1, Math.hypot(e.vx, e.vy) / Math.max(1, e.speed));
      const ap = animPose({
        time: this.time,
        phase: (e.x + e.y) * 0.013,
        speed: mag,
        attackT: e.windupT > 0 ? e.windupT : 0,
        attackMax: 0.6,
        hurtT: e.hurtT,
        weight: Math.max(0.7, e.radius / 18),
      });
      const facing = e.vx < -1 ? -1 : 1;
      const cmd: SpriteCmd = {
        img: spr,
        x: e.x + ap.push * facing,
        y: e.y,
        h: -ap.bob,
        w: size * ap.sx * (0.6 + fade * 0.4),
        hgt: size * ap.sy * (0.6 + fade * 0.4),
        ay: 0.06,
        rot: -ap.tilt * facing,
        flip: facing < 0,
        bright: e.flash > 0 || ap.flash > 0 ? 2.2 : 1,
        opacity: ap.alpha * fade,
        shadow: e.radius * 0.95,
      };
      if (!spr) {
        cmd.tint = e.flash > 0 ? "#ffffff" : e.def.color;
        cmd.additive = false;
        cmd.w = cmd.hgt = e.radius * 2.6;
        cmd.ay = 0;
      }
      // painted build: the original painted art, standing up in the scene
      if (PAINTED) {
        if (e.slowT > 0) cmd.tint = "#9fd8ff";
        else if (e.poisonT > 0) cmd.tint = "#a8ff9a";
        r.sprite(cmd);
        if (e.hp < e.maxHp || e.def.boss || e.def.large) bars.push({ x: e.x, y: e.y, top: size * 0.95, e });
        continue;
      }
      // real 3D model, facing where it walks (or the hero when standing)
      const spd = Math.hypot(e.vx, e.vy);
      r.monster(e, {
        id: e.def.id,
        x: e.x + ap.push * facing,
        y: e.y,
        radius: e.radius,
        face: spd > 4 ? Math.atan2(e.vy, e.vx) : Math.atan2(this.hy - e.y, this.hx - e.x),
        move: mag,
        windup: e.windupT > 0 || e.chargeT > 0 ? 1 : 0,
        strike: e.lungeT > 0 || e.dashT > 0 ? 1 : 0,
        cast: (e.aimT ?? 0) > 0 ? 1 : 0,
        flash: e.flash > 0 || ap.flash > 0 ? 1 : 0,
        status: e.slowT > 0 ? "frozen" : e.poisonT > 0 ? "poison" : "none",
        elite: e.elite,
        fade,
      });
      if (e.hp < e.maxHp || e.def.boss || e.def.large) bars.push({ x: e.x, y: e.y, top: size * 0.95, e });
    }

    // one-shot 3D effects: muzzle flashes, impacts, explosions, fire, sword arcs, lightning
    for (const q of this.fxQ) {
      if (q.k === "muzzle") r.fx.muzzle(q.x, q.y, q.a, q.c, q.r > 0);
      else if (q.k === "hit" || q.k === "crit") r.fx.hit(q.x, q.y, q.c, q.k === "crit");
      else if (q.k === "boom") r.fx.explode(q.x, q.y, q.c, Math.max(40, q.r));
      else if (q.k === "death") r.fx.death(q.x, q.y, q.c, q.r);
      else if (q.k === "loot") r.fx.loot(q.x, q.y);
      else r.fx.fire(q.x, q.y);
    }
    // running kicks up dust
    if (Math.hypot(this.input.x, this.input.y) > 0.4 && Math.random() < 0.5) {
      r.fx.dust(this.hx - this.input.x * 10, this.hy - this.input.y * 10);
    }
    this.fxQ.length = 0;
    for (const sl of this.slashes) {
      if ((sl.fx ?? "blade") !== "blade" || this.fxSeen.has(sl)) continue;
      this.fxSeen.add(sl);
      if (inView(sl.x, sl.y)) r.fx.slash(sl.x, sl.y, sl.angle, sl.range, sl.color, sl.max);
    }
    for (const z of this.zaps) {
      if (this.fxSeen.has(z)) continue;
      this.fxSeen.add(z);
      if (inView(z.x1, z.y1) || inView(z.x2, z.y2)) r.fx.lightning(z.x1, z.y1, z.x2, z.y2, z.color ?? "#ffd36a", Math.max(0.1, z.life));
    }

    // projectiles
    for (const b of this.bullets) {
      if (!inView(b.x, b.y, 40)) continue;
      if (b.friendly && b.kind) {
        // real 3D projectile with a glowing trail
        r.fx.shot(b, b.kind, b.x, b.y, b.vx, b.vy, b.color, b.radius, b.spin, b.crit);
        continue;
      }
      const spr = b.sprite ? getSprite(b.sprite) : null;
      const bh = 16;
      r.sprite({ img: null, x: b.x, y: b.y, h: bh, w: b.radius * 3.4, hgt: b.radius * 3.4, tint: b.color, opacity: 0.55 });
      if (spr) {
        const size = b.radius * (b.friendly ? 5.2 : 4.3);
        r.sprite({ img: spr, x: b.x, y: b.y, h: bh, w: size, hgt: size, rot: r.screenAngle(b.vx, b.vy) });
      } else {
        r.sprite({ img: null, x: b.x, y: b.y, h: bh, w: b.radius * 2, hgt: b.radius * 2, tint: "#ffffff", opacity: 0.9 });
      }
    }

    // loot worth spotting floats in 3D (xp and coins stay on the ground layer)
    for (const p of this.pickups) {
      if (PAINTED && !p.dead && (p.kind === "xp" || p.kind === "coin") && inView(p.x, p.y, 40)) {
        // shiny coins and soul gems stand up and bob, like the painted loot in the trailer
        const coin = p.kind === "coin";
        const art = getSprite(coin ? "pickup-coin" : "pickup-xp");
        const size = coin ? 30 : 24;
        const bob = 10 + Math.sin(p.t * 4 + p.x * 0.05) * 4;
        r.sprite({ img: null, x: p.x, y: p.y, h: bob + size * 0.5, w: size * 2, hgt: size * 2, tint: coin ? "#ffc840" : "#7a5cff", opacity: 0.5 });
        if (art) r.sprite({ img: art, x: p.x, y: p.y, h: bob, w: size * (coin ? Math.max(0.25, Math.abs(Math.cos(p.t * 3 + p.x))) : 1), hgt: size, ay: 0, shadow: size * 0.3 });
        continue;
      }
      if (p.dead || p.kind === "xp" || p.kind === "coin" || !inView(p.x, p.y, 40)) continue;
      const col =
        p.kind === "sigil" ? COMPANIONS[p.compId ?? "ember"].color
        : p.kind === "health" ? "#ff5a7a"
        : p.kind === "buff" ? (p.buffId ? BUFFS[p.buffId].color : "#9fd8ff")
        : p.kind === "magnet" ? "#ff4f4f"
        : p.kind === "armor" ? "#9fd8ff"
        : p.kind === "weapon" ? "#ffd479"
        : "#c08bff";
      r.pickup(p, p.kind, col, p.x, p.y);
    }

    // companions
    if (this.companions.length) {
      const n = this.companions.length;
      this.companions.forEach((id, i) => {
        const def = COMPANIONS[id];
        const loose = this.detachPos[id];
        const a = this.compAngle + (i * Math.PI * 2) / n;
        const px = loose ? loose.x : this.hx + Math.cos(a) * 74;
        const py = loose ? loose.y : this.hy + Math.sin(a) * 74;
        const evolvedLook = loose && this.isEvolved(id);
        const art = getSprite(evolvedLook ? def.evolvedArt : def.art) ?? getSprite(def.art);
        const size = (loose ? 66 : 40) * SCALE;
        const fh = 22 + Math.sin(this.time * 3 + i) * 5;
        void art;
        // first person: familiars circle wider and smaller so they never block the view
        const fpv = r.camMode === "first" && !loose;
        const vx = fpv ? this.hx + Math.cos(a) * 170 : px;
        const vy = fpv ? this.hy + Math.sin(a) * 170 : py;
        if (!fpv) r.sprite({ img: null, x: px, y: py, h: fh + size * 0.45, w: size * 1.3, hgt: size * 1.3, tint: def.color, opacity: 0.3 });
        if (PAINTED && art) {
          const asp = art.naturalWidth > 0 ? art.naturalWidth / art.naturalHeight : 1;
          r.sprite({ img: art, x: px, y: py, h: fh, w: size * asp, hgt: size, ay: 0.06, flip: Math.cos(a) > 0 });
          r.shadow(px, py, size * 0.3);
          return;
        }
        r.familiar(id, !!evolvedLook, vx, vy, fpv ? fh + 14 : fh, fpv ? size * 0.6 : size);
        r.shadow(vx, vy, size * 0.3);
      });
    }

    if (PAINTED && this.overT > 0) {
      // overdrive: a ring of gold fire around the hero
      this.odFx -= 1 / 60;
      if (this.odFx <= 0) {
        this.odFx = 0.12;
        r.fx.ring(this.hx, this.hy, "#ffc040", 78, 0.3, 4);
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          r.fx.fire(this.hx + Math.cos(a) * 76, this.hy + Math.sin(a) * 76);
        }
      }
    }
    if (PAINTED) {
      if (!this.hypeStarted && this.time > 0.6) {
        this.hypeStarted = true;
        if (this.prefs.autoFire) this.hype.push("AUTO-ATTACK ACTIVE!", "gold", { life: 2.2, at: 0.66, small: true });
      }
      this.popT -= 1 / 60;
      if (this.popT <= 0 && (this.xpPop || this.goldPop)) {
        this.popT = 0.45;
        // beside the hero, clear of the banners above
        if (this.xpPop) this.addFloater(this.hx + 70 + rand(-8, 8), this.hy - 34, `XP +${this.xpPop}`, "#8fd8ff", 16);
        if (this.goldPop) this.addFloater(this.hx - 70 + rand(-8, 8), this.hy - 20, `GOLD +${this.goldPop}`, "#ffd34a", 16);
        this.xpPop = this.goldPop = 0;
      }
    }

    // hero (and the Shadow Clone after-image)
    const heroArt =
      getSprite(heroFormArt(this.opts.heroArt ?? "hero", this.heroForm)) ?? getSprite(this.opts.heroArt ?? "hero");
    const aspect = heroArt && heroArt.naturalWidth > 0 ? heroArt.naturalWidth / heroArt.naturalHeight : 1;
    if (this.clone) {
      const c = this.clone;
      const size = 56 * SCALE * (this.jugT > 0 ? JUGGERNAUT.scale : 1);
      r.sprite({
        img: heroArt,
        x: c.x,
        y: c.y,
        h: Math.sin(c.t * 6) * 2,
        w: size * aspect,
        hgt: size,
        ay: 0.06,
        tint: BUFFS.clone.color,
        bright: 0.8,
        opacity: 0.55,
        shadow: 14,
      });
    }
    const lunge = this.lungeT > 0 ? Math.sin((this.lungeT / 0.2) * Math.PI) * 11 : 0;
    const moving = Math.hypot(this.input.x, this.input.y) > 0.1;
    const bob = moving ? Math.abs(Math.sin(this.time * 14)) * 3 : 0;
    const ap = animPose({
      time: this.time,
      phase: 0,
      speed: Math.min(1, Math.hypot(this.input.x, this.input.y)),
      attackT: this.lungeT,
      attackMax: 0.2,
      hurtT: this.hurtFlash > 0.55 ? (this.hurtFlash - 0.55) * 0.6 : 0,
    });
    const blink = this.invuln > 0 && Math.floor(this.time * 20) % 2 === 0;
    const hsize = 56 * SCALE;
    const wid = this.opts.weaponId;
    const since = this.lastCd - this.attackT;
    const ranged = wid === "bow" || wid === "crossbow";
    const heroCmd = {
      hero: this.opts.heroId ?? "kael",
      weapon: wid,
      x: this.hx + Math.cos(this.lungeAngle) * lunge,
      y: this.hy + Math.sin(this.lungeAngle) * lunge,
      face: this.aimAngle,
      move: Math.min(1, Math.hypot(this.input.x, this.input.y)),
      draw: ranged ? (this.firing || this.attackT > 0 ? Math.min(1, since / (this.lastCd * 0.9)) : 0) : Math.min(1, since / 0.35),
      hurt: this.hurtFlash > 0.55 ? 1 : 0,
      color: HERO_FORMS[this.heroForm].color,
      blink,
      scale: (this.jugT > 0 ? JUGGERNAUT.scale : 1) * 1.05,
      form: this.heroForm,
      aura: this.buffs.bloodrage ? "#ff4a3a" : this.jugT > 0 ? "#ffb050" : HERO_FORMS[this.heroForm].color,
    };
    if (PAINTED) {
      // the animated hero model, sized like the painted art, with code-driven weapon moves:
      // blades and thrown knives slash, casters thrust the hand forward, bows hold their aim
      const mode = ranged ? "aim" : wid === "shortsword" || wid === "axes" || wid === "knives" ? "slash" : "cast";
      const dur = mode === "slash" ? Math.min(0.42, Math.max(0.26, this.lastCd * 0.9)) : 0.3;
      const swing =
        mode === "aim"
          ? this.firing || this.attackT > 0
            ? Math.min(1, since / Math.max(0.05, this.lastCd))
            : -1
          : this.attackT > 0 && since < dur
            ? since / dur
            : -1;
      r.hero({ ...heroCmd, scale: heroCmd.scale * 1.3 * (1 + this.heroForm * 0.05), swing, swingMode: mode });
    } else r.hero(heroCmd);
    // celebrate level ups and new forms in 3D
    const seen = this.auraSeen;
    if (seen.lvl >= 0) {
      if (this.heroForm > seen.form) r.aura.evolve(this.hx, this.hy, HERO_FORMS[this.heroForm].color, 70);
      else if (this.formIndex > seen.wform) r.aura.evolve(this.hx, this.hy, weaponById(this.opts.weaponId).color, 70);
      else if (this.weaponLvl > seen.lvl) r.aura.levelUp(this.hx, this.hy);
    }
    seen.lvl = this.weaponLvl;
    seen.form = this.heroForm;
    seen.wform = this.formIndex;
    void bob;
    void ap;
    if (this.buffs.shield) {
      r.sprite({ img: null, x: this.hx, y: this.hy, h: hsize * 0.4, w: hsize * 1.3, hgt: hsize * 1.3, tint: BUFFS.shield.color, opacity: 0.35 });
    }

    r.end(rect);

    // ---- screen overlay: bars, names, numbers, washes
    const proj = (x: number, y: number, hh: number) => r.project(x, y, hh);
    ctx.textAlign = "center";
    for (const { x, y, top, e } of bars) {
      const p = proj(x, y, top);
      if (!p.visible) continue;
      if (e.def.boss || e.def.large) {
        ctx.font = "700 11px ui-sans-serif, system-ui";
        ctx.fillStyle = e.def.color;
        ctx.fillText(e.def.name, p.x, p.y - 10);
      }
      if (e.hp < e.maxHp) {
        const bw = e.radius * 2.2;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(p.x - bw / 2, p.y - 4, bw, 4);
        ctx.fillStyle = "#ff6b6b";
        ctx.fillRect(p.x - bw / 2, p.y - 4, (bw * e.hp) / e.maxHp, 4);
      }
    }
    for (const pr of this.props) {
      if (pr.broken || pr.loot !== "huge" || pr.hp >= pr.maxHp || !inView(pr.x, pr.y, 0)) continue;
      const p = proj(pr.x, pr.y, pr.radius * 3.2);
      const bw = pr.radius * 1.8;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(p.x - bw / 2, p.y, bw, 5);
      ctx.fillStyle = "#ffd479";
      ctx.fillRect(p.x - bw / 2, p.y, bw * Math.max(0, pr.hp / pr.maxHp), 5);
    }
    if (this.buffs.timewarp) {
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = BUFFS.timewarp.color;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    this.drawScreenFx(ctx, w, h, (x, y) => proj(x, y, 24));
    // vignette pulls the eye to the hero and hides the far fog line
    const vg = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.35, w / 2, h * 0.52, Math.max(w, h) * 0.75);
    vg.addColorStop(0, "rgba(6,4,12,0)");
    vg.addColorStop(1, "rgba(6,4,12,0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  /** painted build: a framed radar in the top-right corner, like the trailer's minimap */
  private drawMinimap(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const S = w < 600 ? 78 : 104;
    const x0 = w - S - 12;
    const y0 = w < 600 ? 104 : 96;
    const R = 900; // world px from the hero to the edge of the map
    const k = S / 2 / R;
    const cx = x0 + S / 2;
    const cy = y0 + S / 2;
    ctx.save();
    ctx.fillStyle = "rgba(14,10,28,0.78)";
    ctx.fillRect(x0, y0, S, S);
    ctx.beginPath();
    ctx.rect(x0, y0, S, S);
    ctx.clip();
    // arena walls
    if (Number.isFinite(this.world)) {
      ctx.strokeStyle = "rgba(160,150,200,0.6)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - this.hx * k, cy - this.hy * k, this.world * k, this.world * k);
    }
    for (const p of this.pickups) {
      if (p.dead || p.kind === "xp" || p.kind === "coin") continue;
      ctx.fillStyle = p.kind === "sigil" ? "#ffd34a" : "#7dffb0";
      ctx.fillRect(cx + (p.x - this.hx) * k - 2, cy + (p.y - this.hy) * k - 2, 4, 4);
    }
    for (const e of this.enemies) {
      const big = e.def.boss || e.def.large;
      ctx.fillStyle = big ? "#ff3a5a" : "#ff8a7a";
      const r = big ? 3.5 : 1.6;
      ctx.beginPath();
      ctx.arc(cx + (e.x - this.hx) * k, cy + (e.y - this.hy) * k, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#58d8ff";
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // gold frame with corner studs
    ctx.strokeStyle = "#d8a64a";
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, S, S);
    ctx.fillStyle = "#ffcf6a";
    for (const [a, b] of [[x0, y0], [x0 + S, y0], [x0, y0 + S], [x0 + S, y0 + S]]) {
      ctx.save();
      ctx.translate(a, b);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
  }

  /** floating numbers and full-screen colour washes */
  private drawScreenFx(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    toScreen: (x: number, y: number) => { x: number; y: number },
  ) {
    // floaters
    ctx.textAlign = "center";
    if (PAINTED) {
      // chunky outlined combat text that pops in, like the trailer (hidden under choice and end screens)
      ctx.lineJoin = "round";
      for (const f of this.choice || this.over ? [] : this.floaters) {
        const fp = toScreen(f.x, f.y);
        // short combat words go big; long messages stay readable but smaller
        const base = (f.size ?? 13) * (f.text.length > 16 ? 1.05 : 1.35);
        const pop = 1 + Math.max(0, f.life - 0.92) * 3.2;
        const sz = base * pop;
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
        ctx.font = `italic 900 ${sz}px ${NUM_FONT}`;
        const g = ctx.createLinearGradient(0, fp.y - sz * 0.8, 0, fp.y + sz * 0.1);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, f.color);
        g.addColorStop(1, f.color);
        ctx.strokeStyle = "rgba(24,10,6,0.92)";
        ctx.lineWidth = Math.max(3, sz * 0.2);
        ctx.strokeText(f.text, fp.x, fp.y);
        ctx.fillStyle = g;
        ctx.fillText(f.text, fp.x, fp.y);
      }
      ctx.globalAlpha = 1;
    }
    for (const f of PAINTED ? [] : this.floaters) {
      const fp = toScreen(f.x, f.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.font = `${f.size && f.size > 15 ? 800 : 600} ${f.size ?? 13}px ui-sans-serif, system-ui`;
      ctx.fillStyle = f.color;
      if (f.size && f.size > 15) {
        ctx.strokeStyle = "rgba(12,8,24,0.85)";
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, fp.x, fp.y);
      }
      ctx.fillText(f.text, fp.x, fp.y);
    }
    ctx.globalAlpha = 1;

    // wave event colour wash so the active mode reads at a glance
    if (this.event?.tint) {
      ctx.fillStyle = this.event.tint;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${this.hurtFlash * 0.28})`;
      ctx.fillRect(0, 0, w, h);
    }
    // level-up / evolution flash
    if (this.levelFlash > 0) {
      ctx.fillStyle = `rgba(255,224,102,${Math.min(0.35, this.levelFlash * 0.25)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (PAINTED) {
      this.hype.draw(ctx, w, h, !!this.choice || this.over);
      if (this.r3d && !this.choice) this.drawMinimap(ctx, w, h);
    }
  }
}

export function chestTierFor(result: RunResult) {
  if (result.mode === "campaign") {
    const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, result.levelIndex - 1))];
    let points = 0;
    if (result.time <= lvl.parTime) points += 2;
    else if (result.time <= lvl.parTime * 1.5) points += 1;
    if (result.score >= lvl.index * 900) points += 1;
    if (result.damageTaken <= 30) points += 1;
    if (result.secretsFound >= result.secretsTotal && result.secretsTotal > 0) points += 1;
    if (points >= 5) return "platinum" as const;
    if (points >= 3) return "gold" as const;
    if (points >= 1) return "silver" as const;
    return "wood" as const;
  }
  if (result.time >= 480 || result.score >= 40000) return "platinum" as const;
  if (result.time >= 300 || result.score >= 20000) return "gold" as const;
  if (result.time >= 150 || result.score >= 8000) return "silver" as const;
  return "wood" as const;
}

export function starsFor(result: RunResult) {
  if (!result.win) return 0;
  const lvl = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, result.levelIndex - 1))];
  let s = 1;
  if (result.time <= lvl.parTime * 1.4) s += 1;
  if (result.damageTaken <= 45) s += 1;
  return Math.min(3, s);
}
