import { PAINTED } from "@/game/painted";
import { PaintedChoice } from "./PaintedChoice";
import { PaintedBossBar, PaintedEnd } from "./PaintedScreens";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Game, chestTierFor, starsFor, type Hud, type Mode, type RunResult } from "@/game/engine";
import { load3dView, loadPrefs } from "@/game/view3d";
import { CHEST_TIERS, LEVELS, boonById, weaponById, weaponXpToNext, type BoonId } from "@/game/config";
import { applyHeroXp } from "@/game/storage";
import { applyRunToMerge, loadMerge, masteryEffects, type RunMergeReward } from "@/game/merge";
import { dailyChallenges, dayKey, weekKey, weeklyChallenges } from "@/game/challenges";
import { isMuted, setMuted } from "@/game/sfx";
import { useProfile } from "@/hooks/use-profile";
import { HowToPlay } from "@/components/game/HowToPlay";
import { projectileSprite, spriteUrl } from "@/game/sprites";
import { divineTouchUnlocked } from "@/game/merge";
import { DIFFS, aggroFor, loadDiff, loadPickupMode, saveDiff, savePickupMode, type DiffId, type PickupMode } from "@/game/difficulty";
import { heroById } from "@/game/heroes";
import { TREK_LEVELS, trekLevel, trekReward } from "@/game/trek";
import { vaultChestForLevel, vaultPerkById } from "@/game/vault";
import { Gauge } from "./ui";
import { Joystick } from "./Joystick";
import { toggleFullscreen, useViewport } from "@/hooks/use-viewport";
import { Button } from "@/components/ui/button";

const fmtTime = (s: number) =>
  `${Math.floor(s / 60)}:${Math.floor(s % 60)
    .toString()
    .padStart(2, "0")}`;

const BAG_TABS = [
  "Consumables",
  "Progress",
  "Weapon",
  "Skills",
  "Passives",
  "Companions",
  "Threats",
] as const;
type BagTab = (typeof BAG_TABS)[number];


interface Props {
  mode: Mode;
  levelIndex: number;
}

interface EndState {
  result: RunResult;
  tier: keyof typeof CHEST_TIERS;
  stars: number;
  levelUps: number;
  /** The Long Trek clear purse */
  trekGold: number;
  /** merge resources this run paid into the Hollow Bazaar */
  merge: RunMergeReward;
}

export function GameView({ mode, levelIndex }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  /** pointer dragging across the field to turn the 3D camera */
  const dragRef = useRef<{ id: number; x: number } | null>(null);
  const [firstPerson] = useState(() => load3dView() && loadPrefs().view === "first");
  const navigate = useNavigate();
  const { profile, update } = useProfile();
  const [hud, setHud] = useState<Hud | null>(null);
  const [end, setEnd] = useState<EndState | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMutedState] = useState(isMuted);
  const [runKey, setRunKey] = useState(0);
  const [bagOpen, setBagOpen] = useState(false);

  const [unleashPick, setUnleashPick] = useState(0);
  const [diff, setDiff] = useState<DiffId>("normal");
  const [pickup, setPickup] = useState<PickupMode>("store");
  const [guideOpen, setGuideOpen] = useState(false);
  const { compact, desktop } = useViewport();

  // first time the player ever enters a run, teach the game once
  useEffect(() => {
    if (!profile || profile.seenGuide) return;
    setGuideOpen(true);
    gameRef.current?.setPaused(true);
  }, [profile]);

  const openGuide = () => {
    setGuideOpen(true);
    gameRef.current?.setPaused(true);
  };
  const closeGuide = () => {
    setGuideOpen(false);
    update((p) => ({ ...p, seenGuide: true }));
    if (!paused && !bagOpen) gameRef.current?.setPaused(false);
  };

  // load saved control/difficulty prefs after hydration
  useEffect(() => {
    if (typeof window === "undefined") return;
    setDiff(loadDiff());
    setPickup(loadPickupMode());
  }, []);

  useEffect(() => {
    gameRef.current?.setAggression(aggroFor(diff));
    gameRef.current?.setPickupMode(pickup);
  }, [diff, pickup, hud]);

  // opening the bag freezes the fight so nothing hits you while you browse
  const openBag = () => {
    setBagOpen(true);
    gameRef.current?.setPaused(true);
  };
  const closeBag = () => {
    setBagOpen(false);
    if (!paused) gameRef.current?.setPaused(false);
  };
  const [bagTab, setBagTab] = useState<BagTab>("Consumables");

  // Divine Touch is earned by completing every crate in the Hollow Bazaar
  const [divineUnlocked, setDivineUnlocked] = useState(false);
  useEffect(() => {
    setDivineUnlocked(divineTouchUnlocked());
  }, []);



  // attack button shows the weapon you're actually fighting with
  const weaponArt = useMemo(() => {
    const id = profile?.selectedWeapon ?? "shortsword";
    const wd = weaponById(id);
    const key = projectileSprite(id, Math.max(0, (hud?.form ?? 1) - 1)) ?? "slash-arc";
    return { src: spriteUrl(key), color: wd.color };
  }, [profile?.selectedWeapon, hud?.form]);

  const level = useMemo(
    () => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex - 1))],
    [levelIndex],
  );

  const handleEnd = useCallback(
    (result: RunResult) => {
      const tier = chestTierFor(result);
      const spent = mode === "campaign" ? (profileRef.current?.equippedBoons ?? []) : [];
      const spentPerks = mode === "campaign" ? (profileRef.current?.equippedPerks ?? []) : [];
      const wonChest =
        mode === "campaign" && result.win ? vaultChestForLevel(result.levelIndex) : null;
      const stars = mode === "campaign" ? starsFor(result) : 0;
      // The Long Trek pays a purse for reaching the far end
      const trekGold = mode === "trek" && result.win ? trekReward(result.levelIndex) : 0;
      // the run also pays the Hollow Bazaar: taps and time shards
      const merge = applyRunToMerge({
        mode,
        kills: result.kills,
        bosses: result.bossKills,
        wave: result.waveReached,
        win: result.win,
      });
      let levelUps = 0;
      update((p) => {
        const hero = applyHeroXp(p.heroLevel, p.heroXp, result.xpEarned);
        // survival node upgrades last exactly one run, then burn out
        const weaponPaths =
          mode !== "campaign" ? { ...p.weaponPaths, [p.selectedWeapon]: [] } : p.weaponPaths;
        levelUps = hero.ups;
        const wid = p.selectedWeapon;
        const wp = { ...p.weapons[wid] };
        wp.xp += result.weaponXp;
        while (wp.xp >= weaponXpToNext(wp.level)) {
          wp.xp -= weaponXpToNext(wp.level);
          wp.level += 1;
        }
        const stars_ = { ...p.stars };
        if (mode === "campaign" && result.win) {
          stars_[result.levelIndex] = Math.max(stars_[result.levelIndex] ?? 0, stars);
        }
        // roll the challenge board over, then bank this run's progress
        const dk = dayKey();
        const wk = weekKey();
        const ch = p.challenges ?? { dayKey: "", weekKey: "", daily: {}, weekly: {}, claimed: [], dailySet: 0, rerolls: 0 };
        const daily = ch.dayKey === dk ? { ...ch.daily } : {};
        const weekly = ch.weekKey === wk ? { ...ch.weekly } : {};
        const claimed = (ch.claimed ?? []).filter(
          (id) => (id.startsWith("d-") ? ch.dayKey === dk : ch.weekKey === wk),
        );
        const gains: Record<string, number> = {
          runs: 1,
          kills: result.kills,
          bosses: result.bossKills,
          waves: result.waveReached,
          score: result.score,
          secrets: result.secretsFound,
        };
        for (const c of dailyChallenges(dk)) daily[c.id] = (daily[c.id] ?? 0) + (gains[c.stat] ?? 0);
        for (const c of weeklyChallenges(wk)) weekly[c.id] = (weekly[c.id] ?? 0) + (gains[c.stat] ?? 0);

        return {
          ...p,
          challenges: {
            dayKey: dk,
            weekKey: wk,
            daily,
            weekly,
            claimed,
            dailySet: ch.dayKey === dk ? (ch.dailySet ?? 0) : 0,
            rerolls: ch.dayKey === dk ? (ch.rerolls ?? 0) : 0,
          },
          heroLevel: hero.level,
          heroXp: hero.xp,
          coins: p.coins + result.coins + trekGold,
          carriedItems: (result.carried ?? []).slice(0, 2),
          weapons: { ...p.weapons, [wid]: wp },
          weaponPaths,
          stars: stars_,
          unlockedLevel:
            mode === "campaign" && result.win
              ? Math.max(p.unlockedLevel, Math.min(LEVELS.length, result.levelIndex + 1))
              : p.unlockedLevel,
          unlockedTrek:
            mode === "trek" && result.win
              ? Math.max(p.unlockedTrek ?? 1, Math.min(TREK_LEVELS.length, result.levelIndex + 1))
              : (p.unlockedTrek ?? 1),
          trekCleared:
            mode === "trek" && result.win && !(p.trekCleared ?? []).includes(result.levelIndex)
              ? [...(p.trekCleared ?? []), result.levelIndex]
              : (p.trekCleared ?? []),
          // the chest itself is banked unopened — open it from the collection
          chests: { ...(p.chests ?? {}), [tier]: ((p.chests ?? {})[tier] ?? 0) + 1 },
          // whatever boons were carried into this level get consumed
          boons: (() => {
            const bag: Partial<Record<BoonId, number>> = { ...(p.boons ?? {}) };
            for (const id of spent) bag[id] = Math.max(0, (bag[id] ?? 0) - 1);
            return bag;
          })(),
          equippedBoons: mode === "campaign" ? [] : (p.equippedBoons ?? []),
          // vault: campaign levels 10+ hand out an earned chest on every clear
          vaultChests: wonChest
            ? { ...(p.vaultChests ?? {}), [wonChest.id]: ((p.vaultChests ?? {})[wonChest.id] ?? 0) + 1 }
            : (p.vaultChests ?? {}),
          vaultPerks: (() => {
            const bag: Record<string, number> = { ...(p.vaultPerks ?? {}) };
            for (const id of spentPerks) bag[id] = Math.max(0, (bag[id] ?? 0) - 1);
            return bag;
          })(),
          equippedPerks: mode === "campaign" ? [] : (p.equippedPerks ?? []),
          bestSurvivalTime:
            mode === "survival" ? Math.max(p.bestSurvivalTime, result.time) : p.bestSurvivalTime,
          bestSurvivalScore:
            mode === "survival" ? Math.max(p.bestSurvivalScore, result.score) : p.bestSurvivalScore,
          bestSavageWave:
            mode === "savage"
              ? Math.max(p.bestSavageWave ?? 0, result.waveReached)
              : (p.bestSavageWave ?? 0),
          bestSuperWave:
            mode === "supersavage"
              ? Math.max(p.bestSuperWave ?? 0, result.waveReached)
              : (p.bestSuperWave ?? 0),
          bestSurvivalWave:
            mode === "survival"
              ? Math.max(p.bestSurvivalWave ?? 0, result.waveReached)
              : (p.bestSurvivalWave ?? 0),
          // lifetime tallies drive the merge progression gates and never reset
          lifetimeKills: (p.lifetimeKills ?? 0) + result.kills,
          lifetimeBosses: (p.lifetimeBosses ?? 0) + result.bossKills,
          // glossary entries only unlock for things actually met in a run
          discovered: [...new Set([...(p.discovered ?? []), ...result.discovered])],
          levelRewards:
            mode === "campaign" && result.win && !(p.levelRewards ?? []).includes(result.levelIndex)
              ? [...(p.levelRewards ?? []), result.levelIndex]
              : (p.levelRewards ?? []),
        };
      });
      setEnd({ result, tier, stars, levelUps, trekGold, merge });
    },
    [mode, update],
  );

  // keep latest profile without restarting the engine when it changes mid-run
  const profileRef = useRef(profile);
  // hold-to-cast timers for the stored (second) special behind each button
  const holdRef = useRef<Record<number, ReturnType<typeof setTimeout> | undefined>>({});
  profileRef.current = profile;
  const ready = !!profile;

  // endless modes ask first whether to carry your saved progress in
  const endlessMode = mode === "survival" || mode === "savage" || mode === "supersavage";
  const [carry, setCarry] = useState<boolean | null>(null);
  const started = !endlessMode || carry !== null;

  // start the engine once the profile is loaded, and on every restart
  useEffect(() => {
    if (!ready || !started) return;
    const canvas = canvasRef.current;
    const p = profileRef.current;
    if (!canvas || !p) return;
    const wp = p.weapons[p.selectedWeapon] ?? { level: 1, xp: 0, unlocked: true };
    const game = new Game(canvas, {
      mode,
      levelIndex,
      weaponId: p.selectedWeapon,
      weaponLevel: wp.level,
      weaponXpStart: wp.xp,
      heroLevel: p.heroLevel,
      carryProgress: carry === true,
      heroArt: heroById(p.hero ?? "kael").art,
      heroId: p.hero ?? "kael",
      upgrades: p.upgrades,
      // node upgrades are single-use survival gear: they never apply in campaign
      pathNodes: mode !== "campaign" ? (p.weaponPaths?.[p.selectedWeapon] ?? []) : [],
      relics: p.relics ?? [],
      // chest perks only fuel campaign runs; shop gear only fuels survival
      boons: mode === "campaign" ? (p.equippedBoons ?? []).filter((b) => (p.boons?.[b] ?? 0) > 0) : [],
      chestPerks:
        mode === "campaign"
          ? (p.equippedPerks ?? []).filter((k) => (p.vaultPerks?.[k] ?? 0) > 0)
          : [],
      bestWave:
        mode === "supersavage" ? (p.bestSuperWave ?? 0) : mode === "savage" ? (p.bestSavageWave ?? 0) : 0,
      carriedItems: (p.carriedItems ?? []) as never,
      mastery: masteryEffects(loadMerge()),
      onEnd: handleEnd,
      // 3D perspective view unless the player picked Classic 2D in Settings
      view3d: load3dView() ? glRef.current : null,
    });
    gameRef.current = game;
    // automated playtests: ?debug exposes the running engine
    if (typeof window !== "undefined" && window.location.search.includes("debug"))
      (window as unknown as { __engine: unknown }).__engine = game;
    game.start();
    if (guideOpen) game.setPaused(true);
    const id = window.setInterval(() => setHud(game.getHud()), 100);
    return () => {
      window.clearInterval(id);
      game.dispose();
      gameRef.current = null;
    };
  }, [ready, started, carry, runKey, mode, levelIndex, handleEnd]);


  useEffect(() => {
    // desktop keyboard: arrows move, A attack, S/D/F abilities, Z shove,
    // X unleash, Enter pause, Space bag
    const keys = new Set<string>();
    const apply = () => {
      const x = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0);
      const y = (keys.has("arrowdown") ? 1 : 0) - (keys.has("arrowup") ? 1 : 0);
      gameRef.current?.setInput(x, y);
    };
    // Q / E turn the 3D chase camera while held
    let turnDir = 0;
    let turnRaf = 0;
    let turnLast = 0;
    const turnLoop = (now: number) => {
      const dt = Math.min(0.05, (now - turnLast) / 1000);
      turnLast = now;
      gameRef.current?.turnCamera(turnDir * dt * 2.2);
      turnRaf = turnDir ? requestAnimationFrame(turnLoop) : 0;
    };
    const setTurn = (d: number) => {
      turnDir = d;
      if (d && !turnRaf) {
        turnLast = performance.now();
        turnRaf = requestAnimationFrame(turnLoop);
      }
    };
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.repeat) return;
      if (k === "q" || k === "e") {
        setTurn(k === "q" ? 1 : -1);
        return;
      }
      if (k.startsWith("arrow")) {
        e.preventDefault();
        keys.add(k);
        apply();
        return;
      }
      switch (k) {
        case "a":
          gameRef.current?.setFiring(true);
          break;
        case "s":
          gameRef.current?.useAbility(0);
          break;
        case "d":
          gameRef.current?.useAbility(1);
          break;
        case "f":
          gameRef.current?.useAbility(2);
          break;
        case "z":
          gameRef.current?.shove();
          break;
        case "x":
          gameRef.current?.unleashCompanions();
          break;
        case "v":
          gameRef.current?.activateOverdrive();
          break;
        case "c":
          setBagOpen((o) => {
            gameRef.current?.setPaused(!o);
            return !o;
          });
          break;
        case " ":
          e.preventDefault();
          setBagOpen((o) => {
            gameRef.current?.setPaused(!o);
            return !o;
          });
          break;
        case "enter":
          e.preventDefault();
          setPaused((p) => {
            gameRef.current?.setPaused(!p);
            return !p;
          });
          break;
        case "escape":
          setPaused((p) => {
            gameRef.current?.setPaused(!p);
            return !p;
          });
          break;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k.startsWith("arrow")) {
        keys.delete(k);
        apply();
      } else if ((k === "q" && turnDir > 0) || (k === "e" && turnDir < 0)) {
        setTurn(0);
      } else if (k === "a") {
        gameRef.current?.setFiring(false);
      }
    };
    // key releases are lost when the window loses focus mid-press: stop everything then
    const release = () => {
      if (keys.size) {
        keys.clear();
        apply();
      }
      if (turnDir) setTurn(0);
      gameRef.current?.setFiring(false);
    };
    const hidden = () => {
      if (document.hidden) release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(turnRaf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);


  const togglePause = () => {
    const g = gameRef.current;
    if (!g || end) return;
    const next = !paused;
    setPaused(next);
    g.setPaused(next);
  };

  const restart = () => {
    setEnd(null);
    setHud(null);
    setPaused(false);
    setRunKey((k) => k + 1);
  };


  const hpPct = hud ? (hud.hp / hud.maxHp) * 100 : 100;

  // consumables stack by name so the bag stays readable (Potion x5, etc.)
  const itemStacks = useMemo(() => {
    const stacks = new Map<
      string,
      { slot: number; name: string; icon: string; color: string; count: number }
    >();
    for (const it of hud?.items ?? []) {
      const key = `${it.name}|${it.icon}`;
      const cur = stacks.get(key);
      if (cur) cur.count += 1;
      else stacks.set(key, { slot: it.slot, name: it.name, icon: it.icon, color: it.color, count: 1 });
    }
    return [...stacks.values()];
  }, [hud?.items]);

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative h-[100dvh] w-full select-none overflow-hidden bg-background [-webkit-touch-callout:none] [&_button]:touch-none [&_img]:pointer-events-none [&_img]:select-none"
    >

      {/* WebGL 3D view; the 2D canvas above becomes a transparent overlay */}
      <canvas ref={glRef} className="absolute inset-0 size-full touch-none" />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full touch-none"
        onPointerDown={(e) => {
          // drag across the open field to swing the 3D camera around the hero
          dragRef.current = { id: e.pointerId, x: e.clientX };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d || d.id !== e.pointerId) return;
          gameRef.current?.turnCamera((e.clientX - d.x) * 0.006);
          d.x = e.clientX;
        }}
        onPointerUp={() => (dragRef.current = null)}
        onPointerCancel={() => (dragRef.current = null)}
      />

      {/* first person: a small crosshair in the middle of the view */}
      {firstPerson && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 size-5 -translate-x-1/2 -translate-y-1/2">
          <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-white/70" />
          <div className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-white/70" />
        </div>
      )}

      {/* top HUD — hero portrait, gauges, wave status, bag + pause */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 ${compact ? "space-y-1 p-1.5" : "space-y-1.5 p-2.5"} ${desktop ? "mx-auto max-w-5xl" : ""}`}
      >
        <div className="flex items-start gap-2">
          {/* hero portrait with level badge */}
          <div className="relative shrink-0">
            <div
              className={`overflow-hidden rounded-full border-2 border-primary/70 bg-card shadow-[0_0_14px_-4px_var(--primary)] ${compact ? "size-11" : "size-14"}`}
            >
              {spriteUrl(heroById(profile?.hero ?? "kael").art) && (
                <img
                  src={spriteUrl(heroById(profile?.hero ?? "kael").art)}
                  alt=""
                  draggable={false}
                  className="size-full object-cover"
                />
              )}
            </div>
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-md border border-primary/60 bg-background px-1.5 font-mono text-[10px] font-bold leading-4 text-foreground">
              Lv {hud?.heroLevel ?? 1}
            </span>
          </div>

          {/* hp + xp gauges */}
          <div className="flex-1 space-y-1 pt-0.5">
            <Gauge
              value={hpPct}
              max={100}
              variant="hp"
              height="h-4"
              label={`${hud?.hp ?? 0}/${hud?.maxHp ?? 0}`}
            />
            <Gauge value={hud?.xpProgress ?? 0} variant="xp" height="h-2" />
          </div>

          {/* wave status */}
          <div className="shrink-0 px-1 text-center leading-tight">
            <p className="text-sm font-bold text-foreground">
              Wave {hud?.wave ?? 1}
              {mode === "campaign" ? `/${hud?.waves ?? 1}` : ""}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {mode === "campaign"
                ? `${hud?.enemiesLeft ?? 0} remaining`
                : `next ${hud?.nextWaveIn ?? 0}s`}
            </p>
          </div>

          {/* bag */}
          <button
            type="button"
            onClick={openBag}
            className="pointer-events-auto relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-primary/70 bg-card/85 text-base active:scale-95"
            aria-label="Open inventory"
          >
            <span>🎒</span>
            {(hud?.items.length ?? 0) > 0 && (
              <span className="absolute -bottom-1 -right-1 rounded-full bg-primary px-1 font-mono text-[9px] font-bold text-primary-foreground">
                {hud?.items.length}
              </span>
            )}
          </button>

          {/* pause */}
          <button
            type="button"
            onClick={togglePause}
            className="pointer-events-auto flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-foreground/30 bg-background/70 text-foreground active:scale-95"
            aria-label={paused ? "Resume" : "Pause"}
          >
            {paused ? (
              <span className="text-sm">▶</span>
            ) : (
              <span className="flex gap-1">
                <span className="h-3.5 w-1 rounded-sm bg-foreground" />
                <span className="h-3.5 w-1 rounded-sm bg-foreground" />
              </span>
            )}
          </button>
          {desktop && (
            <button
              type="button"
              className="pointer-events-auto flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-foreground/30 bg-background/70 text-sm text-foreground active:scale-95"
              onClick={() => void toggleFullscreen()}
              aria-label="Toggle fullscreen"
            >
              ⛶
            </button>
          )}
        </div>

        {/* second row: timer left — coins / score / secrets right */}
        <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1 text-foreground">
            <span className="text-xs">🕐</span>
            {fmtTime(hud?.time ?? 0)}
          </span>
          <span className="flex items-center gap-3">
            <span className="text-chart-4">🪙 {hud?.coins ?? 0}</span>
            <span className="text-foreground">Score {hud?.score ?? 0}</span>
            {mode === "campaign" ? (
              <span className="text-primary">
                Secrets {hud?.secretsFound ?? 0}/{hud?.secretsTotal ?? 0}
              </span>
            ) : (
              <span className="text-primary">{hud?.zoneName ?? ""}</span>
            )}
          </span>
        </div>

        {/* endless-mode extras stay on their own compact line */}
        {mode !== "campaign" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-muted-foreground">
            {(hud?.bestWave ?? 0) > 0 && <span>Best {hud?.bestWave}</span>}
            {hud?.trial && (
              <span style={{ color: hud.trial.color }}>
                ★ {hud.trial.done}/{hud.trial.target} · {hud.trial.left}s
              </span>
            )}
            {(hud?.threat.level ?? 0) > 0 && (
              <span className="text-chart-4">▲ ×{hud?.threat.mul.toFixed(2)}</span>
            )}
            {hud?.relicShards && !hud.relicShards.done && (
              <span className="text-chart-4">
                ◆ {hud.relicShards.held}/{hud.relicShards.total}
              </span>
            )}
            {(hud?.relicShards.revives ?? 0) > 0 && (
              <span className="text-chart-4">♥ ×{hud?.relicShards.revives}</span>
            )}
          </div>
        )}

        {hud?.trek && (
          <div className="mt-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
              <span className="text-primary">{hud.trek.name}</span>
              <span className={hud.trek.bossOut ? "text-destructive" : "text-chart-4"}>
                {hud.trek.bossOut
                  ? hud.trek.mega
                    ? "MEGA BOSS"
                    : "GUARDIAN"
                  : `${Math.round(hud.trek.progress * 100)}% east`}
              </span>
            </div>
            <div className="relative mt-0.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-chart-4 transition-[width] duration-200"
                style={{ width: `${Math.round(hud.trek.progress * 100)}%` }}
              />
            </div>
          </div>
        )}
        {(hud?.streak ?? 0) >= 3 && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="rounded bg-chart-4/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-chart-4">
              ×{hud?.streak} streak
            </span>
          </div>
        )}


        {!!hud?.buffs.length && (
          <div className="flex flex-wrap gap-1">
            {hud.buffs.map((b) => (
              <span
                key={b.id}
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                style={{ background: `${b.color}33`, color: b.color }}
              >
                {b.icon} {b.name} {b.left.toFixed(1)}s
              </span>
            ))}
          </div>
        )}

        {/* boss / large elite health bars */}
        {!PAINTED && !!hud?.bosses.length && (
          <div className="space-y-1 pt-1">
            {hud.bosses.map((b, i) => (
              <div key={`${b.name}-${i}`}>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide">
                  <span style={{ color: b.color }}>
                    {b.mega ? "☠ " : ""}
                    {b.name}
                  </span>
                  {b.shielded && <span className="text-chart-2">shielded</span>}
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full border bg-card/70"
                  style={{ borderColor: b.color }}
                >
                  <div
                    className="h-full transition-[width] duration-150"
                    style={{ width: `${b.hp * 100}%`, background: b.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {PAINTED && !!hud?.bosses.length && !end && (
        <PaintedBossBar name={hud.bosses[0].name} hp={hud.bosses[0].hp} mega={hud.bosses[0].mega} shielded={hud.bosses[0].shielded} />
      )}

      {/* cinematic boss banner */}
      {!PAINTED && hud?.banner && !end && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 z-20 text-center">
          <p
            className="text-2xl font-black uppercase tracking-[0.2em] drop-shadow-[0_2px_0_rgba(0,0,0,0.7)]"
            style={{ color: hud.banner.color }}
          >
            {hud.banner.name}
          </p>
          <p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
            {hud.banner.sub}
          </p>
        </div>
      )}

      {/* tabbed inventory / equipment panel */}
      {bagOpen && (
        <div className="absolute inset-0 z-40 overflow-y-auto bg-background/95 p-4">
          <div className="mx-auto max-w-sm space-y-3 pb-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">🎒 Inventory</h2>
              <Button size="sm" variant="secondary" onClick={closeBag}>
                Close
              </Button>
            </div>
            <div className="flex flex-wrap gap-1">
              {BAG_TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBagTab(t)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    bagTab === t
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {bagTab === "Consumables" && (
              <div className="grid grid-cols-4 gap-2">
                {itemStacks.length === 0 && (
                  <p className="col-span-4 text-xs text-muted-foreground">
                    No consumables yet — potions and power-ups you pick up land here.
                  </p>
                )}
                {itemStacks.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => gameRef.current?.useItem(s.slot)}
                    className="relative flex aspect-square items-center justify-center rounded-lg border-2 bg-card text-xl active:scale-95"
                    style={{ borderColor: s.color, color: s.color }}
                    aria-label={`Use ${s.name} (${s.count})`}
                  >
                    <span>{s.icon}</span>
                    {s.count > 1 && (
                      <span className="absolute -bottom-1 -right-1 rounded-full bg-background px-1 font-mono text-[9px] font-bold text-foreground">
                        x{s.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {bagTab === "Weapon" && (
              <div className="space-y-2 rounded-lg border border-border/60 bg-card p-3 text-xs">
                <p className="text-sm font-semibold text-foreground">{hud?.weaponName}</p>
                <p className="text-muted-foreground">
                  {hud?.evolution ? `★ ${hud.evolution}` : `Form ${hud?.form ?? 1} · ${hud?.formName ?? ""}`}
                </p>
                {mode !== "campaign" && (
                  <>
                    <Gauge value={hud?.formProgress ?? 0} variant="weapon" height="h-2.5" />
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {hud?.nextFormLevel
                        ? `Next form at hero level ${hud.nextFormLevel}`
                        : "Final form reached"}
                    </p>
                  </>
                )}
                {hud?.evolutionHint && (
                  <p className="text-[11px] text-chart-4">Evolve → {hud.evolutionHint}</p>
                )}
              </div>
            )}

            {bagTab === "Skills" && (
              <div className="space-y-2">
                {(hud?.abilities ?? []).map((a) => (
                  <div
                    key={a.index}
                    className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2 text-xs"
                    style={{ opacity: a.locked ? 0.5 : 1 }}
                  >
                    <span className="text-base" style={{ color: a.color }}>
                      {a.icon}
                    </span>
                    <span className="flex-1 text-foreground">{a.name}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {a.locked ? "locked" : `Lv ${a.level}/3 · ${a.cooldown.toFixed(1)}s cd`}
                    </span>
                    {a.back && (
                      <span
                        className="font-mono text-[10px]"
                        style={{ color: a.back.color }}
                        title="Hold the button 2s to cast"
                      >
                        hold: {a.back.name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {bagTab === "Passives" && (
              <div className="space-y-2">
                {!hud?.perks.length && !hud?.forms.length && (
                  <p className="text-xs text-muted-foreground">
                    Level up and pick perks — everything you stack shows up here.
                  </p>
                )}
                <div className="flex flex-wrap gap-1">
                  {(hud?.perks ?? []).map((p) => (
                    <span
                      key={p.id}
                      className="rounded px-2 py-1 text-[11px] font-semibold"
                      style={{ background: `${p.color}22`, color: p.color }}
                    >
                      {p.icon} {p.name} ×{p.count}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(hud?.forms ?? []).map((f) => (
                    <span
                      key={f.id}
                      className="rounded bg-primary/20 px-2 py-1 text-[11px] text-foreground"
                    >
                      {f.name} ×{f.count}
                    </span>
                  ))}
                </div>
                {!!hud?.buffs.length && (
                  <div className="flex flex-wrap gap-1">
                    {hud.buffs.map((b) => (
                      <span
                        key={b.id}
                        className="rounded px-2 py-1 text-[11px] font-semibold"
                        style={{ background: `${b.color}33`, color: b.color }}
                      >
                        {b.icon} {b.name} {b.left.toFixed(1)}s
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {bagTab === "Companions" && (
              <div className="space-y-2">
                {!hud?.companions.length && (
                  <p className="text-xs text-muted-foreground">
                    No companions yet — grab the sigils that surface every 20 seconds.
                  </p>
                )}
                {(hud?.companions ?? []).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-2 rounded-lg border border-border/60 bg-card p-2 text-xs"
                  >
                    {spriteUrl(c.art) ? (
                      <img src={spriteUrl(c.art)} alt="" className="size-7 object-contain" />
                    ) : (
                      <span style={{ color: c.color }}>{c.icon}</span>
                    )}
                    <span className="flex-1 text-foreground">{c.name}</span>
                    <span className="font-mono text-[10px]" style={{ color: c.color }}>
                      R{c.rank}/{c.maxRank}
                      {c.rank >= c.maxRank ? " · MAX" : ""}
                    </span>
                  </div>
                ))}
                <p className="font-mono text-[10px] text-muted-foreground">
                  Sigils {hud?.sigilsFound ?? 0}/{hud?.sigilsTotal ?? 0}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  From rank 3 a sprite can deploy for 5 seconds, casting its own signature special
                  attack; at rank 5 it also evolves into its greater form while out. Each runs on
                  its own 20 second cooldown, so several can be out at once — use the ⇄ button
                  beside Unleash to swap who you send.
                </p>

                {mode !== "campaign" && hud?.armor && hud.armor.spawned > 0 && (
                  <div className="rounded-lg border border-chart-4/50 bg-chart-4/10 p-2">
                    <p className="font-mono text-[10px] text-chart-4">
                      Aegis armour {hud.armor.held}/{hud.armor.total} · forged {hud.armor.sets}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Three fragments scatter whenever a mega boss lands. Gather all three to forge
                      the Aegis: +20 max health and 15% less damage taken.
                    </p>
                  </div>
                )}
                {mode !== "campaign" && hud?.relicShards && (
                  <div className="rounded-lg border border-chart-4/50 bg-chart-4/10 p-2">
                    <p className="font-mono text-[10px] text-chart-4">
                      Revival relic {hud.relicShards.held}/{hud.relicShards.total} · revives banked{" "}
                      {hud.relicShards.revives}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      A shard surfaces every 15 seconds. Gather all five for a revive —{" "}
                      {mode === "savage"
                        ? "in savage mode the relic scatters again, so you can revive over and over."
                        : hud.relicShards.done
                          ? "already claimed for this survival run."
                          : "once per survival run."}
                    </p>
                  </div>
                )}



              </div>
            )}

            {bagTab === "Progress" && hud && (
              <div className="space-y-2">
                <p className="font-mono text-[11px] text-foreground">
                  Wave {hud.wave}
                  {mode === "campaign" ? `/${hud.waves}` : ""} · {fmtTime(hud.time)} · Score{" "}
                  {hud.score}
                </p>

                {hud.event && (
                  <p className="font-mono text-[11px]" style={{ color: hud.event.color }}>
                    Active mode: {hud.event.name} · {hud.event.sub}
                  </p>
                )}

                <p className="font-mono text-[11px] text-chart-4">
                  Threat {hud.threat.level}/{hud.threat.max} · reward ×{hud.threat.mul.toFixed(2)}
                </p>

                {hud.milestone && (
                  <p className="font-mono text-[11px] text-chart-2">
                    Next milestone — wave {hud.milestone.wave}: {hud.milestone.label}
                  </p>
                )}

                {hud.objectives.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Goals
                    </p>
                    {hud.objectives.map((o) => (
                      <p
                        key={o.id}
                        className={`font-mono text-[11px] ${o.done ? "text-chart-2" : "text-muted-foreground"}`}
                      >
                        {o.done ? "✓" : "•"} {o.name} {o.value}/{o.target} · {o.reward}g
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No run goals in this mode — clear waves and bank gold.
                  </p>
                )}
              </div>
            )}


            {bagTab === "Threats" && (
              <div className="space-y-1">
                {!hud?.enemyUpgrades.length && (
                  <p className="text-xs text-muted-foreground">Monsters have no upgrades yet.</p>
                )}
                {(hud?.enemyUpgrades ?? []).map((u) => (
                  <p key={u} className="rounded bg-destructive/20 px-2 py-1 text-[11px] text-foreground">
                    Enemy upgrade: {u}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}


      {/* movement: the whole bottom-left half of the screen is the thumb zone */}
      <Joystick onChange={(x, y) => gameRef.current?.setInput(x, y)} invisible />

      {/* painted build: a potion belt along the bottom-left, like the trailer */}
      {PAINTED && !end && !hud?.choice && itemStacks.length > 0 && (
        <div
          className="absolute left-3 z-20 flex gap-1.5"
          style={{ bottom: desktop ? 48 : "calc(env(safe-area-inset-bottom,0px) + 12px)" }}
        >
          {itemStacks.slice(0, 6).map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => gameRef.current?.useItem(s.slot)}
              className="relative grid size-10 place-items-center rounded-md border-2 text-lg active:scale-95"
              style={{ borderColor: "#d8a64a", background: "linear-gradient(#2e1d52,#170e2c)", color: s.color, boxShadow: `0 0 10px ${s.color}55` }}
              aria-label={`Use ${s.name} (${s.count})`}
            >
              <span>{s.icon}</span>
              <span className="absolute -bottom-1.5 -right-1.5 rounded-full border border-[#d8a64a] bg-[#170e2c] px-1 text-[10px] font-black leading-4 text-[#ffd34a]">
                {s.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {desktop && !paused && !bagOpen && (
        <p className="pointer-events-none absolute bottom-3 left-4 font-mono text-[10px] leading-4 text-muted-foreground">
          Arrows move · A attack · S/D/F abilities · Z shove · X unleash · V overdrive
          <br />
          Space bag · Enter/Esc pause · ⛶ fullscreen
        </p>
      )}


      {/* attack buttons: push-back + main attack + 3 unlockable abilities */}
      <div
        className={`absolute flex flex-col items-end ${compact ? "bottom-2 right-3 gap-1.5" : "bottom-6 right-5 gap-3"}`}
      >
        {/* companion unleash sits above the special attack buttons */}
        {hud?.unleash.available &&
          (() => {
            const squad = hud.companions.filter((c) => c.canDeploy || c.left > 0 || c.cdLeft > 0);
            if (!squad.length) return null;
            const pick = squad[unleashPick % squad.length];
            const evolved = pick.rank >= pick.maxRank;
            const artKey = evolved ? pick.evolvedArt : pick.art;
            const send = (id: string) => {
              gameRef.current?.unleashCompanion(id as typeof pick.id);
            };
            const cycle = (dir: number) => {
              const idx = (unleashPick + dir + squad.length) % squad.length;
              setUnleashPick(idx);
            };
            const sendAll = () => {
              gameRef.current?.unleashCompanions();
            };
            const anyReady = squad.some((c) => c.ready && c.left <= 0);
            return (
              <div className="relative flex items-center">
                {/* cycle left — curved arrows switch companions */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    cycle(-1);
                  }}
                  className="flex h-10 w-6 -mr-px items-center justify-center rounded-l-full border-2 border-r-0 border-chart-4/70 bg-background/90 text-chart-4 active:scale-95"
                  aria-label="Previous companion"
                  title="Previous companion"
                >
                  <span className="text-lg leading-none">↺</span>
                </button>

                {/* main companion deploy button */}
                <button
                  type="button"
                  disabled={!pick.ready}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    send(pick.id);
                  }}
                  className={`relative flex size-14 items-center justify-center overflow-hidden rounded-full border-2 bg-card/90 disabled:opacity-50 z-10 ${pick.left > 0 ? "animate-pulse" : ""}`}
                  style={{ borderColor: pick.color }}
                  aria-label={`Unleash ${evolved ? pick.evolvedName : pick.name}`}
                  title={`Unleash ${evolved ? pick.evolvedName : pick.name}`}
                >
                  {spriteUrl(artKey) ? (
                    <img
                      src={spriteUrl(artKey)}
                      alt=""
                      draggable={false}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-lg" style={{ color: pick.color }}>
                      ✦
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-background/80 text-center font-mono text-[9px] font-bold text-foreground">
                    {pick.left > 0
                      ? `${pick.left.toFixed(1)}s`
                      : pick.cdLeft > 0
                        ? `${pick.cdLeft.toFixed(0)}s`
                        : "GO"}
                  </span>
                </button>

                {/* send all — five dots, deploys every ready companion */}
                <button
                  type="button"
                  disabled={!anyReady}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    sendAll();
                  }}
                  className="flex h-10 w-7 -ml-px items-center justify-center rounded-r-full border-2 border-l-0 border-chart-4/70 bg-background/90 disabled:opacity-45 active:scale-95"
                  aria-label="Send all companions"
                  title="Send all companions"
                >
                  <span className="flex gap-[3px] px-0.5">
                    {[...Array(5)].map((_, i) => (
                      <span key={i} className="size-1 rounded-full bg-chart-4" />
                    ))}
                  </span>
                </button>
              </div>
            );
          })()}

        {/* ability cluster: two rows of small circles beside the big attack */}
        <div className="flex items-end gap-2.5">
          <div className={`flex flex-col ${compact ? "gap-1.5" : "gap-2"}`}>
            {/* row 1: the three unlockable special attacks */}
            <div className={`flex ${compact ? "gap-1.5" : "gap-2"}`}>
              {(hud?.abilities ?? []).map((a) => (
                <div key={a.index} className="relative">
                  {a.back && (
                    <span
                      className={`pointer-events-none absolute overflow-hidden rounded-full border-2 opacity-70 ${compact ? "-top-2 left-2 size-9" : "-top-2.5 left-2.5 size-11"}`}
                      style={{
                        borderColor: a.back.color,
                        background: "hsl(var(--card) / 0.9)",
                        color: a.back.color,
                      }}
                      aria-hidden
                    >
                      {a.back.art && spriteUrl(a.back.art) ? (
                        <img
                          src={spriteUrl(a.back.art)}
                          alt=""
                          draggable={false}
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-xs">
                          {a.back.icon}
                        </span>
                      )}
                      {a.back.cdLeft > 0 && (
                        <span className="absolute inset-0 flex items-center justify-center bg-background/70 font-mono text-[9px] text-foreground">
                          {a.back.cdLeft.toFixed(0)}
                        </span>
                      )}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={a.locked}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      gameRef.current?.useAbility(a.index);
                      if (a.back) {
                        clearTimeout(holdRef.current[a.index]);
                        holdRef.current[a.index] = setTimeout(() => {
                          gameRef.current?.useAbility(a.index + 3);
                        }, 2000);
                      }
                    }}
                    onPointerUp={() => clearTimeout(holdRef.current[a.index])}
                    onPointerLeave={() => clearTimeout(holdRef.current[a.index])}
                    onPointerCancel={() => clearTimeout(holdRef.current[a.index])}
                    className={`relative overflow-hidden rounded-full border-2 font-bold disabled:opacity-40 ${compact ? "size-10 text-xs" : "size-12 text-sm"}`}
                    style={{
                      borderColor: a.color,
                      background: a.ready ? `${a.color}33` : "hsl(var(--card) / 0.8)",
                      color: a.color,
                      boxShadow: `0 0 10px -2px ${a.color}88`,
                    }}
                    aria-label={a.name}
                  >
                    {a.art && spriteUrl(a.art) ? (
                      <img
                        src={spriteUrl(a.art)}
                        alt=""
                        draggable={false}
                        className="absolute inset-0 z-10 size-full object-cover"
                      />
                    ) : (
                      <span className="relative z-10">{a.icon}</span>
                    )}
                    {a.cdLeft > 0 && (
                      <span className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 font-mono text-[10px] text-foreground">
                        {a.cdLeft.toFixed(1)}
                      </span>
                    )}
                    {!a.locked && a.level > 1 && (
                      <span
                        className="absolute -right-0.5 -top-0.5 z-30 rounded-full px-1 font-mono text-[9px] font-black text-background"
                        style={{ background: a.color }}
                      >
                        {a.level}
                      </span>
                    )}
                  </button>
                </div>
              ))}
            </div>

            {/* row 2: shove · overdrive · divine touch */}
            <div className={`flex ${compact ? "gap-1.5" : "gap-2"}`}>
              {/* push-back */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  gameRef.current?.shove();
                }}
                className={`relative overflow-hidden rounded-full border-2 border-chart-2 bg-chart-2/20 active:scale-95 ${compact ? "size-10" : "size-12"}`}
                style={{ boxShadow: "0 0 10px -2px color-mix(in oklab, var(--chart-2) 60%, transparent)" }}
                aria-label="Push back"
              >
                {spriteUrl("ui-shove") && (
                  <img
                    src={spriteUrl("ui-shove")}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 z-10 size-full object-contain p-1"
                  />
                )}
                {(hud?.shove.cdLeft ?? 0) > 0 && (
                  <span className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 font-mono text-[10px] text-foreground">
                    {hud?.shove.cdLeft.toFixed(1)}
                  </span>
                )}
              </button>

              {/* overdrive: locked until the unlock level */}
              <button
                type="button"
                disabled={!hud?.overdrive.available || !hud?.overdrive.ready}
                onPointerDown={(e) => {
                  e.preventDefault();
                  gameRef.current?.activateOverdrive();
                }}
                className={`relative flex items-center justify-center rounded-full border-2 border-chart-5 bg-chart-5/20 font-black text-foreground disabled:opacity-45 ${compact ? "size-10" : "size-12"} ${hud?.overdrive.active ? "animate-pulse" : ""}`}
                style={{ boxShadow: "0 0 10px -2px color-mix(in oklab, var(--chart-5) 60%, transparent)" }}
                aria-label={
                  hud?.overdrive.available
                    ? "Activate Overdrive"
                    : `Overdrive locks until level ${hud?.overdrive.unlock ?? 15}`
                }
              >
                {!hud?.overdrive.available ? (
                  <span className="flex flex-col items-center leading-none">
                    <span className="text-[11px]">🔒</span>
                    <span className="font-mono text-[8px]">Lv{hud?.overdrive.unlock ?? 15}</span>
                  </span>
                ) : hud.overdrive.active ? (
                  <span className="font-mono text-[10px]">{hud.overdrive.left.toFixed(0)}</span>
                ) : hud.overdrive.cdLeft > 0 ? (
                  <span className="font-mono text-[10px]">{hud.overdrive.cdLeft.toFixed(0)}</span>
                ) : (
                  <span className="text-sm">⚡</span>
                )}
              </button>

              {/* divine touch: fills with kills, then 8s of colossus ramming */}
              <button
                type="button"
                disabled={!divineUnlocked || !hud?.juggernaut.ready}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (!divineUnlocked) return;
                  gameRef.current?.activateJuggernaut();
                }}
                className={`relative flex items-center justify-center overflow-hidden rounded-full border-2 border-chart-4 bg-chart-4/25 font-black text-foreground disabled:opacity-45 ${compact ? "size-10" : "size-12"} ${hud?.juggernaut.active ? "animate-pulse" : ""}`}
                style={{ boxShadow: "0 0 10px -2px color-mix(in oklab, var(--chart-4) 60%, transparent)" }}
                aria-label="Divine Touch"
                title={
                  divineUnlocked
                    ? "Divine Touch — 8s of double size, titan strength and half damage taken"
                    : "Divine Touch — complete every crate in the Hollow Bazaar to unlock"
                }
              >
                <span
                  className="absolute inset-x-0 bottom-0 bg-chart-4/45"
                  style={{
                    height: `${Math.min(100, ((hud?.juggernaut.charge ?? 0) / (hud?.juggernaut.need ?? 40)) * 100)}%`,
                  }}
                />
                <span className="relative text-sm">
                  {!divineUnlocked ? (
                    <span className="flex flex-col items-center leading-none">
                      <img
                        src={spriteUrl("icon-divine-touch")}
                        alt=""
                        className="size-5 object-contain opacity-60 grayscale"
                        draggable={false}
                      />
                      <span className="font-mono text-[7px]">🔒</span>
                    </span>
                  ) : hud?.juggernaut.active ? (
                    <span className="font-mono text-[10px]">{hud.juggernaut.left.toFixed(0)}</span>
                  ) : (
                    <img
                      src={spriteUrl("icon-divine-touch")}
                      alt=""
                      className="size-6 object-contain"
                      draggable={false}
                    />
                  )}
                </span>
              </button>
            </div>
          </div>

          {/* big main attack circle */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              gameRef.current?.setFiring(true);
            }}
            onPointerUp={() => gameRef.current?.setFiring(false)}
            onPointerLeave={() => gameRef.current?.setFiring(false)}
            onPointerCancel={() => gameRef.current?.setFiring(false)}
            className={`relative overflow-hidden rounded-full border-4 bg-card/80 active:scale-95 ${compact ? "size-16" : "size-24"}`}
            style={{ borderColor: weaponArt.color, boxShadow: `0 0 18px ${weaponArt.color}55` }}
            aria-label="Main attack"
          >
            {weaponArt.src ? (
              <img
                src={weaponArt.src}
                alt=""
                draggable={false}
                className="absolute inset-0 size-full object-contain p-3"
              />
            ) : (
              <span className="text-sm font-black uppercase tracking-wide text-foreground">
                Attack
              </span>
            )}
          </button>
        </div>
      </div>
      {/* wave event banner — announces the mode for 7s then leaves */}
      {hud?.event?.fresh && !end && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 text-center">
          <div
            className="animate-pulse rounded-xl border-2 bg-background/85 px-4 py-2"
            style={{ borderColor: hud.event.color }}
          >
            <p
              className="font-mono text-sm font-bold tracking-widest"
              style={{ color: hud.event.color }}
            >
              {hud.event.name}
            </p>
            <p className="text-[10px] text-muted-foreground">{hud.event.sub}</p>
          </div>
        </div>
      )}




      {/* bonus trial banner — announces the mini-game for 7s then leaves */}
      {hud?.trial?.fresh && !end && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 text-center">
          <div
            className="animate-pulse rounded-xl border-2 bg-background/85 px-4 py-2"
            style={{ borderColor: hud.trial.color }}
          >
            <p
              className="font-mono text-sm font-bold tracking-widest"
              style={{ color: hud.trial.color }}
            >
              {hud.trial.name}
            </p>
            <p className="text-[10px] text-muted-foreground">{hud.trial.sub}</p>
          </div>
        </div>
      )}

      {/* level-up choice */}
      {PAINTED && hud?.choice && !end && (
        <PaintedChoice
          kind={hud.choice.kind}
          level={hud.choice.level}
          options={hud.choice.options}
          onPick={(i) => gameRef.current?.chooseOption(i)}
        />
      )}
      {!PAINTED && hud?.choice && !end && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background/90 p-6">
          <div className="text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-chart-4">
              {hud.choice.kind === "cross" ? `Wave ${hud.choice.level}` : `Level ${hud.choice.level}`}
            </p>
            <h2 className="text-xl font-bold">
              {hud.choice.kind === "cross"
                ? "The Crossroads"
                : hud.choice.kind === "form"
                  ? "Your hero can evolve"
                  : hud.choice.kind === "ability"
                    ? "New or upgraded special"
                    : "Choose an upgrade"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {hud.choice.kind === "cross"
                ? "A boon, a gamble, or a curse for power"
                : hud.choice.kind === "form"
                  ? "Claim the next form"
                  : "Pick one of two"}
            </p>
          </div>
          <div className="grid w-full max-w-sm gap-3">
            {hud.choice.options.map((o, i) => (
              <button
                key={o.key}
                type="button"
                onClick={() => gameRef.current?.chooseOption(i)}
                className="rounded-xl border-2 bg-card p-4 text-left active:scale-[0.98]"
                style={{ borderColor: o.color }}
              >
                <p className="text-base font-bold" style={{ color: o.color }}>
                  {o.icon} {o.name}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{o.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}


      {/* endless modes: carry your progress in, or start fresh */}
      {endlessMode && !started && profile && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-background/95 p-6">
          <h2 className="text-2xl font-bold text-primary">Choose your loadout</h2>
          <p className="max-w-xs text-center text-sm text-muted-foreground">
            {mode === "survival" ? "Survival Run" : mode === "savage" ? "Savage Mode" : "Super Savage"} — fight with
            everything you have earned, or take the pure challenge run.
          </p>
          <button
            type="button"
            onClick={() => setCarry(true)}
            className="hr-btn hr-btn-primary w-full max-w-xs justify-center text-base"
          >
            Use current progress
          </button>
          <p className="-mt-2 text-center text-xs text-muted-foreground">
            {weaponById(profile.selectedWeapon).name} Lv.{" "}
            {profile.weapons[profile.selectedWeapon]?.level ?? 1} · Hero Lv. {profile.heroLevel}
          </p>
          <button
            type="button"
            onClick={() => setCarry(false)}
            className="hr-btn w-full max-w-xs justify-center text-base"
          >
            Start fresh
          </button>
          <p className="-mt-2 text-center text-xs text-muted-foreground">
            Weapon level 1, hero level 1 — everything is earned in the run
          </p>
          <Link to="/menu" className="mt-2 text-xs text-muted-foreground underline">
            Back to menu
          </Link>
        </div>
      )}

      {guideOpen && <HowToPlay onClose={closeGuide} />}

      {/* pause overlay — settings live here */}
      {paused && !end && (
        <div className="absolute inset-0 z-40 overflow-y-auto bg-background/90 p-4">
          <div className="hr-panel mx-auto max-w-sm space-y-4 p-4">
            <div className="text-center">
              <h2 className="text-xl font-bold">Paused</h2>
              <p className="text-xs text-muted-foreground">
                {mode === "campaign"
                  ? `${level.index}. ${level.name}`
                  : mode === "savage"
                    ? "Savage Mode"
                    : mode === "supersavage"
                      ? "Super Savage"
                      : mode === "trek"
                        ? `Trek ${levelIndex}. ${trekLevel(levelIndex).name}`
                        : "Survival Run"}
              </p>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-primary">
                Sound
              </p>
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMutedState(next);
                  setMuted(next);
                }}
                className="hr-btn w-full justify-center text-sm"
              >
                {muted ? "🔇 Sound off — tap to unmute" : "🔊 Sound on — tap to mute"}
              </button>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-primary">
                Difficulty
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DIFFS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDiff(d.id);
                      saveDiff(d.id);
                      gameRef.current?.setAggression(aggroFor(d.id));
                    }}
                    className={`hr-panel p-2 text-center text-sm font-bold active:scale-[0.98] ${
                      diff === d.id ? "text-primary ring-2 ring-primary" : "text-muted-foreground"
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {DIFFS.find((d) => d.id === diff)?.desc}
              </p>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-primary">
                Items
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "store", name: "Store in bag" },
                    { id: "auto", name: "Use instantly" },
                    { id: "preserve", name: "Heal & preserve" },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setPickup(o.id);
                      savePickupMode(o.id);
                      gameRef.current?.setPickupMode(o.id);
                    }}
                    className={`hr-panel p-2 text-center text-sm font-bold active:scale-[0.98] ${
                      pickup === o.id ? "text-primary ring-2 ring-primary" : "text-muted-foreground"
                    }`}
                  >
                    {o.name}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {pickup === "auto"
                  ? "Potions and buffs trigger the moment you touch them."
                  : pickup === "preserve"
                    ? "Health potions heal you while hurt; once health is full they — and every other item — are stored in the bag."
                    : "Pickups go to the backpack — use them when you need them."}
              </p>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Move by touching and dragging anywhere on the bottom-left half of the screen.
            </p>

            <div className="flex flex-col gap-2">
              <Button onClick={togglePause}>Resume</Button>
              <Button variant="secondary" onClick={openGuide}>
                How to Play
              </Button>
              <Button variant="secondary" onClick={() => navigate({ to: "/" })}>
                Abandon run
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* end overlay */}
      {end && PAINTED && (
        <PaintedEnd
          title={
            end.result.win
              ? mode === "trek"
                ? "JOURNEY COMPLETE!"
                : "LEVEL CLEARED!"
              : mode === "campaign"
                ? "YOU FELL"
                : "RUN OVER"
          }
          rows={[
            ...(end.result.win && mode === "campaign" ? [{ label: "BOSS DEFEATED!" }] : []),
            { label: `${CHEST_TIERS[end.tier].name.toUpperCase()}!`, value: `+${end.result.coins + end.trekGold} gold` },
            { label: "ENEMIES DEFEATED", value: String(end.result.kills) },
            mode === "campaign"
              ? { label: "SECRETS FOUND", value: `${end.result.secretsFound}/${end.result.secretsTotal}` }
              : { label: "WAVES SURVIVED", value: String(end.result.waveReached) },
            { label: "HERO XP", value: `+${end.result.xpEarned}` },
            { label: "SCORE", value: String(end.result.score) },
            ...(end.levelUps > 0 ? [{ label: `HERO LEVEL UP ×${end.levelUps}!` }] : []),
            ...(mode === "campaign" && end.stars > 0 ? [{ label: "STARS", value: "★".repeat(end.stars) + "☆".repeat(3 - end.stars) }] : []),
          ]}
        >
          <button type="button" className="ph-play" style={{ animation: "none", marginTop: 0 }} onClick={restart}>
            PLAY AGAIN
          </button>
          {mode === "campaign" ? (
            <Button variant="secondary" asChild>
              <Link to="/campaign">Level map</Link>
            </Button>
          ) : (
            <Button variant="secondary" asChild>
              <Link to="/shop">Spend gold</Link>
            </Button>
          )}
          <Button variant="ghost" asChild>
            <Link to="/menu">Main menu</Link>
          </Button>
        </PaintedEnd>
      )}
      {end && !PAINTED && (
        <div className="absolute inset-0 overflow-y-auto bg-background/95 p-5">
          <div className="mx-auto max-w-sm space-y-4 py-6">
            <div className="text-center">
              <h2 className="text-2xl font-semibold">
                {end.result.win
                  ? mode === "trek"
                    ? "Journey Complete"
                    : "Level Cleared"
                  : mode === "campaign"
                    ? "You Fell"
                    : "Run Over"}
              </h2>
              {mode === "campaign" && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {level.index}. {level.name} · {"★".repeat(end.stars)}
                  {"☆".repeat(3 - end.stars)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-card p-3 font-mono text-xs">
              <span className="text-muted-foreground">Time</span>
              <span className="text-right">{fmtTime(end.result.time)}</span>
              <span className="text-muted-foreground">Score</span>
              <span className="text-right">{end.result.score}</span>
              <span className="text-muted-foreground">Kills</span>
              <span className="text-right">{end.result.kills}</span>
              {mode === "campaign" ? (
                <>
                  <span className="text-muted-foreground">Secrets</span>
                  <span className="text-right">
                    {end.result.secretsFound}/{end.result.secretsTotal}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-muted-foreground">Waves survived</span>
                  <span className="text-right">{end.result.waveReached}</span>
                </>
              )}
              <span className="text-muted-foreground">Hero XP</span>
              <span className="text-right">+{end.result.xpEarned}</span>
              <span className="text-muted-foreground">Weapon XP</span>
              <span className="text-right">+{end.result.weaponXp}</span>
            </div>

            <div
              className="rounded-lg border p-4 text-center"
              style={{ borderColor: CHEST_TIERS[end.tier].color }}
            >
              <p className="text-sm font-semibold" style={{ color: CHEST_TIERS[end.tier].color }}>
                {CHEST_TIERS[end.tier].name}
              </p>
              <p className="mt-1 font-mono text-xs text-chart-4">
                +{end.result.coins + end.trekGold} gold
                {end.trekGold > 0 && (
                  <span className="text-muted-foreground"> (trek purse {end.trekGold})</span>
                )}
              </p>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Sealed chest added to your collection — open it there for perks, gold and XP.
              </p>

            </div>

            {(end.merge.energy > 0 || end.merge.shards > 0) && (
              <div className="rounded-lg border border-primary/50 bg-primary/10 p-3 text-center">
                <p className="text-xs font-black text-primary">HOLLOW BAZAAR</p>
                <p className="mt-1 font-mono text-xs text-foreground">
                  +{end.merge.energy} energy
                  {end.merge.shards > 0 && ` · +${end.merge.shards} time shards`}
                </p>
                <ul className="mt-1 space-y-0.5 text-[10px] text-muted-foreground">
                  {end.merge.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
                <Link
                  to="/merge"
                  className="mt-2 inline-block rounded-lg border border-primary bg-primary/25 px-3 py-1 text-[11px] font-black text-foreground"
                >
                  Spend in the Bazaar
                </Link>
              </div>
            )}


            {end.levelUps > 0 && (
              <p className="text-center text-sm text-chart-2">
                Hero level up ×{end.levelUps}! Weapon: {weaponById(profile?.selectedWeapon ?? "bow").name}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Button onClick={restart}>Play again</Button>
              {mode === "campaign" ? (
                <Button variant="secondary" asChild>
                  <Link to="/campaign">Level map</Link>
                </Button>
              ) : (
                <Button variant="secondary" asChild>
                  <Link to="/shop">Spend gold</Link>
                </Button>
              )}
              <Button variant="ghost" asChild>
                <Link to="/menu">Main menu</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
