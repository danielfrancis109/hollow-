import { createFileRoute } from "@tanstack/react-router";
import { LabyrinthView } from "@/components/game/LabyrinthView";

export const Route = createFileRoute("/labyrinth")({
  head: () => ({
    meta: [
      { title: "Shadow Labyrinth — Hollow Run" },
      {
        name: "description",
        content:
          "Shadow Labyrinth is Hollow Run's arcade maze mini-game: hoover up Soul Fragments for gold, dodge four shadow hunters, clear side rooms and slay the portal boss.",
      },
      { property: "og:title", content: "Shadow Labyrinth — Hollow Run" },
      {
        property: "og:description",
        content:
          "A dark-fantasy maze run: Soul Fragments, Time Freeze, Ghost Mode, side-room challenges and a portal boss.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <LabyrinthView />,
});
