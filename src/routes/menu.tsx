import { useState } from "react";
import { PlayOptions } from "@/components/game/PlayOptions";
import { createFileRoute, Link } from "@tanstack/react-router";
import { WEAPONS, formFromWeaponLevel, weaponById, weaponXpToNext } from "@/game/config";
import { heroXpToNext } from "@/game/storage";
import { heroById } from "@/game/heroes";
import { useProfile } from "@/hooks/use-profile";
import { Gauge, PageBackdrop } from "@/components/game/ui";
import { HowToPlay } from "@/components/game/HowToPlay";
import { spriteUrl } from "@/game/sprites";
import keyartWide from "@/assets/keyart-wide.png.asset.json";
import campaignArt from "@/assets/keyart-intro.jpg";
import coinArt from "@/assets/pickup-coin.png";
import { PAINTED, setLook } from "@/game/painted";
import { PaintedTitle } from "@/components/game/PaintedScreens";
import xpArt from "@/assets/pickup-xp.png";

export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "Main Menu — Hollow Run" },
      {
        name: "description",
        content:
          "Hollow Run is a touch-first action RPG with a campaign of hidden-bonus levels and an endless survival mode. Level your weapons, stack attack forms, crack open loot chests.",
      },
      { property: "og:title", content: "Main Menu — Hollow Run" },
      {
        property: "og:description",
        content:
          "Campaign levels with hidden caches plus an endless survival run. Level weapons, stack attack forms, loot chests.",
      },
    ],
  }),
  component: TitleScreen,
});

function LockedTile({ icon, label, need }: { icon: string; label: string; need: string }) {
  return (
    <div
      aria-disabled
      className="flex flex-col justify-end rounded-2xl border border-border/40 bg-muted/30 p-2.5 opacity-60"
    >
      <span className="text-xl">🔒</span>
      <span className="text-sm font-bold leading-tight text-muted-foreground">
        {label} <span className="text-[10px]">{icon}</span>
      </span>
      <span className="text-[10px] text-muted-foreground">{need}</span>
    </div>
  );
}

function TitleScreen() {
  const { profile, update } = useProfile();
  const [guide, setGuide] = useState(false);

  if (!profile) return <div className="min-h-[100dvh] bg-background" />;

  /** has the player beaten campaign level n? (n = 0 means always open) */
  const cleared = (n: number) =>
    n <= 0 || (profile.stars[n] ?? 0) > 0 || (profile.unlockedLevel ?? 1) > n;


  const wp = profile.weapons[profile.selectedWeapon];
  const wd = weaponById(profile.selectedWeapon);
  const xpNeed = heroXpToNext(profile.heroLevel);
  const hero = heroById(profile.hero ?? "kael");
  // the portrait evolves with the account: forms unlock at Lv10 / 20 / 30
  const portraitStage = profile.heroLevel >= 30 ? 4 : profile.heroLevel >= 20 ? 3 : profile.heroLevel >= 10 ? 2 : 1;
  const portrait = spriteUrl(portraitStage === 1 ? hero.art : `${hero.art}-form${portraitStage}`);

  return (
    <>
      {PAINTED && <PaintedTitle />}
      <PageBackdrop />
      {guide && (
        <div className="fixed inset-0 z-50">
          <HowToPlay onClose={() => setGuide(false)} />
        </div>
      )}
      <main className="mx-auto min-h-[100dvh] max-w-md px-4 pb-10 pt-5">
        <header className="hr-frame relative">
          <img
            src={keyartWide.url}
            alt="Chibi white-haired warrior and a towering dark knight before a violet ruined castle"
            width={1680}
            height={945}
            className="h-52 w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/25 to-transparent" />
        </header>

        <section className="hr-panel mt-4 flex items-center gap-3 p-3">
          <img
            src={portrait}
            alt={hero.name}
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-xl border border-primary/50 bg-background/60 object-contain"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-bold text-foreground">
                {profile.heroName || hero.name} · Lv. {profile.heroLevel}
              </span>
              <span className="flex items-center gap-1 font-mono text-sm text-chart-4">
                <img src={coinArt} alt="" width={18} height={18} className="size-4.5" />
                {profile.coins.toLocaleString()}
              </span>
            </div>
            <Gauge
              value={profile.heroXp}
              max={xpNeed}
              variant="xp"
              height="h-4"
              className="mt-1.5"
              label={`${profile.heroXp} / ${xpNeed} XP`}
            />
          </div>
        </section>

        {/* pick the look: the painted Hollow Run Hero or the original 2D game */}
        <div className="mt-3 flex items-center gap-2" role="group" aria-label="Game style">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Style</span>
          <div className="flex flex-1 rounded-full border border-border/70 bg-card/70 p-0.5">
            {([
              [true, "🎨 Painted"],
              [false, "🕹 Original 2D"],
            ] as const).map(([p, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={PAINTED === p}
                onClick={() => setLook(p)}
                className={`flex-1 rounded-full px-3 py-1.5 text-xs font-black transition-colors ${
                  PAINTED === p ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* lobby board: one screen, everything reachable as a tile */}
        <nav className="mt-4 grid grid-cols-3 gap-2">
          <Link
            to="/campaign"
            className="relative col-span-2 row-span-2 flex flex-col justify-end overflow-hidden rounded-2xl border-2 border-primary/70 bg-gradient-to-br from-primary/35 via-primary/10 to-transparent p-3 shadow-[0_0_24px_-8px_var(--color-primary)] transition-transform active:scale-[0.98]"
          >
            {/* Campaign tile art: the hero and his demon companion */}
            <img
              src={campaignArt}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_30%]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/55 to-background/5" />
            <span className="relative text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">⚔</span>
            <span className="relative mt-1 text-lg font-black leading-none text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">Campaign</span>
            <span className="relative text-[11px] text-foreground/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              28 levels · vault chests from Lv10
            </span>
          </Link>

          {cleared(5) ? (
            <Link
              to="/play"
              search={{ mode: "survival" as const, level: 1 }}
              className="flex flex-col justify-end rounded-2xl border border-border/70 bg-card/80 p-2.5 transition-transform active:scale-[0.98]"
            >
              <span className="text-xl">∞</span>
              <span className="text-sm font-bold leading-tight text-foreground">Survival</span>
              <span className="text-[10px] text-muted-foreground">Endless</span>
            </Link>
          ) : (
            <LockedTile icon="∞" label="Survival" need="Clear Campaign 5" />
          )}

          <Link
            to="/trek"
            className="flex flex-col justify-end rounded-2xl border border-border/70 bg-card/80 p-2.5 transition-transform active:scale-[0.98]"
          >
            <span className="text-xl">🧭</span>
            <span className="text-sm font-bold leading-tight text-foreground">Long Trek</span>
            <span className="text-[10px] text-muted-foreground">March east</span>
          </Link>

          {cleared(10) ? (
            <Link
              to="/play"
              search={{ mode: "savage" as const, level: 1 }}
              className="flex flex-col justify-end rounded-2xl border border-destructive/60 bg-destructive/15 p-2.5 transition-transform active:scale-[0.98]"
            >
              <span className="text-xl">🔥</span>
              <span className="text-sm font-bold leading-tight text-foreground">Savage</span>
              <span className="text-[10px] text-muted-foreground">Elites only</span>
            </Link>
          ) : (
            <LockedTile icon="🔥" label="Savage" need="Clear Campaign 10" />
          )}

          {cleared(25) ? (
            <Link
              to="/play"
              search={{ mode: "supersavage" as const, level: 1 }}
              className="flex flex-col justify-end rounded-2xl border border-destructive/70 bg-destructive/25 p-2.5 transition-transform active:scale-[0.98]"
            >
              <span className="text-xl">☠</span>
              <span className="text-sm font-bold leading-tight text-foreground">Super</span>
              <span className="text-[10px] text-muted-foreground">Mega bosses</span>
            </Link>
          ) : (
            <LockedTile icon="☠" label="Super" need="Clear Campaign 25" />
          )}

          <Link
            to="/labyrinth"
            className="flex flex-col justify-end rounded-2xl border border-chart-4/60 bg-chart-4/10 p-2.5 transition-transform active:scale-[0.98]"
          >
            <span className="text-xl">🌀</span>
            <span className="text-sm font-bold leading-tight text-foreground">
              Labyrinth <span className="text-[9px] font-semibold lowercase text-chart-4">beta</span>
            </span>
            <span className="text-[10px] text-muted-foreground">Maze run</span>
          </Link>

          <Link
            to="/merge"
            className="col-span-3 flex items-center gap-2 rounded-2xl border border-chart-2/60 bg-chart-2/10 p-2.5 transition-transform active:scale-[0.98]"
          >
            <span className="text-xl">🧩</span>
            <span className="text-sm font-bold leading-tight text-foreground">
              Hollow Bazaar{" "}
              <span className="text-[9px] font-semibold lowercase text-chart-2">beta</span>
            </span>
            <span className="text-[10px] text-muted-foreground">Merge relics · fill orders for gold</span>
          </Link>

        </nav>

        {/* how the game is shown and how the hero aims */}
        <section className="mt-2 rounded-2xl border border-primary/40 bg-card/60 p-2.5">
          <h2 className="mb-2 text-[10px] font-bold uppercase tracking-widest text-primary">View &amp; aiming</h2>
          <PlayOptions />
        </section>

        {/* side rail: shop, collection, codex and options as compact icon tiles */}
        <div className="mt-2 grid grid-cols-5 gap-2">
          {[
            { to: "/shop", icon: "🛒", label: "Shop", req: 3 },
            { to: "/collection", icon: "📦", label: "Vault", req: 1 },
            { to: "/challenges", icon: "🏅", label: "Tasks", req: 0 },
            { to: "/story", icon: "📖", label: "Codex", req: 1 },
            { to: "/settings", icon: "⚙", label: "Options", req: 0 },
          ].map((t) =>
            cleared(t.req) ? (
              <Link
                key={t.to}
                to={t.to}
                className="flex flex-col items-center gap-0.5 rounded-xl border border-border/60 bg-card/70 py-2 transition-transform active:scale-95"
              >
                <span className="text-lg">{t.icon}</span>
                <span className="text-[10px] font-semibold text-muted-foreground">{t.label}</span>
              </Link>
            ) : (
              <div
                key={t.to}
                aria-disabled
                title={`Clear Campaign ${t.req}`}
                className="flex flex-col items-center gap-0.5 rounded-xl border border-border/40 bg-muted/30 py-2 opacity-50"
              >
                <span className="text-lg">🔒</span>
                <span className="text-[10px] font-semibold text-muted-foreground">Lv {t.req}</span>
              </div>
            ),
          )}
        </div>



        <section className="mt-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-primary">
            <img src={xpArt} alt="" width={16} height={16} className="size-4" />
            Equipped weapon
          </h2>
          <div className="space-y-2">
            {WEAPONS.map((w) => {
              const p = profile.weapons[w.id];
              const selected = profile.selectedWeapon === w.id;
              return (
                <button
                  key={w.id}
                  disabled={!p.unlocked}
                  onClick={() => update((prev) => ({ ...prev, selectedWeapon: w.id }))}
                  className={`hr-panel w-full p-3 text-left transition-transform active:scale-[0.99] ${
                    selected ? "ring-2 ring-primary" : ""
                  } ${p.unlocked ? "" : "opacity-40"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold" style={{ color: w.color }}>
                      {w.name}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {p.unlocked ? `Lv. ${p.level}` : `${w.price.toLocaleString()}g in shop`}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      Strength {w.power}/10
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${w.power * 10}%`, background: w.color }}
                      />
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{w.desc}</p>
                  {p.unlocked && (
                    <>
                      <Gauge
                        value={p.xp}
                        max={weaponXpToNext(p.level)}
                        variant="weapon"
                        height="h-2"
                        className="mt-2"
                      />
                      <p className="mt-1 font-mono text-[10px] text-primary">
                        Form {formFromWeaponLevel(p.level) + 1}:{" "}
                        {w.forms[formFromWeaponLevel(p.level)]} · {p.xp}/{weaponXpToNext(p.level)}{" "}
                        xp
                      </p>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          onClick={() => setGuide(true)}
          className="hr-btn mt-4 w-full justify-center text-base"
        >
          How to Play
        </button>


        <p className="mt-5 text-center text-xs text-muted-foreground">
          Fighting with the {wd.name} at level {wp.level}. Best survival:{" "}
          {Math.floor(profile.bestSurvivalTime / 60)}m {Math.floor(profile.bestSurvivalTime % 60)}s
          · Best savage wave: {profile.bestSavageWave ?? 0}
        </p>
      </main>
    </>
  );
}
