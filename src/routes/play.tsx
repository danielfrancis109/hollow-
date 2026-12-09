import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { GameView } from "@/components/game/GameView";

const searchSchema = z.object({
  mode: z.enum(["campaign", "survival", "savage", "supersavage", "trek"]).default("survival"),
  level: z.coerce.number().int().min(1).max(99).default(1),
});

export const Route = createFileRoute("/play")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Play — Hollow Run" },
      {
        name: "description",
        content:
          "Play Hollow Run: move with the thumb stick, stand still to auto-attack, scavenge XP and weapon upgrades, and survive escalating monster waves.",
      },
      { property: "og:title", content: "Play — Hollow Run" },
      {
        property: "og:description",
        content: "Thumb-stick combat, auto-attacks, scavenging and escalating monster waves.",
      },
    ],
  }),
  component: PlayScreen,
});

function PlayScreen() {
  const { mode, level } = Route.useSearch();
  return <GameView mode={mode} levelIndex={level} />;
}
