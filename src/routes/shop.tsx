import { createFileRoute, Link } from "@tanstack/react-router";
import { SHOP_UPGRADES, WEAPONS, WEAPON_PATHS, type WeaponId } from "@/game/config";
import { RELICS } from "@/game/relics";
import { PageBackdrop } from "@/components/game/ui";
import coinArt from "@/assets/pickup-coin.png";
import { weaponIcon } from "@/game/sprites";

import { useProfile } from "@/hooks/use-profile";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Armoury & Upgrades — Hollow Run" },
      {
        name: "description",
        content:
          "Spend the gold you looted in Hollow Run on new weapons and permanent upgrades: vitality, precision, scavenging range and move speed.",
      },
      { property: "og:title", content: "Armoury & Upgrades — Hollow Run" },
      {
        property: "og:description",
        content: "Unlock weapons and buy permanent stat ranks with looted gold.",
      },
    ],
  }),
  component: Shop,
});

/** Shop sections open up as the campaign is cleared. */
function Locked({ level }: { level: number }) {
  return (
    <div className="hr-panel mt-2 flex items-center gap-2 p-3 text-xs text-muted-foreground">
      <span className="text-base">🔒</span>
      Clear campaign level {level} to unlock this section.
    </div>
  );
}

function Shop() {
  const { profile, update } = useProfile();
  if (!profile) return <div className="min-h-[100dvh] bg-background" />;
  const cleared = Math.max(0, (profile.unlockedLevel ?? 1) - 1);

  return (
    <><PageBackdrop /><main className="mx-auto min-h-[100dvh] max-w-md px-5 pb-10 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-foreground drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">Armoury</h1>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 font-mono text-sm text-chart-4">
            <img src={coinArt} alt="" width={18} height={18} className="size-4.5" />
            {profile.coins.toLocaleString()}
          </span>
          <Button asChild variant="ghost" size="sm">
            <Link to="/menu">Back</Link>
          </Button>
        </div>
      </div>

      <h2 className="mt-5 text-xs font-bold uppercase tracking-widest text-primary">Weapons</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {WEAPONS.filter((w) => w.price > 0).map((w) => {
          const p = profile.weapons[w.id];
          const affordable = profile.coins >= w.price;
          const icon = weaponIcon(w.id);
          return (
            <div key={w.id} className="hr-panel flex flex-col p-3">
              <div
                className="relative mx-auto flex size-20 items-center justify-center rounded-xl border"
                style={{
                  borderColor: p.unlocked ? w.color : "hsl(var(--border) / 0.6)",
                  background: `radial-gradient(circle at 50% 40%, ${w.color}33, transparent 70%)`,
                }}
              >
                {icon ? (
                  <img
                    src={icon}
                    alt={w.name}
                    loading="lazy"
                    width={72}
                    height={72}
                    className={`size-16 object-contain ${p.unlocked ? "" : "opacity-45 grayscale"}`}
                  />
                ) : (
                  <span className="text-2xl">⚔</span>
                )}
              </div>
              <span className="mt-2 text-center text-sm font-bold" style={{ color: w.color }}>
                {w.name}
              </span>
              <p className="mt-1 line-clamp-2 text-center text-[11px] text-muted-foreground">{w.desc}</p>
              <div className="mt-2">
                {p.unlocked ? (
                  <p className="text-center font-mono text-[11px] text-chart-2">Owned · Lv. {p.level}</p>
                ) : (
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!affordable}
                    onClick={() =>
                      update((prev) => ({
                        ...prev,
                        coins: prev.coins - w.price,
                        weapons: { ...prev.weapons, [w.id]: { ...prev.weapons[w.id], unlocked: true } },
                      }))
                    }
                  >
                    {w.price.toLocaleString()}g
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>


      <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">Weapon upgrade paths</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Field gear for survival runs only. Nodes you buy are consumed by your next survival run and
        burn out afterwards — they never carry into the campaign.
      </p>
      {cleared < 6 ? <Locked level={6} /> : null}
      <div className={`mt-2 space-y-3 ${cleared < 6 ? "hidden" : ""}`}>
        {WEAPONS.filter((w) => profile.weapons[w.id]?.unlocked).map((w) => {
          const owned = profile.weaponPaths?.[w.id] ?? [];
          return (
            <div key={w.id} className="hr-panel p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold" style={{ color: w.color }}>
                  {w.name}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {owned.length}/6 nodes
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {WEAPON_PATHS[w.id as WeaponId].map((branch) => {
                  const nextIndex = branch.nodes.findIndex((n) => !owned.includes(n.id));
                  return (
                    <div key={branch.id} className="rounded-md bg-background/50 p-2">
                      <p className="text-[11px] font-semibold text-foreground">{branch.name}</p>
                      <div className="mt-1 space-y-1">
                        {branch.nodes.map((n, i) => {
                          const bought = owned.includes(n.id);
                          const isNext = i === nextIndex;
                          const affordable = profile.coins >= n.cost;
                          return (
                            <div key={n.id} className="text-[10px] leading-tight">
                              <div className="flex items-center justify-between gap-1">
                                <span className={bought ? "text-chart-2" : "text-foreground"}>
                                  {bought ? "✓ " : ""}
                                  {n.name}
                                </span>
                                {!bought && (
                                  <Button
                                    size="sm"
                                    variant={isNext ? "default" : "ghost"}
                                    className="h-6 px-2 text-[10px]"
                                    disabled={!isNext || !affordable}
                                    onClick={() =>
                                      update((prev) => ({
                                        ...prev,
                                        coins: prev.coins - n.cost,
                                        weaponPaths: {
                                          ...prev.weaponPaths,
                                          [w.id]: [...(prev.weaponPaths?.[w.id] ?? []), n.id],
                                        },
                                      }))
                                    }
                                  >
                                    {n.cost}g
                                  </Button>
                                )}
                              </div>
                              <p className="text-muted-foreground">{n.desc}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">Legendary relics</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Rare, expensive gear that changes how a survival run plays. Owned relics are always active.
      </p>
      {cleared < 10 ? <Locked level={10} /> : null}
      <div className={`mt-2 space-y-2 ${cleared < 10 ? "hidden" : ""}`}>
        {RELICS.map((r) => {
          const owned = (profile.relics ?? []).includes(r.id);
          const affordable = profile.coins >= r.price;
          return (
            <div
              key={r.id}
              className="rounded-lg border bg-card p-3"
              style={{ borderColor: owned ? r.color : "hsl(var(--border) / 0.6)" }}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold" style={{ color: r.color }}>
                  {r.icon} {r.name}
                </span>
                {owned ? (
                  <span className="font-mono text-[11px] text-chart-2">Equipped</span>
                ) : (
                  <Button
                    size="sm"
                    disabled={!affordable}
                    onClick={() =>
                      update((prev) => ({
                        ...prev,
                        coins: prev.coins - r.price,
                        relics: [...(prev.relics ?? []), r.id],
                      }))
                    }
                  >
                    {r.price.toLocaleString()}g
                  </Button>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{r.desc}</p>
            </div>
          );
        })}
      </div>

      <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">Permanent upgrades</h2>

      {cleared < 4 ? <Locked level={4} /> : null}
      <div className={`mt-2 space-y-2 ${cleared < 4 ? "hidden" : ""}`}>
        {SHOP_UPGRADES.map((u) => {
          const rank = profile.upgrades[u.id];
          const maxed = rank >= u.max;
          const cost = u.cost();
          return (
            <div key={u.id} className="hr-panel p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{u.name}</span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {rank}/{u.max}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{u.desc}</p>
              <Button
                size="sm"
                className="mt-2"
                disabled={maxed || profile.coins < cost}
                onClick={() =>
                  update((prev) => ({
                    ...prev,
                    coins: prev.coins - cost,
                    upgrades: { ...prev.upgrades, [u.id]: prev.upgrades[u.id] + 1 },
                  }))
                }
              >
                {maxed ? "Maxed" : `Upgrade · ${cost}g`}
              </Button>
            </div>
          );
        })}
      </div>
    </main></>
  );
}
