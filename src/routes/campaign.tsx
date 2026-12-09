import { createFileRoute, Link } from "@tanstack/react-router";
import { BOONS, LEVELS } from "@/game/config";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { HEROES, heroById } from "@/game/heroes";
import { spriteUrl } from "@/game/sprites";
import { PageBackdrop } from "@/components/game/ui";
import { VAULT_CHESTS, vaultChestById, vaultPerkById } from "@/game/vault";
import { ItemGallery } from "@/components/game/ItemGallery";
import { useState } from "react";

export const Route = createFileRoute("/campaign")({
  head: () => ({
    meta: [
      { title: "Campaign Levels — Hollow Run" },
      {
        name: "description",
        content:
          "Fight through twelve arena levels of Hollow Run. Each one hides caches with coins, XP, power-ups and weapon upgrades, and ends in a loot chest.",
      },
      { property: "og:title", content: "Campaign Levels — Hollow Run" },
      {
        property: "og:description",
        content: "Twelve arena levels with hidden caches, wave bosses and tiered loot chests.",
      },
    ],
  }),
  component: CampaignMap,
});

function CampaignMap() {
  const { profile, update } = useProfile();
  if (!profile) return <div className="min-h-[100dvh] bg-background" />;
  const equipped = profile.equippedBoons ?? [];
  const totalBoons = Object.values(profile.boons ?? {}).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <><PageBackdrop /><main className="mx-auto min-h-[100dvh] max-w-md px-5 pb-10 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight text-foreground drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">Campaign</h1>
        <Button asChild variant="ghost" size="sm">
          <Link to="/menu">Back</Link>
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Twenty-eight themed levels. Every 5th wave is a boss wave, and each level introduces something new.
        Clear one for the first time to claim its unique reward.
      </p>

      <section className="hr-panel mt-4 p-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-primary">Choose your hero</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {HEROES.map((h) => {
            const active = (profile.hero ?? "kael") === h.id;
            return (
              <button
                key={h.id}
                onClick={() => update((p) => ({ ...p, hero: h.id }))}
                className={`rounded-xl border p-2 text-left transition-colors ${
                  active ? "border-primary bg-primary/15" : "border-border/60 bg-card/70"
                }`}
              >
                <img
                  src={spriteUrl(h.art)}
                  alt={h.name}
                  width={64}
                  height={64}
                  className="mx-auto size-16 object-contain"
                />
                <span className="mt-1 block text-center text-sm font-bold" style={{ color: h.color }}>
                  {h.name}
                </span>
                <span className="block text-center text-[10px] text-muted-foreground">{h.title}</span>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{h.desc}</p>
              </button>
            );
          })}
        </div>
        <label className="mt-3 block text-[11px] font-bold uppercase tracking-widest text-primary">
          Name your hero
        </label>
        <input
          value={profile.heroName ?? ""}
          onChange={(e) => update((p) => ({ ...p, heroName: e.target.value.slice(0, 16) }))}
          placeholder={heroById(profile.hero ?? "kael").name}
          className="mt-1 w-full rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </section>

      <section className="hr-panel mt-3 p-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-primary">
          Chest perks · bin ({totalBoons})
        </h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Won from level chests. Equip up to 3 — they are spent on the next campaign level.
        </p>
        {totalBoons === 0 ? (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Empty. Clear a level with a strong score and hidden caches to earn better chests.
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {BOONS.filter((b) => (profile.boons?.[b.id] ?? 0) > 0).map((b) => {
              const held = profile.boons?.[b.id] ?? 0;
              const on = equipped.includes(b.id);
              return (
                <li key={b.id}>
                  <button
                    onClick={() =>
                      update((p) => {
                        const cur = p.equippedBoons ?? [];
                        if (cur.includes(b.id))
                          return { ...p, equippedBoons: cur.filter((x) => x !== b.id) };
                        if (cur.length >= 3) return p;
                        return { ...p, equippedBoons: [...cur, b.id] };
                      })
                    }
                    className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left ${
                      on ? "border-primary bg-primary/15" : "border-border/60 bg-card/70"
                    }`}
                  >
                    <span className="flex-1">
                      <span className="block text-xs font-semibold" style={{ color: b.color }}>
                        {b.name} ×{held}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">{b.desc}</span>
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {on ? "EQUIPPED" : "EQUIP"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <VaultSection />




      <ol className="mt-5 space-y-2">
        {LEVELS.map((lvl) => {
          const unlocked = lvl.index <= profile.unlockedLevel;
          const stars = profile.stars[lvl.index] ?? 0;
          const claimed = (profile.levelRewards ?? []).includes(lvl.index);
          const rating = stars >= 3 ? "Gold" : stars === 2 ? "Silver" : stars === 1 ? "Bronze" : null;
          return (
            <li key={lvl.index}>
              {unlocked ? (
                <Link
                  to="/play"
                  search={{ mode: "campaign" as const, level: lvl.index }}
                  className="flex items-center gap-3 hr-panel p-3 transition-transform hover:ring-1 hover:ring-primary active:scale-[0.99]"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/20 font-mono text-sm font-bold text-foreground">
                    {lvl.index}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-foreground">{lvl.name}</span>
                    <span className="block text-[11px] text-primary">{lvl.intro}</span>
                    <span className="block font-mono text-[11px] text-muted-foreground">
                      {lvl.waves.length} waves · boss wave {lvl.waves.length} · {lvl.secrets} hidden ·
                      par {lvl.parTime}s
                    </span>
                    <span className="block font-mono text-[10px] text-chart-4">
                      {claimed ? "✓ " : "🎁 "}
                      {lvl.reward}
                    </span>
                  </span>
                  <span className="text-right text-sm text-chart-4">
                    <span className="block">
                      {"★".repeat(stars)}
                      <span className="text-muted-foreground">{"☆".repeat(3 - stars)}</span>
                    </span>
                    {rating && (
                      <span className="block font-mono text-[10px] text-muted-foreground">{rating}</span>
                    )}
                  </span>
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-card/40 p-3 opacity-50">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary font-mono text-sm">
                    {lvl.index}
                  </span>
                  <span className="flex-1 text-sm">Locked</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>

    </main></>
  );
}

/** Earned campaign chests: open them, then equip up to 2 one-time relics. */
function VaultSection() {
  const { profile, update } = useProfile();
  const [showItems, setShowItems] = useState(false);
  if (!profile) return null;
  const chests = profile.vaultChests ?? {};
  const held = Object.entries(chests).filter(([, n]) => (n ?? 0) > 0);
  const perks = profile.vaultPerks ?? {};
  const equipped = profile.equippedPerks ?? [];
  const ownedPerks = Object.entries(perks).filter(([, n]) => (n ?? 0) > 0);

  const openChest = (id: string) => {
    const def = vaultChestById(id);
    if (!def) return;
    update((p) => ({
      ...p,
      vaultChests: { ...(p.vaultChests ?? {}), [id]: Math.max(0, (p.vaultChests?.[id] ?? 0) - 1) },
      vaultPerks: { ...(p.vaultPerks ?? {}), [def.perk]: (p.vaultPerks?.[def.perk] ?? 0) + 1 },
    }));
  };

  return (
    <section className="hr-panel mt-3 p-3">
      <h2 className="text-xs font-bold uppercase tracking-widest text-chart-4">
        Campaign Vault · earned chests
      </h2>
      <p className="mt-1 text-[11px] text-muted-foreground">
        From level 10 onward every first clear seals a chest here. Each holds one single-use relic —
        equip up to 2 and they are spent on your next campaign level.
      </p>

      {held.length === 0 ? (
        <p className="mt-2 text-[11px] text-muted-foreground">
          No sealed chests yet. Clear level {VAULT_CHESTS[0].level} to earn your first.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {held.map(([id, n]) => {
            const def = vaultChestById(id);
            if (!def) return null;
            const perk = vaultPerkById(def.perk);
            return (
              <li key={id}>
                <button
                  onClick={() => openChest(id)}
                  className="flex w-full items-center gap-2 rounded-lg border border-chart-4/50 bg-card/70 px-3 py-2 text-left"
                >
                  <span className="text-lg">🎁</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold" style={{ color: def.color }}>
                      {def.name} ×{n}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {def.desc} Holds: {perk?.name}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-chart-4">OPEN</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h3 className="mt-3 text-[11px] font-bold uppercase tracking-widest text-primary">
        Relics ({equipped.length}/2 equipped)
      </h3>
      {ownedPerks.length === 0 ? (
        <p className="mt-1 text-[11px] text-muted-foreground">Open a chest to claim a relic.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {ownedPerks.map(([id, n]) => {
            const perk = vaultPerkById(id);
            if (!perk) return null;
            const on = equipped.includes(id);
            return (
              <li key={id}>
                <button
                  onClick={() =>
                    update((p) => {
                      const cur = p.equippedPerks ?? [];
                      if (cur.includes(id))
                        return { ...p, equippedPerks: cur.filter((x) => x !== id) };
                      if (cur.length >= 2) return p;
                      return { ...p, equippedPerks: [...cur, id] };
                    })
                  }
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left ${
                    on ? "border-primary bg-primary/15" : "border-border/60 bg-card/70"
                  }`}
                >
                  <span className="text-base" style={{ color: perk.color }}>
                    {perk.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold" style={{ color: perk.color }}>
                      {perk.name} ×{n}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">{perk.desc}</span>
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {on ? "EQUIPPED" : "EQUIP"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <h3 className="mt-4 text-[11px] font-bold uppercase tracking-widest text-chart-4">
        Item catalogue
      </h3>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Every pickup in the game — power-ups, mythic relics, perks, attack forms, vault relics,
        boons, upgrades and weapons.
      </p>
      <button
        onClick={() => setShowItems((v) => !v)}
        className="mt-2 w-full rounded-lg border border-chart-4/50 bg-card/70 px-3 py-2 text-left font-mono text-[10px] text-chart-4"
      >
        {showItems ? "HIDE ALL PICKUPS" : "VIEW ALL PICKUPS"}
      </button>
      {showItems && (
        <div className="mt-3 max-h-[60vh] overflow-y-auto pr-1">
          <ItemGallery />
        </div>
      )}
    </section>
  );
}
