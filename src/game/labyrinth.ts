// Shadow Labyrinth — a self-contained arcade maze mini-game.
// Smooth grid movement, soul fragments, four seeking shadows, edge portals that
// drop you into a campaign-style arena, and a portal boss from the main roster.

import { ENEMIES } from "./config";
import { ABILITIES, type AbilityDef } from "./abilities";
import { getSprite } from "./sprites";
import { playSfx } from "./sfx";
import { showDeathAd } from "../lib/ads";

export const GW = 15; // odd — compact maze so a lap doesn't drag
export const GH = 19; // odd
/** seconds you must stand inside a gateway before it pulls you through */
const PORTAL_HOLD = 2;

export type ShadowKind = "hunter" | "seer" | "drifter" | "warden";
export type Phase = "collect" | "portal" | "boss" | "cleared";
export type Mode = "maze" | "arena";

export interface LabHud {
  hp: number;
  maxHp: number;
  fragments: number;
  fragmentsTotal: number;
  gold: number;
  xp: number;
  level: number;
  orbs: number;
  round: number;
  phase: Phase;
  mode: Mode;
  wave: number;
  waveTotal: number;
  freezeCd: number;
  ghostCd: number;
  ghostActive: boolean;
  ultCharges: number;
  ultName: string;
  ultIcon: string;
  ultColor: string;
  frozen: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  roomsCleared: number;
  banner: string | null;
  perks: string[];
  /** collection streak multiplier (1..5) and how much time is left on it */
  streak: number;
  streakT: number;
  /** power-orb hunt seconds remaining + kill combo during it */
  hunt: number;
  huntCombo: number;
  /** dots collected as a fraction; the exit unlocks at 70% */
  dotPct: number;
  exitOpen: boolean;
  /** what each portal is offering this round */
  portals: { side: Side; label: string; icon: string; cleared: boolean }[];
  /** current side-room objective line */
  objective: string | null;
  objectiveT: number;
  /** upgrade picks awaiting a choice */
  offers: UpgradeOffer[] | null;
  upgrades: string[];
  /** dash cooldown (s) */
  dashCd: number;
  /** active power-ups with seconds left */
  powers: { id: PowerId; icon: string; name: string; t: number }[];
  shield: boolean;
  kills: number;
  roundTime: number;
  /** gems still needed before the exit opens (0 once open) */
  gemsToExit: number;
  /** end-of-round scorecard, shown for a few seconds */
  clear: { round: number; stars: number; bonus: number; time: number } | null;
  /** big round-intro card */
  intro: { round: number; theme: string } | null;
  lowHp: boolean;
}

export type PowerId = "magnet" | "boots" | "shield" | "golden" | "bomb" | "heart" | "clock";
const POWERS: Record<PowerId, { icon: string; name: string; color: string; dur: number; desc: string }> = {
  magnet: { icon: "🧲", name: "Magnet", color: "#ff7c9c", dur: 9, desc: "Gems fly to you" },
  boots: { icon: "👟", name: "Swift Boots", color: "#7dffb0", dur: 9, desc: "Run faster" },
  shield: { icon: "🛡️", name: "Shield", color: "#9fe8ff", dur: 0, desc: "Blocks the next hit" },
  golden: { icon: "✨", name: "Gold Rush", color: "#ffd34a", dur: 10, desc: "Gems pay ×3" },
  bomb: { icon: "💣", name: "Bomb", color: "#ff9a4a", dur: 0, desc: "Blasts nearby shadows" },
  heart: { icon: "❤️", name: "Heart", color: "#ff5c7a", dur: 0, desc: "+30 HP" },
  clock: { icon: "⏰", name: "Stop Clock", color: "#c9a0ff", dur: 0, desc: "Freezes shadows" },
};

interface PowerUp {
  x: number;
  y: number;
  id: PowerId;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export interface UpgradeOffer {
  id: "ricochet" | "icetrap" | "ghostcopy";
  name: string;
  icon: string;
  desc: string;
}

const UPGRADES: UpgradeOffer[] = [
  {
    id: "ricochet",
    name: "Ricochet Arrows",
    icon: "🏹",
    desc: "Your arrows bounce off walls twice, raking corridors.",
  },
  {
    id: "icetrap",
    name: "Rime Traps",
    icon: "❄️",
    desc: "Time Freeze leaves frost patches that chill and burn foes.",
  },
  {
    id: "ghostcopy",
    name: "Ghost Twin",
    icon: "👻",
    desc: "A spectral twin trails you and copies every attack.",
  },
];

/** What a portal is offering — previewed before you commit to it. */
type RoomReward = "treasure" | "companion" | "elite";
const ROOM_REWARD: Record<RoomReward, { label: string; icon: string }> = {
  treasure: { label: "Treasure room", icon: "💰" },
  companion: { label: "Rescue a companion", icon: "🐦" },
  elite: { label: "Elite fight: rare upgrade", icon: "⚔️" },
};

export interface LabResult {
  gold: number;
  xp: number;
  rounds: number;
  chests: number;
  kills: number;
  gems: number;
  bestStreak: number;
  bestCombo: number;
  time: number;
  powerups: number;
  stars: number;
}

interface Mover {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  hp: number;
  maxHp: number;
  kind: ShadowKind;
  art: string;
  color: string;
  dead: number; // respawn timer
  home: { x: number; y: number };
  repath: number;
  /** seconds spent barely moving — triggers an unstick manoeuvre */
  stuck?: number;
  /** forced escape heading, active while > 0 */
  esc?: number;
  /** white hit flash 1 -> 0 */
  flash?: number;
  escX?: number;
  escY?: number;
}

interface Boss {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  name: string;
  art: string;
  color: string;
  summon: number;
}

interface Minion {
  x: number;
  y: number;
  speed: number;
  hp: number;
}

interface Frag {
  x: number;
  y: number;
  taken: boolean;
  big: boolean; // experience orb
  /** rare golden gem worth five */
  gold?: boolean;
}

interface Portal {
  side: "top" | "bottom" | "left" | "right";
  x: number;
  y: number;
  cleared: boolean;
  reward: RoomReward;
}

/** A breakable crate inside a side room. */
interface Crate {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  flash: number;
  cover: boolean;
}

/** Runs away with a chest strapped to its back. */
interface Thief {
  x: number;
  y: number;
  life: number;
}

interface Float {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Elite-ish roster the bosses are drawn from. */
const BOSS_POOL = [
  "stalker",
  "voidling",
  "warlock",
  "frostshade",
  "bulwark",
  "revenant",
  "ghoul",
  "hexer",
];
const MOB_POOL = ["mite", "harrier", "spitter", "stalker", "voidling", "bomber"];

type Side = "top" | "bottom" | "left" | "right";

/** Each side room is its own encounter: unique minions and its own warden. */
const ROOM_DEFS: Record<
  Side,
  { name: string; mobs: string[]; boss: string; floor: string; wall: string }
> = {
  top: {
    name: "Frozen Gallery",
    mobs: ["frostshade", "mite", "harrier"],
    boss: "frostshade",
    floor: "#132033",
    wall: "#22344f",
  },
  bottom: {
    name: "Ember Pit",
    mobs: ["bomber", "mortar", "spitter"],
    boss: "warlock",
    floor: "#241423",
    wall: "#432036",
  },
  left: {
    name: "Bone Warrens",
    mobs: ["stalker", "ghoul", "mite"],
    boss: "revenant",
    floor: "#1a1a24",
    wall: "#33334a",
  },
  right: {
    name: "Void Sanctum",
    mobs: ["voidling", "hexer", "warlock"],
    boss: "stalker",
    floor: "#170f2b",
    wall: "#2f2050",
  },
};

/** Maze aesthetics rotate every time the labyrinth regenerates. */
const THEMES = [
  {
    name: "Violet Hollow",
    bg: "#0b0714",
    wall: "#241a3d",
    edge: "rgba(160,120,255,0.35)",
    frag: "#9fd8ff",
  },
  {
    name: "Emerald Crypt",
    bg: "#06120d",
    wall: "#153a2c",
    edge: "rgba(110,255,190,0.32)",
    frag: "#c9ffe4",
  },
  {
    name: "Ashen Foundry",
    bg: "#150a08",
    wall: "#40201a",
    edge: "rgba(255,150,90,0.32)",
    frag: "#ffd0a0",
  },
  {
    name: "Glacier Vault",
    bg: "#050f1a",
    wall: "#15304f",
    edge: "rgba(140,210,255,0.35)",
    frag: "#dff2ff",
  },
  {
    name: "Bloodstone Maze",
    bg: "#140609",
    wall: "#40131f",
    edge: "rgba(255,110,140,0.32)",
    frag: "#ffc4d2",
  },
];

/** scale a #rrggbb colour's brightness (k < 1 darker, k > 1 lighter) */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) * 0.35 + v * (k - 1) * 0.6 : v * k)));
  const r = f((n >> 16) & 255),
    g = f((n >> 8) & 255),
    b = f(n & 255);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

const PERKS = [
  { id: "speed", label: "Fleet shadow — faster movement" },
  { id: "power", label: "Sharpened strike — more damage" },
  { id: "cool", label: "Focused will — shorter cooldowns" },
  { id: "reach", label: "Soul pull — wider collection radius" },
];

export type LabWeapon = "sword" | "bow";

export interface LabOptions {
  onEnd: (r: LabResult) => void;
  weapon?: LabWeapon;
}

interface Arrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** wall bounces spent (Ricochet upgrade) */
  bounce?: number;
  /** fired by the ghost twin */
  ghost?: boolean;
}

export class Labyrinth {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private running = false;
  private paused = false;
  private last = 0;
  private acc = 0;
  private over = false;

  private walls: boolean[] = [];
  private tile = 16;
  private ox = 0;
  private oy = 0;

  // hero
  private hx = 0;
  private hy = 0;
  private hdx = 1; // current travel
  private hdy = 0;
  private fx = 1; // facing (kept when stopped)
  private fy = 0;
  private wantX = 0;
  private wantY = 0;
  private rawX = 0;
  private rawY = 0;
  private hp = 96;
  private maxHp = 96;
  private iframes = 0;
  private swing = 0;
  private arrows: Arrow[] = [];
  private weapon: LabWeapon = "sword";
  private attacking = false;
  private atkCd = 0;

  private ghost = 0;
  private ghostCd = 0;
  private freeze = 0;
  private freezeCd = 0;
  /** One-use special power; a fresh one is granted each time a portal room falls. */
  private ultCharges = 1;
  private special: AbilityDef = ABILITIES[Math.floor(Math.random() * ABILITIES.length)];
  private nova = 0;
  private novaColor = "#ff7cf0";

  private frags: Frag[] = [];
  private shadows: Mover[] = [];
  private portals: Portal[] = [];
  private boss: Boss | null = null;
  private minions: Minion[] = [];
  private floats: Float[] = [];

  // flow field for enemy seeking
  private flow: Int32Array = new Int32Array(GW * GH).fill(-1);
  private flowT = 0;

  // arena
  private mode: Mode = "maze";
  private arenaSide: Side = "top";
  private roomDef = ROOM_DEFS.left;
  private exitGate: { x: number; y: number } | null = null;
  private exitArmed = 0;
  private arenaFoes: Mover[] = [];
  private pillars: [number, number][] = [];
  private wave = 0;
  private waveTotal = 2;
  private waveGap = 0;
  private theme = THEMES[0];

  private gold = 0;
  private xp = 0;
  private level = 1;
  private orbs = 0;
  private round = 1;
  private chests = 0;
  private phase: Phase = "collect";
  private mist = 0;
  private portalT = 0;
  private roomNag = false;
  /** portal being channelled + how long you've stood in it (0..PORTAL_HOLD) */
  private channel: { side: Side; t: number } | null = null;
  /** screen warp effect: 1 -> 0, direction tags the flavour */
  private warp = 0;
  private warpDir: "in" | "out" = "in";
  private warpColor = "#ff6bf0";
  private banner: string | null = null;
  private bannerT = 0;
  private perks: string[] = [];

  // --- arcade layer ---
  /** power-orb hunt: touch kills, enemies flee */
  private hunt = 0;
  private huntCombo = 0;
  /** dot streak: keep collecting within 3s to build the gold multiplier */
  private streak = 1;
  private streakT = 0;
  /** exit gate charged by collected dots (opens at 70%) */
  private mazeExit: { x: number; y: number } | null = null;
  private exitOpen = false;
  private thief: Thief | null = null;
  private thiefT = rnd(24, 50);
  private crates: Crate[] = [];
  private iceTraps: { x: number; y: number; life: number; tick: number }[] = [];
  private ghostTwin: { x: number; y: number } | null = null;
  private upgrades: string[] = [];
  private offers: UpgradeOffer[] | null = null;
  private objective: { text: string; timer: number; kind: "survive" | "guardian" } | null = null;

  // --- fun layer ---
  private dashT = 0;
  private dashCd = 0;
  private dashX = 0;
  private dashY = 0;
  private powerUps: PowerUp[] = [];
  private powerT = 8;
  private active: Partial<Record<PowerId, number>> = {};
  private shield = false;
  private chestsOnMap: { x: number; y: number; open: number }[] = [];
  private spikes: { x: number; y: number; ph: number }[] = [];
  private teleports: { x: number; y: number }[] = [];
  private tpCd = 0;
  private cracked = new Set<number>();
  private relic: { x: number; y: number } | null = null;
  private relicSpawned = false;
  private particles: Particle[] = [];
  private trail: { x: number; y: number; life: number }[] = [];
  private shake = 0;
  private hitStop = 0;
  private dmgFlash = 0;
  private roundT = 0;
  private roundHurt = 0;
  private kills = 0;
  private gemsTotal = 0;
  private bestStreak = 1;
  private bestCombo = 0;
  private playTime = 0;
  private powerCount = 0;
  private starsTotal = 0;
  private milestones = new Set<number>();
  private gemChain = 0;
  private gemChainT = 0;
  private huntWarned = false;
  private clear: { round: number; stars: number; bonus: number; time: number } | null = null;
  private clearT = 0;
  private introT = 2.4;

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: LabOptions,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.weapon = opts.weapon ?? "sword";
    this.build();
  }

  // ---------- maze ----------

  private idx(x: number, y: number) {
    return y * GW + x;
  }

  private open(x: number, y: number) {
    if (x < 1 || y < 1 || x > GW - 2 || y > GH - 2) return;
    this.walls[this.idx(x, y)] = false;
  }

  private wall(x: number, y: number) {
    if (x < 0 || y < 0 || x >= GW || y >= GH) return true;
    if (this.mode === "arena") {
      // side rooms are deliberately tight so fights stay close and active
      const padX = 2;
      const padY = 4;
      if (x < padX || y < padY || x > GW - 1 - padX || y > GH - 1 - padY) return true;
      if (this.crates.some((c) => Math.round(c.x) === x && Math.round(c.y) === y && c.cover))
        return true;
      return this.pillars.some(([px, py]) => px === x && py === y);
    }
    return this.walls[this.idx(x, y)];
  }

  private build() {
    this.walls = new Array(GW * GH).fill(true);
    // recursive backtracker over odd cells
    const stack: [number, number][] = [[1, 1]];
    this.walls[this.idx(1, 1)] = false;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const dirs: [number, number][] = (
        [
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ] as [number, number][]
      ).sort(() => Math.random() - 0.5);
      let moved = false;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx <= 0 || ny <= 0 || nx >= GW - 1 || ny >= GH - 1) continue;
        if (!this.walls[this.idx(nx, ny)]) continue;
        this.walls[this.idx(cx + dx / 2, cy + dy / 2)] = false;
        this.walls[this.idx(nx, ny)] = false;
        stack.push([nx, ny]);
        moved = true;
        break;
      }
      if (!moved) stack.pop();
    }

    // braid: remove almost every dead end so the maze loops like an arcade board
    for (let y = 1; y < GH - 1; y += 2) {
      for (let x = 1; x < GW - 1; x += 2) {
        if (this.walls[this.idx(x, y)]) continue;
        const dirs: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        const openN = dirs.filter(([dx, dy]) => !this.wall(x + dx, y + dy));
        if (openN.length > 1) continue;
        const blocked = dirs.filter(
          ([dx, dy]) =>
            this.wall(x + dx, y + dy) &&
            x + dx * 2 > 0 &&
            y + dy * 2 > 0 &&
            x + dx * 2 < GW - 1 &&
            y + dy * 2 < GH - 1,
        );
        if (blocked.length) {
          const [dx, dy] = pick(blocked);
          this.open(x + dx, y + dy);
        }
      }
    }

    // extra loop openings for wide, navigable routes
    for (let i = 0; i < GW * GH * 0.14; i++) {
      const x = 1 + Math.floor(Math.random() * (GW - 2));
      const y = 1 + Math.floor(Math.random() * (GH - 2));
      if (x % 2 === 1 || y % 2 === 1) this.open(x, y);
    }

    // open ring corridors (top/bottom/left/right lanes) so you can always circle away
    const midX = Math.floor(GW / 2);
    const midY = Math.floor(GH / 2);
    for (let x = 1; x <= GW - 2; x++) {
      this.open(x, 1);
      this.open(x, GH - 2);
      this.open(x, midY);
    }
    for (let y = 1; y <= GH - 2; y++) {
      this.open(1, y);
      this.open(GW - 2, y);
      this.open(midX, y);
    }

    // four edge portals — tucked into alcoves OUTSIDE the ring lanes so you can
    // run right past them; you have to deliberately step into the doorway.
    const rewards: RoomReward[] = (["treasure", "companion", "elite"] as RoomReward[]).sort(
      () => Math.random() - 0.5,
    );
    this.portals = [
      { side: "left", x: 0, y: midY, cleared: false, reward: rewards[0] },
      { side: "right", x: GW - 1, y: midY, cleared: false, reward: rewards[1] },
    ];
    this.mazeExit = null;
    this.exitOpen = false;
    this.thief = null;
    this.thiefT = rnd(24, 50);
    for (const p of this.portals) this.walls[this.idx(p.x, p.y)] = false;

    this.theme = THEMES[(this.round - 1) % THEMES.length];
    this.spawnFragments();
    this.spawnShadows();
    this.open(midX, midY);
    this.spawnFeatures(midX, midY);
    this.hx = midX;
    this.hy = midY;
    this.hdx = 0;
    this.hdy = 0;
  }

  /** open floor tiles away from the start, portals and corners */
  private floorTiles(minFromHero = 3) {
    const out: [number, number][] = [];
    const midX = Math.floor(GW / 2);
    const midY = Math.floor(GH / 2);
    for (let y = 1; y < GH - 1; y++)
      for (let x = 1; x < GW - 1; x++) {
        if (this.walls[this.idx(x, y)]) continue;
        if (Math.abs(x - midX) + Math.abs(y - midY) < minFromHero) continue;
        if (this.portals.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1)) continue;
        out.push([x, y]);
      }
    return out.sort(() => Math.random() - 0.5);
  }

  /** chests, spike traps, a teleporter pair and cracked shortcut walls */
  private spawnFeatures(midX: number, midY: number) {
    void midX;
    void midY;
    this.powerUps = [];
    this.powerT = 7;
    this.relic = null;
    this.relicSpawned = false;
    this.milestones.clear();
    this.roundT = 0;
    this.roundHurt = 0;
    this.introT = 2.4;
    const spots = this.floorTiles(4);
    const used = new Set<string>();
    const take = () => {
      const sp = spots.find(([x, y]) => !used.has(`${x},${y}`) && !this.spikes.some((k) => k.x === x && k.y === y));
      if (!sp) return null;
      used.add(`${sp[0]},${sp[1]}`);
      return { x: sp[0], y: sp[1] };
    };
    this.chestsOnMap = [];
    this.spikes = [];
    this.teleports = [];
    for (let i = 0; i < 2; i++) {
      const c = take();
      if (c) this.chestsOnMap.push({ ...c, open: 0 });
    }
    const nSpikes = Math.min(6, 2 + this.round);
    for (let i = 0; i < nSpikes; i++) {
      const c = take();
      if (c) this.spikes.push({ ...c, ph: Math.random() * 3 });
    }
    // a teleporter pair, far apart
    const a = take();
    if (a) {
      const b = spots.find(([x, y]) => !used.has(`${x},${y}`) && Math.hypot(x - a.x, y - a.y) > 8);
      if (b) {
        used.add(`${b[0]},${b[1]}`);
        this.teleports = [a, { x: b[0], y: b[1] }];
      }
    }
    // cracked walls: a wall tile between two corridors that can be smashed open
    this.cracked = new Set();
    const cand: number[] = [];
    for (let y = 2; y < GH - 2; y++)
      for (let x = 2; x < GW - 2; x++) {
        if (!this.walls[this.idx(x, y)]) continue;
        const h = !this.walls[this.idx(x - 1, y)] && !this.walls[this.idx(x + 1, y)];
        const v = !this.walls[this.idx(x, y - 1)] && !this.walls[this.idx(x, y + 1)];
        if (h !== v) cand.push(this.idx(x, y));
      }
    cand.sort(() => Math.random() - 0.5);
    for (const i of cand.slice(0, 5)) this.cracked.add(i);
    // golden gems: a handful of rare nuggets worth five
    const plain = this.frags.filter((f) => !f.big).sort(() => Math.random() - 0.5);
    for (const f of plain.slice(0, 6)) f.gold = true;
  }

  /** smash a cracked wall at tile (x,y); returns true if one broke */
  private breakWall(x: number, y: number) {
    const i = this.idx(x, y);
    if (!this.cracked.has(i)) return false;
    this.cracked.delete(i);
    this.walls[i] = false;
    this.frags.push({ x, y, taken: false, big: false, gold: true });
    this.burst(x, y, "#c8b8a0", 18, 4);
    this.shake = Math.max(this.shake, 0.35);
    this.pop(x, y, "shortcut!", "#ffe7a0");
    this.gain(10 + this.round * 3, 3);
    playSfx("explode");
    return true;
  }

  /** spray of particles in grid units */
  private burst(x: number, y: number, color: string, n = 10, speed = 3, size = 0.09) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const life = 0.35 + Math.random() * 0.35;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  /** dash: a quick burst in the travel direction with brief invulnerability */
  dash() {
    if (this.dashCd > 0 || this.over || this.paused) return;
    let dx = this.rawX || this.fx;
    let dy = this.rawY || this.fy;
    const m = Math.hypot(dx, dy) || 1;
    dx /= m;
    dy /= m;
    this.dashX = dx;
    this.dashY = dy;
    this.dashT = 0.18;
    this.dashCd = Math.max(1.2, 2.6 - this.perkCount("cool") * 0.2);
    this.iframes = Math.max(this.iframes, 0.3);
    this.burst(this.hx, this.hy, "#e8dcff", 8, 2);
    playSfx("swing");
  }

  private grantPower(id: PowerId, x: number, y: number) {
    const def = POWERS[id];
    this.powerCount += 1;
    this.burst(x, y, def.color, 16, 3.5);
    this.pop(x, y, `${def.icon} ${def.name}`, def.color);
    this.say(`${def.icon} ${def.name} — ${def.desc}`);
    playSfx("pickup");
    if (id === "shield") this.shield = true;
    else if (id === "heart") this.hp = Math.min(this.maxHp, this.hp + 30);
    else if (id === "clock") this.freeze = Math.max(this.freeze, 4);
    else if (id === "bomb") {
      this.shake = Math.max(this.shake, 0.6);
      this.nova = 0.7;
      this.novaColor = def.color;
      playSfx("explode");
      for (const s of this.shadows) {
        if (s.dead > 0 || Math.hypot(s.x - this.hx, s.y - this.hy) > 4.5) continue;
        this.killShadow(s, "#ff9a4a");
      }
      // the blast also cracks open nearby weak walls
      for (const i of [...this.cracked]) {
        const cx = i % GW;
        const cy = (i - cx) / GW;
        if (Math.hypot(cx - this.hx, cy - this.hy) < 4.5) this.breakWall(cx, cy);
      }
    } else this.active[id] = def.dur;
  }

  /** a maze shadow defeated outside of the hunt (bomb) */
  private killShadow(s: Mover, color: string) {
    s.dead = 7;
    s.hp = s.maxHp;
    this.kills += 1;
    this.burst(s.x, s.y, color, 14, 4);
    this.gain(6 + this.round * 2, 4);
    this.pop(s.x, s.y, `+${6 + this.round * 2}g`, "#ffd479");
  }

  private powerOn(id: PowerId) {
    return (this.active[id] ?? 0) > 0;
  }

  /** power-ups, chests, spikes, teleporters, relic, milestones */
  private updateFeatures(dt: number) {
    this.roundT += dt;
    for (const k of Object.keys(this.active) as PowerId[]) {
      const v = (this.active[k] ?? 0) - dt;
      if (v <= 0) delete this.active[k];
      else this.active[k] = v;
    }
    if (this.phase !== "collect") return;

    // power-ups appear every so often
    this.powerT -= dt;
    if (this.powerT <= 0 && this.powerUps.length < 2) {
      this.powerT = rnd(11, 16);
      const ids: PowerId[] = ["magnet", "boots", "shield", "golden", "bomb", "heart", "clock"];
      const weights = ids.map((id) => (id === "heart" ? (this.hp < this.maxHp * 0.6 ? 3 : 0.5) : 1));
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      let id = ids[0];
      for (let i = 0; i < ids.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          id = ids[i];
          break;
        }
      }
      const sp = this.floorTiles(3).find(([x, y]) => Math.hypot(x - this.hx, y - this.hy) > 4);
      if (sp) {
        this.powerUps.push({ x: sp[0], y: sp[1], id, life: 14 });
        this.pop(sp[0], sp[1], `${POWERS[id].icon}!`, POWERS[id].color);
      }
    }
    for (const pu of this.powerUps) {
      pu.life -= dt;
      if (Math.hypot(pu.x - this.hx, pu.y - this.hy) < 0.75) {
        pu.life = -1;
        this.grantPower(pu.id, pu.x, pu.y);
      }
    }
    this.powerUps = this.powerUps.filter((p) => p.life > 0);

    // treasure chests
    for (const c of this.chestsOnMap) {
      if (c.open > 0) {
        c.open += dt;
        continue;
      }
      if (Math.hypot(c.x - this.hx, c.y - this.hy) < 0.75) {
        c.open = 0.001;
        const g = 30 + this.round * 15;
        this.gain(g, 10);
        this.pop(c.x, c.y, `+${g}g`, "#ffd479");
        this.burst(c.x, c.y, "#ffd34a", 22, 4);
        playSfx("coin");
        const ids: PowerId[] = ["magnet", "boots", "shield", "golden", "bomb"];
        this.grantPower(pick(ids), c.x, c.y);
      }
    }
    this.chestsOnMap = this.chestsOnMap.filter((c) => c.open < 1.2);

    // spike traps: up for 0.9s of every 2.6s cycle
    for (const k of this.spikes) {
      k.ph = (k.ph + dt) % 2.6;
      if (k.ph > 1.7 && Math.hypot(k.x - this.hx, k.y - this.hy) < 0.5 && this.dashT <= 0) this.hurt(6 + this.round);
    }

    // teleporters
    this.tpCd = Math.max(0, this.tpCd - dt);
    if (this.teleports.length === 2 && this.tpCd === 0) {
      for (let i = 0; i < 2; i++) {
        const a = this.teleports[i];
        if (Math.hypot(a.x - this.hx, a.y - this.hy) < 0.45) {
          const b = this.teleports[1 - i];
          this.burst(this.hx, this.hy, "#9fe8ff", 14, 3);
          this.hx = b.x;
          this.hy = b.y;
          this.tpCd = 1.4;
          this.warp = 0.5;
          this.warpColor = "#9fe8ff";
          this.burst(b.x, b.y, "#9fe8ff", 14, 3);
          playSfx("zap");
          break;
        }
      }
    }

    // milestones + the relic at half way
    const total = this.frags.length || 1;
    const pct = this.frags.filter((f) => f.taken).length / total;
    for (const m of [25, 50, 90]) {
      if (pct * 100 >= m && !this.milestones.has(m)) {
        this.milestones.add(m);
        this.pop(this.hx, this.hy - 0.6, `${m}% gems!`, "#9fe8ff");
        this.gain(m / 5, 5);
      }
    }
    if (!this.relicSpawned && pct >= 0.5) {
      this.relicSpawned = true;
      const sp = this.floorTiles(2).sort(
        (a, b) => Math.hypot(b[0] - this.hx, b[1] - this.hy) - Math.hypot(a[0] - this.hx, a[1] - this.hy),
      )[0];
      if (sp) {
        this.relic = { x: sp[0], y: sp[1] };
        this.say("🏺 An ancient relic appeared — grab it!");
      }
    }
    if (this.relic && Math.hypot(this.relic.x - this.hx, this.relic.y - this.hy) < 0.7) {
      const g = 80 + this.round * 30;
      this.gain(g, 40);
      this.chests += 1;
      this.burst(this.relic.x, this.relic.y, "#ffe7a0", 30, 5);
      this.pop(this.relic.x, this.relic.y, `Relic! +${g}g +chest`, "#ffe7a0");
      this.active.golden = Math.max(this.active.golden ?? 0, 6);
      this.shake = Math.max(this.shake, 0.3);
      playSfx("levelup");
      this.relic = null;
    }
  }

  private spawnFragments() {
    this.frags = [];
    const floors: [number, number][] = [];
    for (let y = 1; y < GH - 1; y++)
      for (let x = 1; x < GW - 1; x++) {
        if (this.walls[this.idx(x, y)]) continue;
        if (this.portals.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1)) continue;
        floors.push([x, y]);
      }
    // Full carpet of nuggets — the maze itself is small now, so every open tile gets one.
    for (const [x, y] of floors) this.frags.push({ x, y, taken: false, big: false });
    const shuffled = this.frags.slice().sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(4, shuffled.length); i++) shuffled[i].big = true;
  }

  private makeShadow(kind: ShadowKind, x: number, y: number, art?: string): Mover {
    // each role has its own silhouette so you can read the threat instantly
    const arts: Record<ShadowKind, string> = {
      hunter: "stalker",
      seer: "harrier",
      drifter: "wisp",
      warden: "bulwark",
    };
    const color: Record<ShadowKind, string> = {
      hunter: "#ff5c7a",
      seer: "#c08bff",
      drifter: "#8fe6ff",
      warden: "#ffd479",
    };
    const hp = 26 + (this.round - 1) * 10;
    return {
      x,
      y,
      dx: 1,
      dy: 0,
      speed: (3.0 + (this.round - 1) * 0.14) * (kind === "warden" ? 0.85 : 1),
      hp,
      maxHp: hp,
      kind,
      art: art ?? arts[kind],
      color: color[kind],
      dead: 0,
      home: { x, y },
      repath: 0,
    };
  }

  private spawnShadows() {
    const midX = Math.floor(GW / 2);
    const midY = Math.floor(GH / 2);
    const spots: [number, number, ShadowKind][] = [
      [1, 1, "hunter"],
      [GW - 2, 1, "seer"],
      [1, GH - 2, "drifter"],
      [GW - 2, GH - 2, "warden"],
    ];
    this.shadows = spots.map(([x, y, k]) => {
      this.open(x, y);
      return this.makeShadow(k, x, y);
    });
    void midX;
    void midY;
  }

  // ---------- input ----------

  /** Direction request from the touch pad / keyboard (-1..1). */
  setDir(x: number, y: number) {
    const mag = Math.hypot(x, y);
    if (mag < 0.001) {
      this.wantX = 0;
      this.wantY = 0;
      this.rawX = 0;
      this.rawY = 0;
      return;
    }
    // keep analog magnitude so a half-pushed stick walks slowly, like the main game
    const amp = Math.min(1, mag);
    this.rawX = (x / mag) * amp;
    this.rawY = (y / mag) * amp;

    if (Math.abs(x) > Math.abs(y)) {
      this.wantX = Math.sign(x);
      this.wantY = 0;
    } else {
      this.wantX = 0;
      this.wantY = Math.sign(y);
    }
  }

  setAttacking(on: boolean) {
    this.attacking = on;
  }

  useFreeze() {
    if (this.freezeCd > 0 || this.over) return;
    this.freeze = 3;
    this.freezeCd = 16;
    if (this.upgrades.includes("icetrap")) {
      for (let i = 0; i < 4; i++)
        this.iceTraps.push({
          x: this.hx + rnd(-1.2, 1.2),
          y: this.hy + rnd(-1.2, 1.2),
          life: 8,
          tick: 0,
        });
    }
    this.say("Time Freeze");
    playSfx("evolve");
  }

  useGhost() {
    if (this.ghostCd > 0 || this.over) return;
    this.ghost = 2;
    this.ghostCd = 13;
    this.say("Ghost Mode");
    playSfx("evolve");
  }

  /**
   * Soul Nova — the once-per-round special. A huge blast centred on the hero
   * that scorches every shadow, minion and boss nearby and stuns the survivors.
   */
  useUlt() {
    if (this.ultCharges <= 0 || this.over) return;
    const sp = this.special;
    this.ultCharges -= 1;
    this.nova = 0.7;
    this.novaColor = sp.color;
    this.say(sp.name.toUpperCase());
    playSfx("evolve");

    const heals = sp.id === "mend" || sp.id === "lifedrain";
    const freezes =
      sp.id === "nova" || sp.id === "rimespikes" || sp.id === "timewarp" || sp.id === "thunderclap";
    const wide = sp.id === "meteor" || sp.id === "quake" || sp.id === "tempest" || sp.id === "voidrift";

    this.freeze = Math.max(this.freeze, freezes ? 3 : 1.4);
    if (heals) this.hp = Math.min(this.maxHp, this.hp + 40);

    const dmg = Math.round((180 + this.level * 40 + this.round * 60) * (heals ? 0.7 : 1));
    const reach = wide ? 9 : 6.5;
    const near = (x: number, y: number) => Math.hypot(x - this.hx, y - this.hy) <= reach;
    for (const s of this.allFoes()) {
      if (s.dead > 0 || !near(s.x, s.y) || !this.foeVulnerable()) continue;
      s.hp -= dmg;
      this.pop(s.x, s.y, `${dmg}`, sp.color);
      if (s.hp <= 0) {
        s.dead = this.mode === "arena" ? 999 : 7;
        this.gain(4 + this.round, 2);
      }
    }
    for (const mn of this.minions) if (near(mn.x, mn.y)) mn.hp -= dmg;
    this.minions = this.minions.filter((mn) => {
      if (mn.hp > 0) return true;
      this.gain(3, 4);
      return false;
    });
    if (this.boss && near(this.boss.x, this.boss.y)) {
      this.boss.hp -= dmg;
      this.pop(this.boss.x, this.boss.y, `${dmg}`, sp.color);
      if (this.boss.hp <= 0) this.defeatBoss();
    }
  }

  /** Roll a brand new one-use special power (a different one than the last). */
  private grantSpecial() {
    const pool = ABILITIES.filter((a) => a.id !== this.special.id);
    this.special = pool[Math.floor(Math.random() * pool.length)] ?? this.special;
    this.ultCharges = 1;
    this.say(`New power: ${this.special.icon} ${this.special.name}`);
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.last = performance.now();
  }

  private say(text: string) {
    this.banner = text;
    this.bannerT = 1.8;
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
      if (!this.paused && !this.over) {
        this.acc += dt;
        let guard = 0;
        while (this.acc >= 1 / 60 && guard++ < 5) {
          this.step(1 / 60);
          this.acc -= 1 / 60;
        }
        if (guard >= 5) this.acc = 0;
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

  quit() {
    if (this.over) return;
    this.finish();
  }

  private finish() {
    this.over = true;
    this.opts.onEnd({
      gold: Math.round(this.gold),
      xp: Math.round(this.xp),
      rounds: this.round - (this.phase === "cleared" ? 0 : 1),
      chests: this.chests,
      kills: this.kills,
      gems: this.gemsTotal,
      bestStreak: Math.round(this.bestStreak * 100) / 100,
      bestCombo: this.bestCombo,
      time: Math.round(this.playTime),
      powerups: this.powerCount,
      stars: this.starsTotal,
    });
  }

  // ---------- movement ----------

  private canGo(x: number, y: number, dx: number, dy: number) {
    return !this.wall(Math.round(x) + dx, Math.round(y) + dy);
  }

  /** Circle-vs-tile test used by the free 8-way hero movement. */
  private blocked(x: number, y: number, r = 0.33) {
    return (
      this.wall(Math.round(x - r), Math.round(y - r)) ||
      this.wall(Math.round(x + r), Math.round(y - r)) ||
      this.wall(Math.round(x - r), Math.round(y + r)) ||
      this.wall(Math.round(x + r), Math.round(y + r))
    );
  }

  /** Campaign-style movement: analog 8-way with wall sliding and corner nudging. */
  private moveFree(dirX: number, dirY: number, speed: number, dt: number) {
    if (!dirX && !dirY) return;
    const step = speed * dt;
    const nx = this.hx + dirX * step;
    const ny = this.hy + dirY * step;
    let movedX = false;
    let movedY = false;
    if (dirX && !this.blocked(nx, this.hy)) {
      this.hx = nx;
      movedX = true;
    }
    if (dirY && !this.blocked(this.hx, ny)) {
      this.hy = ny;
      movedY = true;
    }
    // corner assist: nudge onto the corridor centre line when squeezing past a wall
    if (dirX && !movedX) {
      const c = Math.round(this.hy);
      const slide = Math.sign(c - this.hy) * Math.min(step, Math.abs(c - this.hy));
      if (
        slide &&
        !this.blocked(this.hx, this.hy + slide) &&
        !this.blocked(this.hx + dirX * 0.4, this.hy + slide)
      )
        this.hy += slide;
    }
    if (dirY && !movedY) {
      const c = Math.round(this.hx);
      const slide = Math.sign(c - this.hx) * Math.min(step, Math.abs(c - this.hx));
      if (
        slide &&
        !this.blocked(this.hx + slide, this.hy) &&
        !this.blocked(this.hx + slide, this.hy + dirY * 0.4)
      )
        this.hx += slide;
    }
  }

  /** Smooth corridor movement: never overshoots into a wall, never jitters. */
  private advance(m: { x: number; y: number; dx: number; dy: number }, speed: number, dt: number) {
    if (!m.dx && !m.dy) return;
    let left = speed * dt;
    while (left > 1e-6) {
      const cx = Math.round(m.x);
      const cy = Math.round(m.y);
      const blocked = this.wall(cx + m.dx, cy + m.dy);
      // distance remaining until we reach the centre of the current cell
      const toCentre = m.dx ? (cx - m.x) * m.dx : (cy - m.y) * m.dy;
      if (blocked && toCentre <= 1e-6) {
        // parked against the wall face at the tile centre
        m.x = cx;
        m.y = cy;
        m.dx = 0;
        m.dy = 0;
        return;
      }
      const cap = blocked ? Math.max(0, toCentre) : left;
      const s = Math.min(left, cap, 0.5);
      if (s <= 1e-6) {
        m.x = cx;
        m.y = cy;
        m.dx = 0;
        m.dy = 0;
        return;
      }
      m.x += m.dx * s;
      m.y += m.dy * s;
      left -= s;
    }
    // keep the off-axis coordinate perfectly locked to the corridor
    if (m.dx) m.y = Math.round(m.y);
    if (m.dy) m.x = Math.round(m.x);
  }

  /** Buffered, forgiving turning — the main fix for getting stuck on walls. */
  private tryTurn(m: { x: number; y: number; dx: number; dy: number }, wx: number, wy: number) {
    if (!wx && !wy) return;
    if (wx === m.dx && wy === m.dy) return;
    if (wx === -m.dx && wy === -m.dy) {
      m.dx = wx;
      m.dy = wy;
      return;
    }
    const cx = Math.round(m.x);
    const cy = Math.round(m.y);
    const off = wx ? Math.abs(m.y - cy) : Math.abs(m.x - cx);
    if (off > 0.45) return;
    if (this.wall(cx + wx, cy + wy)) return;
    if (wx) m.y = cy;
    else m.x = cx;
    m.dx = wx;
    m.dy = wy;
  }

  // ---------- flow field (monsters seek the hero) ----------

  private buildFlow() {
    const flow = this.flow;
    flow.fill(-1);
    const hx = Math.round(this.hx);
    const hy = Math.round(this.hy);
    if (this.wall(hx, hy)) return;
    const q = new Int32Array(GW * GH);
    let head = 0;
    let tail = 0;
    q[tail++] = this.idx(hx, hy);
    flow[this.idx(hx, hy)] = 0;
    while (head < tail) {
      const cur = q[head++];
      const cx = cur % GW;
      const cy = (cur - cx) / GW;
      const d = flow[cur];
      const n: [number, number][] = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of n) {
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const i = this.idx(nx, ny);
        if (flow[i] !== -1 || this.wall(nx, ny)) continue;
        flow[i] = d + 1;
        q[tail++] = i;
      }
    }
  }

  private flowAt(x: number, y: number) {
    if (x < 0 || y < 0 || x >= GW || y >= GH) return Infinity;
    const v = this.flow[this.idx(x, y)];
    return v < 0 ? Infinity : v;
  }

  // ---------- update ----------

  private perkCount(id: string) {
    return this.perks.filter((p) => p === id).length;
  }

  private step(dt: number) {
    // juice timers run even through hit-stop
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 2.2);
    this.clearT = Math.max(0, this.clearT - dt);
    if (this.clearT === 0) this.clear = null;
    this.introT = Math.max(0, this.introT - dt);
    for (const q of this.particles) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.9;
      q.vy *= 0.9;
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const tr of this.trail) tr.life -= dt;
    this.trail = this.trail.filter((tr) => tr.life > 0);
    for (const s of this.allFoes()) if (s.flash) s.flash = Math.max(0, s.flash - dt * 5);
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }
    this.playTime += dt;
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.gemChainT = Math.max(0, this.gemChainT - dt);
    if (this.gemChainT === 0) this.gemChain = 0;
    this.bannerT = Math.max(0, this.bannerT - dt);
    if (this.bannerT === 0) this.banner = null;
    const coolMul = 1 + this.perkCount("cool") * 0.15;
    this.freezeCd = Math.max(0, this.freezeCd - dt * coolMul);
    this.ghostCd = Math.max(0, this.ghostCd - dt * coolMul);
    this.freeze = Math.max(0, this.freeze - dt);
    this.ghost = Math.max(0, this.ghost - dt);
    this.nova = Math.max(0, this.nova - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.swing = Math.max(0, this.swing - dt);
    this.atkCd = Math.max(0, this.atkCd - dt);
    const wantMist = this.mode === "arena" || this.phase !== "collect";
    this.mist = Math.max(0, Math.min(1, this.mist + (wantMist ? dt * 0.8 : -dt)));
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= dt * 0.7;
    }
    this.floats = this.floats.filter((f) => f.life > 0);

    this.flowT -= dt;
    if (this.flowT <= 0) {
      this.flowT = 0.12;
      if (this.mode === "maze") this.buildFlow();
    }

    this.warp = Math.max(0, this.warp - dt * 1.6);

    // collection streak decays if you go more than 3s without a dot
    if (this.streakT > 0) {
      this.streakT = Math.max(0, this.streakT - dt);
      if (this.streakT === 0) this.streak = 1;
    }
    if (this.hunt > 0) {
      this.hunt = Math.max(0, this.hunt - dt);
      if (this.hunt < 2 && !this.huntWarned) {
        this.huntWarned = true;
        this.pop(this.hx, this.hy - 0.8, "Hunt ending!", "#ffb0c0");
      }
      if (this.hunt === 0) {
        this.huntCombo = 0;
        this.say("The hunt fades");
      }
    }
    this.updateIceTraps(dt);
    this.updateHero(dt);
    this.updateGhostTwin(dt);
    if (this.mode === "maze") {
      this.exitArmed = Math.max(0, this.exitArmed - dt);
      this.updateShadows(dt);
      this.updateFeatures(dt);
      this.updatePickups();
      this.updatePortals(dt);
      this.updateThief(dt);
      this.updateMazeExit(dt);
      this.updateBoss(dt);
    } else {
      this.updateArena(dt);
    }

    if (this.hp <= 0) {
      // Quit from the pause menu also calls finish(), and that is not a death.
      if (!this.over) showDeathAd();
      this.finish();
    }
  }

  private updateHero(dt: number) {
    const speed =
      (this.mode === "arena" ? 5.2 : 5.0) +
      this.perkCount("speed") * 0.5 +
      (this.hunt > 0 ? 2.2 : 0) +
      (this.powerOn("boots") ? 1.8 : 0);

    if (this.dashT > 0) {
      this.dashT = Math.max(0, this.dashT - dt);
      this.moveFree(this.dashX, this.dashY, speed * 3.4, dt);
      this.trail.push({ x: this.hx, y: this.hy, life: 0.25 });
    } else if ((this.rawX || this.rawY) && (this.hunt > 0 || this.powerOn("boots")) && Math.random() < 0.5) {
      this.trail.push({ x: this.hx, y: this.hy, life: 0.18 });
    }

    // identical handling in maze and arena: analog 8-way movement like the main game
    if (this.rawX || this.rawY) {
      this.moveFree(this.rawX, this.rawY, speed, dt);
      this.fx = this.rawX;
      this.fy = this.rawY;
      this.hdx = this.rawX;
      this.hdy = this.rawY;
    } else {
      this.hdx = 0;
      this.hdy = 0;
    }

    this.updateArrows(dt);

    // attack (disabled while intangible)
    if (this.attacking && this.atkCd === 0 && this.ghost === 0) {
      // auto lock-on: snap facing to the nearest reachable target before striking
      const lock = this.lockOn(this.weapon === "bow" ? 9 : 2.6);
      if (lock) {
        const ld = Math.hypot(lock.x - this.hx, lock.y - this.hy) || 1;
        this.fx = (lock.x - this.hx) / ld;
        this.fy = (lock.y - this.hy) / ld;
      }
      if (this.weapon === "bow") {
        this.atkCd = Math.max(0.14, 0.34 - this.perkCount("cool") * 0.02);
        this.swing = 0.12;
        playSfx("shoot");
        this.twinCopy();
        const len = Math.hypot(this.fx, this.fy) || 1;
        this.arrows.push({
          x: this.hx,
          y: this.hy,
          vx: (this.fx / len) * 11,
          vy: (this.fy / len) * 11,
          life: 1.2,
        });
        return;
      }
      this.atkCd = Math.max(0.18, 0.42 - this.perkCount("cool") * 0.03);
      this.swing = 0.2;
      playSfx("swing");
      this.twinCopy();
      const dmg = 18 + this.level * 4 + this.perkCount("power") * 9;
      const reach = 1.7;
      const hit = (x: number, y: number) => {
        const dx = x - this.hx;
        const dy = y - this.hy;
        if (Math.hypot(dx, dy) > reach) return false;
        return dx * this.fx + dy * this.fy > -0.6;
      };
      for (const s of this.allFoes()) {
        if (s.dead > 0 || !this.foeVulnerable()) continue;
        if (hit(s.x, s.y)) {
          s.hp -= dmg;
          s.flash = 1;
          this.burst(s.x, s.y, "#ffe7a0", 5, 2.5, 0.06);
          this.pop(s.x, s.y, `${dmg}`, "#ffd479");
          if (s.hp <= 0) {
            s.dead = this.mode === "arena" ? 999 : 7;
            this.gain(3 + this.round, 2);
            this.kills += 1;
            this.burst(s.x, s.y, s.color, 16, 4);
            this.hitStop = 0.05;
            this.shake = Math.max(this.shake, 0.2);
            playSfx("hit");
          }
        }
      }
      if (this.mode === "arena") this.hitCrates(this.hx + this.fx, this.hy + this.fy, 1.5, dmg);
      else {
        const fl = Math.hypot(this.fx, this.fy) || 1;
        for (const k of [0.8, 1.4]) {
          const tx = Math.round(this.hx + (this.fx / fl) * k);
          const ty = Math.round(this.hy + (this.fy / fl) * k);
          if (this.breakWall(tx, ty)) break;
        }
      }
      for (const mn of this.minions) if (hit(mn.x, mn.y)) mn.hp -= dmg;
      this.minions = this.minions.filter((mn) => {
        if (mn.hp > 0) return true;
        this.gain(3, 4);
        return false;
      });
      if (this.boss && hit(this.boss.x, this.boss.y)) {
        this.boss.hp -= dmg;
        this.pop(this.boss.x, this.boss.y, `${dmg}`, "#ff8f5c");
        if (this.boss.hp <= 0) this.defeatBoss();
      }
    }
  }

  /** Nearest living target the hero can actually hit (walls block the lock-on). */
  private lockOn(range: number) {
    let best: { x: number; y: number } | null = null;
    let bd = range;
    const consider = (x: number, y: number) => {
      const d = Math.hypot(x - this.hx, y - this.hy);
      if (d >= bd) return;
      if (!this.clearShot(x, y)) return;
      bd = d;
      best = { x, y };
    };
    for (const s of this.allFoes()) if (s.dead === 0) consider(s.x, s.y);
    for (const mn of this.minions) consider(mn.x, mn.y);
    if (this.boss) consider(this.boss.x, this.boss.y);
    return best as { x: number; y: number } | null;
  }

  /** Simple ray march — no wall between the hero and the point. */
  private clearShot(x: number, y: number) {
    if (this.mode === "arena") return true;
    const dx = x - this.hx;
    const dy = y - this.hy;
    const steps = Math.ceil(Math.hypot(dx, dy) / 0.2);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.blocked(this.hx + dx * t, this.hy + dy * t, 0.12)) return false;
    }
    return true;
  }

  private arrowDamage() {
    return 12 + this.level * 3 + this.perkCount("power") * 7;
  }

  private updateArrows(dt: number) {
    if (!this.arrows.length) return;
    const dmg = this.arrowDamage();
    const kept: Arrow[] = [];
    for (const a of this.arrows) {
      a.life -= dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.life <= 0) continue;
      if (this.mode === "maze" && this.blocked(a.x, a.y, 0.1)) {
        if (this.breakWall(Math.round(a.x), Math.round(a.y))) continue;
        if (!this.upgrades.includes("ricochet") || (a.bounce ?? 0) >= 2) continue;
        // ricochet: reflect off whichever axis actually collided
        a.x -= a.vx * dt;
        a.y -= a.vy * dt;
        if (this.blocked(a.x + a.vx * dt, a.y, 0.1)) a.vx *= -1;
        else a.vy *= -1;
        a.bounce = (a.bounce ?? 0) + 1;
        a.life = Math.max(a.life, 0.5);
      }
      let hit = false;
      const near = (x: number, y: number) => Math.hypot(x - a.x, y - a.y) < 0.6;
      for (const s of this.allFoes()) {
        if (s.dead > 0 || !near(s.x, s.y) || !this.foeVulnerable()) continue;
        s.hp -= dmg;
        s.flash = 1;
        this.pop(s.x, s.y, `${dmg}`, "#9fe8ff");
        if (s.hp <= 0) {
          s.dead = this.mode === "arena" ? 999 : 7;
          this.gain(3 + this.round, 2);
          this.kills += 1;
          this.burst(s.x, s.y, s.color, 14, 4);
          this.hitStop = 0.04;
          playSfx("hit");
        }
        hit = true;
        break;
      }
      if (!hit) {
        for (const mn of this.minions) {
          if (!near(mn.x, mn.y)) continue;
          mn.hp -= dmg;
          hit = true;
          break;
        }
        this.minions = this.minions.filter((mn) => {
          if (mn.hp > 0) return true;
          this.gain(3, 4);
          return false;
        });
      }
      if (!hit && this.mode === "arena" && this.hitCrates(a.x, a.y, 0.7, dmg)) hit = true;
      if (!hit && this.boss && near(this.boss.x, this.boss.y)) {
        this.boss.hp -= dmg;
        this.pop(this.boss.x, this.boss.y, `${dmg}`, "#ff8f5c");
        if (this.boss.hp <= 0) this.defeatBoss();
        hit = true;
      }
      if (!hit) kept.push(a);
    }
    this.arrows = kept;
  }

  setWeapon(w: LabWeapon) {
    this.weapon = w;
    this.arrows = [];
  }

  private allFoes() {
    return this.mode === "arena" ? this.arenaFoes : this.shadows;
  }

  /** In the maze, shadows can only be hurt while a power cube (hunt) is active. */
  private foeVulnerable() {
    return this.mode === "arena" || this.hunt > 0;
  }

  private hurt(amount: number) {
    if (this.iframes > 0 || this.ghost > 0 || this.dashT > 0) return;
    if (this.shield) {
      this.shield = false;
      this.iframes = 1;
      this.burst(this.hx, this.hy, "#9fe8ff", 20, 4);
      this.pop(this.hx, this.hy, "blocked!", "#9fe8ff");
      playSfx("zap");
      return;
    }
    this.hp -= amount;
    this.roundHurt += amount;
    this.dmgFlash = 1;
    this.shake = Math.max(this.shake, 0.35);
    this.burst(this.hx, this.hy, "#ff5c7a", 10, 3);
    this.iframes = 0.9;
    if (this.streak > 1) this.pop(this.hx, this.hy, "streak lost", "#ffb0c0");
    this.streak = 1;
    this.streakT = 0;
    playSfx("hurt");
    this.pop(this.hx, this.hy, `-${amount}`, "#ff5c7a");
  }

  /** Smack a crate: it shakes, flashes and spills loot when it breaks. */
  private hitCrates(x: number, y: number, r: number, dmg: number) {
    let any = false;
    for (const c of this.crates) {
      if (c.hp <= 0 || Math.hypot(c.x - x, c.y - y) > r) continue;
      c.hp -= dmg;
      c.flash = 1;
      any = true;
      if (c.hp <= 0) {
        const g = (c.cover ? 40 : 15) + this.round * 8;
        this.gain(g, c.cover ? 20 : 8);
        this.pop(c.x, c.y, `+${g}g`, "#ffd479");
        if (c.cover && Math.random() < 0.35) {
          this.hp = Math.min(this.maxHp, this.hp + 20);
          this.pop(c.x, c.y, "+20 hp", "#7ee0a8");
        }
        playSfx("hit");
      }
    }
    if (any) this.crates = this.crates.filter((c) => c.hp > 0);
    return any;
  }

  private pop(x: number, y: number, text: string, color: string) {
    this.floats.push({ x, y, text, color, life: 0.8 });
  }

  /** Smooth, continuous pursuit — shadows glide toward you instead of grid-hopping. */
  private seek(s: Mover, dt: number, targetX: number, targetY: number, useFlow: boolean) {
    if (this.freeze > 0) return;
    const cx = Math.round(s.x);
    const cy = Math.round(s.y);

    // pick an aim point: the best neighbouring cell on the flow field, or the raw target
    let ax = targetX;
    let ay = targetY;
    if (useFlow) {
      const here = this.flowAt(cx, cy);
      let bd = here;
      let bx = cx;
      let by = cy;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as [number, number][]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this.wall(nx, ny)) continue;
        const d = this.flowAt(nx, ny);
        if (d < bd) {
          bd = d;
          bx = nx;
          by = ny;
        }
      }
      ax = bx;
      ay = by;
      // drifters wander: occasionally aim at a random open neighbour instead
      if (s.kind === "drifter" && Math.random() < 0.02) {
        const opts = (
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ] as [number, number][]
        ).filter(([dx, dy]) => !this.wall(cx + dx, cy + dy));
        if (opts.length) {
          const [dx, dy] = pick(opts);
          ax = cx + dx;
          ay = cy + dy;
        }
      }
      // if we are basically on the aim cell, look one step further so we never stall
      if (Math.hypot(ax - s.x, ay - s.y) < 0.08) {
        ax = targetX;
        ay = targetY;
      }
    }

    let vx = ax - s.x;
    let vy = ay - s.y;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;

    // an escape heading always wins while it lasts
    if ((s.esc ?? 0) > 0) {
      s.esc = (s.esc ?? 0) - dt;
      vx = s.escX ?? vx;
      vy = s.escY ?? vy;
    }

    const step = s.speed * dt;
    const r = 0.3;
    const px = s.x;
    const py = s.y;
    this.slide(s, vx, vy, step, r);
    const gained = Math.hypot(s.x - px, s.y - py);

    if (gained < step * 0.25) {
      // barely moved: try to re-centre in the corridor, then commit to an escape
      const ty = Math.round(s.y);
      const tx = Math.round(s.x);
      if (Math.abs(ty - s.y) > 0.02 && !this.blocked(s.x, s.y + Math.sign(ty - s.y) * step, r))
        s.y += Math.sign(ty - s.y) * Math.min(step, Math.abs(ty - s.y));
      else if (Math.abs(tx - s.x) > 0.02 && !this.blocked(s.x + Math.sign(tx - s.x) * step, s.y, r))
        s.x += Math.sign(tx - s.x) * Math.min(step, Math.abs(tx - s.x));

      s.stuck = (s.stuck ?? 0) + dt;
      if (s.stuck > 0.25 && (s.esc ?? 0) <= 0) {
        const dirs: [number, number][] = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        // prefer an open neighbour that is not straight back the way we came
        const open = dirs.filter(
          ([dx, dy]) =>
            !this.blocked(s.x + dx * 0.55, s.y + dy * 0.55, r) &&
            !this.wall(Math.round(s.x) + dx, Math.round(s.y) + dy),
        );
        const best = open.length ? open : dirs.filter(([dx, dy]) => !this.wall(Math.round(s.x) + dx, Math.round(s.y) + dy));
        if (best.length) {
          // snap onto the corridor centre line so the escape can actually fit
          const [ex, ey] = pick(best);
          if (ex) s.y = Math.round(s.y);
          else s.x = Math.round(s.x);
          s.escX = ex;
          s.escY = ey;
          s.esc = 0.45;
        } else {
          // fully entombed (spawned inside geometry): teleport home
          s.x = s.home.x;
          s.y = s.home.y;
        }
        s.stuck = 0;
      }
    } else {
      s.stuck = 0;
    }

    s.dx = vx;
    s.dy = vy;
  }

  /** Axis-separated movement with a diagonal-corner nudge so nothing snags. */
  private slide(s: { x: number; y: number }, vx: number, vy: number, step: number, r: number) {
    const nx = s.x + vx * step;
    const ny = s.y + vy * step;
    const okX = !this.blocked(nx, s.y, r);
    const okY = !this.blocked(s.x, ny, r);
    if (okX) s.x = nx;
    if (okY) s.y = ny;
    if (!okX && !okY) {
      // squeeze past a corner by drifting toward the nearest cell centre
      const ty = Math.round(s.y);
      const tx = Math.round(s.x);
      if (Math.abs(ty - s.y) > 0.02 && !this.blocked(s.x, s.y + Math.sign(ty - s.y) * step, r))
        s.y += Math.sign(ty - s.y) * Math.min(step, Math.abs(ty - s.y));
      else if (Math.abs(tx - s.x) > 0.02 && !this.blocked(s.x + Math.sign(tx - s.x) * step, s.y, r))
        s.x += Math.sign(tx - s.x) * Math.min(step, Math.abs(tx - s.x));
    }
  }

  private updateShadows(dt: number) {
    for (const s of this.shadows) {
      if (s.dead > 0) {
        s.dead -= dt;
        if (s.dead <= 0) {
          s.x = s.home.x;
          s.y = s.home.y;
          s.dx = 0;
          s.dy = 0;
          s.hp = s.maxHp;
        }
        continue;
      }
      let tx = this.hx;
      let ty = this.hy;
      let useFlow = true;
      if (s.kind === "seer") {
        // cuts you off ahead of your travel direction
        tx = Math.round(this.hx + this.fx * 4);
        ty = Math.round(this.hy + this.fy * 4);
        useFlow = this.wall(tx, ty);
        if (!useFlow) {
          // aim at the intercept point by straight-line distance
        }
      } else if (s.kind === "warden") {
        const p = this.portals.reduce((a, b) =>
          Math.hypot(a.x - this.hx, a.y - this.hy) < Math.hypot(b.x - this.hx, b.y - this.hy)
            ? a
            : b,
        );
        if (Math.hypot(this.hx - p.x, this.hy - p.y) > 7) {
          tx = p.x;
          ty = p.y;
          useFlow = false;
        }
      }
      if (this.hunt > 0) {
        // terrified: run for the furthest corridor they can reach
        const cx = Math.round(s.x);
        const cy = Math.round(s.y);
        let bx = cx;
        let by = cy;
        let bd = this.flowAt(cx, cy);
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as [number, number][]) {
          if (this.wall(cx + dx, cy + dy)) continue;
          const d = this.flowAt(cx + dx, cy + dy);
          if (d > bd && d !== Infinity) {
            bd = d;
            bx = cx + dx;
            by = cy + dy;
          }
        }
        const a = Math.atan2(by - s.y, bx - s.x);
        this.slide(s, Math.cos(a), Math.sin(a), s.speed * 0.85 * dt, 0.3);
        if (Math.hypot(s.x - this.hx, s.y - this.hy) < 0.85) this.devour(s);
        continue;
      }
      this.seek(
        s,
        dt,
        tx,
        ty,
        useFlow && s.kind !== "seer" && s.kind !== "warden" ? true : useFlow,
      );
      if (Math.hypot(s.x - this.hx, s.y - this.hy) < 0.7) this.hurt(8 + this.round * 2);
    }
  }

  // ---------- portals / arena ----------

  private updatePortals(dt: number) {
    if (this.phase !== "collect" || this.exitArmed > 0) {
      this.channel = null;
      return;
    }
    // tight trigger: the doorway sits off the lane, so you must walk into it
    const inside = this.portals.find((p) => Math.hypot(p.x - this.hx, p.y - this.hy) < 0.5);
    if (!inside) {
      this.channel = null;
      return;
    }
    if (!this.channel || this.channel.side !== inside.side) {
      this.channel = { side: inside.side, t: 0 };
      this.say("Hold still — the gateway is opening…");
    }
    this.channel.t += dt;
    if (this.channel.t >= PORTAL_HOLD) {
      this.channel = null;
      this.warp = 1;
      this.warpDir = "in";
      this.warpColor = inside.cleared ? "#7ee0a8" : "#ff6bf0";
      playSfx("evolve");
      this.enterArena(inside);
    }
  }

  private enterArena(p: Portal) {
    this.mode = "arena";
    this.arenaSide = p.side;
    this.roomDef = ROOM_DEFS[p.side];
    this.pillars = [];
    for (let i = 0; i < 7; i++) {
      this.pillars.push([
        3 + Math.floor(Math.random() * (GW - 6)),
        4 + Math.floor(Math.random() * (GH - 8)),
      ]);
    }
    const midX = Math.floor(GW / 2);
    const midY = Math.floor(GH / 2);
    // you walk in on the side you came from and walk out through the far side
    const entry: Record<Side, [number, number]> = {
      top: [midX, 3],
      bottom: [midX, GH - 4],
      left: [3, midY],
      right: [GW - 4, midY],
    };
    const exit: Record<Side, [number, number]> = {
      top: [midX, GH - 2],
      bottom: [midX, 1],
      left: [GW - 2, midY],
      right: [1, midY],
    };
    [this.hx, this.hy] = entry[p.side];
    const [ex, ey] = exit[p.side];
    this.exitGate = { x: ex, y: ey };
    this.exitArmed = 1;
    this.pillars = this.pillars.filter(
      ([x, y]) => Math.hypot(x - ex, y - ey) > 2 && Math.hypot(x - this.hx, y - this.hy) > 2,
    );
    this.arenaFoes = [];
    this.minions = [];
    this.boss = null;
    this.wave = 0;
    this.waveTotal = 2;
    this.waveGap = 1.4;
    this.mist = 0;
    this.iceTraps = [];
    // breakable crates + solid cover scattered through the room
    this.crates = [];
    for (let i = 0; i < 9; i++) {
      const cx = 3 + Math.floor(Math.random() * (GW - 6));
      const cy = 5 + Math.floor(Math.random() * (GH - 10));
      if (Math.hypot(cx - this.hx, cy - this.hy) < 2) continue;
      const cover = i % 3 === 0;
      const hp = cover ? 40 + this.round * 10 : 18 + this.round * 5;
      this.crates.push({ x: cx, y: cy, hp, maxHp: hp, flash: 0, cover });
    }
    // short, readable objective for the room
    const guardian = p.reward === "elite" || Math.random() < 0.5;
    this.objective = guardian
      ? { text: "Defeat the guardian", timer: 0, kind: "guardian" }
      : { text: "Survive 30 seconds", timer: 30, kind: "survive" };
    if (guardian) this.waveTotal = 1;
    this.say(
      `${this.roomDef.name} — ${ROOM_REWARD[p.reward].icon} ${ROOM_REWARD[p.reward].label}`,
    );
    playSfx("evolve");
  }

  private spawnWave() {
    this.wave += 1;
    const count = 4 + this.round + this.wave * 2;
    const pool = this.roomDef.mobs.length ? this.roomDef.mobs : MOB_POOL;
    for (let i = 0; i < count; i++) {
      const edge = Math.floor(Math.random() * 4);
      const x = edge === 0 ? rnd(2, GW - 3) : edge === 1 ? rnd(2, GW - 3) : edge === 2 ? 2 : GW - 3;
      const y = edge === 0 ? 2 : edge === 1 ? GH - 3 : rnd(2, GH - 3);
      const f = this.makeShadow(
        pick(["hunter", "seer", "drifter"] as ShadowKind[]),
        x,
        y,
        pick(pool),
      );
      f.speed = 2.0 + this.round * 0.12 + this.wave * 0.12;
      f.hp = f.maxHp = 22 + this.round * 8 + this.wave * 6;
      this.arenaFoes.push(f);
    }
    this.say(`Wave ${this.wave} / ${this.waveTotal}`);
    playSfx("evolve");
  }

  private spawnArenaBoss() {
    const id = this.roomDef.boss;
    const def = ENEMIES[id];
    const hp = 380 + (this.round - 1) * 200;
    this.boss = {
      x: Math.floor(GW / 2),
      y: 3,
      hp,
      maxHp: hp,
      speed: 2.1 + this.round * 0.1,
      name: def?.name ?? `${this.roomDef.name} Warden`,
      art: id,
      color: def?.color ?? "#c08bff",
      summon: 5,
    };
    this.say(`${this.boss.name} guards the ${this.roomDef.name}`);
    playSfx("evolve");
  }

  private updateArena(dt: number) {
    this.exitArmed = Math.max(0, this.exitArmed - dt);
    for (const c of this.crates) c.flash = Math.max(0, c.flash - dt * 4);
    if (this.objective?.kind === "survive") {
      this.objective.timer = Math.max(0, this.objective.timer - dt);
      if (this.objective.timer === 0) {
        this.objective = null;
        this.clearArena();
        return;
      }
    }
    const alive = this.arenaFoes.filter((f) => f.dead === 0);
    // free-roaming chase (campaign-style, no corridors)
    for (const f of alive) {
      if (this.freeze === 0) {
        const a = Math.atan2(this.hy - f.y, this.hx - f.x);
        const jitter =
          f.kind === "drifter" ? Math.sin(performance.now() / 400 + f.home.x) * 0.4 : 0;
        const px = f.x;
        const py = f.y;
        this.slide(f, Math.cos(a + jitter), Math.sin(a + jitter), f.speed * dt, 0.3);
        if (Math.hypot(f.x - px, f.y - py) < f.speed * dt * 0.25) {
          // pillar in the way: sidestep tangentially until the path opens up
          const tx = -Math.sin(a);
          const ty = Math.cos(a);
          const sign = f.home.x % 2 === 0 ? 1 : -1;
          this.slide(f, tx * sign, ty * sign, f.speed * dt, 0.3);
        }
      }
      if (Math.hypot(f.x - this.hx, f.y - this.hy) < 0.75) this.hurt(7 + this.round * 2);
    }

    // walk out the far door at any time to return to the maze
    if (this.exitGate && this.exitArmed === 0) {
      if (Math.hypot(this.exitGate.x - this.hx, this.exitGate.y - this.hy) < 0.6) {
        this.leaveArena(false);
        return;
      }
    }

    if (!this.boss) {
      if (alive.length === 0) {
        this.waveGap -= dt;
        if (this.waveGap <= 0) {
          if (this.wave >= this.waveTotal) {
            this.spawnArenaBoss();
          } else {
            this.waveGap = 3;
            this.spawnWave();
          }
        }
      }
      return;
    }

    const b = this.boss;
    if (this.freeze === 0) {
      const a = Math.atan2(this.hy - b.y, this.hx - b.x);
      const nx = b.x + Math.cos(a) * b.speed * dt;
      const ny = b.y + Math.sin(a) * b.speed * dt;
      if (!this.wall(Math.round(nx), Math.round(b.y))) b.x = nx;
      if (!this.wall(Math.round(b.x), Math.round(ny))) b.y = ny;
      b.summon -= dt;
      if (b.summon <= 0) {
        b.summon = 6;
        for (let i = 0; i < 3; i++)
          this.minions.push({
            x: b.x + rnd(-1.5, 1.5),
            y: b.y + rnd(-1.5, 1.5),
            speed: 2.5 + this.round * 0.15,
            hp: 14 + this.round * 6,
          });
        this.say(`${b.name} summons shadow minions`);
      }
    }
    if (Math.hypot(b.x - this.hx, b.y - this.hy) < 1) this.hurt(13 + this.round * 3);

    for (const mn of this.minions) {
      if (this.freeze > 0) continue;
      const a = Math.atan2(this.hy - mn.y, this.hx - mn.x);
      const nx = mn.x + Math.cos(a) * mn.speed * dt;
      const ny = mn.y + Math.sin(a) * mn.speed * dt;
      if (!this.wall(Math.round(nx), Math.round(mn.y))) mn.x = nx;
      if (!this.wall(Math.round(mn.x), Math.round(ny))) mn.y = ny;
      if (Math.hypot(mn.x - this.hx, mn.y - this.hy) < 0.7) this.hurt(6 + this.round * 2);
    }
  }

  private clearArena() {
    const p = this.portals.find((q) => q.side === this.arenaSide);
    const reward: RoomReward = p?.reward ?? "treasure";
    let g = 110 + this.round * 50;
    const x = 80 + this.round * 32;
    this.chests += 1;
    if (reward === "treasure") {
      g *= 2;
      this.chests += 1;
    } else if (reward === "companion") {
      this.maxHp += 15;
      this.hp = this.maxHp;
      this.say("A companion joins you — max health raised");
    } else {
      this.offerUpgrades();
    }
    this.gain(g, x);
    if (p) p.cleared = true;
    this.hp = Math.min(this.maxHp, this.hp + 35);
    this.objective = null;
    this.crates = [];
    this.grantSpecial();
    this.say(`${this.roomDef.name} cleared — +${Math.round(g)}g +${x}xp, chest earned`);
    playSfx("levelup");
    this.leaveArena(true);
  }

  /** Back into the maze, dropped just inside the doorway you used. */
  private leaveArena(cleared: boolean) {
    this.warp = 1;
    this.warpDir = "out";
    this.warpColor = cleared ? "#ffd98a" : "#8fd0ff";
    this.channel = null;
    this.boss = null;
    this.minions = [];
    this.arenaFoes = [];
    this.mode = "maze";
    this.mist = 0;
    this.exitGate = null;
    this.exitArmed = 1.2;
    const p = this.portals.find((q) => q.side === this.arenaSide);
    if (p) {
      this.hx = p.side === "left" ? p.x + 1 : p.side === "right" ? p.x - 1 : p.x;
      this.hy = p.side === "top" ? p.y + 1 : p.side === "bottom" ? p.y - 1 : p.y;
    }
    if (!cleared) this.say("You slip back into the labyrinth");
    this.maybeSummonMazeBoss();
    this.checkRoundComplete();
  }

  // ---------- pickups / maze boss ----------

  private gain(gold: number, xp: number) {
    this.gold += gold;
    this.xp += xp;
  }

  private updatePickups() {
    const radius = 0.6 + this.perkCount("reach") * 0.35 + (this.powerOn("magnet") ? 2.6 : 0);
    for (const f of this.frags) {
      if (f.taken) continue;
      if (Math.hypot(f.x - this.hx, f.y - this.hy) > radius) continue;
      f.taken = true;
      this.gemsTotal += 1;
      this.gemChain += 1;
      this.gemChainT = 0.6;
      if (this.gemChain > 0 && this.gemChain % 15 === 0) {
        this.pop(this.hx, this.hy - 0.7, `${this.gemChain} chain! +${this.gemChain}g`, "#9fe8ff");
        this.gold += this.gemChain;
      }
      this.burst(f.x, f.y, f.gold ? "#ffd34a" : this.theme.frag, f.gold ? 10 : 3, 1.6, 0.06);
      // streak: a dot within 3s of the last one pushes the multiplier up to 5x
      this.streak = this.streakT > 0 ? Math.min(5, this.streak + 0.25) : 1;
      this.streakT = 3;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (f.big) {
        this.orbs += 1;
        this.xp += 12;
        this.startHunt();
        if (this.orbs % 2 === 0) this.levelUp();
      } else {
        const g = Math.round((f.gold ? 5 : 1) * this.streak * (this.powerOn("golden") ? 3 : 1));
        this.gold += g;
        if (f.gold) {
          this.pop(f.x, f.y, `+${g}g`, "#ffd34a");
          playSfx("coin");
        } else playSfx("pickup");
      }
    }
    this.maybeSummonMazeBoss();
  }

  /** Power moment: 8 seconds of speed, terror and touch-kills. */
  private startHunt() {
    this.hunt = 8;
    this.huntCombo = 0;
    this.huntWarned = false;
    this.shake = Math.max(this.shake, 0.25);
    this.say("⚡ HUNT — devour them!");
    playSfx("evolve");
    for (const s of this.shadows) {
      s.dx = 0;
      s.dy = 0;
    }
  }

  /** Eating a fleeing shadow while hunting — combo pays more each time. */
  private devour(s: Mover) {
    this.huntCombo += 1;
    this.kills += 1;
    this.bestCombo = Math.max(this.bestCombo, this.huntCombo);
    this.burst(s.x, s.y, "#ffe28a", 18, 4.5);
    this.hitStop = 0.06;
    this.shake = Math.max(this.shake, 0.25);
    const callout = ["", "", "DOUBLE!", "TRIPLE!", "QUAD!", "RAMPAGE!"][Math.min(5, this.huntCombo)];
    if (callout) this.pop(this.hx, this.hy - 1, callout, "#ff9ad8");
    const gold = 25 * this.huntCombo * (1 + this.perkCount("power") * 0.1);
    const xp = 10 * this.huntCombo;
    this.gain(gold, xp);
    s.dead = 7;
    s.hp = s.maxHp;
    this.pop(s.x, s.y, `x${this.huntCombo}  +${Math.round(gold)}g`, "#ffe28a");
    playSfx("levelup");
    if (this.huntCombo >= 4) this.chests += 1;
  }

  private updateIceTraps(dt: number) {
    if (!this.iceTraps.length) return;
    for (const tr of this.iceTraps) {
      tr.life -= dt;
      tr.tick -= dt;
      if (tr.tick > 0) continue;
      tr.tick = 0.5;
      const dmg = 10 + this.level * 3;
      for (const f of this.allFoes()) {
        if (f.dead > 0 || Math.hypot(f.x - tr.x, f.y - tr.y) > 1 || !this.foeVulnerable())
          continue;
        f.hp -= dmg;
        f.speed = Math.max(1, f.speed * 0.96);
        this.pop(f.x, f.y, `${dmg}`, "#bff0ff");
        if (f.hp <= 0) {
          f.dead = this.mode === "arena" ? 999 : 7;
          this.gain(4, 3);
        }
      }
      if (this.boss && Math.hypot(this.boss.x - tr.x, this.boss.y - tr.y) < 1.4) {
        this.boss.hp -= dmg;
        if (this.boss.hp <= 0) this.defeatBoss();
      }
    }
    this.iceTraps = this.iceTraps.filter((t) => t.life > 0);
  }

  /** The ghost twin trails a step behind and mirrors every shot you take. */
  private updateGhostTwin(dt: number) {
    if (!this.upgrades.includes("ghostcopy")) {
      this.ghostTwin = null;
      return;
    }
    if (!this.ghostTwin) this.ghostTwin = { x: this.hx, y: this.hy };
    const g = this.ghostTwin;
    g.x += (this.hx - 0.9 * (this.fx || 0) - g.x) * Math.min(1, dt * 5);
    g.y += (this.hy - 0.9 * (this.fy || 0) - g.y) * Math.min(1, dt * 5);
  }

  /** Fires the twin's copy of an attack. */
  private twinCopy() {
    const g = this.ghostTwin;
    if (!g) return;
    const len = Math.hypot(this.fx, this.fy) || 1;
    this.arrows.push({
      x: g.x,
      y: g.y,
      vx: (this.fx / len) * 10,
      vy: (this.fy / len) * 10,
      life: 1.1,
      ghost: true,
    });
  }

  /** A chest-carrying thief that bolts away from you; catching it pays out. */
  private updateThief(dt: number) {
    if (!this.thief) {
      this.thiefT -= dt;
      if (this.thiefT <= 0 && this.phase === "collect") {
        this.thiefT = rnd(35, 65);
        const spots = this.frags.filter(
          (f) => Math.hypot(f.x - this.hx, f.y - this.hy) > 5,
        );
        if (spots.length) {
          const spot = pick(spots);
          this.thief = { x: spot.x, y: spot.y, life: 22 };
          this.say("💰 A treasure thief! Catch it before it vanishes");
        }
      }
      return;
    }
    const th = this.thief;
    th.life -= dt;
    if (th.life <= 0) {
      this.say("The thief slipped away…");
      this.thief = null;
      return;
    }
    // flee: step to the neighbouring tile FURTHEST from the hero on the flow field
    const cx = Math.round(th.x);
    const cy = Math.round(th.y);
    let bx = cx;
    let by = cy;
    let bd = this.flowAt(cx, cy);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as [number, number][]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (this.wall(nx, ny)) continue;
      const d = this.flowAt(nx, ny);
      if (d > bd && d !== Infinity) {
        bd = d;
        bx = nx;
        by = ny;
      }
    }
    const a = Math.atan2(by - th.y, bx - th.x);
    this.slide(th, Math.cos(a), Math.sin(a), 4.6 * dt, 0.28);
    if (Math.hypot(th.x - this.hx, th.y - this.hy) < 0.7) {
      const g = 220 + this.round * 60;
      this.gain(g, 60);
      this.chests += 1;
      this.pop(th.x, th.y, `CHEST +${g}g`, "#ffe28a");
      this.say("Thief caught — chest secured!");
      playSfx("levelup");
      this.thief = null;
    }
  }

  /** Dots charge the exit: it unlocks at 70%, a full clear adds a bonus chest. */
  private updateMazeExit(_dt: number) {
    if (this.phase !== "collect") return;
    const total = this.frags.length || 1;
    const taken = this.frags.filter((f) => f.taken).length;
    const pct = taken / total;
    if (!this.exitOpen && pct >= 0.7) {
      this.exitOpen = true;
      const midX = Math.floor(GW / 2);
      const midY = Math.floor(GH / 2);
      this.mazeExit = { x: midX, y: midY };
      this.say("The exit is charged — leave now, or clear it all for a bonus chest");
      playSfx("evolve");
    }
    if (!this.exitOpen || !this.mazeExit) return;
    if (Math.hypot(this.mazeExit.x - this.hx, this.mazeExit.y - this.hy) < 0.6) {
      if (pct >= 0.999) {
        this.chests += 2;
        this.gain(300 + this.round * 80, 120);
        this.say("Perfect clear — bonus chest!");
      } else {
        this.chests += 1;
        this.say("You escape the labyrinth");
      }
      playSfx("levelup");
      this.nextRound();
    }
  }

  /** Offer three build-changing upgrades; the run pauses on the choice. */
  private offerUpgrades() {
    const pool = UPGRADES.filter((u) => !this.upgrades.includes(u.id));
    this.offers = (pool.length ? pool : UPGRADES).slice(0, 3);
  }

  chooseUpgrade(id: string) {
    if (!this.offers) return;
    const pick2 = this.offers.find((o) => o.id === id) ?? this.offers[0];
    if (!this.upgrades.includes(pick2.id)) this.upgrades.push(pick2.id);
    this.offers = null;
    this.say(`${pick2.icon} ${pick2.name}`);
    playSfx("levelup");
  }

  /**
   * The maze boss only shows up once EVERY nugget is collected AND all four
   * portal rooms are cleared — so the portals always stay usable beforehand.
   */
  private maybeSummonMazeBoss() {
    if (this.phase !== "collect") return;
    if (!this.frags.every((f) => f.taken)) return;
    if (!this.portals.every((p) => p.cleared)) {
      const left = this.portals.filter((p) => !p.cleared).length;
      if (!this.roomNag) {
        this.roomNag = true;
        this.say(`All shards gathered — ${left} portal room${left > 1 ? "s" : ""} left`);
      }
      return;
    }
    this.phase = "portal";
    this.portalT = 2.6;
    this.say("The maze darkens… a portal opens");
    playSfx("evolve");
  }

  private levelUp() {
    this.level += 1;
    const perk = pick(PERKS);
    this.perks.push(perk.id);
    this.hp = Math.min(this.maxHp, this.hp + 15);
    this.burst(this.hx, this.hy, "#c9b8ff", 20, 4);
    this.say(`Level ${this.level} — ${perk.label}`);
    playSfx("levelup");
  }

  private updateBoss(dt: number) {
    if (this.phase === "portal") {
      this.portalT -= dt;
      if (this.portalT <= 0) this.spawnMazeBoss();
      return;
    }
    if (this.phase !== "boss" || !this.boss) return;
    const b = this.boss;
    if (this.freeze === 0) {
      const a = Math.atan2(this.hy - b.y, this.hx - b.x);
      const nx = b.x + Math.cos(a) * b.speed * dt;
      const ny = b.y + Math.sin(a) * b.speed * dt;
      if (!this.wall(Math.round(nx), Math.round(b.y))) b.x = nx;
      if (!this.wall(Math.round(b.x), Math.round(ny))) b.y = ny;
      b.summon -= dt;
      if (b.summon <= 0) {
        b.summon = 6;
        for (let i = 0; i < 3; i++)
          this.minions.push({
            x: b.x + rnd(-1, 1),
            y: b.y + rnd(-1, 1),
            speed: 2.6 + this.round * 0.15,
            hp: 14 + this.round * 6,
          });
        this.say(`${b.name} summons shadow minions`);
      }
    }
    if (Math.hypot(b.x - this.hx, b.y - this.hy) < 0.9) this.hurt(14 + this.round * 3);

    for (const mn of this.minions) {
      if (this.freeze > 0) continue;
      const a = Math.atan2(this.hy - mn.y, this.hx - mn.x);
      const nx = mn.x + Math.cos(a) * mn.speed * dt;
      const ny = mn.y + Math.sin(a) * mn.speed * dt;
      if (!this.wall(Math.round(nx), Math.round(mn.y))) mn.x = nx;
      if (!this.wall(Math.round(mn.x), Math.round(ny))) mn.y = ny;
      if (Math.hypot(mn.x - this.hx, mn.y - this.hy) < 0.65) this.hurt(7 + this.round * 2);
    }
  }

  private spawnMazeBoss() {
    const id = pick(BOSS_POOL);
    const def = ENEMIES[id];
    const hp = 320 + (this.round - 1) * 180;
    this.boss = {
      x: Math.floor(GW / 2),
      y: 1,
      hp,
      maxHp: hp,
      speed: 2.2 + this.round * 0.1,
      name: def?.name ?? "Shadow Warden",
      art: id,
      color: def?.color ?? "#c08bff",
      summon: 4,
    };
    this.phase = "boss";
    this.say(`${this.boss.name} steps through the portal`);
    playSfx("evolve");
  }

  private defeatBoss() {
    if (this.mode === "arena") {
      this.clearArena();
      return;
    }
    const g = 90 + this.round * 45;
    const x = 70 + this.round * 30;
    this.gain(g, x);
    this.chests += 1;
    if (Math.random() < 0.2) this.chests += 1;
    this.boss = null;
    this.minions = [];
    this.phase = "cleared";
    this.say(`Boss slain — +${g}g +${x}xp, chest earned`);
    playSfx("levelup");
    window.setTimeout(() => {
      if (this.over) return;
      this.checkRoundComplete();
    }, 2200);
  }

  /** The labyrinth only resets once the maze boss AND every room warden are dead. */
  private checkRoundComplete() {
    if (this.over) return false;
    if (this.phase !== "cleared") return false;
    if (!this.portals.every((p) => p.cleared)) return false;
    this.nextRound();
    return true;
  }

  /** A brand new maze with fresh aesthetics, respawned fragments, meaner shadows. */
  private nextRound() {
    if (this.over) return;
    {
      const total = this.frags.length || 1;
      const pct = this.frags.filter((f) => f.taken).length / total;
      const stars = 1 + (pct >= 0.9 ? 1 : 0) + (this.roundHurt <= 20 || this.roundT < 75 ? 1 : 0);
      const bonus = stars * 25 * this.round;
      this.gain(bonus, stars * 10);
      this.starsTotal += stars;
      this.clear = { round: this.round, stars, bonus, time: Math.round(this.roundT) };
      this.clearT = 3.2;
    }
    this.round += 1;
    this.phase = "collect";
    this.roomNag = false;
    this.mode = "maze";
    this.mist = 0;
    this.boss = null;
    this.minions = [];
    this.arenaFoes = [];
    this.exitGate = null;
    this.exitArmed = 1.2;
    this.build(); // regenerates layout, portals, fragments, shadows and theme
    this.hp = Math.min(this.maxHp, this.hp + 30);
    this.grantSpecial(); // fresh one-use power each labyrinth
    this.say(`Round ${this.round} — ${this.theme.name}`);
  }

  // ---------- hud ----------

  getHud(): LabHud {
    return {
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: this.maxHp,
      fragments: this.frags.filter((f) => f.taken).length,
      fragmentsTotal: this.frags.length,
      gold: Math.round(this.gold),
      xp: Math.round(this.xp),
      level: this.level,
      orbs: this.orbs,
      round: this.round,
      phase: this.phase,
      mode: this.mode,
      wave: this.wave,
      waveTotal: this.waveTotal,
      freezeCd: this.freezeCd,
      ghostCd: this.ghostCd,
      ghostActive: this.ghost > 0,
      ultCharges: this.ultCharges,
      ultName: this.special.name,
      ultIcon: this.special.icon,
      ultColor: this.special.color,
      frozen: this.freeze,
      bossName: this.boss?.name ?? null,
      bossHp: this.boss?.hp ?? 0,
      bossMaxHp: this.boss?.maxHp ?? 1,
      roomsCleared: this.portals.filter((p) => p.cleared).length,
      banner: this.banner,
      perks: this.perks.map((id) => PERKS.find((p) => p.id === id)?.label ?? id),
      streak: Math.round(this.streak * 100) / 100,
      streakT: this.streakT,
      hunt: this.hunt,
      huntCombo: this.huntCombo,
      dotPct: this.frags.length
        ? this.frags.filter((f) => f.taken).length / this.frags.length
        : 0,
      exitOpen: this.exitOpen,
      portals: this.portals.map((p) => ({
        side: p.side,
        label: ROOM_REWARD[p.reward].label,
        icon: ROOM_REWARD[p.reward].icon,
        cleared: p.cleared,
      })),
      objective: this.objective
        ? this.objective.kind === "survive"
          ? `Survive ${Math.ceil(this.objective.timer)}s`
          : this.objective.text
        : null,
      objectiveT: this.objective?.timer ?? 0,
      offers: this.offers,
      upgrades: this.upgrades.map((id) => UPGRADES.find((u) => u.id === id)?.name ?? id),
      dashCd: this.dashCd,
      powers: (Object.keys(this.active) as PowerId[]).map((id) => ({
        id,
        icon: POWERS[id].icon,
        name: POWERS[id].name,
        t: this.active[id] ?? 0,
      })),
      shield: this.shield,
      kills: this.kills,
      roundTime: this.roundT,
      gemsToExit: this.exitOpen
        ? 0
        : Math.max(0, Math.ceil(this.frags.length * 0.7) - this.frags.filter((f) => f.taken).length),
      clear: this.clear,
      intro: this.introT > 0 && this.mode === "maze" ? { round: this.round, theme: this.theme.name } : null,
      lowHp: this.hp < this.maxHp * 0.3,
    };
  }

  // ---------- render ----------

  private mazeCache: { key: string; c: HTMLCanvasElement } | null = null;
  private torches: { x: number; y: number }[] = [];

  /** the static painted maze: flagstone floor, raised stone walls with brick fronts, cast shadows */
  private mazeLayer(w: number, h: number, dpr: number): HTMLCanvasElement {
    let sig = "";
    for (let i = 0; i < GW * GH; i++) sig += this.walls[i] ? "1" : "0";
    const key = `${w}x${h}@${dpr}:${this.theme.name}:${sig}`;
    if (this.mazeCache && this.mazeCache.key === key) return this.mazeCache.c;
    const c = this.mazeCache?.c ?? document.createElement("canvas");
    c.width = Math.max(1, Math.floor(w * dpr));
    c.height = Math.max(1, Math.floor(h * dpr));
    const x = c.getContext("2d")!;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = this.tile;
    const wallC = this.theme.wall;
    const rnd = (a: number, b: number, k = 0) => {
      const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const isWall = (gx: number, gy: number) => this.walls[this.idx(gx, gy)] ?? true;
    const inside = (gx: number, gy: number) => gx >= 0 && gy >= 0 && gx < GW && gy < GH;
    const wallAt = (gx: number, gy: number) => !inside(gx, gy) || isWall(gx, gy);
    // background beyond the maze: deep shadow with a faint glow toward the middle
    x.fillStyle = this.theme.bg;
    x.fillRect(0, 0, w, h);
    const bgG = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
    bgG.addColorStop(0, shade(wallC, 0.7) + "66");
    bgG.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = bgG;
    x.fillRect(0, 0, w, h);
    const lift = t * 0.3;
    // floor: worn flagstones, each a slightly different tone, with dark grout
    for (let gy = 0; gy < GH; gy++)
      for (let gx = 0; gx < GW; gx++) {
        if (wallAt(gx, gy)) continue;
        const X = this.ox + gx * t,
          Y = this.oy + gy * t;
        x.fillStyle = shade(wallC, 0.5);
        x.fillRect(X, Y, t, t);
        const half = t / 2;
        for (let q = 0; q < 4; q++) {
          const qx = X + (q % 2) * half,
            qy = Y + Math.floor(q / 2) * half;
          const k = 0.78 + rnd(gx * 2 + (q % 2), gy * 2 + (q >> 1)) * 0.22;
          x.fillStyle = shade(wallC, k);
          x.fillRect(qx + 1, qy + 1, half - 2, half - 2);
          // a lighter worn top edge on each stone
          x.fillStyle = "rgba(255,255,255,0.05)";
          x.fillRect(qx + 1, qy + 1, half - 2, Math.max(1, half * 0.12));
        }
        if (rnd(gx, gy, 3) < 0.18) {
          // a hairline crack
          x.strokeStyle = "rgba(0,0,0,0.35)";
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(X + t * rnd(gx, gy, 4), Y + t * 0.2);
          x.lineTo(X + t * rnd(gx, gy, 5), Y + t * 0.55);
          x.lineTo(X + t * rnd(gx, gy, 6), Y + t * 0.85);
          x.stroke();
        }
        if (rnd(gx, gy, 7) < 0.12) {
          // moss tuft
          x.fillStyle = "rgba(90,170,80,0.35)";
          for (let m = 0; m < 5; m++) {
            x.beginPath();
            x.arc(X + t * (0.2 + rnd(gx, gy, 10 + m) * 0.6), Y + t * (0.2 + rnd(gx, gy, 20 + m) * 0.6), Math.max(1, t * 0.06), 0, Math.PI * 2);
            x.fill();
          }
        }
        // walls cast a soft shadow onto the floor south and east of them
        if (wallAt(gx, gy - 1)) {
          const g = x.createLinearGradient(0, Y, 0, Y + t * 0.45);
          g.addColorStop(0, "rgba(0,0,0,0.55)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          x.fillStyle = g;
          x.fillRect(X, Y, t, t * 0.45);
        }
        if (wallAt(gx - 1, gy)) {
          const g = x.createLinearGradient(X, 0, X + t * 0.3, 0);
          g.addColorStop(0, "rgba(0,0,0,0.35)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          x.fillStyle = g;
          x.fillRect(X, Y, t * 0.3, t);
        }
      }
    // walls, row by row so nearer blocks overlap the ones behind
    this.torches = [];
    for (let gy = 0; gy < GH; gy++)
      for (let gx = 0; gx < GW; gx++) {
        if (!isWall(gx, gy)) continue;
        const X = this.ox + gx * t,
          Y = this.oy + gy * t;
        const open = (dx: number, dy: number) => !wallAt(gx + dx, gy + dy);
        // brick front face where the floor is visible below
        if (open(0, 1)) {
          const fy = Y + t - lift;
          const g = x.createLinearGradient(0, fy, 0, Y + t);
          g.addColorStop(0, shade(wallC, 0.95));
          g.addColorStop(1, shade(wallC, 0.55));
          x.fillStyle = g;
          x.fillRect(X, fy, t, lift);
          x.strokeStyle = "rgba(0,0,0,0.35)";
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(X, fy + lift / 2);
          x.lineTo(X + t, fy + lift / 2);
          const off = gx % 2 ? t / 3 : t / 6;
          for (let bx = X + off; bx < X + t; bx += t / 2) {
            x.moveTo(bx, fy);
            x.lineTo(bx, fy + lift / 2);
            x.moveTo(bx + t / 4, fy + lift / 2);
            x.lineTo(bx + t / 4, Y + t);
          }
          x.stroke();
          if (rnd(gx, gy, 9) < 0.14 && gy > 0) this.torches.push({ x: X + t / 2, y: fy + lift * 0.1 });
        }
        // top face: lit stone, lifted up into the row behind
        const ty = Y - lift;
        const g = x.createLinearGradient(0, ty, 0, ty + t);
        g.addColorStop(0, shade(wallC, 1.75));
        g.addColorStop(1, shade(wallC, 1.3));
        x.fillStyle = g;
        x.fillRect(X, ty, t, t);
        // block seams on top, offset per row
        x.strokeStyle = "rgba(0,0,0,0.18)";
        x.lineWidth = 1;
        x.beginPath();
        const sx = X + (gy % 2 ? t * 0.5 : t * 0.25);
        x.moveTo(sx, ty + 2);
        x.lineTo(sx, ty + t - 2);
        x.moveTo(X + 2, ty + t * 0.5);
        x.lineTo(X + t - 2, ty + t * 0.5);
        x.stroke();
        // glowing rim along edges that face open floor
        x.strokeStyle = this.theme.edge;
        x.lineWidth = Math.max(1, t * 0.06);
        x.beginPath();
        if (open(0, -1)) {
          x.moveTo(X, ty + 0.5);
          x.lineTo(X + t, ty + 0.5);
        }
        if (open(0, 1)) {
          x.moveTo(X, ty + t - 0.5);
          x.lineTo(X + t, ty + t - 0.5);
        }
        if (open(-1, 0)) {
          x.moveTo(X + 0.5, ty);
          x.lineTo(X + 0.5, ty + t);
        }
        if (open(1, 0)) {
          x.moveTo(X + t - 0.5, ty);
          x.lineTo(X + t - 0.5, ty + t);
        }
        x.stroke();
        // ivy or moss on some blocks
        if (rnd(gx, gy, 11) < 0.1) {
          x.fillStyle = "rgba(80,160,70,0.55)";
          for (let m = 0; m < 4; m++) {
            x.beginPath();
            x.arc(X + t * rnd(gx, gy, 30 + m), ty + t * (0.75 + rnd(gx, gy, 40 + m) * 0.25), Math.max(1, t * 0.08), 0, Math.PI * 2);
            x.fill();
          }
        }
      }
    // a soft vignette pulls the eye to the middle
    const v = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.55)");
    x.fillStyle = v;
    x.fillRect(0, 0, w, h);
    this.mazeCache = { key, c };
    return c;
  }

  /** flickering wall torches with a warm pool of light */
  private drawTorches(ctx: CanvasRenderingContext2D) {
    const t = this.tile;
    const now = performance.now() / 1000;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [i, tc] of this.torches.entries()) {
      const fl = 0.85 + Math.sin(now * 11 + i * 2.3) * 0.08 + Math.sin(now * 23 + i) * 0.05;
      const r = t * 1.6 * fl;
      const g = ctx.createRadialGradient(tc.x, tc.y, 0, tc.x, tc.y, r);
      g.addColorStop(0, "rgba(255,170,70,0.45)");
      g.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tc.x, tc.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    for (const [i, tc] of this.torches.entries()) {
      const fl = 0.85 + Math.sin(now * 13 + i * 1.7) * 0.12;
      // bracket
      ctx.fillStyle = "#2a1a10";
      ctx.fillRect(tc.x - t * 0.05, tc.y - t * 0.02, t * 0.1, t * 0.16);
      // flame
      ctx.fillStyle = "#ff9a3a";
      ctx.beginPath();
      ctx.moveTo(tc.x, tc.y - t * 0.38 * fl);
      ctx.quadraticCurveTo(tc.x + t * 0.13, tc.y - t * 0.08, tc.x, tc.y);
      ctx.quadraticCurveTo(tc.x - t * 0.13, tc.y - t * 0.08, tc.x, tc.y - t * 0.38 * fl);
      ctx.fill();
      ctx.fillStyle = "#ffe9a0";
      ctx.beginPath();
      ctx.moveTo(tc.x, tc.y - t * 0.22 * fl);
      ctx.quadraticCurveTo(tc.x + t * 0.06, tc.y - t * 0.05, tc.x, tc.y - t * 0.01);
      ctx.quadraticCurveTo(tc.x - t * 0.06, tc.y - t * 0.05, tc.x, tc.y - t * 0.22 * fl);
      ctx.fill();
    }
  }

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
    if (this.shake > 0) {
      const m = this.shake * Math.min(w, h) * 0.018;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    this.tile = Math.min(w / GW, h / GH);
    this.ox = (w - this.tile * GW) / 2;
    this.oy = (h - this.tile * GH) / 2;
    const t = this.tile;
    const px = (gx: number) => this.ox + (gx + 0.5) * t;
    const py = (gy: number) => this.oy + (gy + 0.5) * t;

    const drawSprite = (key: string, cx: number, cy: number, size: number, color: string) => {
      const img = getSprite(key);
      if (img) ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
      else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1, size / 2), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (this.mode === "arena") {
      this.renderArena(ctx, w, h, px, py, drawSprite);
      this.renderActors(ctx, px, py, drawSprite);
      this.renderWarp(ctx, w, h);
      this.renderVignette(ctx, w, h);
      return;
    }

    // the painted dungeon (floor, raised stone walls, shadows) is cached; torches flicker live
    ctx.drawImage(this.mazeLayer(w, h, dpr), 0, 0, w, h);
    this.drawTorches(ctx);
    this.renderFeatures(ctx, px, py, drawSprite);

    // fragments + orbs
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 260);
    for (const f of this.frags) {
      if (f.taken) continue;
      const cx = px(f.x);
      const cy = py(f.y);
      if (f.big) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(2, t * 0.7));
        g.addColorStop(0, "#ffe9a8");
        g.addColorStop(1, "rgba(255,180,80,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2, t * 0.7), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffd479";
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1, t * 0.26 * pulse + t * 0.1), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // a small glowing gem, bobbing a touch out of step with its neighbours
        const bob = Math.sin(performance.now() / 380 + f.x * 1.7 + f.y) * t * 0.04;
        const gemCol = f.gold ? "#ffd34a" : this.theme.frag;
        const g = ctx.createRadialGradient(cx, cy + bob, 0, cx, cy + bob, Math.max(2, t * (f.gold ? 0.5 : 0.34)));
        g.addColorStop(0, gemCol);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.28 + 0.2 * pulse;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy + bob, Math.max(2, t * 0.34), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        const r = Math.max(1.5, t * (f.gold ? 0.2 : 0.13));
        ctx.fillStyle = gemCol;
        ctx.beginPath();
        ctx.moveTo(cx, cy + bob - r * 1.3);
        ctx.lineTo(cx + r, cy + bob);
        ctx.lineTo(cx, cy + bob + r * 1.3);
        ctx.lineTo(cx - r, cy + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.moveTo(cx, cy + bob - r * 1.3);
        ctx.lineTo(cx + r * 0.55, cy + bob - r * 0.1);
        ctx.lineTo(cx, cy + bob);
        ctx.closePath();
        ctx.fill();
      }
    }

    // edge portals — swirling gateways to the arena stages
    for (const p of this.portals) {
      const cx = px(p.x);
      const cy = py(p.y);
      const rr = Math.max(2, t * (0.85 + Math.sin(performance.now() / 260 + p.x) * 0.12));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, p.cleared ? "#7ee0a8" : "#ff6bf0");
      g.addColorStop(0.6, p.cleared ? "rgba(60,180,120,0.45)" : "rgba(150,40,200,0.5)");
      g.addColorStop(1, "rgba(30,0,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      // preview: tell the player what's on the other side before they commit
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.max(8, t * 0.42)}px system-ui`;
      ctx.fillStyle = p.cleared ? "rgba(150,255,200,0.9)" : "rgba(255,235,255,0.95)";
      const info = ROOM_REWARD[p.reward];
      ctx.fillText(
        p.cleared ? "cleared" : `${info.icon} ${info.label}`,
        cx,
        cy - t * 1.05,
      );
      ctx.strokeStyle = p.cleared ? "rgba(126,224,168,0.9)" : "rgba(255,190,255,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, t * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      // channel dial: fills while you stand in the gateway
      if (this.channel && this.channel.side === p.side) {
        const k = Math.min(1, this.channel.t / PORTAL_HOLD);
        ctx.strokeStyle = "#ffe9a0";
        ctx.lineWidth = Math.max(3, t * 0.16);
        ctx.beginPath();
        ctx.arc(cx, cy, t * 0.78, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.25 + k * 0.5;
        ctx.fillStyle = "#ffe9a0";
        ctx.beginPath();
        ctx.arc(cx, cy, t * (0.15 + k * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // charged exit gate
    if (this.exitOpen && this.mazeExit) {
      const cx = px(this.mazeExit.x);
      const cy = py(this.mazeExit.y);
      const rr = t * (0.8 + Math.sin(performance.now() / 240) * 0.12);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, "#fff0b0");
      g.addColorStop(1, "rgba(255,190,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,240,190,0.95)";
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.max(8, t * 0.45)}px system-ui`;
      ctx.fillText("EXIT", cx, cy - t * 0.85);
      // a beam of light so you can't miss it
      const bg = ctx.createLinearGradient(cx, cy, cx, cy - t * 5);
      bg.addColorStop(0, "rgba(255,230,150,0.45)");
      bg.addColorStop(1, "rgba(255,230,150,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(cx - t * 0.35, cy - t * 5, t * 0.7, t * 5);
      // arrow from the hero toward the exit
      const dx = this.mazeExit.x - this.hx;
      const dy = this.mazeExit.y - this.hy;
      const d = Math.hypot(dx, dy);
      if (d > 2.2) {
        const a = Math.atan2(dy, dx);
        const ax = px(this.hx) + Math.cos(a) * t * 1.4;
        const ay = py(this.hy) + Math.sin(a) * t * 1.4;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(a);
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(performance.now() / 150);
        ctx.fillStyle = "#ffe7a0";
        ctx.beginPath();
        ctx.moveTo(t * 0.4, 0);
        ctx.lineTo(-t * 0.2, -t * 0.25);
        ctx.lineTo(-t * 0.1, 0);
        ctx.lineTo(-t * 0.2, t * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // treasure thief
    if (this.thief) {
      const cx = px(this.thief.x);
      const cy = py(this.thief.y);
      drawSprite("prop-chest", cx, cy, t * 1.3, "#ffd479");
      ctx.fillStyle = "rgba(255,220,140,0.9)";
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.max(8, t * 0.4)}px system-ui`;
      ctx.fillText(`${Math.ceil(this.thief.life)}s`, cx, cy - t * 0.8);
    }

    if (this.phase !== "collect") {
      ctx.fillStyle = `rgba(60,10,90,${0.45 * this.mist})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.hunt > 0) {
      ctx.fillStyle = `rgba(255,120,40,${0.1 + 0.06 * Math.sin(performance.now() / 90)})`;
      ctx.fillRect(0, 0, w, h);
    }

    this.renderActors(ctx, px, py, drawSprite);
    this.renderWarp(ctx, w, h);
    this.renderVignette(ctx, w, h);
  }

  /** red edges when hurt, a heartbeat pulse at low health, gold edges in a gold rush */
  private renderVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const low = this.hp < this.maxHp * 0.3 ? 0.25 + 0.15 * Math.sin(performance.now() / 160) : 0;
    const k = Math.max(this.dmgFlash * 0.6, low);
    const edge = (color: string, a: number) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, color.replace("A", String(a)));
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    };
    if (k > 0.01) edge("rgba(200,20,40,A)", k);
    if (this.powerOn("golden")) edge("rgba(255,200,60,A)", 0.25);
    if (this.freeze > 0) edge("rgba(140,220,255,A)", 0.22);
  }

  /** chests, spikes, teleporters, power-ups, relic and cracked walls */
  private renderFeatures(
    ctx: CanvasRenderingContext2D,
    px: (n: number) => number,
    py: (n: number) => number,
    drawSprite: (k: string, x: number, y: number, s: number, c: string) => void,
  ) {
    const t = this.tile;
    const now = performance.now();
    // cracked walls: jagged lines on the raised top face
    ctx.strokeStyle = "rgba(20,10,10,0.85)";
    ctx.lineWidth = Math.max(1, t * 0.06);
    for (const i of this.cracked) {
      const gx = i % GW;
      const gy = (i - gx) / GW;
      const X = this.ox + gx * t;
      const Y = this.oy + gy * t - t * 0.3;
      ctx.beginPath();
      ctx.moveTo(X + t * 0.2, Y + t * 0.15);
      ctx.lineTo(X + t * 0.45, Y + t * 0.45);
      ctx.lineTo(X + t * 0.35, Y + t * 0.6);
      ctx.lineTo(X + t * 0.7, Y + t * 0.85);
      ctx.moveTo(X + t * 0.45, Y + t * 0.45);
      ctx.lineTo(X + t * 0.8, Y + t * 0.3);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,220,150,${0.12 + 0.08 * Math.sin(now / 300 + gx)})`;
      ctx.fillRect(X, Y, t, t);
    }
    // spike traps
    for (const k of this.spikes) {
      const cx = px(k.x);
      const cy = py(k.y);
      const up = k.ph > 1.7;
      const warn = k.ph > 1.3 && !up;
      ctx.fillStyle = up ? "rgba(120,30,30,0.55)" : warn ? "rgba(200,120,40,0.35)" : "rgba(0,0,0,0.3)";
      ctx.fillRect(cx - t * 0.42, cy - t * 0.42, t * 0.84, t * 0.84);
      ctx.fillStyle = up ? "#e8e0d8" : "#6a5a50";
      const sz = up ? t * 0.22 : t * 0.07;
      for (let a = -1; a <= 1; a += 2)
        for (let b = -1; b <= 1; b += 2) {
          const sx = cx + a * t * 0.2;
          const sy = cy + b * t * 0.2;
          ctx.beginPath();
          ctx.moveTo(sx - t * 0.08, sy + t * 0.06);
          ctx.lineTo(sx, sy + t * 0.06 - sz);
          ctx.lineTo(sx + t * 0.08, sy + t * 0.06);
          ctx.closePath();
          ctx.fill();
        }
    }
    // teleporter pair
    for (const tp of this.teleports) {
      const cx = px(tp.x);
      const cy = py(tp.y);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.55);
      for (let r = 0; r < 3; r++) {
        ctx.strokeStyle = `rgba(150,230,255,${0.8 - r * 0.22})`;
        ctx.lineWidth = Math.max(1.5, t * 0.07);
        ctx.beginPath();
        ctx.arc(0, 0, t * (0.18 + r * 0.14 + ((now / 900) % 0.14)), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    // chests
    for (const c of this.chestsOnMap) {
      const cx = px(c.x);
      const cy = py(c.y);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + t * 0.3, t * 0.4, t * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = c.open > 0 ? Math.max(0, 1 - c.open) : 1;
      const bob = c.open > 0 ? -c.open * t : Math.sin(now / 400 + c.x) * t * 0.04;
      drawSprite("prop-chest", cx, cy + bob, t * 1.05, "#ffd479");
      ctx.globalAlpha = 1;
      if (!c.open) {
        ctx.fillStyle = `rgba(255,220,120,${0.25 + 0.2 * Math.sin(now / 250)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, t * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // power-ups float in a coloured bubble, blinking when about to vanish
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pu of this.powerUps) {
      if (pu.life < 3 && Math.floor(now / 120) % 2) continue;
      const def = POWERS[pu.id];
      const cx = px(pu.x);
      const cy = py(pu.y) + Math.sin(now / 300 + pu.x) * t * 0.08;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.7);
      g.addColorStop(0, def.color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(20,10,30,0.8)";
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `${Math.max(9, t * 0.48)}px system-ui`;
      ctx.fillText(def.icon, cx, cy + 1);
    }
    // the relic
    if (this.relic) {
      const cx = px(this.relic.x);
      const cy = py(this.relic.y) + Math.sin(now / 260) * t * 0.1;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 1.2);
      g.addColorStop(0, "rgba(255,240,180,0.8)");
      g.addColorStop(1, "rgba(255,200,80,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `${Math.max(12, t * 0.8)}px system-ui`;
      ctx.fillText("🏺", cx, cy);
    }
    ctx.textBaseline = "alphabetic";
  }

  /** Full-screen flash + rings when you slip through a gateway either way. */
  private renderWarp(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (this.warp <= 0) return;
    const k = this.warp; // 1 -> 0
    const cx = w / 2;
    const cy = h / 2;
    ctx.save();
    ctx.globalAlpha = k * 0.55;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    if (this.warpDir === "in") {
      g.addColorStop(0, this.warpColor);
      g.addColorStop(1, "rgba(10,0,25,0.95)");
    } else {
      g.addColorStop(0, "rgba(10,0,25,0.1)");
      g.addColorStop(1, this.warpColor);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = k;
    ctx.strokeStyle = this.warpColor;
    for (let i = 0; i < 3; i++) {
      const p = this.warpDir === "in" ? 1 - k : k;
      const r = Math.max(w, h) * (0.12 + (p + i * 0.22) * 0.55);
      ctx.lineWidth = Math.max(2, 8 * k);
      ctx.globalAlpha = k * (0.7 - i * 0.2);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private renderArena(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    px: (n: number) => number,
    py: (n: number) => number,
    drawSprite: (k: string, x: number, y: number, s: number, c: string) => void,
  ) {
    const t = this.tile;
    ctx.fillStyle = this.roomDef.floor;
    ctx.fillRect(0, 0, w, h);
    // stone floor
    ctx.fillStyle = this.roomDef.floor;
    ctx.fillRect(this.ox + t, this.oy + t, t * (GW - 2), t * (GH - 2));
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    for (let x = 1; x <= GW - 1; x++) {
      ctx.beginPath();
      ctx.moveTo(this.ox + x * t, this.oy + t);
      ctx.lineTo(this.ox + x * t, this.oy + (GH - 1) * t);
      ctx.stroke();
    }
    for (let y = 1; y <= GH - 1; y++) {
      ctx.beginPath();
      ctx.moveTo(this.ox + t, this.oy + y * t);
      ctx.lineTo(this.ox + (GW - 1) * t, this.oy + y * t);
      ctx.stroke();
    }
    // border walls
    ctx.fillStyle = this.roomDef.wall;
    ctx.fillRect(this.ox, this.oy, t * GW, t);
    ctx.fillRect(this.ox, this.oy + (GH - 1) * t, t * GW, t);
    ctx.fillRect(this.ox, this.oy, t, t * GH);
    ctx.fillRect(this.ox + (GW - 1) * t, this.oy, t, t * GH);
    // pillars
    for (const [x, y] of this.pillars) drawSprite("prop-rocks", px(x), py(y), t * 1.4, "#3a2c5c");
    // breakable crates and solid cover
    for (const c of this.crates) {
      const cx = px(c.x) + (c.flash > 0 ? Math.sin(performance.now() / 25) * 2.5 * c.flash : 0);
      const cy = py(c.y);
      drawSprite(c.cover ? "prop-pillar" : "prop-crate", cx, cy, t * (c.cover ? 1.6 : 1.3), "#8a6a3a");
      if (c.flash > 0) {
        ctx.globalAlpha = c.flash * 0.55;
        ctx.fillStyle = "#ff5c5c";
        ctx.beginPath();
        ctx.arc(cx, cy, t * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (c.hp < c.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(cx - t * 0.5, cy - t * 0.85, t, 3);
        ctx.fillStyle = "#ffcf6b";
        ctx.fillRect(cx - t * 0.5, cy - t * 0.85, t * (c.hp / c.maxHp), 3);
      }
    }

    // way back to the labyrinth, on the far side from where you came in
    if (this.exitGate) {
      const cx = px(this.exitGate.x);
      const cy = py(this.exitGate.y);
      const rr = Math.max(2, t * (0.8 + Math.sin(performance.now() / 300) * 0.1));
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, "#8ef0d0");
      g.addColorStop(0.6, "rgba(60,190,150,0.4)");
      g.addColorStop(1, "rgba(0,40,30,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(200,255,235,0.85)";
      ctx.font = `bold ${Math.max(9, t * 0.5)}px system-ui`;
      ctx.textAlign = "center";
      ctx.fillText("EXIT", cx, cy - t * 0.9);
    }

    ctx.fillStyle = `rgba(70,20,110,${0.25 * this.mist})`;
    ctx.fillRect(0, 0, w, h);
  }

  private renderActors(
    ctx: CanvasRenderingContext2D,
    px: (n: number) => number,
    py: (n: number) => number,
    drawSprite: (k: string, x: number, y: number, s: number, c: string) => void,
  ) {
    const t = this.tile;

    for (const tr of this.iceTraps) {
      ctx.globalAlpha = Math.min(0.5, tr.life / 8);
      ctx.fillStyle = "#9fe8ff";
      ctx.beginPath();
      ctx.arc(px(tr.x), py(tr.y), t * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // afterimages from dashing / speed
    for (const tr of this.trail) {
      ctx.globalAlpha = Math.max(0, tr.life * 2);
      drawSprite("hero", px(tr.x), py(tr.y), t * 1.5, "#c08bff");
    }
    ctx.globalAlpha = 1;

    for (const s of this.allFoes()) {
      if (s.dead > 0) {
        // devoured shadows: a pair of eyes waits at home until it re-forms
        if (this.mode === "maze" && s.dead < 7) {
          const ex = px(s.home.x);
          const ey = py(s.home.y);
          ctx.fillStyle = s.color;
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(performance.now() / 200);
          for (const o of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(ex + o * t * 0.14, ey, t * 0.09, t * 0.13, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          ctx.font = `bold ${Math.max(8, t * 0.35)}px system-ui`;
          ctx.textAlign = "center";
          ctx.fillText(`${Math.ceil(s.dead)}`, ex, ey - t * 0.4);
        }
        continue;
      }
      const sx = px(s.x);
      const sy = py(s.y);
      // contact shadow
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + t * 0.55, t * 0.45, t * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      // role ring: red chaser, cyan ambusher, gold treasure guardian
      const roleColor =
        s.kind === "hunter"
          ? "#ff5c7a"
          : s.kind === "seer"
            ? "#7fe4ff"
            : s.kind === "warden"
              ? "#ffd479"
              : "#c08bff";
      ctx.strokeStyle = roleColor;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, t * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const blink = this.hunt > 0 && this.hunt < 2 && Math.floor(performance.now() / 110) % 2 === 0;
      ctx.globalAlpha = this.freeze > 0 ? 0.55 : this.hunt > 0 ? (blink ? 1 : 0.75) : 1;
      if (this.hunt > 0 && !blink) ctx.filter = "hue-rotate(180deg) saturate(0.6) brightness(1.2)";
      drawSprite(s.art, sx, sy, t * 1.5, s.color);
      ctx.filter = "none";
      if (s.flash) {
        ctx.globalAlpha = s.flash * 0.7;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(sx, sy, t * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (s.hp < s.maxHp) {
        const bw = t * 1.0;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(sx - bw / 2, sy - t * 0.95, bw, Math.max(2, t * 0.1));
        ctx.fillStyle = s.hp / s.maxHp > 0.4 ? "#7ee0a8" : "#ff5c7a";
        ctx.fillRect(sx - bw / 2, sy - t * 0.95, (bw * Math.max(0, s.hp)) / s.maxHp, Math.max(2, t * 0.1));
      }
      if (this.hunt > 0) {
        ctx.fillStyle = "rgba(120,180,255,0.85)";
        ctx.font = `bold ${Math.max(8, t * 0.5)}px system-ui`;
        ctx.textAlign = "center";
        ctx.fillText("!", sx, sy - t * 0.7);
      }
      ctx.globalAlpha = 1;
      if (this.freeze > 0) {
        ctx.strokeStyle = "#8fe6ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px(s.x), py(s.y), Math.max(1, t * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (const mn of this.minions) drawSprite("voidling", px(mn.x), py(mn.y), t * 1.1, "#a06bff");
    if (this.boss)
      drawSprite(this.boss.art, px(this.boss.x), py(this.boss.y), t * 2.6, this.boss.color);

    const hx = px(this.hx);
    const hy = py(this.hy);
    if (this.ghostTwin) {
      ctx.globalAlpha = 0.4;
      drawSprite("hero", px(this.ghostTwin.x), py(this.ghostTwin.y), t * 1.4, "#9fe8ff");
      ctx.globalAlpha = 1;
    }
    if (this.hunt > 0) {
      const rr = t * (1.1 + 0.15 * Math.sin(performance.now() / 110));
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, rr);
      g.addColorStop(0, "rgba(255,220,120,0.55)");
      g.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(hx, hy + t * 0.6, t * 0.45, t * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = this.ghost > 0 ? 0.45 : this.iframes > 0 && this.dashT <= 0 ? 0.6 : 1;
    drawSprite("hero", hx, hy, t * (this.hunt > 0 ? 1.9 : 1.6), "#c08bff");
    ctx.globalAlpha = 1;
    if (this.shield) {
      ctx.strokeStyle = `rgba(159,232,255,${0.6 + 0.3 * Math.sin(performance.now() / 180)})`;
      ctx.lineWidth = Math.max(2, t * 0.08);
      ctx.beginPath();
      ctx.arc(hx, hy, t * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.powerOn("magnet")) {
      ctx.strokeStyle = "rgba(255,124,156,0.35)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, t * (3.2 + 0.1 * Math.sin(performance.now() / 120)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const a of this.arrows) {
      const ax = px(a.x);
      const ay = py(a.y);
      const len = Math.hypot(a.vx, a.vy) || 1;
      ctx.strokeStyle = "rgba(160,235,255,0.95)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - (a.vx / len) * t * 0.6, ay - (a.vy / len) * t * 0.6);
      ctx.stroke();
    }
    if (this.nova > 0) {
      const k = 1 - this.nova / 0.7;
      const r = t * 6.5 * (0.25 + k * 0.85);
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = this.novaColor;
      ctx.lineWidth = Math.max(3, t * 0.35);
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, 0.35 - k * 0.35);
      ctx.fillStyle = this.novaColor;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.swing > 0 && this.weapon === "sword") {
      ctx.strokeStyle = "rgba(255,225,150,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const a = Math.atan2(this.fy, this.fx);
      ctx.arc(hx, hy, Math.max(2, t * 1.3), a - 0.9, a + 0.9);
      ctx.stroke();
    }

    for (const q of this.particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(px(q.x), py(q.y), Math.max(1, t * q.size * (0.5 + q.life / q.max)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.font = `900 ${Math.max(10, t * 0.7)}px "Lilita One", system-ui`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.strokeText(f.text, px(f.x), py(f.y));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, px(f.x), py(f.y));
    }
    ctx.globalAlpha = 1;
  }
}
