import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Labyrinth, type LabHud, type LabResult, type LabWeapon } from "@/game/labyrinth";
import { applyHeroXp } from "@/game/storage";
import { useProfile } from "@/hooks/use-profile";
import { Gauge } from "@/components/game/ui";
import { Button } from "@/components/ui/button";
import { Joystick } from "./Joystick";
import { toggleFullscreen, useViewport } from "@/hooks/use-viewport";

const WEAPON_KEY = "hr.labWeapon";
const BEST_KEY = "hr.labBest";

interface LabBest {
  gold: number;
  rounds: number;
  kills: number;
  stars: number;
}
function readBest(): LabBest | null {
  try {
    const v = localStorage.getItem(BEST_KEY);
    return v ? (JSON.parse(v) as LabBest) : null;
  } catch {
    return null;
  }
}
const fmtSec = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;

export function LabyrinthView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Labyrinth | null>(null);
  const navigate = useNavigate();
  const { update } = useProfile();
  const [hud, setHud] = useState<LabHud | null>(null);
  const [end, setEnd] = useState<LabResult | null>(null);
  const [best, setBest] = useState<LabBest | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [weapon, setWeaponState] = useState<LabWeapon | null>(null);
  const weaponRef = useRef<LabWeapon | null>(null);
  const [started, setStarted] = useState(false);
  const { compact, desktop } = useViewport();
  const setWeapon = (w: LabWeapon) => {
    weaponRef.current = w;
    setWeaponState(w);
    localStorage.setItem(WEAPON_KEY, w);
    if (gameRef.current) gameRef.current.setWeapon(w);
    else setStarted(true);
  };

  useEffect(() => {
    const saved = localStorage.getItem(WEAPON_KEY);
    if (saved === "sword" || saved === "bow") {
      weaponRef.current = saved;
      setWeaponState(saved);
      setStarted(true);
    }
    setReady(true);
  }, []);

  const handleEnd = useCallback(
    (r: LabResult) => {
      setEnd(r);
      const prev = readBest();
      setBest(prev);
      const beat = !prev || r.gold > prev.gold || r.rounds > prev.rounds;
      setNewBest(beat && r.gold > 0);
      if (beat) {
        const next: LabBest = {
          gold: Math.max(prev?.gold ?? 0, r.gold),
          rounds: Math.max(prev?.rounds ?? 0, r.rounds),
          kills: Math.max(prev?.kills ?? 0, r.kills),
          stars: Math.max(prev?.stars ?? 0, r.stars),
        };
        try {
          localStorage.setItem(BEST_KEY, JSON.stringify(next));
        } catch {
          /* storage blocked */
        }
      }
      update((p) => {
        const hero = applyHeroXp(p.heroLevel, p.heroXp, r.xp);
        const chests = { ...(p.chests ?? {}) };
        // maze chests are modest so campaign stays the main progression
        for (let i = 0; i < r.chests; i++) {
          const tier = Math.random() < 0.15 ? "gold" : Math.random() < 0.45 ? "silver" : "wood";
          chests[tier as keyof typeof chests] = (chests[tier as keyof typeof chests] ?? 0) + 1;
        }
        return {
          ...p,
          coins: p.coins + r.gold,
          heroLevel: hero.level,
          heroXp: hero.xp,
          chests,
        };
      });
    },
    [update],
  );

  useEffect(() => {
    if (!ready || !weaponRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Labyrinth(canvas, { onEnd: handleEnd, weapon: weaponRef.current });
    gameRef.current = game;
    game.start();
    const id = window.setInterval(() => setHud(game.getHud()), 100);
    return () => {
      window.clearInterval(id);
      game.stop();
      gameRef.current = null;
    };
  }, [ready, started, handleEnd]);

  // desktop keyboard: arrows move, A attack, S freeze, D ghost, Enter pause
  useEffect(() => {
    const keys = new Set<string>();
    const apply = () => {
      const x = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0);
      const y = (keys.has("arrowdown") ? 1 : 0) - (keys.has("arrowup") ? 1 : 0);
      gameRef.current?.setDir(x, y);
    };
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.repeat) return;
      if (k.startsWith("arrow")) {
        e.preventDefault();
        keys.add(k);
        apply();
        return;
      }
      if (k === "shift" || k === "w") {
        e.preventDefault();
        gameRef.current?.dash();
        return;
      }
      if (k === "a" || k === " ") {
        e.preventDefault();
        gameRef.current?.setAttacking(true);
      } else if (k === "s") gameRef.current?.useFreeze();
      else if (k === "d") gameRef.current?.useGhost();
      else if (k === "f") gameRef.current?.useUlt();
      else if (k === "enter") {
        e.preventDefault();
        setPaused((p) => {
          gameRef.current?.setPaused(!p);
          return !p;
        });
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k.startsWith("arrow")) {
        keys.delete(k);
        apply();
      } else if (k === "a" || k === " ") gameRef.current?.setAttacking(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);


  // movement: bottom-left half of the screen is a floating stick, same as normal mode

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    gameRef.current?.setPaused(next);
  };

  const hpPct = hud ? (hud.hp / hud.maxHp) * 100 : 100;
  const fragPct = hud && hud.fragmentsTotal ? (hud.fragments / hud.fragmentsTotal) * 100 : 0;

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative h-[100dvh] w-full select-none overflow-hidden bg-background [-webkit-touch-callout:none] [&_button]:touch-none [&_img]:pointer-events-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full touch-none" />
      <style>{LAB_CSS}</style>

      {!weapon && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-background/95 p-6">
          <h2 className="text-2xl font-semibold">Choose your weapon</h2>
          <p className="max-w-xs text-center text-sm text-muted-foreground">
            Sword hits hard in a short arc. Bow fires arrows down corridors from a safe distance.
          </p>
          <div className="grid w-full max-w-xs grid-cols-2 gap-3">
            {(["sword", "bow"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWeapon(w)}
                className="hr-panel flex flex-col items-center gap-1 p-4 active:scale-95"
              >
                <span className="text-3xl">{w === "sword" ? "\u2694" : "\ud83c\udff9"}</span>
                <span className="text-sm font-bold capitalize">{w}</span>
                <span className="text-[10px] text-muted-foreground">
                  {w === "sword" ? "Heavy melee arc" : "Ranged arrows"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <Joystick onChange={(x, y) => gameRef.current?.setDir(x, y)} invisible />

      {/* top HUD */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 ${compact ? "space-y-1 p-1.5" : "space-y-1.5 p-3"} ${desktop ? "mx-auto max-w-5xl" : ""}`}
      >
        <div className="flex items-center gap-2">
          <Gauge value={hpPct} max={100} variant="hp" height="h-4" className="flex-1" />
          <span className="w-14 text-right font-mono text-[11px] text-foreground">
            {hud?.hp ?? 0}/{hud?.maxHp ?? 0}
          </span>
          <Button
            size="sm"
            variant="secondary"
            className="pointer-events-auto h-7 px-2 text-xs"
            onClick={togglePause}
          >
            {paused ? "Resume" : "Pause"}
          </Button>
          {desktop && (
            <Button
              size="sm"
              variant="secondary"
              className="pointer-events-auto h-7 px-2 text-xs"
              onClick={() => void toggleFullscreen()}
              aria-label="Toggle fullscreen"
            >
              ⛶
            </Button>
          )}
        </div>

        <Gauge value={fragPct} max={100} variant="xp" height="h-2.5" />
        {/* exit charge + collection streak */}
        <div className="flex items-center gap-2 text-[10px] font-black">
          <span className={`rounded-full px-2 py-0.5 ${hud?.exitOpen ? "animate-pulse bg-chart-4/30 text-chart-4" : "bg-black/45 text-muted-foreground"}`}>
            {hud?.exitOpen ? "EXIT OPEN — follow the arrow" : `${hud?.gemsToExit ?? 0} gems to open the exit`}
          </span>
          {(hud?.streak ?? 1) > 1 && (
            <span className="flex flex-1 items-center gap-1 text-chart-2">
              streak ×{(hud?.streak ?? 1).toFixed(2)}
              <span className="h-1.5 flex-1 overflow-hidden rounded bg-muted">
                <span
                  className="block h-full bg-chart-2"
                  style={{ width: `${((hud?.streakT ?? 0) / 3) * 100}%` }}
                />
              </span>
            </span>
          )}
        </div>
        {hud && (hud.powers.length > 0 || hud.shield) && (
          <div className="flex flex-wrap justify-center gap-1">
            {hud.shield && <span className="lab-pow">🛡️ Shield</span>}
            {hud.powers.map((pw) => (
              <span key={pw.id} className={`lab-pow ${pw.t < 2.5 ? "animate-pulse" : ""}`}>
                {pw.icon} {pw.name} {Math.ceil(pw.t)}s
              </span>
            ))}
          </div>
        )}
        {(hud?.hunt ?? 0) > 0 && (
          <p className="text-center text-xs font-black tracking-wide text-chart-4">
            ⚡ HUNT {Math.ceil(hud?.hunt ?? 0)}s · combo ×{hud?.huntCombo ?? 0}
          </p>
        )}
        {hud?.objective && (
          <p className="text-center text-xs font-bold text-chart-1">{hud.objective}</p>
        )}
        {hud?.mode === "maze" && (
          <div className="flex justify-center gap-3 font-mono text-[10px] text-muted-foreground">
            {hud.portals.map((p) => (
              <span key={p.side} className={p.cleared ? "text-chart-2" : ""}>
                {p.icon} {p.cleared ? "cleared" : p.label}
              </span>
            ))}
          </div>
        )}
        {/* run stats as chunky pills */}
        <div className="flex flex-wrap items-center gap-1">
          {[
            ["✦", `${hud?.fragments ?? 0}/${hud?.fragmentsTotal ?? 0}`, "#9fe8ff"],
            ["🪙", `${hud?.gold ?? 0}`, "#ffd34a"],
            ["★", `Lv ${hud?.level ?? 1}`, "#c9b8ff"],
            ["◉", `${hud?.orbs ?? 0} orbs`, "#b0ffcf"],
            ["⟳", `Round ${hud?.round ?? 1} · ${fmtSec(hud?.roundTime ?? 0)}`, "#e0d6f6"],
            ["☠", `${hud?.kills ?? 0}`, "#ff9ab0"],
            hud?.mode === "arena"
              ? ["⚔", `Wave ${hud.wave}/${hud.waveTotal}`, "#ff9ab0"]
              : ["🌀", `Portals ${hud?.roomsCleared ?? 0}/2`, "#f0b0ff"],
          ].map(([icon, text, color]) => (
            <span
              key={text}
              className="flex items-center gap-1 rounded-full border border-white/10 bg-black/45 px-2 py-0.5 text-[11px] font-black"
              style={{ color, fontFamily: '"Lilita One", ui-sans-serif, system-ui' }}
            >
              <span aria-hidden>{icon}</span>
              {text}
            </span>
          ))}
        </div>

        {hud?.bossName && (
          <div className="space-y-1">
            <p className="text-center text-xs font-bold text-destructive">{hud.bossName}</p>
            <Gauge value={hud.bossHp} max={hud.bossMaxHp} variant="hp" height="h-2.5" />
          </div>
        )}
        {hud?.banner && (
          <p className="text-center text-sm font-bold text-primary drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            {hud.banner}
          </p>
        )}
      </div>

      {hud?.intro && !end && (
        <div className="lab-intro pointer-events-none absolute inset-x-0 top-[38%] z-10 text-center">
          <p className="lab-intro-r">ROUND {hud.intro.round}</p>
          <p className="lab-intro-t">{hud.intro.theme}</p>
          <p className="lab-intro-s">Grab gems · smash cracked walls · dodge the spikes</p>
        </div>
      )}
      {hud?.clear && !end && (
        <div className="lab-clear pointer-events-none absolute inset-x-0 top-[30%] z-10 mx-auto w-fit text-center">
          <p className="lab-intro-r">Round {hud.clear.round} cleared!</p>
          <p className="lab-stars">
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < hud.clear!.stars ? "on" : ""} style={{ animationDelay: `${i * 0.18}s` }}>
                ★
              </span>
            ))}
          </p>
          <p className="lab-intro-s">
            {fmtSec(hud.clear.time)} · +{hud.clear.bonus} gold bonus
          </p>
        </div>
      )}
      {hud?.lowHp && !end && (
        <p className="pointer-events-none absolute inset-x-0 top-[22%] text-center text-xs font-black text-destructive animate-pulse">
          LOW HEALTH — find a ❤️ or dash away!
        </p>
      )}

      {/* upgrade pick after an elite room */}
      {hud?.offers && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background/90 p-5">
          <h3 className="text-lg font-black text-primary">Choose an upgrade</h3>
          <div className="grid w-full max-w-sm gap-2">
            {hud.offers.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => gameRef.current?.chooseUpgrade(o.id)}
                className="hr-panel flex items-center gap-3 p-3 text-left active:scale-95"
              >
                <span className="text-2xl">{o.icon}</span>
                <span>
                  <span className="block text-sm font-bold">{o.name}</span>
                  <span className="block text-[11px] text-muted-foreground">{o.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* perk log — never blocks the movement zone */}
      <div className="pointer-events-none absolute bottom-2 left-3 max-w-[45%] space-y-1 font-mono text-[10px] text-muted-foreground">
        {hud?.perks.slice(-4).map((p, i) => (
          <p key={`${p}-${i}`}>+ {p}</p>
        ))}
      </div>

      {desktop && !paused && !end && (
        <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-mono text-[10px] text-muted-foreground">
          Arrows move · A attack · Shift dash · S freeze · D ghost · F special · Enter pause
        </p>
      )}

      {/* controls: right side only, same as campaign */}
      <div className={`absolute flex items-end justify-end ${compact ? "bottom-2 right-2" : "bottom-4 right-4"}`}>
        <div className="flex items-end gap-2">
          <div className={`flex flex-col ${compact ? "gap-1.5" : "gap-2"}`}>
            <button
              type="button"
              onClick={() => gameRef.current?.useUlt()}
              disabled={(hud?.ultCharges ?? 0) <= 0}
              style={hud ? { borderColor: hud.ultColor, color: hud.ultColor } : undefined}
              title={hud?.ultName}
              className={`flex flex-col items-center justify-center rounded-full border-2 border-chart-5 bg-card/85 text-[9px] font-bold leading-tight text-chart-5 disabled:opacity-30 active:scale-95 ${compact ? "size-11" : "size-14"}`}
            >
              <span className="text-base">{hud?.ultIcon ?? "✷"}</span>
              <span className="max-w-full truncate px-0.5">{hud?.ultName ?? "Nova"}</span>
            </button>
            <button
              type="button"
              onClick={() => gameRef.current?.useFreeze()}
              disabled={(hud?.freezeCd ?? 0) > 0}
              className={`rounded-full border-2 border-chart-2 bg-card/85 text-xs font-bold text-chart-2 disabled:opacity-40 active:scale-95 ${compact ? "size-11" : "size-14"}`}
            >
              {hud && hud.freezeCd > 0 ? `${Math.ceil(hud.freezeCd)}s` : "❄ Freeze"}
            </button>
            <button
              type="button"
              onClick={() => gameRef.current?.useGhost()}
              disabled={(hud?.ghostCd ?? 0) > 0}
              className={`rounded-full border-2 border-primary bg-card/85 text-xs font-bold text-primary disabled:opacity-40 active:scale-95 ${compact ? "size-11" : "size-14"}`}
            >
              {hud && hud.ghostCd > 0 ? `${Math.ceil(hud.ghostCd)}s` : "👻 Ghost"}
            </button>
          </div>
          <div className={`flex flex-col items-center ${compact ? "gap-1.5" : "gap-2"}`}>
          <button
            type="button"
            onPointerDown={() => gameRef.current?.dash()}
            disabled={(hud?.dashCd ?? 0) > 0}
            className={`lab-dash rounded-full border-2 border-sky-300 bg-card/85 text-xs font-black text-sky-200 disabled:opacity-40 active:scale-95 ${compact ? "size-11" : "size-14"}`}
            style={{ ["--cd" as string]: String(1 - Math.min(1, (hud?.dashCd ?? 0) / 2.6)) }}
            aria-label="Dash"
          >
            {hud && hud.dashCd > 0 ? `${hud.dashCd.toFixed(1)}` : "💨 Dash"}
          </button>
          <button
            type="button"
            onPointerDown={() => gameRef.current?.setAttacking(true)}
            onPointerUp={() => gameRef.current?.setAttacking(false)}
            onPointerLeave={() => gameRef.current?.setAttacking(false)}
            className={`rounded-full border-2 border-chart-4 bg-card/85 text-base font-bold text-chart-4 active:scale-95 disabled:opacity-40 ${compact ? "size-14" : "size-20"}`}
            disabled={hud?.ghostActive}
          >

            {weapon === "bow" ? "🏹" : "⚔"}
          </button>
          </div>
        </div>
      </div>

      {paused && !end && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 p-6">
          <h2 className="text-2xl font-semibold">Shadow Labyrinth</h2>
          <p className="max-w-xs text-center text-sm text-muted-foreground">
            Drag anywhere to steer — free 8-way movement, same as the main game. Collect Soul
            Fragments for gold and Experience Orbs (2 = level up). Left and right doorways each lead to
            their own room (2 waves, then a warden); clearing one grants a fresh one-use special
            power. Clear both rooms and the maze boss and a brand-new labyrinth is generated. Dash
            (Shift) to slip past shadows, smash cracked walls for shortcuts, open chests and grab
            power-ups — magnet, boots, shield, gold rush, bomb, heart and stop clock.
          </p>

          <div className="flex gap-2">
            {(["sword", "bow"] as const).map((w) => (
              <Button
                key={w}
                size="sm"
                variant={weapon === w ? "default" : "secondary"}
                onClick={() => setWeapon(w)}
              >
                {w === "sword" ? "⚔ Sword" : "🏹 Bow"}
              </Button>
            ))}
          </div>
          <Button onClick={togglePause}>Resume</Button>
          <Button variant="secondary" onClick={() => gameRef.current?.quit()}>
            Leave with rewards
          </Button>
        </div>
      )}

      {end && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/95 p-6">
          <h2 className="text-2xl font-semibold">Labyrinth Closed</h2>
          {newBest && <p className="lab-best animate-bounce">🏆 New best run!</p>}
          <div className="hr-panel w-full max-w-xs space-y-1 p-4 text-center font-mono text-sm">
            <p className="text-chart-4">+{end.gold} gold</p>
            <p className="text-chart-2">+{end.xp} hero XP</p>
            <p className="text-primary">Chests earned: {end.chests}</p>
            <div className="mt-2 grid grid-cols-2 gap-1 text-left text-[11px] text-muted-foreground">
              <span>Rounds: {Math.max(0, end.rounds)}</span>
              <span>Stars: {"★".repeat(Math.min(9, end.stars)) || "—"}</span>
              <span>Kills: {end.kills}</span>
              <span>Gems: {end.gems}</span>
              <span>Best streak: ×{end.bestStreak}</span>
              <span>Best hunt: ×{end.bestCombo}</span>
              <span>Power-ups: {end.powerups}</span>
              <span>Time: {fmtSec(end.time)}</span>
            </div>
            {best && !newBest && (
              <p className="pt-1 text-[10px] text-muted-foreground">
                Best: {best.gold} gold · {best.rounds} rounds · {best.kills} kills
              </p>
            )}
          </div>
          <Button onClick={() => window.location.reload()}>Run it again</Button>
          <Button variant="secondary" onClick={() => navigate({ to: "/menu" })}>
            Back to menu
          </Button>
        </div>
      )}
    </div>
  );
}

const LAB_CSS = `
.lab-pow{padding:1px 8px;border-radius:999px;background:rgba(20,10,34,.75);border:1px solid rgba(255,255,255,.18);font:900 11px "Lilita One",ui-sans-serif,system-ui;color:#fff3d6}
.lab-intro{animation:labIntro 2.4s ease-out forwards}
.lab-intro-r{font:900 34px "Lilita One",ui-sans-serif,system-ui;letter-spacing:.06em;color:#ffe7a0;text-shadow:0 3px 0 #6a3a08,0 0 18px rgba(255,200,80,.6)}
.lab-intro-t{font:900 16px "Cinzel",Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:#e8dcff;text-shadow:0 2px 6px #000}
.lab-intro-s{margin-top:4px;font:800 11px ui-sans-serif,system-ui;color:#cfc4ea;text-shadow:0 1px 3px #000}
.lab-clear{padding:12px 22px;border-radius:18px;background:rgba(20,10,34,.82);border:2px solid #ffcf6a;animation:labPop .35s cubic-bezier(.2,1.5,.4,1)}
.lab-clear .lab-intro-r{font-size:24px}
.lab-stars{font-size:34px;line-height:1.1}
.lab-stars span{display:inline-block;color:rgba(255,255,255,.18);margin:0 2px}
.lab-stars .on{color:#ffcf3a;text-shadow:0 2px 0 #8a5200,0 0 12px rgba(255,200,60,.8);animation:labPop .4s cubic-bezier(.2,1.6,.4,1) both}
.lab-best{font:900 18px "Lilita One",ui-sans-serif,system-ui;color:#ffd34a}
@keyframes labIntro{0%{opacity:0;transform:scale(1.6)}12%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0;transform:translateY(-20px)}}
@keyframes labPop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.lab-intro,.lab-clear,.lab-stars .on{animation:none}}
`;
