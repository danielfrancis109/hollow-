import { createFileRoute, Link } from "@tanstack/react-router";
import coinArt from "@/assets/pickup-coin.png";
import { useProfile } from "@/hooks/use-profile";
import { Button } from "@/components/ui/button";
import { PageBackdrop } from "@/components/game/ui";
import { ChallengesPanel } from "@/components/game/ChallengesPanel";

export const Route = createFileRoute("/challenges")({
  head: () => ({
    meta: [
      { title: "Daily & Weekly Challenges — Hollow Run" },
      {
        name: "description",
        content:
          "Complete rotating daily and weekly objectives in Hollow Run — kills, bosses, waves and score — for gold rewards from 500 up to 5,000.",
      },
      { property: "og:title", content: "Daily & Weekly Challenges — Hollow Run" },
      {
        property: "og:description",
        content: "Rotating objectives paying 500 to 5,000 gold.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Challenges,
});

function Challenges() {
  const { profile } = useProfile();
  if (!profile) return <div className="min-h-[100dvh] bg-background" />;

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-5 pb-10 pt-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black tracking-tight text-foreground drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">
            Challenges
          </h1>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-sm text-chart-4">
              <img src={coinArt} alt="" width={18} height={18} className="size-4.5" />
              {profile.coins.toLocaleString()}
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link to="/collection">Back</Link>
            </Button>
          </div>
        </div>
        <div className="mt-3">
          <ChallengesPanel />
        </div>
      </main>
    </>
  );
}
