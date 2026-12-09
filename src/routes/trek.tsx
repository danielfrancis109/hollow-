import { createFileRoute, Link } from "@tanstack/react-router";
import { TREK_LEVELS } from "@/game/trek";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { PageBackdrop } from "@/components/game/ui";
import { spriteUrl } from "@/game/sprites";

export const Route = createFileRoute("/trek")({
  head: () => ({
    meta: [
      { title: "The Long Trek — Hollow Run" },
      {
        name: "description",
        content:
          "March east across fifteen Long Trek stages in Hollow Run, cracking road chests, outrunning meaner monsters and felling a guardian at every finish line.",
      },
      { property: "og:title", content: "The Long Trek — Hollow Run" },
      {
        property: "og:description",
        content:
          "Fifteen side-scrolling journeys, hidden road chests, and a Mega Boss purse every fifth stage.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrekMap,
});

function TrekMap() {
  const { profile } = useProfile();
  if (!profile) return <div className="min-h-[100dvh] bg-background" />;
  const unlocked = profile.unlockedTrek ?? 1;
  const cleared = profile.trekCleared ?? [];

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-5 pb-10 pt-8">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h1 className="truncate text-2xl font-black tracking-tight text-foreground drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">
            The Long Trek
          </h1>
          <Button asChild variant="ghost" size="sm">
            <Link to="/menu">Back</Link>
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep marching east. Chests line the road — some far off it — and the monsters get worse the
          closer the finish line gets. A guardian waits at the far end of every stage; every fifth
          stage ends with a Mega Boss and a huge purse of gold.
        </p>

        <ol className="mt-5 space-y-2">
          {TREK_LEVELS.map((lvl) => {
            const open = lvl.index <= unlocked;
            const done = cleared.includes(lvl.index);
            return (
              <li key={lvl.index}>
                {open ? (
                  <Link
                    to="/play"
                    search={{ mode: "trek" as const, level: lvl.index }}
                    className="hr-panel flex items-center gap-3 p-3 transition-transform hover:ring-1 hover:ring-primary active:scale-[0.99]"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/20 font-mono text-sm font-bold text-foreground">
                      {lvl.index}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {lvl.name}
                      </span>
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        {Math.round(lvl.distance / 100)}m · {lvl.chests} chests ·{" "}
                        {lvl.mega ? "MEGA BOSS" : "guardian"}
                      </span>
                      <span className="block font-mono text-[10px] text-chart-4">
                        {done ? "✓ " : "🎁 "}
                        {lvl.gold[0].toLocaleString()}–{lvl.gold[1].toLocaleString()} gold
                      </span>
                    </span>
                    <img
                      src={spriteUrl(lvl.boss)}
                      alt=""
                      width={40}
                      height={40}
                      className="size-10 shrink-0 object-contain"
                    />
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
      </main>
    </>
  );
}
