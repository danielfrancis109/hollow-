import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { STORY, type StoryChapter } from "@/game/story";
import { useProfile } from "@/hooks/use-profile";
import { PageBackdrop } from "@/components/game/ui";

import artCore from "@/assets/story-core.jpg";
import artVoidKing from "@/assets/story-voidking.jpg";
import artShattering from "@/assets/story-shattering.jpg";
import artGuardians from "@/assets/story-guardians.jpg";
import artBearer from "@/assets/story-bearer.jpg";
import artPlains from "@/assets/story-plains.jpg";
import artFragmentGuardian from "@/assets/story-fragment-guardian.jpg";
import artWeapons from "@/assets/story-weapons.jpg";
import artDevourer from "@/assets/story-devourer.jpg";
import artMegabosses from "@/assets/story-megabosses.jpg";
import artChoice from "@/assets/story-choice.jpg";

const ART: Record<string, string> = {
  "story-core": artCore,
  "story-voidking": artVoidKing,
  "story-shattering": artShattering,
  "story-guardians": artGuardians,
  "story-bearer": artBearer,
  "story-plains": artPlains,
  "story-fragment-guardian": artFragmentGuardian,
  "story-weapons": artWeapons,
  "story-devourer": artDevourer,
  "story-megabosses": artMegabosses,
  "story-choice": artChoice,
};

export const Route = createFileRoute("/story")({
  head: () => ({
    meta: [
      { title: "Story Codex — Hollow Run" },
      {
        name: "description",
        content:
          "Read the Hollow Run codex: the shattering of the living Core, the Void King, the Fragment Bearer and the awakening of the Devourer. New chapters unlock as you clear campaign levels.",
      },
      { property: "og:title", content: "Story Codex — Hollow Run" },
      {
        property: "og:description",
        content:
          "An illustrated storybook that unfolds chapter by chapter as you push deeper into the campaign.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StoryScreen,
});

function StoryScreen() {
  const { profile } = useProfile();
  const [open, setOpen] = useState<StoryChapter | null>(null);
  const [page, setPage] = useState(0);

  if (!profile) return <div className="min-h-[100dvh] bg-background" />;

  const cleared = Math.max(0, (profile.unlockedLevel ?? 1) - 1);
  const savage = profile.bestSavageWave ?? 0;
  const isUnlocked = (c: StoryChapter) =>
    cleared >= c.unlockLevel && (c.savageWave === undefined || savage >= c.savageWave);

  if (open) {
    const last = open.pages.length - 1;
    return (
      <>
        <PageBackdrop />
        <main className="mx-auto min-h-[100dvh] max-w-md px-4 pb-10 pt-5">
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="hr-btn mb-3 justify-center text-sm"
          >
            ← Close book
          </button>
          <article className="hr-panel overflow-hidden p-0">
            <img
              src={ART[open.art]}
              alt={open.title}
              width={1024}
              height={576}
              loading="lazy"
              className="h-44 w-full object-cover"
            />
            <div className="p-4">
              <h1 className="text-lg font-black text-primary">
                Chapter {open.id} · {open.title}
              </h1>
              <p className="mt-3 min-h-32 text-sm leading-relaxed text-foreground">
                {open.pages[page]}
              </p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                  className="hr-btn justify-center px-4 text-sm disabled:opacity-40"
                >
                  ◀ Prev
                </button>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {page + 1} / {open.pages.length}
                </span>
                <button
                  type="button"
                  disabled={page === last}
                  onClick={() => setPage((p) => p + 1)}
                  className="hr-btn hr-btn-primary justify-center px-4 text-sm disabled:opacity-40"
                >
                  Next ▶
                </button>
              </div>
            </div>
          </article>
        </main>
      </>
    );
  }

  return (
    <>
      <PageBackdrop />
      <main className="mx-auto min-h-[100dvh] max-w-md px-4 pb-10 pt-5">
        <header className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-black tracking-wide text-primary">Story Codex</h1>
          <Link to="/menu" className="hr-btn px-3 py-1.5 text-xs">
            Menu
          </Link>
        </header>
        <p className="mb-4 text-xs text-muted-foreground">
          A new chapter unlocks every few campaign levels. Cleared: {cleared} / 20.
        </p>

        <div className="space-y-2.5">
          {STORY.map((c) => {
            const unlocked = isUnlocked(c);
            return (
              <button
                key={c.id}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  setPage(0);
                  setOpen(c);
                }}
                className={`hr-panel flex w-full items-center gap-3 overflow-hidden p-0 text-left transition-transform active:scale-[0.99] ${
                  unlocked ? "" : "opacity-45"
                }`}
              >
                <img
                  src={ART[c.art]}
                  alt={unlocked ? c.title : ""}
                  width={1024}
                  height={576}
                  loading="lazy"
                  className={`h-20 w-28 shrink-0 object-cover ${unlocked ? "" : "grayscale blur-[3px]"}`}
                />
                <span className="min-w-0 flex-1 py-2 pr-3">
                  <span className="block text-sm font-bold text-foreground">
                    {unlocked ? `Chapter ${c.id} · ${c.title}` : `Chapter ${c.id} · Sealed`}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                    {unlocked
                      ? `${c.pages.length} pages`
                      : c.savageWave
                        ? `Reach savage wave ${c.savageWave}`
                        : `Clear campaign level ${c.unlockLevel}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </>
  );
}
