// The Hollow Run storybook. A chapter unlocks every 2-3 campaign levels and is
// read like a picture book in /story.

export interface StoryChapter {
  id: number;
  title: string;
  /** campaign level that must be cleared for this chapter to unlock */
  unlockLevel: number;
  /** savage waves required instead (endgame chapters) */
  savageWave?: number;
  art: string;
  /** book pages — one paragraph block per page */
  pages: string[];
}

export const STORY: StoryChapter[] = [
  {
    id: 1,
    title: "The Living Core",
    unlockLevel: 1,
    art: "story-core",
    pages: [
      "Long ago, the world was protected by an ancient force known as the Core — a living source of energy that kept every kingdom, creature and dimension in balance.",
      "The Core did more than sustain life. It held back the darkness that presses against the edges of reality, and while it burned, nothing from beyond could reach us.",
    ],
  },
  {
    id: 2,
    title: "The Void King",
    unlockLevel: 3,
    art: "story-voidking",
    pages: [
      "One day an unknown entity called the Void King invaded from beyond existence. He could not destroy the Core, so he shattered it.",
      "The fragments scattered across every realm, and the explosion twisted the energy of the world itself.",
    ],
  },
  {
    id: 3,
    title: "The Shattering",
    unlockLevel: 5,
    art: "story-shattering",
    pages: [
      "Peaceful creatures became monsters. Heroes became corrupted. Entire kingdoms fell in a single night.",
      "Giant Titans awakened beneath the earth, dragging mountains apart as they rose.",
    ],
  },
  {
    id: 4,
    title: "Guardians of the Last Light",
    unlockLevel: 8,
    art: "story-guardians",
    pages: [
      "The few survivors formed the Guardians of the Last Light, a resistance dedicated to finding someone capable of restoring the Core before reality collapsed forever.",
      "They searched every ruin and every refuge. That someone is you.",
    ],
  },
  {
    id: 5,
    title: "The Fragment Bearer",
    unlockLevel: 10,
    art: "story-bearer",
    pages: [
      "Unlike everyone else, your body can absorb Core Fragments without being destroyed.",
      "Every battle strengthens you, causing your abilities, weapons and even your appearance to evolve as more fragments are collected.",
    ],
  },
  {
    id: 6,
    title: "The Forgotten Plains",
    unlockLevel: 12,
    art: "story-plains",
    pages: [
      "Your mission begins in the Forgotten Plains, but every victory opens a gateway into a more dangerous realm.",
      "Each world has been consumed by a different Core Fragment, creating unique enemies, environments and colossal rulers.",
    ],
  },
  {
    id: 7,
    title: "The Fragment Guardians",
    unlockLevel: 15,
    art: "story-fragment-guardian",
    pages: [
      "Every five waves, one of the Fragment Guardians appears. These massive bosses were once legendary protectors, corrupted by the Void King's influence.",
      "Defeating them restores a piece of the world's balance and unlocks new powers.",
    ],
  },
  {
    id: 8,
    title: "Weapons That Remember",
    unlockLevel: 17,
    art: "story-weapons",
    pages: [
      "As your strength grows, your weapons begin transforming every few levels, adapting themselves to your fighting style.",
      "Ancient relics, armour and abilities hidden throughout the realms allow for countless builds — no two bearers fight the same way.",
    ],
  },
  {
    id: 9,
    title: "The Truth",
    unlockLevel: 20,
    art: "story-devourer",
    pages: [
      "After restoring every Core Fragment, the truth is revealed. The Void King was never the true enemy. He was only trying to stop something far worse.",
      "Beyond reality lies an ancient cosmic intelligence known only as the Devourer, a being that feeds on entire universes. The Core was never created to give life — it was built as a prison.",
      "By restoring every fragment, you have unknowingly weakened the seal. The Devourer awakens, and the Final Rift opens: Savage Mode begins.",
    ],
  },
  {
    id: 10,
    title: "Gods Outside Time",
    unlockLevel: 20,
    savageWave: 10,
    art: "story-megabosses",
    pages: [
      "Only after conquering Savage Mode can you challenge the three Mega Bosses, ancient gods that exist outside time itself.",
      "The World Breaker, a colossal titan capable of shattering continents. The Eternal Warden, the original guardian of the Core, who now believes all life must end to save reality. And the Devourer, whose defeat decides the fate of every dimension.",
    ],
  },
  {
    id: 11,
    title: "The Final Choice",
    unlockLevel: 20,
    savageWave: 20,
    art: "story-choice",
    pages: [
      "When the Devourer falls, one choice remains.",
      "Restore the Core and return the world to peace, sacrificing every power you gained…",
      "…or absorb the Core's energy and become the new guardian of all realities, beginning a New Game+ where stronger enemies, hidden bosses, legendary weapons and secret story paths await.",
    ],
  },
];

/** Chapters the player has earned so far. */
export function unlockedChapters(clearedLevels: number, bestSavageWave: number) {
  return STORY.filter(
    (c) =>
      clearedLevels >= c.unlockLevel && (c.savageWave === undefined || bestSavageWave >= c.savageWave),
  );
}

export function nextChapter(clearedLevels: number, bestSavageWave: number) {
  return STORY.find(
    (c) =>
      clearedLevels < c.unlockLevel || (c.savageWave !== undefined && bestSavageWave < c.savageWave),
  );
}
