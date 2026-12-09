# Hero Evolution, Overdrive & Companion Squad

## 1. Main character evolution (every 10 levels)

- At hero level 10, 20 and 30 a full-screen choice tab pops up (same style as the level-up choice panel) offering the next form.
- Four forms total, each with unique qualities. Chosen forms last for the current run only and reset when a run ends.

```text
Form 1  Novice Knight    (start)      baseline
Form 2  Ascended Warrior (Lv 10)      +18% damage, +8% move speed, +15% max HP
Form 3  Elite Champion   (Lv 20)      +35% damage, +14% speed, +30% HP, +6% crit
Form 4  Radiant Sovereign(Lv 30)      +60% damage, +20% speed, +50% HP, +10% crit,
                                      permanent aura that chips nearby monsters
```

- Each form swaps the hero sprite in-game and on the HUD portrait, adds a bigger cape/aura glow and a burst effect + screen shake on evolving.
- Form art generated now in the existing chibi violet/gold style (4 forms x 2 heroes: Kael and Lyra).

## 2. Overdrive (after level 15)

- New HUD button appears once the hero passes level 15.
- Activating it grants 8 seconds of: +75% attack damage, +35% move speed, +45% faster attack rate, and 90% damage reduction.
- Cooldown 10 seconds, reusable for the whole run.
- Visual: golden/violet flame aura around the hero, trailing afterimages, tinted screen edge, and a countdown ring on the button.

## 3. Companion squad rework

- The Unleash button gets a small tab on its end that opens a companion picker listing every rank-5 companion.
- Any number of rank-5 companions can be deployed at once — each keeps its **own** 5s timer and 20s cooldown, so you no longer wait for one to finish before sending another.
- The picker shows each companion's evolved portrait, name and its personal ready/cooldown state; tapping deploys that one immediately.
- While deployed each companion uses a unique signature attack with full special-attack style effects:

```text
Emberwing Phoenix  fire dive that leaves a burning trail and bursts on impact
Rimefox Sovereign  fan of ice shards that freeze, plus a frost shockwave ring
Thunderclaw Volt   chained lightning storm striking up to 5 monsters
Seraph Lumen       healing bloom that also blasts holy light pillars
Astral Aether      spiral of homing arcane darts with a void implosion finish
```

## Technical notes

- `src/game/heroForms.ts` (new): form defs, thresholds, stat multipliers, sprite keys.
- `src/game/engine.ts`: form state + level-10 choice hook into the existing choice system; overdrive timers/cd and damage/speed modifiers; replace the single `detachT`/`detachCd` pair with per-companion timers; add per-companion signature attack routines and particle effects; expose all of it through the HUD snapshot.
- `src/components/game/GameView.tsx`: form choice panel, Overdrive button (keyboard key added to the existing map), companion picker tab on the Unleash button.
- `src/game/sprites.ts` + new `src/assets/*.asset.json`: hero form sprites and companion attack VFX.
- Forms and overdrive are run-scoped, so `src/game/storage.ts` is unchanged.

Uploaded companion art can be swapped in later without changing the systems.
