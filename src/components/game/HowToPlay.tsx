// One-time (and re-readable) guide to every system in Hollow Run.

import { useState } from "react";

interface Page {
  title: string;
  icon: string;
  lines: string[];
}

export const GUIDE_PAGES: Page[] = [
  {
    title: "Moving",
    icon: "🕹",
    lines: [
      "The bottom-left half of the screen is your movement pad — touch and drag anywhere there, no need to find a stick.",
      "The stick graphic stays hidden — just touch and drag anywhere in that zone to move.",
      "Press the attack button to shoot. With Auto-aim on (main menu) your shots lock onto the nearest monster; switch Auto-fire on if you want the hero to shoot by itself.",
    ],
  },
  {
    title: "Attacking",
    icon: "⚔",
    lines: [
      "The big button on the right fires your equipped weapon at the closest monster and shows that weapon's art.",
      "Every weapon has its own firing pattern — arcs, volleys, arcs of flame, spinning axes and more.",
      "The sword swings a heavy cleave and, from level 3, sends flying wind blades that reach further as you level up in the run.",
    ],
  },
  {
    title: "Shove",
    icon: "💥",
    lines: [
      "The small button beside attack shoves nearby monsters away when they crowd you.",
      "It has a 5 second cooldown and a very short range at first.",
      "Its range and icon grow every 4 weapon levels, through five evolution tiers.",
    ],
  },
  {
    title: "Abilities",
    icon: "✨",
    lines: [
      "Every 3 hero levels you are offered a choice of two new abilities.",
      "Each ability gets its own button, cooldown and signature effect — whirlwinds, meteors, rifts, beams, time warps.",
      "Choose to fit the fight: crowd clear, single-target burst, healing or escape.",
    ],
  },
  {
    title: "Perks & attack forms",
    icon: "🧬",
    lines: [
      "Level-ups also offer stacking stat perks: Might, Alacrity, Velocity, Vitality, Iron Guard, Greed, Lodestone, Bloodthirst, Keen Aim, Long Reach, Renewal, Fleet Foot.",
      "Extra attack forms stack on top of your weapon: multishot, ricochet that really bounces between enemies, piercing, orbiting blades and poison.",
      "Every pick stacks, so no two runs build the same hero.",
    ],
  },
  {
    title: "Weapons & evolution",
    icon: "🗡",
    lines: [
      "Weapons gain XP as you use them and level up permanently across runs.",
      "Every few levels a weapon changes form: new sprite, more damage, faster shots or more projectiles.",
      "Upgrade paths and relics bought in the shop apply on top of that.",
    ],
  },
  {
    title: "Gold, XP & the lodestone",
    icon: "🧲",
    lines: [
      "XP shards and coins stay on the ground where they drop — walk over them to collect.",
      "Pick up a magnet to start pulling them in from a distance.",
      "Each extra magnet widens the pull radius, so hoarding magnets means less running around.",
    ],
  },
  {
    title: "Pickups & breakables",
    icon: "🧪",
    lines: [
      "Potions grant timed buffs: Aegis Shield, Weapon Power, Swift Boots and Frenzy.",
      "Health, weapon-upgrade tokens and coins also drop from monsters.",
      "Smash crates, rocks and lamps scattered around the stage — many hide bonuses and secrets.",
    ],
  },
  {
    title: "Companions",
    icon: "🐉",
    lines: [
      "Elemental companions fight beside you and fire on their own.",
      "They rank up as you feed them; higher ranks hit harder.",
      "At rank 5 you can unleash up to two at once — they hunt freely for 5 seconds on a 20 second cooldown.",
    ],
  },
  {
    title: "Waves & bosses",
    icon: "👹",
    lines: [
      "When the last monster of a wave dies, a 5 second countdown starts the next one. Survival waves also cap at 45 seconds.",
      "Every campaign level ends with its own unique boss on the final wave.",
      "Mega bosses appear at levels 5, 10, 15 and 20 — and in survival at the 10, 20 and 30 minute marks.",
    ],
  },
  {
    title: "The three modes",
    icon: "🗺",
    lines: [
      "Campaign: 20 themed levels with hidden bonuses, a 3-star rating and a chest at the end.",
      "Survival: an endless generated map, 45 second waves. Five revival shards appear over time and grant one revive per run.",
      "Savage: the endgame gauntlet — brutal scaling, and revival shards can be recollected for repeat revives.",
    ],
  },
  {
    title: "Chests & progress",
    icon: "🎁",
    lines: [
      "Chest tier (Wood, Iron, Gold, Mythic) depends on your clear time, score and damage taken.",
      "Chests stack unopened in the Collection until you crack them for gold, XP and campaign boons.",
      "Spend gold in the Shop on weapons, permanent upgrades and relics; the Story Codex unlocks as you clear levels, and the challenge board refreshes daily and weekly.",
    ],
  },
  {
    title: "Difficulty",
    icon: "🎚",
    lines: [
      "Easy, Normal and Hard are chosen on the main menu and change how aggressive monsters are.",
      "Enemy speed, damage and fire rate all scale with it.",
      "You can switch any time between runs — turn it down if a level walls you, up if it feels tame.",
    ],
  },
];

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(0);
  const p = GUIDE_PAGES[page];
  const last = page === GUIDE_PAGES.length - 1;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/95 p-4">
      <div className="hr-panel flex max-h-full w-full max-w-sm flex-col p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
            <span aria-hidden>{p.icon}</span> {p.title}
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {page + 1}/{GUIDE_PAGES.length}
          </span>
        </div>

        <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto text-sm leading-relaxed text-muted-foreground">
          {p.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="hr-btn flex-1 justify-center text-sm"
            onClick={() => (page === 0 ? onClose() : setPage((v) => v - 1))}
          >
            {page === 0 ? "Skip" : "Back"}
          </button>
          <button
            type="button"
            className="hr-btn hr-btn-primary flex-1 justify-center text-sm"
            onClick={() => (last ? onClose() : setPage((v) => v + 1))}
          >
            {last ? "Start playing" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
