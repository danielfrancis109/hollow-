import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageBackdrop, Gauge } from "@/components/game/ui";
import { useProfile } from "@/hooks/use-profile";
import { spriteUrl } from "@/game/sprites";
import { playSfx } from "@/game/sfx";
import essenceArt from "@/assets/merge-essence-shard.png";
import type { Profile } from "@/game/storage";
import {
  BASE_ABILITY_SLOTS,
  CELLS,
  COLS,
  ENERGY_MAX,
  ESSENCE_SHARD_CHANCE,
  ESSENCE_SHARD_EVERY,
  ESSENCE_SHARD_VALUE,
  FAMILIES,
  INSTANT_SHARDS,
  INVENTORY_MAX,
  MERGE_GOALS,
  MILESTONES,
  RELIC_SHARDS,
  REQUEST_MAX_SLOTS,
  REQUEST_SLOT_GEMS,
  SLOT_GEM_COST,
  SHARD_MINUTES,
  activeFamilies,
  canFill,
  consumeRequest,
  crateLeft,
  energyIn,
  familyActive,
  familyById,
  familyProgress,
  fmtTime,
  freeCellNear,
  goalProgress,
  loadMerge,
  makeCrate,
  hasCrate,
  masteryEffects,
  onBoard,
  reqLabel,
  reqMet,
  reqProgress,
  revealedFamilies,
  rewardText,
  rollRequest,
  saveMerge,
  sellValue,
  CASHOUT_COUNT,
  CASHOUTS_PER_CRATE,
  cashoutValue,
  cashoutsDone,
  crateSaleValue,
  crateSellable,
  crateSold,
  sellCrate,
  allCratesSold,
  countFinal,
  finalTier,
  takeFinals,
  settleMerge,
  shardById,
  speedUpCrates,
  grantSpeedups,
  skipsLeft,
  skipResetIn,
  SKIP_LIMIT,
  SPEEDUPS,
  SPEEDUP_GEMS,
  type SpeedupMin,
  tierArt,
  tierName,
  xpToNext,
  type Cell,
  type FamilyDef,
  type GameProgress,
  type MergeState,
  type Request,
  type Req,
} from "@/game/merge";
import {
  ALBUM,
  addEssence,
  addPieces,
  albumTotals,
  claimChest,
  essenceForChallengeLevel,
  essenceForMerge,
  essenceForRequest,
  essenceForTarget,
  loadCollection,
  saveCollection,
  type AlbumPage,
  type CollectionState,
  type PieceSource,
} from "@/game/collection";
import { AlbumPanel, CollectionMeter } from "@/components/game/AlbumPanel";
import { grantEnergyBox, grantEnergyCrate } from "@/game/energyChallenge";
import { EnergyChallenge } from "@/components/game/EnergyChallenge";
import coinArt from "@/assets/pickup-coin.png";

export const Route = createFileRoute("/merge")({
  head: () => ({
    meta: [
      { title: "Hollow Bazaar — Merge Progression" },
      {
        name: "description",
        content:
          "Tap Supply Crates, spend energy, fill Requests for relic shards and merge families to mastery for permanent Hollow Run power.",
      },
      { property: "og:title", content: "Hollow Bazaar — Merge Progression" },
      {
        property: "og:description",
        content:
          "A merge board wired into campaign stages, lifetime kills, bosses and survival waves. Master families for permanent hero upgrades.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MergePage,
});

type Tab = "board" | "challenge" | "collections";
type Sub = "sets" | "album" | "milestones" | "goals";

function progressOf(p: Profile): GameProgress {
  return {
    level: p.heroLevel,
    stage: p.unlockedLevel,
    kills: p.lifetimeKills ?? 0,
    bosses: p.lifetimeBosses ?? 0,
    survivalWave: p.bestSurvivalWave ?? 0,
    savageWave: p.bestSavageWave ?? 0,
    superWave: p.bestSuperWave ?? 0,
  };
}

interface Discovery {
  fam: string;
  tier: number;
}

/** make sure at least one Supply Crate is on the board — several may coexist */
function ensureCrate(s: MergeState): MergeState {
  if (s.board.some((c) => c !== null && c.kind === "crate")) return s;
  const board = s.board.slice();
  const slot = board.findIndex((c) => c === null);
  if (slot < 0) return s;
  board[slot] = makeCrate(s.unlocked[0] ?? "supply");
  return { ...s, board };
}


function crateIndexOf(board: Cell[]) {
  return board.findIndex((c) => c !== null && c.kind === "crate");
}

/** a random empty cell, so produced items scatter across the board */
function randomFreeCell(board: Cell[]) {
  const open: number[] = [];
  board.forEach((c, i) => {
    if (c === null) open.push(i);
  });
  if (!open.length) return -1;
  return open[Math.floor(Math.random() * open.length)]!;
}

function MergePage() {
  const { profile, update } = useProfile();
  const [state, setState] = useState<MergeState | null>(null);
  const [sel, setSel] = useState<{ zone: "board" | "inv"; i: number } | null>(null);
  const [sellMode, setSellMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pop, setPop] = useState<number | null>(null);
  // juice: items fly out of the crate, merges burst, idle boards hint at a pair
  const [fly, setFly] = useState<{ to: number; dx: number; dy: number } | null>(null);
  const [burst, setBurst] = useState<number | null>(null);
  const [hint, setHint] = useState<[number, number] | null>(null);
  // floating callouts ("Combo x3", "+1 ⚡ Lucky!") pinned to a board cell or the screen centre
  const [floaters, setFloaters] = useState<{ id: number; text: string; x: number; y: number; color: string }[]>([]);
  // gold coins flying from a served order to the purse
  const [coinFx, setCoinFx] = useState<{ id: number; x: number; y: number; tx: number; ty: number; d: number }[]>([]);
  const [newCell, setNewCell] = useState<number | null>(null);
  const [focusOrder, setFocusOrder] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<{ title: string; sub: string; icon: string } | null>(null);
  const [energyOpen, setEnergyOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [undo, setUndo] = useState<{ zone: "board" | "inv"; i: number; cell: Cell; gold: number } | null>(null);
  const [coach, setCoach] = useState(0);
  const comboRef = useRef({ n: 0, last: 0 });
  const serveTimes = useRef<number[]>([]);
  const fxId = useRef(1);
  const purseRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<Tab>("board");
  const [sub, setSub] = useState<Sub>("sets");
  const [discovery, setDiscovery] = useState<Discovery | null>(null);
  const [mastery, setMastery] = useState<string | null>(null);
  const [unlockFx, setUnlockFx] = useState<string | null>(null);
  const [openFam, setOpenFam] = useState<string | null>(null);
  const [crateIdx, setCrateIdx] = useState<number | null>(null);
  const [col, setCol] = useState<CollectionState | null>(null);
  const colRef = useRef<CollectionState | null>(null);
  const [pageDone, setPageDone] = useState<AlbumPage | null>(null);
  const [invOpen, setInvOpen] = useState(false);
  const [chestFx, setChestFx] = useState<string | null>(null);
  const [shardFx, setShardFx] = useState<number | null>(null);
  const [, tick] = useState(0);
  const toastTimer = useRef<number | null>(null);
  const stateRef = useRef<MergeState | null>(null);
  const tapCrateRef = useRef<((i: number) => void) | null>(null);
  const awardRef = useRef<((e: number, src: PieceSource, d: number) => void) | null>(null);

  useEffect(() => {
    setState(ensureCrate(settleMerge(loadMerge())));
  }, []);

  // crate + energy clocks keep running in real time
  useEffect(() => {
    const t = window.setInterval(() => {
      setState((s) => (s ? settleMerge(s) : s));
      tick((n) => n + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    stateRef.current = state;
    if (state) saveMerge(state);
  }, [state]);

  // after a few idle seconds, wiggle a pair that can merge (like a nudge from a shopkeeper)
  const boardKey = state ? state.board.map((c) => (c && c.kind === "item" ? `${c.fam}:${c.tier}` : c ? c.kind : "")).join("|") : "";
  useEffect(() => {
    setHint(null);
    if (!state) return;
    const t = window.setTimeout(() => {
      const b = stateRef.current?.board ?? [];
      const seen = new Map<string, number>();
      for (let i = 0; i < b.length; i++) {
        const c = b[i];
        if (!c || c.kind !== "item") continue;
        if (c.tier >= familyById(c.fam).tiers.length - 1) continue;
        const k = `${c.fam}:${c.tier}`;
        const j = seen.get(k);
        if (j !== undefined) {
          setHint([j, i]);
          return;
        }
        seen.set(k, i);
      }
    }, 4500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardKey]);

  // shared Merge Essence / Album progress (both merge modes feed this)
  useEffect(() => {
    const c = loadCollection();
    colRef.current = c;
    setCol(c);
  }, []);

  useEffect(() => {
    if (col) saveCollection(col);
  }, [col]);

  const prog = useMemo(() => (profile ? progressOf(profile) : null), [profile]);

  // celebrate families whose gates have just been cleared and drop their crate
  useEffect(() => {
    if (!state || !prog) return;
    const now = activeFamilies(state, prog).map((f) => f.id);
    const fresh = now.find((id) => !state.unlocked.includes(id));
    if (fresh) {
      setState((s) => {
        if (!s) return s;
        const board = s.board.slice();
        const slot = randomFreeCell(board);
        if (slot >= 0 && !hasCrate(board, fresh)) board[slot] = makeCrate(fresh);
        return { ...s, board, unlocked: [...s.unlocked, fresh] };
      });
      setUnlockFx(fresh);
    }
  }, [state, prog]);


  const flash = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const bump = useCallback((idx: number, merged = false) => {
    setPop(idx);
    window.setTimeout(() => setPop((p) => (p === idx ? null : p)), 260);
    if (merged && idx >= 0) {
      setBurst(idx);
      window.setTimeout(() => setBurst((b) => (b === idx ? null : b)), 560);
    }
  }, []);

  /** a callout floating up from a board cell (or the middle of the screen) */
  const floatText = useCallback((text: string, color: string, cell?: number) => {
    let x = window.innerWidth / 2,
      y = window.innerHeight * 0.45;
    if (cell !== undefined) {
      const el = document.querySelector(`[data-zone="board"][data-idx="${cell}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top;
      }
    }
    const id = fxId.current++;
    setFloaters((f) => [...f.slice(-5), { id, text, x, y, color }]);
    window.setTimeout(() => setFloaters((f) => f.filter((v) => v.id !== id)), 1100);
  }, []);

  /** a shower of coins from an element to the gold purse */
  const flyCoins = useCallback((from: Element | null, n = 8) => {
    const to = purseRef.current?.getBoundingClientRect();
    const fr = from?.getBoundingClientRect();
    if (!to || !fr) return;
    const items = Array.from({ length: n }, (_, k) => ({
      id: fxId.current++,
      x: fr.left + fr.width / 2 + (Math.random() - 0.5) * fr.width * 0.6,
      y: fr.top + fr.height * 0.4 + (Math.random() - 0.5) * 30,
      tx: to.left + to.width * 0.25,
      ty: to.top + to.height / 2,
      d: k * 45,
    }));
    setCoinFx((c) => [...c, ...items]);
    window.setTimeout(() => setCoinFx((c) => c.filter((v) => !items.some((it) => it.id === v.id))), 1300);
  }, []);

  const buzz = useCallback((ms = 12) => {
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* no haptics */
    }
  }, []);

  /** everything that follows a successful merge: sound, haptics, combos, lucky energy, NEW badge */
  const afterMerge = useCallback(
    (idx: number, fam: string, tier: number, before: MergeState) => {
      bump(idx, true);
      buzz(tier >= 4 ? 30 : 12);
      playSfx(tier >= 4 ? "levelup" : "coin");
      if (!(before.discovered[fam] ?? []).includes(tier)) {
        setNewCell(idx);
        window.setTimeout(() => setNewCell((c) => (c === idx ? null : c)), 4000);
      }
      const now = Date.now();
      const c = comboRef.current;
      c.n = now - c.last < 2600 ? c.n + 1 : 1;
      c.last = now;
      const best = Number(localStorage.getItem("hrh.bz.bestCombo") ?? 0);
      if (c.n > best) {
        try {
          localStorage.setItem("hrh.bz.bestCombo", String(c.n));
        } catch {
          /* storage blocked */
        }
      }
      const combo = c.n;
      const lucky = Math.random() < 0.06;
      window.setTimeout(() => {
        if (combo >= 3) floatText(`Combo ×${combo}! +${combo} XP`, "#ffe07a", idx);
        if (lucky) floatText("Lucky! +1 ⚡", "#9fe8ff", idx);
        if (combo >= 3 || lucky)
          setState((s) => {
            if (!s) return s;
            let next = s;
            if (combo >= 3) {
              next = { ...next, xp: next.xp + combo };
              while (next.xp >= xpToNext(next.level)) next = { ...next, xp: next.xp - xpToNext(next.level), level: next.level + 1 };
            }
            if (lucky) next = { ...next, energy: next.energy + 1 };
            return next;
          });
      }, 0);
    },
    [bump, buzz, floatText],
  );

  const grantXp = useCallback((s: MergeState, amount: number): MergeState => {
    let next = { ...s, xp: s.xp + amount };
    while (next.xp >= xpToNext(next.level)) {
      next = { ...next, xp: next.xp - xpToNext(next.level), level: next.level + 1 };
    }
    return next;
  }, []);

  /** record a first-time tier and fire the discovery / mastery celebrations */
  const discover = useCallback((s: MergeState, fam: string, tier: number): MergeState => {
    const found = s.discovered[fam] ?? [];
    if (found.includes(tier)) return s;
    const discovered = { ...s.discovered, [fam]: [...found, tier].sort((a, b) => a - b) };
    setDiscovery({ fam, tier });
    const def = familyById(fam);
    const mastered =
      tier === def.tiers.length - 1 && !s.mastered.includes(fam)
        ? [...s.mastered, fam]
        : s.mastered;
    if (mastered !== s.mastered) window.setTimeout(() => setMastery(fam), 900);
    return { ...s, discovered, mastered };
  }, []);

  /** apply a goal / request payout that can hand out several resource types */
  const payout = useCallback(
    (
      s: MergeState,
      r: {
        coins?: number;
        xp?: number;
        gems?: number;
        energy?: number;
        speedupMin?: number;
        shard?: { id: (typeof RELIC_SHARDS)[number]["id"]; amount: number };
        crate?: string;
        ecrate?: number;
        ebox?: number;
        item?: { fam: string; tier: number };
      },
    ): MergeState => {
      let next: MergeState = {
        ...s,
        // reward energy may push past the 50 cap — only the timer stops at 50
        energy: s.energy + (r.energy ?? 0),
        gems: s.gems + (r.gems ?? 0),
      };
      if (r.shard) {
        next = {
          ...next,
          relicShards: {
            ...next.relicShards,
            [r.shard.id]: next.relicShards[r.shard.id] + r.shard.amount,
          },
        };
      }
      if (r.speedupMin) next = grantSpeedups(next, r.speedupMin);
      if (r.ecrate) {
        grantEnergyCrate(r.ecrate);
        flash(`+${r.ecrate} Energy Generator in your Energy Stash`);
      }
      if (r.ebox !== undefined) {
        grantEnergyBox(r.ebox);
        flash("Energy Box added to your Energy Stash");
      }

      if (r.crate || r.item) {
        const board = next.board.slice();
        if (r.crate) {
          // a crate reward lands as a brand new crate on the board
          const slot = randomFreeCell(board);
          if (slot >= 0 && !hasCrate(board, r.crate)) board[slot] = makeCrate(r.crate);
        }

        if (r.item) {
          const slot = randomFreeCell(board);
          if (slot >= 0) board[slot] = { kind: "item", fam: r.item.fam, tier: r.item.tier };
        }
        next = { ...next, board };
      }

      if (r.coins) update((p) => ({ ...p, coins: p.coins + r.coins! }));
      if (r.xp) next = grantXp(next, r.xp);
      return next;
    },
    [grantXp, update],
  );

  /**
   * The shared collection hook: every merge, Request and challenge target on
   * either board banks Merge Essence and may drop Album Pieces.
   */
  const award = useCallback(
    (essence: number, source: PieceSource, difficulty: number) => {
      const cur = colRef.current;
      if (!cur) return;
      let next = addEssence(cur, essence);
      // Album Pieces are earned ONLY by filling the Collection Meter: one piece
      // per meter fill. Nothing else drops pieces any more.
      const pieces = Math.max(0, next.pending - cur.pending);
      void source;
      void difficulty;
      let finished: AlbumPage[] = [];
      if (pieces > 0) {
        const res = addPieces(next, pieces);
        next = res.state;
        finished = res.finished;
      }
      if (finished.length) {
        next = { ...next, pagesDone: [...next.pagesDone, ...finished.map((p) => p.id)] };
        setState((s) => (s ? finished.reduce((acc, p) => payout(acc, p.reward), s) : s));
        setPageDone(finished[finished.length - 1]!);
      }
      colRef.current = next;
      setCol(next);
    },
    [payout],
  );

  useEffect(() => {
    awardRef.current = award;
  }, [award]);

  const claimCollectionChest = useCallback(() => {
    const cur = colRef.current;
    if (!cur || cur.pending <= 0) return;
    const { state: nextCol, reward } = claimChest(cur);
    colRef.current = nextCol;
    setCol(nextCol);
    if (reward) {
      setState((s) => (s ? payout(s, reward) : s));
      setChestFx(rewardText(reward));
    }
  }, [payout, flash]);

  /** the challenge board spends the same energy pool as the bazaar */
  const spendEnergy = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.energy <= 0) return false;
    setState((s) => (s && s.energy > 0 ? { ...s, energy: s.energy - 1 } : s));
    return true;
  }, []);

  /** tap a Supply Crate sitting on the board: 1 energy + 1 hidden charge */
  const tapCrate = useCallback(
    (idx: number) => {
      setState((s) => {
        if (!s) return s;
        const c = s.board[idx];
        if (!c || c.kind !== "crate") return s;
        const f = familyById(c.fam);
        if (c.readyAt !== null) {
          setCrateIdx(idx);
          return s;
        }
        if (s.energy <= 0) {
          flash("Out of energy — it refills 1 every 2 minutes.");
          return s;
        }
        const slot = randomFreeCell(s.board);
        if (slot < 0) {
          flash("Board is full — merge, sell or deliver something.");
          return s;
        }
        const board = s.board.slice();
        const taps = c.taps - 1;
        board[idx] =
          taps > 0
            ? { ...c, taps }
            : { ...c, taps: 0, readyAt: Date.now() + f.producer.rechargeMin * 60_000 };
        const tier = Math.floor(Math.random() * (f.producer.maxTier + 1));
        board[slot] = { kind: "item", fam: f.id, tier };
        bump(slot);
        playSfx("pickup");
        buzz(8);
        // the new item arcs out of the crate into its cell
        setFly({ to: slot, dx: (idx % COLS) - (slot % COLS), dy: Math.floor(idx / COLS) - Math.floor(slot / COLS) });
        window.setTimeout(() => setFly((v) => (v && v.to === slot ? null : v)), 480);
        setSel(null);
        return discover({ ...s, board, energy: s.energy - 1 }, f.id, tier);
      });
    },
    [flash, bump, discover],
  );

  /** the single crate can be retuned to any unlocked family */
  tapCrateRef.current = tapCrate;

  const setCrateFamily = useCallback(
    (fam: string) => {
      setState((s) => {
        if (!s) return s;
        const board = s.board.slice();
        const ci = crateIndexOf(board);
        if (ci < 0) return s;
        const c = board[ci];
        if (!c || c.kind !== "crate" || c.fam === fam) return s;
        board[ci] = { kind: "crate", fam, taps: c.taps, readyAt: c.readyAt };
        flash(`${familyById(fam).producer.name} loaded.`);
        return { ...s, board };
      });
    },
    [flash],
  );

  const spendShards = useCallback(
    (idx: number, all: boolean) => {
      setState((s) => {
        if (!s) return s;
        const c = s.board[idx];
        if (!c || c.kind !== "crate" || c.readyAt === null) return s;
        const f = familyById(c.fam);
        if (all) {
          if (s.shards < INSTANT_SHARDS) {
            flash(`Need ${INSTANT_SHARDS} time shards.`);
            return s;
          }
          const board = s.board.slice();
          board[idx] = { ...c, taps: f.producer.taps, readyAt: null };
          flash(`${f.producer.name} recharged.`);
          setCrateIdx(null);
          return { ...s, shards: s.shards - INSTANT_SHARDS, board };
        }
        if (s.shards < 1) {
          flash("No time shards — bosses and deep waves drop them.");
          return s;
        }
        const readyAt = c.readyAt - SHARD_MINUTES * 60_000;
        const done = readyAt <= Date.now();
        const board = s.board.slice();
        board[idx] = done ? { ...c, taps: f.producer.taps, readyAt: null } : { ...c, readyAt };
        flash(`−${SHARD_MINUTES} min`);
        if (done) setCrateIdx(null);
        return { ...s, shards: s.shards - 1, board };
      });
    },
    [flash],
  );

  const sell = useCallback(
    (zone: "board" | "inv", i: number) => {
      setState((s) => {
        if (!s) return s;
        const cell = zone === "board" ? s.board[i] : s.inventory[i];
        if (!cell) return s;
        if (cell.kind === "crate" && zone === "board") {
          // dispose of an unused tappable producer
          const board = s.board.slice();
          board[i] = null;
          flash(`${familyById(cell.fam).producer.name} disposed.`);
          setSel(null);
          return { ...s, board };
        }
        if (cell.kind === "essence") {
          flash("Tap the Essence Shard to collect it.");
          return s;
        }
        if (cell.kind !== "item") return s;
        const gold = sellValue(cell.fam, cell.tier);
        update((p) => ({ ...p, coins: p.coins + gold }));
        flash(`Sold ${tierName(cell.fam, cell.tier)} · +${gold}g`);
        playSfx("coin");
        setUndo({ zone, i, cell, gold });
        setSel(null);
        if (zone === "board") {
          const board = s.board.slice();
          board[i] = null;
          return { ...s, board };
        }
        const inventory = s.inventory.slice();
        inventory[i] = null;
        return { ...s, inventory };
      });
    },
    [flash, update],
  );

  /** trade 3 final forms of a family for a gold payout */
  const cashOut = useCallback(
    (fam: string) => {
      setState((s) => {
        if (!s) return s;
        if (crateSold(s, fam)) {
          flash(`${familyById(fam).name} crate is already sold.`);
          return s;
        }
        if (cashoutsDone(s, fam) >= CASHOUTS_PER_CRATE) {
          flash(`${familyById(fam).name} crate is spent — sell it for gold.`);
          return s;
        }
        if (countFinal(s, fam) < CASHOUT_COUNT) {
          flash(`Need ${CASHOUT_COUNT} ${tierName(fam, finalTier(fam))}.`);
          return s;
        }
        const gold = cashoutValue(fam);
        update((p) => ({ ...p, coins: p.coins + gold }));
        flash(`Cashed ${familyById(fam).name} set · +${gold}g`);
        setSel(null);
        const next = takeFinals(s, fam);
        return {
          ...next,
          cashouts: { ...next.cashouts, [fam]: cashoutsDone(s, fam) + 1 },
        };
      });
    },
    [flash, update],
  );

  /** sell a spent crate once all 3 of its sets have been cashed */
  const sellCrateOff = useCallback(
    (fam: string) => {
      setState((s) => {
        if (!s) return s;
        if (!crateSellable(s, fam)) return s;
        const gold = crateSaleValue(fam);
        update((p) => ({ ...p, coins: p.coins + gold }));
        const next = sellCrate(s, fam);
        flash(
          allCratesSold(next)
            ? `Bazaar complete — Divine Touch unlocked! +${gold}g`
            : `Sold the ${familyById(fam).name} crate · +${gold}g`,
        );
        setSel(null);
        return next;
      });
    },
    [flash, update],
  );


  /** Tap a loose Essence Shard on the board to bank it. */
  const collectEssence = useCallback(
    (idx: number, amount: number) => {
      setState((s) => {
        if (!s) return s;
        const cell = s.board[idx];
        if (!cell || cell.kind !== "essence") return s;
        const board = s.board.slice();
        board[idx] = null;
        return { ...s, board };
      });
      awardRef.current?.(amount, "merge", 4);
      setShardFx(amount);
    },
    [],
  );



  const tapSlot = useCallback(
    (zone: "board" | "inv", idx: number) => {
      const current = zone === "board" ? state?.board[idx] : state?.inventory[idx];
      if (current && current.kind === "essence" && zone === "board") {
        collectEssence(idx, current.amount);
        return;
      }
      if (current && current.kind === "crate" && zone === "board") {
        tapCrate(idx);
        return;
      }
      if (sellMode) {
        sell(zone, idx);
        return;
      }
      setState((s) => {
        if (!s) return s;
        const read = (z: "board" | "inv", i: number) =>
          z === "board" ? s.board[i] : s.inventory[i];
        const cell = read(zone, idx);
        if (!sel) {
          if (cell) setSel({ zone, i: idx });
          return s;
        }
        if (sel.zone === zone && sel.i === idx) {
          setSel(null);
          return s;
        }
        const src = read(sel.zone, sel.i);
        if (!src || src.kind === "crate" || src.kind === "essence") {
          setSel(null);
          return s;
        }
        if (cell && (cell.kind === "crate" || cell.kind === "essence")) {
          setSel(null);
          return s;
        }
        const board = s.board.slice();
        const inventory = s.inventory.slice();
        const write = (z: "board" | "inv", i: number, v: Cell) => {
          if (z === "board") board[i] = v;
          else inventory[i] = v;
        };
        // merge two identical items (board only — the shelf is storage)
        if (
          cell &&
          cell.kind === "item" &&
          cell.fam === src.fam &&
          cell.tier === src.tier &&
          zone === "board"
        ) {
          const def = familyById(src.fam);
          if (src.tier >= def.tiers.length - 1) {
            flash(`${tierName(src.fam, src.tier)} is the final item.`);
            setSel(null);
            return s;
          }
          const tier = src.tier + 1;
          write(zone, idx, { kind: "item", fam: src.fam, tier });
          write(sel.zone, sel.i, null);
          afterMerge(idx, src.fam, tier, s);
          setSel(null);
          const merged = grantXp(
            {
              ...s,
              board,
              inventory,
              merges: s.merges + 1,
              famMerges: { ...s.famMerges, [src.fam]: (s.famMerges?.[src.fam] ?? 0) + 1 },
            },
            2 + tier * 2,
          );
          window.setTimeout(() => awardRef.current?.(essenceForMerge(tier), "merge", tier), 0);
          return maybeEssenceShard(discover(merged, src.fam, tier));
        }
        // otherwise move or swap
        write(zone, idx, src);
        write(sel.zone, sel.i, cell ?? null);
        setSel(null);
        return { ...s, board, inventory };
      });
    },
    [sel, sellMode, sell, flash, bump, grantXp, discover, state, tapCrate, collectEssence],
  );

  type Zone = "board" | "inv";
  type Pos = { zone: Zone; i: number };
  const [drag, setDrag] = useState<{ from: Pos; cell: Cell; x: number; y: number } | null>(null);
  const [over, setOver] = useState<Pos | null>(null);
  const dragMoved = useRef(false);

  const resolveDrop = useCallback(
    (from: Pos, to: Pos) => {
      setState((s) => {
        if (!s) return s;
        const read = (p: Pos) => (p.zone === "board" ? s.board[p.i] : s.inventory[p.i]);
        const src = read(from);
        const dst = read(to);
        if (!src) return s;
        if (src.kind === "essence" || (dst && dst.kind === "essence")) return s;
        // the crate lives on the board only, but may swap places with any board cell
        if (src.kind === "crate" && to.zone !== "board") return s;
        if (dst && dst.kind === "crate" && from.zone !== "board") return s;

        if (from.zone === to.zone && from.i === to.i) return s;
        const board = s.board.slice();
        const inventory = s.inventory.slice();
        const write = (p: Pos, v: Cell) => {
          if (p.zone === "board") board[p.i] = v;
          else inventory[p.i] = v;
        };
        if (
          src.kind === "item" &&
          dst &&
          dst.kind === "item" &&
          dst.fam === src.fam &&
          dst.tier === src.tier &&
          to.zone === "board"
        ) {
          const def = familyById(src.fam);
          if (src.tier >= def.tiers.length - 1) {
            flash(`${tierName(src.fam, src.tier)} is the final item.`);
            return s;
          }
          const tier = src.tier + 1;
          write(to, { kind: "item", fam: src.fam, tier });
          write(from, null);
          afterMerge(to.zone === "board" ? to.i : -1, src.fam, tier, s);
          const merged = grantXp(
            {
              ...s,
              board,
              inventory,
              merges: s.merges + 1,
              famMerges: { ...s.famMerges, [src.fam]: (s.famMerges?.[src.fam] ?? 0) + 1 },
            },
            2 + tier * 2,
          );
          window.setTimeout(() => awardRef.current?.(essenceForMerge(tier), "merge", tier), 0);
          return maybeEssenceShard(discover(merged, src.fam, tier));
        }
        if (!dst) {
          write(to, src);
          write(from, null);
          return { ...s, board, inventory };
        }
        if (src.kind === "crate" || dst.kind === "crate") {
          // swap the crate with whatever sits in the target board slot
          write(to, src);
          write(from, dst);
          return { ...s, board, inventory };
        }
        // no match: snap back
        return s;
      });
    },

    [flash, bump, grantXp, discover],
  );

  const startDrag = useCallback(
    (from: Pos, cell: Cell, e: React.PointerEvent) => {
      if (!cell || sellMode) return;
      dragMoved.current = false;
      const startX = e.clientX;
      const startY = e.clientY;
      let active = false;
      const findCell = (x: number, y: number): Pos | null => {
        const el = document.elementFromPoint(x, y) as HTMLElement | null;
        const host = el?.closest("[data-zone]") as HTMLElement | null;
        if (!host) return null;
        return { zone: host.dataset.zone as Zone, i: Number(host.dataset.idx) };
      };
      const move = (ev: PointerEvent) => {
        if (!active) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 8) return;
          active = true;
          dragMoved.current = true;
          setSel(null);
        }
        setDrag({ from, cell, x: ev.clientX, y: ev.clientY });
        setOver(findCell(ev.clientX, ev.clientY));
      };
      const up = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (active) {
          const target = findCell(ev.clientX, ev.clientY);
          if (target) resolveDrop(from, target);
        }
        setDrag(null);
        setOver(null);
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [resolveDrop, sellMode],
  );

  const handleTap = useCallback(
    (zone: Zone, i: number) => {
      if (dragMoved.current) {
        dragMoved.current = false;
        return;
      }
      tapSlot(zone, i);
    },
    [tapSlot],
  );

  const deliver = useCallback(
    (request: Request) => {
      setState((s) => {
        if (!s || !prog) return s;
        if (!canFill(s.board, request)) {
          flash("You don't have those yet.");
          return s;
        }
        const board = consumeRequest(s.board, request);
        const express = !!request.expressUntil && Date.now() < request.expressUntil;
        const r = express ? { ...request.reward, coins: request.reward.coins * 2 } : request.reward;
        flash(`${express ? "Express bonus! " : request.vip ? "VIP served! " : "Order served · "}${rewardText(r)}`);
        window.setTimeout(() => {
          flyCoins(document.querySelector(`[data-order="${request.id}"]`), request.vip || express ? 14 : 8);
          floatText(`+${r.coins} gold  +${r.xp} XP`, "#ffe07a");
          playSfx("coin");
          buzz(25);
          // rush: three orders inside two minutes pays a tip
          const now = Date.now();
          serveTimes.current = [...serveTimes.current.filter((t) => now - t < 120_000), now];
          if (serveTimes.current.length >= 3) {
            serveTimes.current = [];
            const tip = 40 + s.level * 5;
            update((pp) => ({ ...pp, coins: pp.coins + tip }));
            window.setTimeout(() => floatText(`Rush bonus! +${tip} gold`, "#7dff8a"), 500);
          }
        }, 0);
        const cleared: MergeState = { ...s, board, delivered: s.delivered + 1 };
        const paid = payout(cleared, r);
        const tiers = request.want.map((w) => w.tier);
        window.setTimeout(
          () => awardRef.current?.(essenceForRequest(tiers), "request", Math.max(...tiers, 0)),
          0,
        );
        const requests = paid.requests.map((o) =>
          o.id === request.id ? rollRequest(paid, prog) : o,
        );
        return { ...paid, requests };
      });
    },
    [flash, payout, prog, flyCoins, floatText, buzz, update],
  );

  const serveAll = useCallback(() => {
    const s0 = stateRef.current;
    if (!s0) return;
    const ready = s0.requests.filter((o) => canFill(s0.board, o));
    ready.forEach((o, k) => window.setTimeout(() => deliver(o), k * 260));
  }, [deliver]);

  const skipRequest = useCallback(
    (request: Request) => {
      setState((s) => {
        if (!s || !prog) return s;
        if (skipsLeft(s) <= 0) {
          flash(`Out of skips — 3 more in ${fmtTime(skipResetIn(s))}.`);
          return s;
        }
        const left = skipsLeft(s) - 1;
        flash(left > 0 ? `Request skipped · ${left} left` : "Last skip used for this window.");
        return {
          ...s,
          skips: s.skips + 1,
          requests: s.requests.map((o) => (o.id === request.id ? rollRequest(s, prog) : o)),
        };
      });
    },
    [prog, flash],
  );

  /** spend a held speed-up item (or buy one with gems) on the recharging crate */
  const useBoost = useCallback(
    (min: SpeedupMin, buy: boolean) => {
      setState((s) => {
        if (!s) return s;
        if (buy) {
          const cost = SPEEDUP_GEMS[min];
          if (s.gems < cost) {
            flash(`Need ${cost} gems for a ${min}m speed-up.`);
            return s;
          }
          flash(`+1 ${min}m speed-up bought.`);
          return { ...s, gems: s.gems - cost, boosts: { ...s.boosts, [min]: s.boosts[min] + 1 } };
        }
        if ((s.boosts[min] ?? 0) <= 0) {
          flash(`No ${min}m speed-ups left.`);
          return s;
        }
        flash(`−${min} minutes.`);
        return speedUpCrates(
          { ...s, boosts: { ...s.boosts, [min]: s.boosts[min] - 1 } },
          min,
        );
      });
    },
    [flash],
  );

  const buyRequestSlot = useCallback(() => {
    setState((s) => {
      if (!s || !prog) return s;
      if (s.reqSlots >= REQUEST_MAX_SLOTS) return s;
      if (s.gems < REQUEST_SLOT_GEMS) {
        flash(`Need ${REQUEST_SLOT_GEMS} gems for another Request slot.`);
        return s;
      }
      flash("Request slot unlocked permanently.");
      const next: MergeState = {
        ...s,
        gems: s.gems - REQUEST_SLOT_GEMS,
        reqSlots: s.reqSlots + 1,
      };
      return { ...next, requests: [...next.requests, rollRequest(next, prog)] };
    });
  }, [flash, prog]);

  const buyFamily = useCallback(
    (f: FamilyDef) => {
      setState((s) => {
        if (!s || !f.shardCost) return s;
        const have = s.relicShards[f.shardCost.shard];
        if (have < f.shardCost.amount) {
          flash(`Need ${f.shardCost.amount} ${shardById(f.shardCost.shard).name}s.`);
          return s;
        }
        flash(`${f.name} unlocked!`);
        return {
          ...s,
          relicShards: {
            ...s.relicShards,
            [f.shardCost.shard]: have - f.shardCost.amount,
          },
          shardUnlocked: [...s.shardUnlocked, f.id],
        };
      });
    },
    [flash],
  );

  const claimMastery = useCallback(
    (fam: string) => {
      setState((s) => {
        if (!s || s.claimed.includes(fam) || !s.mastered.includes(fam)) return s;
        const def = familyById(fam);
        const extra = def.reward.effect.storage ?? 0;
        // the final merge reward also hands over the next family's crate set
        const idx = FAMILIES.findIndex((f) => f.id === fam);
        const nextFam = idx >= 0 ? FAMILIES[idx + 1] : undefined;
        let board = s.board;
        if (nextFam && !hasCrate(board, nextFam.id)) {
          const slot = randomFreeCell(board);
          if (slot >= 0) {
            board = board.slice();
            board[slot] = makeCrate(nextFam.id);
          }
        }
        flash(
          nextFam
            ? `${def.reward.name} unlocked! · ${nextFam.producer.name} added`
            : `${def.reward.name} unlocked!`,
        );
        return {
          ...s,
          board,
          claimed: [...s.claimed, fam],
          storageBonus: s.storageBonus + extra,
        };
      });
      setMastery(null);
    },
    [flash],
  );


  const claimGoal = useCallback(
    (id: string) => {
      setState((s) => {
        if (!s) return s;
        const g = MERGE_GOALS.find((x) => x.id === id);
        if (!g || s.goals.includes(id) || goalProgress(s, g) < g.need) return s;
        flash(`${g.name}: ${rewardText(g.reward)}`);
        const paid = payout(s, g.reward);
        const storageBonus = paid.storageBonus + (g.reward.perm?.storage ?? 0);
        return { ...paid, storageBonus, goals: [...paid.goals, id] };
      });
    },
    [flash, payout],
  );

  const claimMilestone = useCallback(
    (id: string) => {
      setState((s) => {
        if (!s || !prog) return s;
        const m = MILESTONES.find((x) => x.id === id);
        if (!m || s.milestones.includes(id) || !reqMet(m.req, prog, s)) return s;
        if (m.reward.coins) update((p) => ({ ...p, coins: p.coins + m.reward.coins! }));
        flash(
          `${m.name}: +${m.reward.energy ?? 0} energy${m.reward.shards ? ` · +${m.reward.shards} shards` : ""}`,
        );
        return {
          ...s,
          milestones: [...s.milestones, id],
          energy: Math.min(ENERGY_MAX, s.energy + (m.reward.energy ?? 0)),
          gems: s.gems + (m.reward.gems ?? 0),
          shards: s.shards + (m.reward.shards ?? 0),
        };
      });
    },
    [prog, update, flash],
  );

  const claimDestination = useCallback(
    (i: number) => {
      setState((s) => {
        if (!s) return s;
        const id = `dest:${i}`;
        if (s.milestones.includes(id) || s.delivered < destNeed(i)) return s;
        const d = DESTINATIONS[i];
        window.setTimeout(() => {
          setCelebrate({ title: `Welcome to ${d.name}!`, sub: `+${d.gems} gems · +${d.energy} energy · +${d.coins} gold`, icon: "🏰" });
          playSfx("evolve");
        }, 0);
        return payout({ ...s, milestones: [...s.milestones, id] }, { gems: d.gems, energy: d.energy, coins: d.coins });
      });
    },
    [flash, payout],
  );

  const claimHalfway = useCallback(
    (i: number) => {
      setState((s) => {
        if (!s) return s;
        const id = `desthalf:${i}`;
        if (s.milestones.includes(id)) return s;
        flash("Roadside chest! +5⚡ +3💎");
        playSfx("coin");
        return { ...s, milestones: [...s.milestones, id], energy: s.energy + 5, gems: s.gems + 3 };
      });
    },
    [flash],
  );

  /** show the best pair to merge right now, or the crate if there is none */
  const showHint = useCallback(() => {
    const b = stateRef.current?.board ?? [];
    const seen = new Map<string, number>();
    for (let i = 0; i < b.length; i++) {
      const c = b[i];
      if (!c || c.kind !== "item" || c.tier >= familyById(c.fam).tiers.length - 1) continue;
      const k = `${c.fam}:${c.tier}`;
      const j = seen.get(k);
      if (j !== undefined) return setHint([j, i]);
      seen.set(k, i);
    }
    const crate = b.findIndex((c) => c?.kind === "crate" && c.readyAt === null);
    if (crate >= 0) {
      setHint([crate, crate]);
      flash("No pairs yet — tap the glowing crate.");
    } else flash("No pairs — serve, sell or wait for a crate.");
  }, [flash]);

  /** tidy the board: crates first, then items grouped by family and tier */
  const tidy = useCallback(() => {
    setState((s) => {
      if (!s) return s;
      const cells = s.board.filter(Boolean) as Exclude<Cell, null>[];
      const rank = (c: Exclude<Cell, null>) => (c.kind === "crate" ? -1 : c.kind === "essence" ? 0 : 1);
      cells.sort((a, b) => {
        const d = rank(a) - rank(b);
        if (d) return d;
        if (a.kind === "item" && b.kind === "item") return a.fam === b.fam ? b.tier - a.tier : a.fam.localeCompare(b.fam);
        return 0;
      });
      const board: Cell[] = Array.from({ length: s.board.length }, (_, i) => cells[i] ?? null);
      return { ...s, board };
    });
    setSel(null);
    flash("Board tidied.");
  }, [flash]);

  const undoSell = useCallback(() => {
    if (!undo) return;
    setState((s) => {
      if (!s) return s;
      if (undo.zone === "board") {
        const board = s.board.slice();
        const at = board[undo.i] ? board.findIndex((c) => !c) : undo.i;
        if (at < 0) return s;
        board[at] = undo.cell;
        return { ...s, board };
      }
      const inventory = s.inventory.slice();
      if (inventory[undo.i]) return s;
      inventory[undo.i] = undo.cell;
      return { ...s, inventory };
    });
    update((p) => ({ ...p, coins: Math.max(0, p.coins - undo.gold) }));
    setUndo(null);
    flash("Sale undone.");
  }, [undo, update, flash]);

  const buyEnergy = useCallback(() => {
    setState((s) => {
      if (!s) return s;
      if (s.gems < 8) {
        flash("Not enough gems — VIP and express orders pay well.");
        return s;
      }
      flash("+10 ⚡ refilled");
      playSfx("pickup");
      return { ...s, gems: s.gems - 8, energy: s.energy + 10 };
    });
  }, [flash]);

  const buySlot = useCallback(() => {
    setState((s) => {
      if (!s) return s;
      if (s.invSlots + s.storageBonus >= INVENTORY_MAX) return s;
      if (s.gems < SLOT_GEM_COST) {
        flash(`Need ${SLOT_GEM_COST} gems — rare requests pay them out.`);
        return s;
      }
      flash("Inventory slot unlocked.");
      return { ...s, gems: s.gems - SLOT_GEM_COST, invSlots: s.invSlots + 1 };
    });
  }, [flash]);

  // the undo button lasts five seconds
  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), 5000);
    return () => window.clearTimeout(t);
  }, [undo]);

  // celebrate merge levels with a little bonus
  const lvlRef = useRef<number | null>(null);
  useEffect(() => {
    if (!state) return;
    const prev = lvlRef.current;
    lvlRef.current = state.level;
    if (prev !== null && state.level > prev) {
      setCelebrate({ title: `Merge Level ${state.level}!`, sub: "+5 energy · new orders unlock as you grow", icon: "⭐" });
      playSfx("levelup");
      setState((s) => (s ? { ...s, energy: s.energy + 5 } : s));
    }
  }, [state?.level]);

  // a crate that finishes recharging says so
  const readyRef = useRef<number | null>(null);
  const readyCrates = state ? state.board.filter((c) => c?.kind === "crate" && c.readyAt === null).length : 0;
  useEffect(() => {
    if (readyRef.current !== null && readyCrates > readyRef.current) {
      flash("A crate is restocked — tap it!");
      playSfx("pickup");
    }
    readyRef.current = readyCrates;
  }, [readyCrates, flash]);

  // daily gift and the first-visit coach
  useEffect(() => {
    if (!state) return;
    try {
      const today = new Date().toDateString();
      if (localStorage.getItem("hrh.bz.daily") !== today) {
        localStorage.setItem("hrh.bz.daily", today);
        setState((s) => (s ? { ...s, energy: s.energy + 10, gems: s.gems + 3 } : s));
        setCelebrate({ title: "Daily gift!", sub: "+10 energy · +3 gems — come back tomorrow for more", icon: "🎁" });
      }
      if (localStorage.getItem("hrh.bz.coach") !== "1") setCoach(1);
    } catch {
      /* storage blocked */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!state]);

  // desktop shortcuts: H hint · T tidy · S sell mode · C tap a crate · Esc cancel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (k === "h") showHint();
      else if (k === "t") tidy();
      else if (k === "s") setSellMode((v) => !v);
      else if (k === "escape") {
        setSel(null);
        setSellMode(false);
        setCelebrate(null);
      } else if (k === "c") {
        const b = stateRef.current?.board ?? [];
        const i = b.findIndex((c) => c?.kind === "crate" && c.readyAt === null);
        if (i >= 0) tapCrateRef.current?.(i);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showHint, tidy]);

  if (!state || !profile || !prog) return <div className="min-h-[100dvh] bg-background" />;

  const invSlots = Math.min(INVENTORY_MAX, state.invSlots + state.storageBonus);
  const invUsed = state.inventory.slice(0, invSlots).filter(Boolean).length;
  const revealed = revealedFamilies(state, prog);
  const eff = masteryEffects(state);
  const slots = BASE_ABILITY_SLOTS + eff.slots;
  const nextEnergy = energyIn(state);
  const openCrate = crateIdx !== null ? state.board[crateIdx] : null;
  const boardCrate = state.board[crateIndexOf(state.board)] ?? null;
  const crateFam = boardCrate && boardCrate.kind === "crate" ? boardCrate.fam : null;

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-3 pb-10 pt-4">
        <BazaarStyles />
        {/* top bar: level star, energy, gold, gems — always in reach, like a shop counter */}
        <header className="bz-top">
          <Link to="/menu" className="bz-back" aria-label="Back to menu">
            ‹
          </Link>
          <div className="bz-lvl" title={`${state.xp} / ${xpToNext(state.level)} merge XP`}>
            <svg viewBox="0 0 36 36" className="bz-lvl-ring" aria-hidden>
              <circle cx="18" cy="18" r="15.5" className="bz-ring-bg" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                className="bz-ring-fg"
                strokeDasharray={`${(state.xp / xpToNext(state.level)) * 97.4} 97.4`}
              />
            </svg>
            <span className="bz-star">★</span>
            <b>{state.level}</b>
          </div>
          <button
            type="button"
            className={`bz-pill bz-pill-energy ${state.energy <= 0 ? "bz-empty" : ""}`}
            onClick={() => setEnergyOpen(true)}
            aria-label="Energy"
          >
            <span>⚡</span>
            <b>
              {state.energy}/{ENERGY_MAX}
            </b>
            {state.energy < ENERGY_MAX && <i>{fmtTime(nextEnergy)}</i>}
            <span className="bz-plus">+</span>
          </button>
          <div className="bz-pill" ref={purseRef}>
            <img src={coinArt} alt="" width={16} height={16} className="size-4" />
            <b>{profile.coins}</b>
          </div>
          <div className="bz-pill">
            <span>💎</span>
            <b>{state.gems}</b>
          </div>
        </header>

        {/* the smaller stocks in one quiet row */}
        <section className="bz-chips" aria-label="Stocks">
          <button type="button" className="bz-chip-btn" onClick={() => setStatsOpen(true)} title="Bazaar stats">
            📊 Stats
          </button>
          <span title="Items discovered">
            📖 {Object.values(state.discovered).reduce((n, l) => n + l.length, 0)}/
            {FAMILIES.reduce((n, f) => n + f.tiers.length, 0)}
          </span>
          <span title="Time shards">⏳ {state.shards}</span>
          <span title="Ability slots">✦ {slots}</span>
          {RELIC_SHARDS.map((sh) => (
            <span key={sh.id} title={sh.name} style={{ color: sh.color }}>
              <img src={spriteUrl(sh.art)} alt="" className="size-4 object-contain" />
              {state.relicShards[sh.id]}
            </span>
          ))}
        </section>

        <nav className="mt-3 grid grid-cols-3 gap-1.5">
          {(["board", "challenge", "collections"] as Tab[]).map(
            (t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-xl border py-1.5 text-[11px] font-bold capitalize transition-colors ${
                  tab === t
                    ? "border-primary/70 bg-primary/25 text-foreground"
                    : "border-border/60 bg-card/60 text-muted-foreground"
                }`}
              >
                {t}
              </button>
            ),
          )}
        </nav>

        {tab === "board" && (
          <>
            <Journey delivered={state.delivered} claimed={state.milestones} onClaim={claimDestination} onHalf={claimHalfway} />

            {/* customers waiting at the counter */}
            <div className="mt-2 flex items-center justify-between px-0.5">
              <h2 className="bz-h">
                Orders <span>{state.requests.length}/{REQUEST_MAX_SLOTS}</span>
              </h2>
              {state.requests.filter((o) => canFill(state.board, o)).length >= 2 && (
                <button type="button" onClick={serveAll} className="bz-mini bz-mini-go">
                  Serve all ({state.requests.filter((o) => canFill(state.board, o)).length})
                </button>
              )}
              {state.reqSlots < REQUEST_MAX_SLOTS && (
                <button type="button" onClick={buyRequestSlot} className="bz-mini">
                  +1 order slot · {REQUEST_SLOT_GEMS}💎
                </button>
              )}
            </div>
            <section className="bz-orders">
              {[...state.requests]
                .sort((x, y) => Number(canFill(state.board, y)) - Number(canFill(state.board, x)))
                .map((o) => {
                  const ready = canFill(state.board, o);
                  const have = o.want.filter((w) => onBoard(state.board, w.fam, w.tier)).length;
                  const exLeft = o.expressUntil ? o.expressUntil - Date.now() : 0;
                  const focused = focusOrder === o.id;
                  return (
                    <article
                      key={o.id}
                      data-order={o.id}
                      className={`bz-order ${ready ? "bz-ready" : ""} ${o.vip ? "bz-vip" : ""} ${focused ? "bz-focus" : ""}`}
                      onClick={() => setFocusOrder((f) => (f === o.id ? null : o.id))}
                    >
                      <div className="bz-face">
                        <img src={spriteUrl(portraitOf(o.from))} alt="" draggable={false} />
                      </div>
                      {o.vip && <span className="bz-crown">👑 VIP</span>}
                      {exLeft > 0 && <span className="bz-express">⏱ {fmtTime(exLeft)} ×2</span>}
                      <p className="bz-who">{o.from}</p>
                      <p className="bz-line">“{lineOf(o.from, o.id)}”</p>
                      <div className="bz-bubble">
                        {o.want.map((w, i) => {
                          const here = onBoard(state.board, w.fam, w.tier);
                          return (
                            <span key={i} className={`bz-want ${here ? "bz-have" : ""}`} title={`${tierName(w.fam, w.tier)} — made from ${familyById(w.fam).producer.name}, tier ${w.tier + 1}`}>
                              <img src={spriteUrl(tierArt(w.fam, w.tier))} alt={tierName(w.fam, w.tier)} draggable={false} />
                              {here && <i>✓</i>}
                            </span>
                          );
                        })}
                      </div>
                      {o.want.length > 1 && (
                        <p className="bz-prog">
                          {have}/{o.want.length} ready
                        </p>
                      )}
                      <p className="bz-pay" title={rewardText(o.reward)}>
                        <span>🪙 {exLeft > 0 ? o.reward.coins * 2 : o.reward.coins}</span>
                        <span>⭐ {o.reward.xp}</span>
                        {o.reward.energy > 0 && <span>⚡ {o.reward.energy}</span>}
                        {o.reward.gems > 0 && <span>💎 {o.reward.gems}</span>}
                        {o.reward.shard && <span>🔷 {o.reward.shard.amount}</span>}
                        {o.reward.item && <span>🎁</span>}
                        {o.reward.crate && <span>📦</span>}
                      </p>
                      {ready ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deliver(o);
                          }}
                          className="bz-serve"
                        >
                          Serve
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={skipsLeft(state) <= 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            skipRequest(o);
                          }}
                          className="bz-skip"
                        >
                          Skip · {skipsLeft(state)} left
                        </button>
                      )}
                    </article>
                  );
                })}
            </section>
            {state.board.every(Boolean) && (
              <p className="bz-full">Board full! Merge pairs, serve an order, or sell a spare item to make room.</p>
            )}

            <section
              className="bz-board mt-2 grid gap-1.5 p-2"
              style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, ["--dest-hue" as string]: String(DESTINATIONS[currentDest(state.delivered, state.milestones)].hue) }}
            >
              {state.board.map((cell, i) => (
                <BoardCell
                  key={i}
                  zone="board"
                  index={i}
                  cell={cell}
                  selected={sel?.zone === "board" && sel.i === i}
                  popping={pop === i}
                  dragging={drag?.from.zone === "board" && drag.from.i === i}
                  hovered={over?.zone === "board" && over.i === i && !!drag}
                  onTap={() => handleTap("board", i)}
                  onDragStart={(e) => startDrag({ zone: "board", i }, cell, e)}
                  checker={(Math.floor(i / COLS) + (i % COLS)) % 2 === 0}
                  fly={fly && fly.to === i ? fly : null}
                  burst={burst === i}
                  hinted={!!hint && (hint[0] === i || hint[1] === i) && !drag && !sel}
                  wanted={!!cell && cell.kind === "item" && state.requests.some((o) => o.want.some((w) => w.fam === cell.fam && w.tier === cell.tier))}
                  energyCost={cell?.kind === "crate" && cell.readyAt === null ? 1 : 0}
                  price={sellMode && cell?.kind === "item" ? sellValue(cell.fam, cell.tier) : 0}
                  match={(() => {
                    const src = drag?.cell ?? (sel ? (sel.zone === "board" ? state.board[sel.i] : state.inventory[sel.i]) : null);
                    return !!src && src.kind === "item" && !!cell && cell.kind === "item" && cell.fam === src.fam && cell.tier === src.tier && !(sel?.zone === "board" && sel.i === i);
                  })()}
                  focus={!!focusOrder && !!cell && cell.kind === "item" && !!state.requests.find((o) => o.id === focusOrder)?.want.some((w) => w.fam === cell.fam && w.tier === cell.tier)}
                  isNew={newCell === i}
                />
              ))}
              <span className="bz-water">{DESTINATIONS[currentDest(state.delivered, state.milestones)].name}</span>
            </section>

            {/* the board's toolbox */}
            <div className="bz-tools">
              <button type="button" onClick={showHint} title="Hint (H)">
                💡 Hint
              </button>
              <button type="button" onClick={tidy} title="Tidy the board (T)">
                🧹 Tidy
              </button>
              <button
                type="button"
                className={sellMode ? "bz-on" : ""}
                onClick={() => {
                  setSel(null);
                  setSellMode((v) => !v);
                }}
                title="Sell mode (S)"
              >
                🪙 {sellMode ? "Selling" : "Sell"}
              </button>
              {undo && (
                <button type="button" className="bz-undo" onClick={undoSell}>
                  ↶ Undo sale
                </button>
              )}
            </div>

            {/* what you're holding: name, tier, what it becomes, what it sells for */}
            {(() => {
              const c = sel ? (sel.zone === "board" ? state.board[sel.i] : state.inventory[sel.i]) : null;
              if (!c || c.kind !== "item") return null;
              const def = familyById(c.fam);
              const last = def.tiers.length - 1;
              return (
                <div className="bz-info">
                  <img src={spriteUrl(tierArt(c.fam, c.tier))} alt="" />
                  <div className="min-w-0 flex-1">
                    <p className="bz-info-name">{tierName(c.fam, c.tier)}</p>
                    <p className="bz-info-sub">
                      {def.name} · tier {c.tier + 1}/{last + 1} · sells for {sellValue(c.fam, c.tier)}g
                    </p>
                  </div>
                  {c.tier < last ? (
                    <span className="bz-next" title={`Merge two to make ${tierName(c.fam, c.tier + 1)}`}>
                      ➜
                      <img src={spriteUrl(tierArt(c.fam, c.tier + 1))} alt={tierName(c.fam, c.tier + 1)} />
                    </span>
                  ) : (
                    <span className="bz-max-tag">MAX</span>
                  )}
                </div>
              );
            })()}
            <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">
              Tap a glowing crate (1 ⚡) · drag matching items together · tap an order to spot its items
            </p>
            {sellMode && (
              <p className="mt-1 text-[10px] text-chart-4">
                Tap an item to sell it · tap a Supply Crate to dispose of it.
              </p>
            )}

            {/* cash out completed sets — 3 final forms for gold, 3 times per crate */}
            {(() => {
              const sets = revealed.filter(
                (f) =>
                  !crateSold(state, f.id) &&
                  (countFinal(state, f.id) > 0 || cashoutsDone(state, f.id) > 0),
              );
              if (!sets.length) return null;
              return (
                <section className="hr-panel mt-3 p-2">
                  <h2 className="px-1 text-[10px] font-black uppercase tracking-widest text-amber-300">
                    Cash Out Sets
                  </h2>
                  <p className="px-1 pb-1 pt-0.5 text-[10px] text-muted-foreground">
                    Each crate pays out {CASHOUTS_PER_CRATE} sets of {CASHOUT_COUNT} final forms —
                    then the spent crate itself can be sold.
                  </p>
                  <div className="space-y-1">
                    {sets.map((f) => {
                      const have = countFinal(state, f.id);
                      const done = cashoutsDone(state, f.id);
                      const spent = done >= CASHOUTS_PER_CRATE;
                      const ready = !spent && have >= CASHOUT_COUNT;
                      return (
                        <div
                          key={f.id}
                          className="flex items-center gap-2 rounded-xl border border-border/60 bg-card/60 p-1.5"
                        >
                          <img
                            src={spriteUrl(tierArt(f.id, finalTier(f.id)))}
                            alt={tierName(f.id, finalTier(f.id))}
                            className="size-8 object-contain"
                            draggable={false}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold text-foreground">
                              {tierName(f.id, finalTier(f.id))}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {spent
                                ? "crate spent · ready to sell"
                                : `${have}/${CASHOUT_COUNT} held · set ${done + 1}/${CASHOUTS_PER_CRATE}`}
                            </p>
                          </div>
                          {spent ? (
                            <button
                              type="button"
                              onClick={() => sellCrateOff(f.id)}
                              className="shrink-0 rounded-lg border border-emerald-400/70 bg-emerald-500/25 px-2.5 py-1 text-[10px] font-black text-foreground active:scale-95"
                            >
                              Sell crate +{crateSaleValue(f.id)}g
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!ready}
                              onClick={() => cashOut(f.id)}
                              className="shrink-0 rounded-lg border border-amber-400/70 bg-amber-500/25 px-2.5 py-1 text-[10px] font-black text-foreground active:scale-95 disabled:opacity-40"
                            >
                              +{cashoutValue(f.id)}g
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })()}






            {/* stash shelf — opens as a list */}
            <button
              type="button"
              onClick={() => setInvOpen(true)}
              className="mt-3 flex w-full items-center justify-between rounded-xl border border-border/60 bg-card/70 px-3 py-2 text-left active:scale-[0.99]"
            >
              <span className="text-[11px] font-black uppercase tracking-wide text-foreground">
                Inventory
              </span>
              <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                {state.inventory
                  .slice(0, invSlots)
                  .filter((c): c is Extract<Cell, { kind: "item" }> => !!c && c.kind === "item")
                  .slice(0, 4)
                  .map((c, k) => (
                    <img key={k} src={spriteUrl(tierArt(c.fam, c.tier))} alt="" className="size-5 object-contain" />
                  ))}
                {invUsed}/{invSlots} · open
              </span>
            </button>



            <FarmResources />
          </>

        )}

        {tab === "challenge" && (
          <EnergyChallenge
            energy={state.energy}
            spendEnergy={spendEnergy}
            addEnergy={(n) => setState((s) => (s ? { ...s, energy: s.energy + n } : s))}
            onMerge={(tier) => award(essenceForMerge(tier), "merge", tier)}
            onTarget={(tier) => award(essenceForTarget(tier), "target", tier)}
            onLevel={(level) => award(essenceForChallengeLevel(level), "level", level)}
            flash={flash}
          />
        )}

        {tab === "collections" && (
          <nav className="mt-2 grid grid-cols-4 gap-1.5">
            {(["sets", "album", "milestones", "goals"] as Sub[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSub(t)}
                className={`rounded-lg border py-1 text-[10px] font-bold capitalize transition-colors ${
                  sub === t
                    ? "border-primary/70 bg-primary/25 text-foreground"
                    : "border-border/60 bg-card/60 text-muted-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </nav>
        )}

        {tab === "collections" && sub === "album" && col && (
          <AlbumPanel col={col} onClaimChest={claimCollectionChest} />
        )}

        {tab === "collections" && sub === "sets" && (
          <section className="mt-3 space-y-2">
            {col && (
              <>
                <CollectionMeter col={col} onClaimChest={claimCollectionChest} />
                <button
                  type="button"
                  onClick={() => setSub("album")}
                  className="flex w-full items-center justify-between rounded-xl border border-primary/50 bg-card/70 px-3 py-2 text-left"
                >
                  <span className="text-[11px] font-bold text-foreground">Album Restoration</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {albumTotals(col).have}/{albumTotals(col).total} · {albumTotals(col).pages}/
                    {ALBUM.length} pages
                  </span>
                </button>
              </>
            )}

            {FAMILIES.map((f) => {
              const shown = revealed.some((r) => r.id === f.id);
              const open = familyActive(f, state, prog);
              const pr = familyProgress(state, f.id);
              return (
                <article key={f.id} className="hr-panel p-2.5">
                  <button
                    type="button"
                    onClick={() => setOpenFam(openFam === f.id ? null : f.id)}
                    className="flex w-full items-center gap-2 text-left"
                  >
                    <img
                      src={spriteUrl(f.producer.art)}
                      alt=""
                      className={`size-9 rounded-lg border border-border/60 bg-background/50 object-contain p-0.5 ${
                        shown ? "" : "opacity-30 grayscale"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-foreground">
                        {shown ? f.name : "??? Family"}
                        {state.mastered.includes(f.id) && (
                          <span className="ml-1 text-[10px] text-primary">MASTERED</span>
                        )}
                      </p>
                      {shown ? (
                        <>
                          <p className="text-[10px] text-muted-foreground">
                            {pr.found} / {pr.total} discovered ·{" "}
                            {Math.round((pr.found / pr.total) * 100)}%
                          </p>
                          <Gauge value={pr.found} max={pr.total} height="h-1.5" className="mt-1" />
                        </>
                      ) : (
                        <p className="text-[10px] text-muted-foreground">🔒 Unknown</p>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {openFam === f.id ? "▾" : "▸"}
                    </span>
                  </button>

                  {openFam === f.id && shown && (
                    <div className="mt-2 space-y-2">
                      <p className="text-[10px] text-muted-foreground">{f.blurb}</p>
                      {!open && (
                        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-2">
                          <p className="text-[10px] font-black text-destructive">🔒 LOCKED</p>
                          {f.shardCost ? (
                            <>
                              <p className="mt-1 text-[10px] font-semibold text-foreground">
                                Costs {f.shardCost.amount} {shardById(f.shardCost.shard).name}s ·
                                you have {state.relicShards[f.shardCost.shard]}
                              </p>
                              <Gauge
                                value={state.relicShards[f.shardCost.shard]}
                                max={f.shardCost.amount}
                                height="h-1.5"
                                className="mt-1"
                              />
                              <button
                                type="button"
                                onClick={() => buyFamily(f)}
                                className="mt-1.5 rounded-lg border border-primary bg-primary/30 px-3 py-1 text-[11px] font-black text-foreground active:scale-95"
                              >
                                UNLOCK WITH SHARDS
                              </button>
                            </>
                          ) : (
                            f.unlock.map((r, i) => (
                              <ReqRow key={i} req={r} state={state} prog={prog} />
                            ))
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1">
                        {f.tiers.map((t, i) => {
                          const found = (state.discovered[f.id] ?? []).includes(i);
                          return (
                            <div key={t.art + i} className="w-10 text-center">
                              <img
                                src={spriteUrl(t.art)}
                                alt={found ? t.name : "Undiscovered"}
                                title={found ? t.name : "???"}
                                className={`size-9 rounded-md border border-border/60 bg-background/50 object-contain p-0.5 ${
                                  found ? "" : "opacity-25 brightness-0"
                                }`}
                              />
                              <span className="block text-[8px] text-muted-foreground">
                                {found ? i + 1 : "?"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="rounded-lg border border-primary/40 bg-primary/10 p-2">
                        <p className="text-[10px] font-black text-primary">
                          FINAL MERGE REWARD · {f.reward.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{f.reward.desc}</p>
                        {state.mastered.includes(f.id) && !state.claimed.includes(f.id) && (
                          <button
                            type="button"
                            onClick={() => claimMastery(f.id)}
                            className="mt-1 rounded-lg border border-primary bg-primary/30 px-3 py-1 text-[11px] font-black text-foreground active:scale-95"
                          >
                            CLAIM
                          </button>
                        )}
                        {state.claimed.includes(f.id) && (
                          <p className="mt-1 text-[10px] font-bold text-primary">✓ Claimed</p>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {tab === "collections" && sub === "milestones" && (
          <section className="mt-3 space-y-3">
            {[...new Set(MILESTONES.map((m) => m.category))].map((cat) => (
              <div key={cat}>
                <h2 className="text-xs font-black uppercase tracking-wide text-muted-foreground">
                  {cat}
                </h2>
                <div className="mt-1 space-y-1.5">
                  {MILESTONES.filter((m) => m.category === cat).map((m) => {
                    const have = reqProgress(m.req, prog, state);
                    const done = have >= m.req.value;
                    const claimed = state.milestones.includes(m.id);
                    return (
                      <article key={m.id} className="hr-panel p-2">
                        <div className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-bold text-foreground">
                              {m.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {reqLabel(m.req)} {Math.min(have, m.req.value).toLocaleString()} /{" "}
                              {m.req.value.toLocaleString()}
                            </p>
                            <Gauge value={have} max={m.req.value} height="h-1.5" className="mt-1" />
                          </div>
                          <button
                            type="button"
                            disabled={!done || claimed}
                            onClick={() => claimMilestone(m.id)}
                            className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-black active:scale-95 ${
                              claimed
                                ? "border border-border/60 text-muted-foreground"
                                : done
                                  ? "border border-primary bg-primary/30 text-foreground"
                                  : "border border-border/60 text-muted-foreground opacity-60"
                            }`}
                          >
                            {claimed ? "✓" : "Claim"}
                          </button>
                        </div>
                        <p className="mt-1 text-[9px] text-primary">
                          +{m.reward.energy ?? 0} energy
                          {m.reward.shards ? ` · +${m.reward.shards} time shards` : ""}
                          {m.reward.gems ? ` · +${m.reward.gems}💎` : ""}
                          {m.reward.coins ? ` · +${m.reward.coins}g` : ""}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === "collections" && sub === "goals" && (
          <section className="mt-3 space-y-2">
            <NextGoals state={state} prog={prog} />
            <h2 className="pt-2 text-xs font-black uppercase tracking-wide text-muted-foreground">
              Merge goals · {state.merges.toLocaleString()} total merges
            </h2>
            {MERGE_GOALS.filter(
              (g) => g.scope === "total" || (state.famMerges?.[g.scope] ?? 0) > 0,
            ).map((g) => {
              const have = goalProgress(state, g);
              const done = have >= g.need;
              const claimed = state.goals.includes(g.id);
              if (claimed && !done) return null;
              return (
                <article key={g.id} className="hr-panel p-2">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-bold text-foreground">{g.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {Math.min(have, g.need).toLocaleString()} / {g.need.toLocaleString()} merges
                      </p>
                      <Gauge value={have} max={g.need} height="h-1.5" className="mt-1" />
                      <p className="mt-1 text-[10px] text-primary">
                        Reward: {rewardText(g.reward)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => claimGoal(g.id)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-black active:scale-95 ${
                        claimed
                          ? "border border-border/60 text-muted-foreground"
                          : done
                            ? "border border-primary bg-primary/30 text-foreground"
                            : "border border-border/60 text-muted-foreground opacity-60"
                      }`}
                    >
                      {claimed ? "✓" : "Claim"}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          {toast && <span className="bz-toast">{toast}</span>}
        </div>

        {/* floating callouts and flying coins */}
        {floaters.map((f) => (
          <span key={f.id} className="bz-float" style={{ left: f.x, top: f.y, color: f.color }}>
            {f.text}
          </span>
        ))}
        {coinFx.map((c) => (
          <img
            key={c.id}
            src={coinArt}
            alt=""
            className="bz-coin"
            style={{ left: c.x, top: c.y, ["--tx" as string]: `${c.tx - c.x}px`, ["--ty" as string]: `${c.ty - c.y}px`, animationDelay: `${c.d}ms` }}
          />
        ))}

        {celebrate && (
          <div className="bz-cele" onClick={() => setCelebrate(null)}>
            {Array.from({ length: 26 }, (_, k) => (
              <i key={k} className="bz-conf" style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 7) * 0.09}s`, background: ["#ffd34a", "#7dff8a", "#9fe8ff", "#ff8ad8", "#c9a0ff"][k % 5] }} />
            ))}
            <div className="bz-cele-card">
              <div className="bz-cele-icon">{celebrate.icon}</div>
              <h3>{celebrate.title}</h3>
              <p>{celebrate.sub}</p>
              <button type="button" className="bz-serve">
                Collect
              </button>
            </div>
          </div>
        )}

        {energyOpen && (
          <Overlay onClose={() => setEnergyOpen(false)}>
            <h3 className="bz-sheet-h">⚡ Energy</h3>
            <p className="bz-sheet-p">
              {state.energy}/{ENERGY_MAX}
              {state.energy < ENERGY_MAX ? ` · +1 in ${fmtTime(nextEnergy)}` : " · full"}
            </p>
            <div className="mt-3 grid gap-2">
              <button type="button" className="bz-serve" onClick={buyEnergy}>
                Refill +10 ⚡ · 8 💎
              </button>
              <Link to="/play" search={{ mode: "survival" as const, level: 1 }} className="bz-skip text-center">
                Earn energy in Survival
              </Link>
            </div>
            <p className="bz-sheet-p mt-2">Lucky merges, level-ups, the daily gift and roadside chests also hand out energy.</p>
          </Overlay>
        )}

        {statsOpen && (
          <Overlay onClose={() => setStatsOpen(false)}>
            <h3 className="bz-sheet-h">📊 Bazaar stats</h3>
            <ul className="bz-stats">
              <li><span>Merge level</span><b>{state.level}</b></li>
              <li><span>Merges made</span><b>{state.merges}</b></li>
              <li><span>Orders served</span><b>{state.delivered}</b></li>
              <li><span>Best combo</span><b>×{(() => { try { return localStorage.getItem("hrh.bz.bestCombo") ?? "0"; } catch { return "0"; } })()}</b></li>
              <li><span>Markets visited</span><b>{state.milestones.filter((m) => m.startsWith("dest:")).length}/{DESTINATIONS.length}</b></li>
              <li><span>Families mastered</span><b>{state.mastered.length}/{FAMILIES.length}</b></li>
              <li><span>Items discovered</span><b>{Object.values(state.discovered).reduce((n, l) => n + l.length, 0)}</b></li>
            </ul>
            <p className="bz-sheet-p mt-2">Shortcuts: H hint · T tidy · S sell · C tap a crate · Esc cancel</p>
          </Overlay>
        )}

        {coach > 0 && (
          <div className="bz-coach" onClick={() => {
            if (coach >= 3) {
              setCoach(0);
              try { localStorage.setItem("hrh.bz.coach", "1"); } catch { /* storage blocked */ }
            } else setCoach(coach + 1);
          }}>
            <div className="bz-coach-card">
              <p className="bz-coach-step">Tip {coach}/3</p>
              <p>
                {coach === 1 && "Tap the glowing crate to make items. Each tap costs 1 ⚡."}
                {coach === 2 && "Drag two identical items together to merge them into something better."}
                {coach === 3 && "Customers at the top want items. A green ✓ means you have it — press Serve for gold, XP and travel!"}
              </p>
              <button type="button" className="bz-serve">{coach >= 3 ? "Let's trade!" : "Next"}</button>
            </div>
          </div>
        )}

        {drag && drag.cell && drag.cell.kind !== "essence" && (
          <img
            src={spriteUrl(
              drag.cell.kind === "item"
                ? tierArt(drag.cell.fam, drag.cell.tier)
                : familyById(drag.cell.fam).producer.art,
            )}
            alt=""
            draggable={false}
            className="pointer-events-none fixed z-[60] size-16 -translate-x-1/2 -translate-y-1/2 select-none object-contain drop-shadow-[0_0_10px_var(--color-primary)]"
            style={{ left: drag.x, top: drag.y }}
          />
        )}

        {/* bazaar completion reward — Divine Touch */}
        {(() => {
          const sold = FAMILIES.filter((f) => crateSold(state, f.id)).length;
          const done = sold >= FAMILIES.length;
          // every crate needs 3 cash-outs plus the final sale
          const stepsPerCrate = CASHOUTS_PER_CRATE + 1;
          const totalSteps = FAMILIES.length * stepsPerCrate;
          const doneSteps = FAMILIES.reduce(
            (n, f) =>
              n +
              Math.min(CASHOUTS_PER_CRATE, cashoutsDone(state, f.id)) +
              (crateSold(state, f.id) ? 1 : 0),
            0,
          );
          const pct = Math.round((doneSteps / totalSteps) * 100);
          return (
            <section
              className={`hr-panel mt-4 mb-2 p-3 ${done ? "border-amber-400/70" : ""}`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={spriteUrl("icon-divine-touch")}
                  alt="Divine Touch"
                  loading="lazy"
                  width={512}
                  height={512}
                  className={`size-14 shrink-0 object-contain drop-shadow-[0_0_12px_rgba(255,215,120,0.7)] ${done ? "" : "opacity-40 grayscale"}`}
                  draggable={false}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                    Divine Touch {done ? "— unlocked" : "— locked"}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground">
                    Reward for completing the Hollow Bazaar. Cash out {CASHOUTS_PER_CRATE} sets from
                    every crate, then sell each spent crate.
                  </p>
                </div>
              </div>

              {/* unlock meter */}
              <div className="mt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Unlock progress
                  </span>
                  <span className="font-mono text-[10px] font-bold text-chart-4">
                    {pct}% · {sold}/{FAMILIES.length} crates
                  </span>
                </div>
                <Gauge
                  value={doneSteps}
                  max={totalSteps}
                  variant="weapon"
                  height="h-3"
                  className="mt-1"
                />
                <p className="mt-1 font-mono text-[9px] text-muted-foreground">
                  {done
                    ? "All crates completed — Divine Touch is yours."
                    : `${totalSteps - doneSteps} step${totalSteps - doneSteps === 1 ? "" : "s"} to go`}
                </p>
              </div>

              {/* per-crate status */}
              <ul className="mt-3 grid grid-cols-2 gap-1.5">
                {FAMILIES.map((f) => {
                  const cash = Math.min(CASHOUTS_PER_CRATE, cashoutsDone(state, f.id));
                  const isSold = crateSold(state, f.id);
                  return (
                    <li
                      key={f.id}
                      className={`flex items-center gap-1.5 rounded-md border px-1.5 py-1 ${
                        isSold
                          ? "border-amber-400/60 bg-amber-400/10"
                          : "border-border/60 bg-background/40"
                      }`}
                    >
                      <img
                        src={spriteUrl(f.producer.art)}
                        alt=""
                        loading="lazy"
                        draggable={false}
                        className={`size-5 shrink-0 object-contain ${isSold ? "" : "opacity-60"}`}
                      />
                      <span className="min-w-0 flex-1 truncate text-[9px] font-semibold text-foreground">
                        {f.name}
                      </span>
                      {isSold ? (
                        <span className="font-mono text-[9px] font-black text-amber-300">
                          DONE
                        </span>
                      ) : (
                        <span className="flex shrink-0 gap-0.5" aria-label={`${cash} of ${CASHOUTS_PER_CRATE} sets cashed`}>
                          {Array.from({ length: CASHOUTS_PER_CRATE }, (_, i) => (
                            <span
                              key={i}
                              className={`size-1.5 rounded-full ${
                                i < cash ? "bg-chart-4" : "bg-muted-foreground/30"
                              }`}
                            />
                          ))}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })()}

      </main>


      {pageDone && (
        <Overlay onClose={() => setPageDone(null)}>
          <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
            Album page restored
          </p>
          <h3 className="mt-1 text-lg font-black text-foreground">{pageDone.title}</h3>
          <img
            src={pageDone.art}
            alt={pageDone.title}
            className="mt-2 w-full rounded-lg border border-primary/50"
          />
          <p className="mt-2 text-[11px] italic text-muted-foreground">{pageDone.story}</p>
          <p className="mt-1 font-mono text-[11px] text-chart-4">{rewardText(pageDone.reward)}</p>
        </Overlay>
      )}

      {openCrate && openCrate.kind === "crate" && crateIdx !== null && (
        <Overlay onClose={() => setCrateIdx(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">RECHARGING</p>
          <img
            src={spriteUrl(familyById(openCrate.fam).producer.art)}
            alt=""
            className="mx-auto my-3 size-24 object-contain"
          />
          <p className="text-sm font-black text-foreground">
            {familyById(openCrate.fam).producer.name}
          </p>
          <p className="font-mono text-lg text-destructive">{fmtTime(crateLeft(openCrate))}</p>
          <div className="mt-3 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => spendShards(crateIdx, false)}
              className="rounded-lg border border-border/70 px-3 py-1.5 text-[11px] font-bold text-muted-foreground active:scale-95"
            >
              1⏳ · −{SHARD_MINUTES}m
            </button>
            <button
              type="button"
              onClick={() => spendShards(crateIdx, true)}
              className="rounded-lg border border-primary bg-primary/30 px-3 py-1.5 text-[11px] font-black text-foreground active:scale-95"
            >
              {INSTANT_SHARDS}⏳ · Finish
            </button>
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">
            You have {state.shards} time shards.
          </p>

          <p className="mt-3 text-[10px] font-black uppercase tracking-wide text-muted-foreground">
            Speed-up items
          </p>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {SPEEDUPS.map((m) => (
              <div key={m} className="rounded-lg border border-border/60 bg-card/60 p-1.5">
                <p className="text-[11px] font-black text-foreground">−{m}m</p>
                <p className="font-mono text-[10px] text-muted-foreground">
                  ×{state.boosts[m] ?? 0}
                </p>
                <button
                  type="button"
                  disabled={(state.boosts[m] ?? 0) <= 0}
                  onClick={() => useBoost(m, false)}
                  className="mt-1 w-full rounded-md border border-primary/70 bg-primary/25 py-0.5 text-[10px] font-black text-foreground active:scale-95 disabled:opacity-40"
                >
                  USE
                </button>
                <button
                  type="button"
                  onClick={() => useBoost(m, true)}
                  className="mt-1 w-full rounded-md border border-border/60 py-0.5 text-[9px] font-bold text-muted-foreground active:scale-95"
                >
                  {SPEEDUP_GEMS[m]}💎
                </button>
              </div>
            ))}
          </div>
        </Overlay>
      )}

      {invOpen && (
        <Overlay onClose={() => setInvOpen(false)}>
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-black tracking-[0.2em] text-primary">INVENTORY</p>
            <p className="font-mono text-[10px] text-muted-foreground">
              {invUsed}/{invSlots}
            </p>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {Array.from({ length: INVENTORY_MAX }, (_, i) => {
              const locked = i >= invSlots;
              const cell = state.inventory[i];
              return locked ? (
                <div
                  key={i}
                  className="grid aspect-square place-items-center rounded-lg border border-dashed border-border/50 bg-background/30 text-[11px] text-muted-foreground"
                >
                  💎
                </div>
              ) : (
                <BoardCell
                  key={i}
                  zone="inv"
                  index={i}
                  cell={cell}
                  selected={sel?.zone === "inv" && sel.i === i}
                  popping={false}
                  dragging={drag?.from.zone === "inv" && drag.from.i === i}
                  hovered={over?.zone === "inv" && over.i === i && !!drag}
                  onTap={() => handleTap("inv", i)}
                  onDragStart={(e) => startDrag({ zone: "inv", i }, cell, e)}
                />
              );
            })}
          </div>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Tap an item here to send it back to the board.
          </p>
          {invSlots < INVENTORY_MAX && (
            <button
              type="button"
              onClick={buySlot}
              className="mt-2 rounded-lg border border-primary/70 bg-primary/20 px-3 py-1 text-[10px] font-black text-foreground active:scale-95"
            >
              +1 slot · {SLOT_GEM_COST}💎
            </button>
          )}
        </Overlay>
      )}

      {chestFx && (
        <Overlay onClose={() => setChestFx(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">COLLECTION CHEST</p>
          <p className="my-3 text-5xl">🧰</p>
          <p className="text-sm font-black text-foreground">{chestFx}</p>
        </Overlay>
      )}

      {shardFx !== null && (
        <Overlay onClose={() => setShardFx(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">ESSENCE SHARD</p>
          <img
            src={essenceArt}
            alt=""
            className="mx-auto my-3 size-24 object-contain drop-shadow-[0_0_20px_var(--color-primary)]"
          />
          <p className="text-sm font-black text-foreground">
            You collected +{shardFx} Merge Essence!
          </p>
        </Overlay>
      )}



      {discovery && (
        <Overlay onClose={() => setDiscovery(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">NEW DISCOVERY</p>
          <img
            src={spriteUrl(tierArt(discovery.fam, discovery.tier))}
            alt=""
            className="mx-auto my-3 size-28 object-contain drop-shadow-[0_0_20px_var(--color-primary)]"
          />
          <p className="text-lg font-black text-foreground">
            {tierName(discovery.fam, discovery.tier)}
          </p>
          <p className="text-xs text-muted-foreground">
            {familyById(discovery.fam).name} Family · Tier {discovery.tier + 1} /{" "}
            {familyById(discovery.fam).tiers.length}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-primary">
            Collection: {familyProgress(state, discovery.fam).found} /{" "}
            {familyProgress(state, discovery.fam).total}
          </p>
        </Overlay>
      )}

      {mastery && (
        <Overlay onClose={() => setMastery(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">FAMILY MASTERED</p>
          <h2 className="mt-1 text-2xl font-black text-foreground">
            {familyById(mastery).name.toUpperCase()}
          </h2>
          <img
            src={spriteUrl(tierArt(mastery, familyById(mastery).tiers.length - 1))}
            alt=""
            className="mx-auto my-3 size-32 animate-pulse object-contain drop-shadow-[0_0_28px_var(--color-primary)]"
          />
          <p className="text-xs text-muted-foreground">
            {familyProgress(state, mastery).found} / {familyProgress(state, mastery).total}{" "}
            discovered
          </p>
          <p className="mt-2 text-sm font-black text-primary">{familyById(mastery).reward.name}</p>
          <p className="text-[11px] text-muted-foreground">{familyById(mastery).reward.desc}</p>
          <button
            type="button"
            onClick={() => claimMastery(mastery)}
            className="mt-3 rounded-xl border border-primary bg-primary/30 px-6 py-2 text-sm font-black text-foreground active:scale-95"
          >
            CLAIM
          </button>
        </Overlay>
      )}

      {unlockFx && (
        <Overlay onClose={() => setUnlockFx(null)}>
          <p className="text-[11px] font-black tracking-[0.3em] text-primary">
            NEW FAMILY UNLOCKED
          </p>
          <h2 className="mt-1 text-2xl font-black text-foreground">
            {familyById(unlockFx).name.toUpperCase()}
          </h2>
          <img
            src={spriteUrl(familyById(unlockFx).producer.art)}
            alt=""
            className="mx-auto my-3 size-28 object-contain drop-shadow-[0_0_24px_var(--color-primary)]"
          />
          <p className="text-xs text-muted-foreground">
            Its {familyById(unlockFx).producer.name} has been placed on your board.
          </p>
          <button
            type="button"
            onClick={() => setUnlockFx(null)}
            className="mt-3 rounded-xl border border-primary bg-primary/30 px-6 py-2 text-sm font-black text-foreground active:scale-95"
          >
            CONTINUE
          </button>
        </Overlay>
      )}
    </>
  );
}

function Res({ label, value, icon }: { label: string; value: number | string; icon: string }) {
  return (
    <div>
      <p className="text-base font-black text-foreground">
        {icon} {value}
      </p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ReqRow({ req, state, prog }: { req: Req; state: MergeState; prog: GameProgress }) {
  const have = reqProgress(req, prog, state);
  const done = have >= req.value;
  return (
    <div className="mt-1">
      <p className="text-[10px] font-semibold text-foreground">
        {done ? "✓" : "•"} {reqLabel(req)} {Math.min(have, req.value).toLocaleString()} /{" "}
        {req.value.toLocaleString()}
      </p>
      {!done && <Gauge value={have} max={req.value} height="h-1.5" className="mt-0.5" />}
    </div>
  );
}

function NextGoals({ state, prog }: { state: MergeState; prog: GameProgress }) {
  const nextFamily = FAMILIES.find((f) => !familyActive(f, state, prog));
  const nextMastery = FAMILIES.filter((f) => familyActive(f, state, prog))
    .map((f) => ({ f, p: familyProgress(state, f.id) }))
    .filter((x) => x.p.found < x.p.total)
    .sort((a, b) => b.p.found / b.p.total - a.p.found / a.p.total)[0];
  const nextMilestone = MILESTONES.filter(
    (m) => !state.milestones.includes(m.id) && reqProgress(m.req, prog, state) < m.req.value,
  ).sort(
    (a, b) =>
      reqProgress(b.req, prog, state) / b.req.value - reqProgress(a.req, prog, state) / a.req.value,
  )[0];

  return (
    <>
      {nextFamily && (
        <article className="hr-panel p-3">
          <p className="text-[10px] font-black tracking-wide text-muted-foreground">NEXT FAMILY</p>
          <p className="text-sm font-black text-foreground">{nextFamily.name}</p>
          {nextFamily.shardCost ? (
            <>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {state.relicShards[nextFamily.shardCost.shard]} / {nextFamily.shardCost.amount}{" "}
                {shardById(nextFamily.shardCost.shard).name}s
              </p>
              <Gauge
                value={state.relicShards[nextFamily.shardCost.shard]}
                max={nextFamily.shardCost.amount}
                height="h-1.5"
                className="mt-1"
              />
            </>
          ) : (
            nextFamily.unlock.map((r, i) => <ReqRow key={i} req={r} state={state} prog={prog} />)
          )}
          <p className="mt-1 text-[10px] text-primary">Reward: {nextFamily.reward.name}</p>
        </article>
      )}
      {nextMastery && (
        <article className="hr-panel p-3">
          <p className="text-[10px] font-black tracking-wide text-muted-foreground">
            FAMILY MASTERY
          </p>
          <p className="text-sm font-black text-foreground">
            {nextMastery.f.name} {nextMastery.p.found} / {nextMastery.p.total}
          </p>
          <Gauge
            value={nextMastery.p.found}
            max={nextMastery.p.total}
            height="h-2"
            className="mt-1"
          />
          <p className="mt-1 text-[10px] text-muted-foreground">
            Create: {nextMastery.f.tiers[nextMastery.f.tiers.length - 1].name}
          </p>
        </article>
      )}
      {nextMilestone && (
        <article className="hr-panel p-3">
          <p className="text-[10px] font-black tracking-wide text-muted-foreground">
            NEXT MILESTONE
          </p>
          <p className="text-sm font-black text-foreground">{nextMilestone.name}</p>
          <ReqRow req={nextMilestone.req} state={state} prog={prog} />
          <p className="mt-1 text-[10px] text-primary">
            Reward: +{nextMilestone.reward.energy ?? 0} energy
            {nextMilestone.reward.shards ? ` · +${nextMilestone.reward.shards} time shards` : ""}
          </p>
        </article>
      )}
    </>
  );
}

/** Where energy, shards and crates actually come from — shown under Requests. */
function FarmResources() {
  return (
    <article className="hr-panel mt-3 p-3">
      <p className="text-[10px] font-black tracking-wide text-muted-foreground">FARM RESOURCES</p>
      <p className="text-xs text-muted-foreground">
        Energy refills 1 every 2 minutes up to {ENERGY_MAX} — rewards can push you past that cap.
        Survival tops it up fast: kills drop energy, bosses drop relic shards, and every wave
        milestone hands out a bundle.
      </p>
      <Link
        to="/play"
        search={{ mode: "survival" as const, level: 1 }}
        className="mt-2 inline-block rounded-xl border border-primary bg-primary/30 px-4 py-1.5 text-xs font-black text-foreground active:scale-95"
      >
        PLAY SURVIVAL
      </Link>
    </article>
  );
}


function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/85 px-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="hr-panel w-full max-w-xs animate-in zoom-in-95 p-5 text-center duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
        <p className="mt-3 text-[9px] text-muted-foreground">tap outside to close</p>
      </div>
    </div>
  );
}

function BoardCell({
  cell,
  zone,
  index,
  selected,
  popping,
  dragging,
  hovered,
  onTap,
  onDragStart,
  checker,
  fly,
  burst,
  hinted,
  wanted,
  energyCost,
  price,
  match,
  focus,
  isNew,
}: {
  cell: Cell;
  zone: "board" | "inv";
  index: number;
  selected: boolean;
  popping: boolean;
  dragging?: boolean;
  hovered?: boolean;
  onTap: () => void;
  onDragStart?: (e: React.PointerEvent) => void;
  /** board tiles alternate light and dark */
  checker?: boolean;
  /** this cell just received an item from the crate: cells away, to arc in from */
  fly?: { dx: number; dy: number } | null;
  burst?: boolean;
  hinted?: boolean;
  /** an order wants this item */
  wanted?: boolean;
  /** a crate that is ready to tap shows its energy price */
  energyCost?: number;
  /** sell mode shows what the item fetches */
  price?: number;
  /** same item as the one held or dragged: a merge partner */
  match?: boolean;
  /** the focused order wants this */
  focus?: boolean;
  /** a freshly discovered item */
  isNew?: boolean;
}) {
  const isCrate = cell?.kind === "crate";
  const isEssence = cell?.kind === "essence";
  const left = cell && cell.kind === "crate" ? crateLeft(cell) : 0;
  const isMax = cell?.kind === "item" && cell.tier >= familyById(cell.fam).tiers.length - 1;
  const recharge = cell && cell.kind === "crate" && left > 0 ? 1 - left / (familyById(cell.fam).producer.rechargeMin * 60_000) : 0;
  const label = !cell
    ? "Empty slot"
    : cell.kind === "crate"
      ? familyById(cell.fam).producer.name
      : cell.kind === "essence"
        ? "Essence Shard — tap to collect"
        : tierName(cell.fam, cell.tier);
  const art = !cell
    ? null
    : cell.kind === "crate"
      ? familyById(cell.fam).producer.art
      : cell.kind === "essence"
        ? null
        : tierArt(cell.fam, cell.tier);

  return (
    <button
      type="button"
      data-zone={zone}
      data-idx={index}
      onClick={onTap}
      onPointerDown={onDragStart}
      aria-label={label}
      style={
        {
          touchAction: "none",
          ...(fly ? { "--fx": String(fly.dx), "--fy": String(fly.dy) } : {}),
        } as React.CSSProperties
      }
      className={`relative aspect-square touch-none rounded-lg border transition-transform ${zone === "board" ? `bz-cell ${checker ? "bz-a" : "bz-b"}` : ""} ${isCrate && !left ? "bz-gen" : ""} ${hinted ? "bz-hint" : ""} ${fly ? "bz-fly" : ""} ${match ? "bz-match" : ""} ${focus ? "bz-want-glow" : ""} ${isMax ? "bz-maxcell" : ""} ${
        selected
          ? "scale-105 border-primary bg-primary/30 shadow-[0_0_14px_-2px_var(--color-primary)]"
          : hovered
            ? "scale-105 border-chart-2 bg-chart-2/25"
            : isEssence
              ? "animate-pulse border-primary bg-primary/25 shadow-[0_0_16px_-2px_var(--color-primary)]"
              : isCrate
                ? "border-amber-300/80 bg-amber-400/15"
                : zone === "board"
                  ? "border-transparent"
                  : "border-border/50 bg-background/40"
      } ${dragging ? "opacity-40" : ""} ${popping ? "animate-in zoom-in-50 duration-200" : ""}`}
    >
      {isEssence && (
        <img
          src={essenceArt}
          alt=""
          draggable={false}
          loading="lazy"
          width={512}
          height={512}
          className="pointer-events-none absolute inset-0 size-full select-none object-contain p-0.5"
        />
      )}
      {art && (

        <img
          src={spriteUrl(art)}
          alt=""
          draggable={false}
          className={`pointer-events-none absolute inset-0 size-full select-none object-contain p-0.5 ${
            left > 0 ? "opacity-45" : ""
          }`}
          style={{ WebkitTouchCallout: "none" } as React.CSSProperties}
        />
      )}
      {left > 0 && (
        <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-background/80 text-[8px] font-black text-destructive">
          {fmtTime(left)}
        </span>
      )}
      {left > 0 && (
        <span
          className="bz-ring"
          style={{ background: `conic-gradient(rgba(255,214,90,.85) ${Math.max(0, Math.min(1, recharge)) * 360}deg, transparent 0)` }}
          aria-hidden
        />
      )}
      {cell && cell.kind === "item" && (
        <span className="bz-pips" aria-hidden>
          {cell.tier + 1}
        </span>
      )}
      {isNew && <span className="bz-new">NEW</span>}
      {price ? <span className="bz-price">{price}g</span> : null}
      {wanted && <span className="bz-tick">✓</span>}
      {energyCost ? <span className="bz-cost">⚡{energyCost}</span> : null}
      {burst && (
        <span className="bz-burst" aria-hidden>
          {Array.from({ length: 8 }, (_, k) => (
            <i key={k} style={{ ["--a" as string]: `${k * 45}deg` }} />
          ))}
        </span>
      )}
    </button>
  );
}

/**
 * Every ESSENCE_SHARD_EVERY merges there is a chance an Essence Shard surfaces
 * on a free board cell for the player to tap and collect.
 */
function maybeEssenceShard(s: MergeState): MergeState {
  if (s.merges <= 0 || s.merges % ESSENCE_SHARD_EVERY !== 0) return s;
  if (Math.random() > ESSENCE_SHARD_CHANCE) return s;
  const free = s.board.findIndex((c) => c === null);
  if (free < 0) return s;
  const board = s.board.slice();
  board[free] = { kind: "essence", amount: ESSENCE_SHARD_VALUE };
  return { ...s, board };
}

/* ------------------------------------------------------------------ */
/* journey: orders served carry the caravan to the next market         */
/* ------------------------------------------------------------------ */

const DESTINATIONS = [
  { name: "Ashen Crossroads", hue: 28, gems: 10, energy: 10, coins: 60 },
  { name: "Moss Market", hue: 120, gems: 12, energy: 12, coins: 90 },
  { name: "Frost Harbor", hue: 200, gems: 15, energy: 15, coins: 120 },
  { name: "Ember Bazaar", hue: 14, gems: 18, energy: 15, coins: 160 },
  { name: "Rune Quarter", hue: 265, gems: 20, energy: 20, coins: 200 },
  { name: "Starfall Spire", hue: 48, gems: 25, energy: 20, coins: 260 },
  { name: "Void Gate", hue: 290, gems: 30, energy: 25, coins: 340 },
];

/** total orders served to reach destination i */
function destNeed(i: number) {
  let n = 0;
  for (let k = 0; k <= i; k++) n += 5 + k * 3;
  return n;
}

/** the destination the caravan is heading to (or waiting at to claim) */
function currentDest(delivered: number, claimed: string[]) {
  for (let i = 0; i < DESTINATIONS.length; i++) if (!claimed.includes(`dest:${i}`)) return i;
  return DESTINATIONS.length - 1;
}

function Journey({
  delivered,
  claimed,
  onClaim,
  onHalf,
}: {
  delivered: number;
  claimed: string[];
  onClaim: (i: number) => void;
  onHalf: (i: number) => void;
}) {
  const i = currentDest(delivered, claimed);
  const done = claimed.includes(`dest:${i}`);
  const d = DESTINATIONS[i];
  const from = i > 0 ? destNeed(i - 1) : 0;
  const need = destNeed(i) - from;
  const have = Math.min(need, Math.max(0, delivered - from));
  const ready = !done && have >= need;
  const pct = done ? 100 : (have / need) * 100;
  const halfReady = !done && have >= Math.ceil(need / 2) && !claimed.includes(`desthalf:${i}`);
  const halfTaken = claimed.includes(`desthalf:${i}`);
  return (
    <section className="bz-journey" style={{ ["--dest-hue" as string]: String(d.hue) }}>
      <div className="bz-j-head">
        <span className="bz-j-from">{i > 0 ? DESTINATIONS[i - 1].name : "Hollow Bazaar"}</span>
        <span className="bz-j-to">
          {done ? "Journey complete" : `Next stop · ${d.name}`}
        </span>
      </div>
      <div className="bz-road">
        <div className="bz-road-fill" style={{ width: `${pct}%` }} />
        <span className="bz-cart" style={{ left: `${pct}%` }}>
          🐎
        </span>
        <button
          type="button"
          className={`bz-halfchest ${halfReady ? "bz-half-on" : ""} ${halfTaken ? "bz-half-done" : ""}`}
          disabled={!halfReady}
          onClick={() => onHalf(i)}
          title={halfTaken ? "Roadside chest opened" : halfReady ? "Open the roadside chest: +5⚡ +3💎" : "Roadside chest at the halfway mark"}
        >
          {halfTaken ? "📭" : "🎁"}
        </button>
        <span className="bz-flag">🚩</span>
      </div>
      <div className="bz-dots" aria-label="Markets visited">
        {DESTINATIONS.map((x, k) => (
          <i key={k} title={x.name} className={claimed.includes(`dest:${k}`) ? "on" : k === i ? "cur" : ""} />
        ))}
      </div>
      <div className="bz-j-foot">
        <span>
          {done ? "Every market visited" : `${have}/${need} orders served`}
        </span>
        {ready ? (
          <button type="button" className="bz-serve bz-arrive" onClick={() => onClaim(i)}>
            Arrive! +{d.gems}💎 +{d.energy}⚡
          </button>
        ) : (
          !done && (
            <span className="bz-j-prize">
              Prize: {d.gems}💎 · {d.energy}⚡ · {d.coins}g
            </span>
          )
        )}
      </div>
    </section>
  );
}

/** a face for each customer at the counter */
const PORTRAITS: Record<string, string> = {
  Kael: "hero",
  Lyra: "heroine",
  "The Warden": "warden",
  "Moss Warden": "mosswarden",
  "Rune Smith": "companion-storm",
  "Vault Keeper": "vaultbreaker",
  "Ember Champion": "emberchampion",
  "Wandering Alchemist": "companion-lumen",
};
const LINES: Record<string, string[]> = {
  Kael: ["Need this before the next gate.", "My blade could use some company.", "Quick — the Warden's watching."],
  Lyra: ["For the long road ahead.", "I'll pay well, trader.", "Something shiny, if you have it."],
  "The Warden": ["The vault demands tribute.", "Do not keep me waiting.", "This is for the old keep."],
  "Moss Warden": ["The roots are hungry.", "Bring me what grows.", "The forest will remember."],
  "Rune Smith": ["My forge is cold without these.", "Fine metal, finer runes.", "I'll etch your name on it."],
  "Vault Keeper": ["Count twice, pay once.", "Treasures for my shelves.", "Rare goods only."],
  "Ember Champion": ["Fuel for the flame!", "Burn bright, trader!", "The arena awaits."],
  "Wandering Alchemist": ["A pinch of this, a dash of that.", "For an experiment… don't ask.", "Bubbling nicely, thank you."],
};
/** a steady flavor line for a customer's order */
function lineOf(name: string, id: number | string) {
  const l = LINES[name] ?? ["Got what I need?", "Safe travels, merchant.", "Much obliged."];
  const n = String(id).split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return l[n % l.length];
}
function portraitOf(name: string) {
  return PORTRAITS[name] ?? "companion-aether";
}

const BZ_CSS = `
.bz-top{display:flex;align-items:center;gap:6px}
.bz-back{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;border:1.5px solid rgba(216,166,74,.6);background:rgba(30,18,46,.85);color:#ffe7b0;font-weight:900}
.bz-lvl{position:relative;flex:none;width:42px;height:42px;display:grid;place-items:center}
.bz-lvl-ring{position:absolute;inset:0;transform:rotate(-90deg)}
.bz-ring-bg{fill:#2a1640;stroke:rgba(255,255,255,.12);stroke-width:3}
.bz-ring-fg{fill:none;stroke:#7dff8a;stroke-width:3;stroke-linecap:round;transition:stroke-dasharray .4s}
.bz-star{position:absolute;font-size:30px;line-height:1;color:#ffc93a;text-shadow:0 2px 0 #8a5200,0 0 10px rgba(255,200,60,.6)}
.bz-lvl b{position:relative;font:900 13px "Lilita One",ui-sans-serif,system-ui;color:#4a2600;margin-top:2px}
.bz-pill{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 8px;border-radius:999px;border:1.5px solid rgba(216,166,74,.55);background:linear-gradient(#2e1c46,#1c1030);box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
.bz-pill b{font:900 13px "Lilita One",ui-sans-serif,system-ui;color:#fff3d6;white-space:nowrap}
.bz-pill i{font-style:normal;font-size:9px;color:#9fe8ff;white-space:nowrap}
.bz-pill-energy{flex:1.4}
.bz-chips{display:flex;gap:4px;margin-top:6px;overflow-x:auto;scrollbar-width:none}
.bz-chips span{flex:none;display:flex;align-items:center;gap:3px;padding:2px 7px;border-radius:999px;background:rgba(20,12,34,.7);border:1px solid rgba(255,255,255,.08);font:800 11px ui-sans-serif,system-ui;color:#d8cdf0}
.bz-h{font:900 12px "Cinzel",Georgia,serif;letter-spacing:.08em;text-transform:uppercase;color:#ffd98a}
.bz-h span{color:#a99bc8;font-family:ui-sans-serif,system-ui;font-size:10px}
.bz-mini{border-radius:8px;border:1px solid rgba(160,120,255,.6);background:rgba(120,80,220,.2);padding:2px 8px;font-size:10px;font-weight:900;color:#efe6ff}

.bz-journey{margin-top:8px;padding:8px 10px;border-radius:14px;border:1.5px solid hsl(var(--dest-hue) 60% 55% / .55);
  background:linear-gradient(100deg,hsl(var(--dest-hue) 45% 22% / .9),rgba(22,12,36,.92) 70%)}
.bz-j-head{display:flex;justify-content:space-between;gap:8px;font:900 11px "Cinzel",Georgia,serif;letter-spacing:.04em}
.bz-j-from{color:#b8a8d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bz-j-to{color:#ffe7b0;white-space:nowrap}
.bz-road{position:relative;height:12px;margin:9px 10px 6px;border-radius:999px;background:repeating-linear-gradient(90deg,#3a2a20 0 10px,#2c1f18 10px 20px);border:1.5px solid #6a4a2a}
.bz-road-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#ffcf5a,#ffa83a);box-shadow:0 0 10px rgba(255,180,60,.6);transition:width .5s}
.bz-cart{position:absolute;top:50%;transform:translate(-50%,-58%) scaleX(-1);font-size:20px;filter:drop-shadow(0 2px 2px #000);transition:left .5s}
.bz-flag{position:absolute;right:-10px;top:50%;transform:translateY(-70%);font-size:16px}
.bz-j-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10px;font-weight:800;color:#d8cdf0}
.bz-j-prize{color:#ffd98a}

.bz-orders{display:flex;gap:8px;overflow-x:auto;margin:6px -12px 0;padding:22px 12px 6px;scroll-snap-type:x mandatory;scrollbar-width:none}
.bz-order{position:relative;flex:none;width:132px;scroll-snap-align:start;padding:24px 8px 8px;border-radius:16px;text-align:center;
  border:2px solid #b78a3e;background:linear-gradient(#f6e6c4,#e8cf9c);box-shadow:0 4px 0 #7a5424,0 8px 16px rgba(0,0,0,.35)}
.bz-ready{border-color:#58d26a;box-shadow:0 4px 0 #2a7a34,0 0 18px rgba(90,230,110,.55)}
.bz-face{position:absolute;left:50%;top:-22px;transform:translateX(-50%);width:44px;height:44px;border-radius:50%;overflow:hidden;
  border:2.5px solid #ffcf6a;background:radial-gradient(circle at 50% 35%,#5a3a8a,#24143c);box-shadow:0 3px 0 #7a5424}
.bz-face img{width:100%;height:100%;object-fit:cover;object-position:50% 15%;transform:scale(1.35)}
.bz-who{font:900 11px "Cinzel",Georgia,serif;color:#4a2a10;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bz-bubble{display:flex;justify-content:center;flex-wrap:wrap;gap:4px;margin-top:5px}
.bz-want{position:relative;width:40px;height:40px;border-radius:10px;background:#fff8e8;border:1.5px solid #d4b47a}
.bz-want img{width:100%;height:100%;object-fit:contain;padding:2px}
.bz-want i{position:absolute;right:-5px;bottom:-5px;width:17px;height:17px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:900;color:#fff;background:#3cc456;border:2px solid #fff}
.bz-have{border-color:#3cc456;background:#e6ffe6}
.bz-pay{margin-top:5px;font-size:9.5px;font-weight:800;line-height:1.2;color:#7a4a10;min-height:23px}
.bz-serve{margin-top:5px;width:100%;padding:5px 6px;border-radius:10px;border:2px solid #d8ffb0;font:900 13px "Lilita One",ui-sans-serif,system-ui;color:#fff;letter-spacing:.03em;
  text-shadow:0 2px 0 #1d5a10;background:linear-gradient(#8ef05a,#3fb02a 55%,#2a8a1c);box-shadow:0 3px 0 #1d5a10;animation:bzPulse 1.4s ease-in-out infinite}
.bz-serve:active{transform:translateY(2px);box-shadow:0 1px 0 #1d5a10}
.bz-arrive{width:auto;margin:0;padding:4px 10px;font-size:12px}
.bz-skip{margin-top:5px;width:100%;padding:4px;border-radius:10px;border:1.5px solid #c9a86a;background:rgba(255,255,255,.35);font-size:10px;font-weight:800;color:#7a5424}
.bz-skip:disabled{opacity:.45}

.bz-board{border-radius:18px;border:3px solid hsl(var(--dest-hue) 55% 50% / .8);
  background:linear-gradient(hsl(var(--dest-hue) 30% 20%),hsl(var(--dest-hue) 25% 13%));
  box-shadow:inset 0 0 0 2px rgba(0,0,0,.35),0 6px 0 rgba(0,0,0,.35),0 0 30px -10px hsl(var(--dest-hue) 80% 60%)}
.bz-cell{border-radius:10px}
.bz-a{background:hsl(var(--dest-hue) 25% 30% / .9)}
.bz-b{background:hsl(var(--dest-hue) 25% 24% / .9)}
.bz-gen{animation:bzGen 1.6s ease-in-out infinite;box-shadow:0 0 14px -2px rgba(255,200,80,.8)}
.bz-cost{position:absolute;left:50%;bottom:-6px;transform:translateX(-50%);padding:0 5px;border-radius:999px;background:#2a5ad8;border:1.5px solid #bfe0ff;font:900 9px ui-sans-serif,system-ui;color:#fff;white-space:nowrap}
.bz-tick{position:absolute;left:-3px;top:-3px;width:15px;height:15px;border-radius:50%;display:grid;place-items:center;font-size:9px;font-weight:900;color:#fff;background:#3cc456;border:1.5px solid #fff;box-shadow:0 1px 2px #000}
.bz-hint{animation:bzWiggle .9s ease-in-out infinite;box-shadow:0 0 0 2px #ffe07a,0 0 14px rgba(255,220,120,.8)}
.bz-fly img{animation:bzFly .45s cubic-bezier(.2,.9,.3,1.25) both}
.bz-burst{position:absolute;inset:0;pointer-events:none}
.bz-burst::before{content:"";position:absolute;inset:-6px;border-radius:50%;border:3px solid #fff3b0;animation:bzRing .5s ease-out forwards}
.bz-burst i{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#ffe07a;box-shadow:0 0 6px #ffb020;
  transform:rotate(var(--a)) translateY(0);animation:bzSpark .5s ease-out forwards}
.bz-cell.animate-in img{animation:bzPop .28s cubic-bezier(.2,1.6,.4,1)}
@keyframes bzPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.18)}}
@keyframes bzGen{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-2px) scale(1.04)}}
@keyframes bzWiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
@keyframes bzFly{0%{transform:translate(calc(var(--fx) * (100% + 6px)),calc(var(--fy) * (100% + 6px))) scale(.35);opacity:.6}60%{opacity:1}100%{transform:none}}
@keyframes bzPop{0%{transform:scale(.5)}100%{transform:scale(1)}}
@keyframes bzRing{from{transform:scale(.3);opacity:1}to{transform:scale(1.25);opacity:0}}
@keyframes bzSpark{from{transform:rotate(var(--a)) translateY(0);opacity:1}to{transform:rotate(var(--a)) translateY(-34px);opacity:0}}
@media (prefers-reduced-motion:reduce){.bz-gen,.bz-hint,.bz-serve,.bz-fly img,.bz-burst{animation:none}}

/* --- 50 improvements layer --- */
.bz-pill-energy{cursor:pointer;color:inherit}
.bz-plus{display:grid;place-items:center;width:16px;height:16px;border-radius:50%;background:#3fb02a;border:1.5px solid #d8ffb0;font:900 12px/1 ui-sans-serif,system-ui;color:#fff}
.bz-empty{animation:bzShake .6s ease-in-out 2;border-color:#ff6a6a}
.bz-chip-btn{flex:none;padding:2px 8px;border-radius:999px;background:rgba(120,80,220,.3);border:1px solid rgba(180,140,255,.5);font:800 11px ui-sans-serif,system-ui;color:#efe6ff}
.bz-mini-go{border-color:#7de88a;background:rgba(60,190,80,.3)}
.bz-order{cursor:pointer;animation:bzSlide .35s ease-out both;transition:transform .15s}
.bz-order:hover{transform:translateY(-2px)}
.bz-face img{animation:bzBob 2.6s ease-in-out infinite}
.bz-vip{border-color:#ffcf3a;background:linear-gradient(#fff2c0,#f3d27a);box-shadow:0 4px 0 #8a6200,0 0 16px rgba(255,210,70,.55)}
.bz-focus{outline:3px solid #9fe8ff;outline-offset:2px}
.bz-crown{position:absolute;left:6px;top:4px;padding:0 5px;border-radius:6px;background:#8a5200;font:900 8.5px ui-sans-serif,system-ui;color:#ffe7a0}
.bz-express{position:absolute;right:5px;top:4px;padding:0 5px;border-radius:6px;background:#c0392b;font:900 8.5px ui-sans-serif,system-ui;color:#fff;animation:bzPulse 1s infinite}
.bz-line{font:italic 600 9px/1.2 Georgia,serif;color:#7a5424;min-height:22px;margin-top:1px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bz-prog{margin-top:3px;font:900 9px ui-sans-serif,system-ui;color:#2a7a34}
.bz-pay{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 5px;align-items:center}
.bz-pay span{padding:0 4px;border-radius:6px;background:rgba(255,255,255,.45)}
.bz-full{margin-top:6px;padding:6px 10px;border-radius:10px;text-align:center;background:rgba(200,60,60,.25);border:1px solid rgba(255,120,120,.5);font:800 11px ui-sans-serif,system-ui;color:#ffd0d0;animation:bzPulse 1.4s infinite}
.bz-board{position:relative}
.bz-water{position:absolute;inset:auto 0 -2px 0;pointer-events:none;text-align:center;font:900 22px "Cinzel",Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:hsl(var(--dest-hue) 60% 75% / .08);white-space:nowrap;overflow:hidden}
.bz-tools{display:flex;gap:6px;margin-top:8px}
.bz-tools button{flex:1;padding:6px 4px;border-radius:12px;border:1.5px solid rgba(216,166,74,.55);background:linear-gradient(#3a2558,#231438);font:900 12px "Lilita One",ui-sans-serif,system-ui;color:#fff3d6;box-shadow:0 3px 0 rgba(0,0,0,.45)}
.bz-tools button:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.45)}
.bz-tools .bz-on{border-color:#ffcf3a;background:linear-gradient(#a86a10,#6a3a08)}
.bz-tools .bz-undo{border-color:#9fe8ff;background:linear-gradient(#2a5a8a,#173452);animation:bzSlide .25s ease-out}
.bz-info{display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 10px;border-radius:12px;background:rgba(20,12,34,.85);border:1px solid rgba(216,166,74,.45);animation:bzSlide .2s ease-out}
.bz-info>img{width:38px;height:38px;object-fit:contain}
.bz-info-name{font:900 13px "Lilita One",ui-sans-serif,system-ui;color:#fff3d6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bz-info-sub{font:700 10px ui-sans-serif,system-ui;color:#b8a8d8}
.bz-next{display:flex;align-items:center;gap:3px;font-weight:900;color:#7dff8a}
.bz-next img{width:34px;height:34px;object-fit:contain;filter:drop-shadow(0 0 6px rgba(125,255,138,.6))}
.bz-max-tag{padding:2px 7px;border-radius:8px;background:linear-gradient(#ffe07a,#d89a1a);font:900 11px ui-sans-serif,system-ui;color:#4a2600}
.bz-toast{display:inline-block;padding:7px 16px;border-radius:999px;border:2px solid #ffcf6a;background:linear-gradient(#3a2558,#1c1030);font:900 13px "Lilita One",ui-sans-serif,system-ui;color:#fff3d6;box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 18px rgba(255,200,80,.35);animation:bzToast .3s cubic-bezier(.2,1.5,.4,1)}
.bz-float{position:fixed;z-index:60;pointer-events:none;transform:translate(-50%,-50%);font:900 16px "Lilita One",ui-sans-serif,system-ui;white-space:nowrap;text-shadow:0 2px 0 #000,0 0 8px rgba(0,0,0,.6);animation:bzRise 1.1s ease-out forwards}
.bz-coin{position:fixed;z-index:61;width:20px;height:20px;margin:-10px;pointer-events:none;animation:bzCoin .8s cubic-bezier(.5,-0.3,.7,1) both}
.bz-cele{position:fixed;inset:0;z-index:70;display:grid;place-items:center;padding:16px;background:rgba(10,4,20,.65);backdrop-filter:blur(2px);overflow:hidden}
.bz-conf{position:absolute;top:-12px;width:8px;height:12px;border-radius:2px;animation:bzConf 2.2s linear infinite}
.bz-cele-card{position:relative;width:min(300px,100%);padding:18px 16px 14px;border-radius:20px;text-align:center;border:3px solid #ffcf6a;background:linear-gradient(#3a2558,#1c1030);box-shadow:0 0 40px rgba(255,200,80,.45);animation:bzToast .4s cubic-bezier(.2,1.5,.4,1)}
.bz-cele-icon{font-size:48px;line-height:1;animation:bzGen 1.4s ease-in-out infinite}
.bz-cele-card h3{margin-top:6px;font:900 20px "Lilita One",ui-sans-serif,system-ui;color:#ffe7a0}
.bz-cele-card p{margin-top:4px;font:700 12px ui-sans-serif,system-ui;color:#d8cdf0}
.bz-sheet-h{font:900 18px "Lilita One",ui-sans-serif,system-ui;color:#ffe7a0}
.bz-sheet-p{font:700 12px ui-sans-serif,system-ui;color:#b8a8d8}
.bz-stats{margin-top:8px;display:grid;gap:4px}
.bz-stats li{display:flex;justify-content:space-between;padding:5px 10px;border-radius:10px;background:rgba(255,255,255,.05);font:700 12px ui-sans-serif,system-ui}
.bz-stats b{color:#ffd98a}
.bz-coach{position:fixed;inset:0;z-index:65;display:flex;align-items:flex-end;justify-content:center;padding:16px 16px 90px;background:rgba(10,4,20,.45)}
.bz-coach-card{width:min(340px,100%);padding:14px;border-radius:18px;border:2px solid #9fe8ff;background:linear-gradient(#24406a,#141e38);font:700 13px/1.35 ui-sans-serif,system-ui;color:#eaf6ff;box-shadow:0 10px 30px rgba(0,0,0,.6);animation:bzSlide .3s ease-out}
.bz-coach-step{font:900 10px ui-sans-serif,system-ui;letter-spacing:.1em;text-transform:uppercase;color:#9fe8ff;margin-bottom:4px}
.bz-ring{position:absolute;inset:3px;border-radius:50%;pointer-events:none;-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%);mask:radial-gradient(circle,transparent 58%,#000 60%);opacity:.9}
.bz-pips{position:absolute;right:1px;bottom:1px;min-width:14px;height:14px;padding:0 3px;border-radius:7px;display:grid;place-items:center;background:rgba(20,10,34,.8);border:1px solid rgba(255,214,120,.6);font:900 8.5px ui-sans-serif,system-ui;color:#ffe7a0}
.bz-new{position:absolute;left:50%;top:-5px;transform:translateX(-50%);padding:0 4px;border-radius:5px;background:#e8326a;border:1px solid #fff;font:900 7.5px ui-sans-serif,system-ui;color:#fff;animation:bzPulse .8s infinite}
.bz-price{position:absolute;left:50%;top:1px;transform:translateX(-50%);padding:0 4px;border-radius:5px;background:#c58a10;font:900 8.5px ui-sans-serif,system-ui;color:#fff}
.bz-match{box-shadow:0 0 0 2px #7dff8a,0 0 12px rgba(125,255,138,.7)!important}
.bz-want-glow{box-shadow:0 0 0 2px #9fe8ff,0 0 12px rgba(159,232,255,.75)!important;animation:bzGen 1.2s ease-in-out infinite}
.bz-maxcell::after{content:"";position:absolute;inset:0;border-radius:10px;pointer-events:none;background:linear-gradient(110deg,transparent 35%,rgba(255,240,180,.45) 50%,transparent 65%);background-size:250% 100%;animation:bzShine 2.4s linear infinite}
.bz-halfchest{position:absolute;left:50%;top:50%;transform:translate(-50%,-55%);font-size:15px;line-height:1;filter:grayscale(.7) brightness(.8);background:none;border:0;padding:0}
.bz-half-on{filter:none;animation:bzWiggle .8s ease-in-out infinite;cursor:pointer}
.bz-half-done{filter:grayscale(1) opacity(.5)}
.bz-dots{display:flex;justify-content:center;gap:5px;margin:0 0 5px}
.bz-dots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.18)}
.bz-dots .on{background:#ffcf5a;box-shadow:0 0 5px #ffb020}
.bz-dots .cur{background:#9fe8ff;animation:bzPulse 1s infinite}
@keyframes bzShake{0%,100%{transform:none}25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
@keyframes bzSlide{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes bzBob{0%,100%{transform:scale(1.35) translateY(0)}50%{transform:scale(1.35) translateY(-2px)}}
@keyframes bzToast{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes bzRise{0%{opacity:0;transform:translate(-50%,-30%) scale(.7)}15%{opacity:1;transform:translate(-50%,-60%) scale(1.15)}100%{opacity:0;transform:translate(-50%,-180%) scale(1)}}
@keyframes bzCoin{0%{transform:scale(.4);opacity:0}15%{transform:translate(0,-18px) scale(1.1);opacity:1}100%{transform:translate(var(--tx),var(--ty)) scale(.7);opacity:.9}}
@keyframes bzConf{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(110vh) rotate(720deg)}}
@keyframes bzShine{from{background-position:120% 0}to{background-position:-120% 0}}
@media (prefers-reduced-motion:reduce){.bz-order,.bz-face img,.bz-conf,.bz-maxcell::after,.bz-want-glow,.bz-new,.bz-express,.bz-full,.bz-half-on{animation:none}}
`;

function BazaarStyles() {
  return <style>{BZ_CSS}</style>;
}
