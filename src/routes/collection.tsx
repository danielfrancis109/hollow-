import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ATTACK_FORMS,
  BOONS,
  CHEST_TIERS,
  WEAPONS,
  boonById,
  type ChestTier,
} from "@/game/config";
import { EVOLUTIONS } from "@/game/evolutions";
import { rollChest, type ChestReward } from "@/game/loot";
import { applyHeroXp } from "@/game/storage";
import { PageBackdrop } from "@/components/game/ui";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChallengesPanel } from "@/components/game/ChallengesPanel";
import { Glossary } from "@/components/game/Glossary";


const weaponName = (id: string) => WEAPONS.find((w) => w.id === id)?.name ?? id;
const formName = (id: string) => ATTACK_FORMS.find((f) => f.id === id)?.name ?? id;

export const Route = createFileRoute("/collection")({
  head: () => ({
    meta: [
      { title: "Collection & Records — Hollow Run" },
      {
        name: "description",
        content:
          "Review every relic pulled from Hollow Run's chests, your survival records, the bestiary of minions and every weapon evolution recipe.",
      },
      { property: "og:title", content: "Collection & Records — Hollow Run" },
      {
        property: "og:description",
        content: "Chest relics, survival records, bestiary, attack forms and weapon evolutions.",
      },
    ],
  }),
  component: Collection,
});

function Collection() {
  const { profile, update } = useProfile();
  const [opened, setOpened] = useState<{ tier: ChestTier; reward: ChestReward } | null>(null);
  if (!profile) return <div className="min-h-[100dvh] bg-background" />;
  const totalBoons = Object.values(profile.boons ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  const chests = profile.chests ?? {};
  const totalChests = Object.values(chests).reduce((a, b) => a + (b ?? 0), 0);

  const openChest = (tier: ChestTier) => {
    if ((chests[tier] ?? 0) <= 0) return;
    const reward = rollChest(tier);
    setOpened({ tier, reward });
    update((p) => {
      const hero = applyHeroXp(p.heroLevel, p.heroXp, reward.xp);
      const bag = { ...(p.boons ?? {}) };
      for (const id of reward.boons) bag[id] = (bag[id] ?? 0) + 1;
      return {
        ...p,
        coins: p.coins + reward.coins,
        heroLevel: hero.level,
        heroXp: hero.xp,
        boons: bag,
        chests: { ...(p.chests ?? {}), [tier]: Math.max(0, (p.chests?.[tier] ?? 0) - 1) },
      };
    });
  };

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-5 pb-10 pt-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black tracking-tight text-foreground drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">
            Collection
          </h1>
          <Button asChild variant="ghost" size="sm">
            <Link to="/menu">Back</Link>
          </Button>
        </div>

        <Tabs defaultValue="records" className="mt-4">
          <TabsList className="grid w-full grid-cols-6 text-[9px]">
            <TabsTrigger value="records">Records</TabsTrigger>
            <TabsTrigger value="challenges">Tasks</TabsTrigger>
            <TabsTrigger value="chests">Chests</TabsTrigger>
            <TabsTrigger value="forms">Forms</TabsTrigger>
            <TabsTrigger value="evolve">Evolve</TabsTrigger>
            <TabsTrigger value="glossary">Codex</TabsTrigger>
          </TabsList>

          {/* ---------- daily & weekly challenges ---------- */}
          <TabsContent value="challenges" className="mt-4">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-primary">
              Daily &amp; weekly challenges
            </h2>
            <ChallengesPanel />
          </TabsContent>

          {/* ---------- records + perk bin ---------- */}
          <TabsContent value="records" className="mt-4">
            <section className="grid grid-cols-2 gap-2 hr-panel p-3 font-mono text-xs">
              <span className="text-muted-foreground">Best survival time</span>
              <span className="text-right">
                {Math.floor(profile.bestSurvivalTime / 60)}m{" "}
                {Math.floor(profile.bestSurvivalTime % 60)}s
              </span>
              <span className="text-muted-foreground">Best survival score</span>
              <span className="text-right">{profile.bestSurvivalScore}</span>
              <span className="text-muted-foreground">Levels cleared</span>
              <span className="text-right">{Object.keys(profile.stars).length}</span>
              <span className="text-muted-foreground">Total stars</span>
              <span className="text-right">
                {Object.values(profile.stars).reduce((a, b) => a + b, 0)}
              </span>
            </section>

            <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-primary">
              Perk bin ({totalBoons})
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Chests award campaign perks based on your score and the secrets you uncovered. Equip
              them on the campaign screen — shop gear stays in survival.
            </p>
            {totalBoons === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Empty. Finish a level or survival run to open your first chest.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {BOONS.filter((b) => (profile.boons?.[b.id] ?? 0) > 0).map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between hr-panel px-3 py-2 text-xs"
                  >
                    <span>
                      <span className="block font-semibold" style={{ color: b.color }}>
                        {b.name}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">{b.desc}</span>
                    </span>
                    <span className="font-mono text-foreground">×{profile.boons?.[b.id] ?? 0}</span>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          {/* ---------- chests ---------- */}
          <TabsContent value="chests" className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary">
              Sealed chests ({totalChests})
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Chests earned from runs stay sealed until you open them. Each roll gives gold or hero
              XP most of the time, and a campaign perk when you're lucky.
            </p>
            <ul className="mt-2 space-y-1 text-xs">
              {(Object.keys(CHEST_TIERS) as ChestTier[]).map((k) => {
                const held = chests[k] ?? 0;
                const t = CHEST_TIERS[k];
                return (
                  <li key={k} className="flex items-center gap-2 hr-panel px-3 py-2">
                    <span className="flex-1">
                      <span className="block font-semibold" style={{ color: t.color }}>
                        {t.name} ×{held}
                      </span>
                      <span className="block font-mono text-[10px] text-muted-foreground">
                        {t.rolls[0]}–{t.rolls[1]} rolls · {t.coins[0]}–{t.coins[1]}g · {t.xp[0]}–
                        {t.xp[1]} xp
                      </span>
                    </span>
                    <Button size="sm" disabled={held <= 0} onClick={() => openChest(k)}>
                      Open
                    </Button>
                  </li>
                );
              })}
            </ul>

            {opened && (
              <div
                className="mt-2 rounded-lg border p-3 text-xs"
                style={{ borderColor: CHEST_TIERS[opened.tier].color }}
              >
                <p className="font-semibold" style={{ color: CHEST_TIERS[opened.tier].color }}>
                  {CHEST_TIERS[opened.tier].name} opened
                </p>
                <p className="mt-1 font-mono text-chart-4">
                  +{opened.reward.coins} gold · +{opened.reward.xp} hero xp
                </p>
                {opened.reward.boons.length > 0 ? (
                  <ul className="mt-1 space-y-0.5">
                    {opened.reward.boons.map((id, i) => (
                      <li key={i} style={{ color: boonById(id).color }}>
                        {boonById(id).name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted-foreground">No perks this time.</p>
                )}
              </div>
            )}
          </TabsContent>

          {/* ---------- attack forms ---------- */}
          <TabsContent value="forms" className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary">
              Attack forms (survival pickups)
            </h2>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {ATTACK_FORMS.map((f) => (
                <li key={f.id} className="hr-panel px-3 py-2">
                  <span className="text-foreground">{f.name}</span> — {f.desc}
                </li>
              ))}
            </ul>
          </TabsContent>

          {/* ---------- weapon evolutions ---------- */}
          <TabsContent value="evolve" className="mt-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-primary">
              Weapon evolutions
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Push a weapon to its late form while stacking the right attack form and it transforms
              mid-run into an ultimate version.
            </p>
            <ul className="mt-2 space-y-1">
              {EVOLUTIONS.map((e) => (
                <li key={e.id} className="hr-panel px-3 py-2 text-xs">
                  <span className="block font-semibold" style={{ color: e.color }}>
                    {e.name}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">{e.desc}</span>
                  <span className="mt-1 block font-mono text-[10px] text-muted-foreground">
                    {weaponName(e.weapon)} · form {e.form + 1}+ · {formName(e.requires)} ×{e.stacks}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-chart-4">
                    ×{e.bonus.dmg} dmg · ×{e.bonus.cd} cooldown · +{e.bonus.count} shots · +
                    {e.bonus.pierce} pierce
                  </span>
                </li>
              ))}
            </ul>
          </TabsContent>

          {/* ---------- glossary of everything encountered ---------- */}
          <TabsContent value="glossary" className="mt-4">
            <Glossary profile={profile} />
          </TabsContent>

        </Tabs>
      </main>
    </>
  );
}
