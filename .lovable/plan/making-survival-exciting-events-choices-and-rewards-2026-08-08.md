# Making Survival Exciting: Events, Choices and Rewards

Right now late Survival is one long escalating spawn curve: waves get bigger, bosses land on a timer, mega bosses on the clock. Nothing surprising happens between waves, and nothing the player does changes the shape of the run. The fix is to add short, readable **moments** that interrupt the grind and give the player something to chase.

## 1. Wave Events (the main fix)

Every 3rd wave rolls a random event instead of a plain spawn. A banner announces it, the arena changes, and clearing it pays out. Events last one wave.

- **Blood Moon** — screen tints red, double spawns but every kill drops gold.
- **Treasure Run** — 6 chests scatter across the field guarded by elites; grab them before the timer ends.
- **The Hunt** — one marked elite flees; kill it within 20s for a guaranteed relic.
- **Swarm Tide** — hundreds of weak swarmers, huge XP, low threat. A breather that feels powerful.
- **Cursed Wave** — enemies are 50% tougher but you pick a free perk on clear.
- **Silence** — no auto-attack; only abilities work. Tests the ability kit.
- **Gauntlet Ring** — walls close into a small arena until the wave is cleared.

## 2. Between-wave choice: The Crossroads

Every 5 waves the game pauses and offers three cards, gacha-style, same panel look as the level-up screen:

- a **Boon** (permanent run buff: +15% damage, +1 projectile, faster shove)
- a **Gamble** (double gold gain but -20% max HP)
- a **Curse-for-power** (enemies +25% speed, you get an extra ability slot)

This turns the run into a build the player is steering rather than a treadmill.

## 3. Threat Ladder instead of flat scaling

Replace the endless linear ramp with a visible **Threat meter** (0-5) that rises as you survive and drops when you take a hit. Higher threat means better drop rates and a gold multiplier shown on the HUD. Players chase the multiplier, which makes playing well feel rewarded instead of just surviving.

## 4. Fireball overload fix

The late-game "wall of projectiles" complaint is real. Changes:

- Cap concurrent enemy projectiles on screen; ranged shooters share a fire budget so the volume plateaus.
- Shooters telegraph with a brief wind-up flash so shots are dodgeable, not spam.
- Rebalance late waves toward more melee pressure and elite behaviour instead of more shooters.

## 5. Things to look forward to

- **Milestone rewards** at waves 10 / 20 / 30 / 50: a guaranteed chest, a companion sigil, a hero-form XP chunk. Announced ahead of time on the HUD ("Wave 20: Mega chest").
- **Run objectives**: 3 small goals rolled at run start ("kill 5 elites", "clear 3 events untouched"), each paying gold at run end.
- **Personal best marker**: a ghost line on the wave counter showing your record wave, with a fanfare when you pass it.

## Technical notes

- New `src/game/events.ts` — event definitions, weighted roll, per-event apply/tick/cleanup hooks.
- New `src/game/crossroads.ts` — card pool and roll logic; reuse the existing level-up overlay in `GameView.tsx`.
- `src/game/engine.ts` — hook events into `nextWave` (around the existing wave/boss scheduling), add threat meter state, projectile budget in the enemy shooting path, milestone reward checks.
- `src/game/config.ts` — milestone table, threat multiplier curve, revised late-wave enemy mix.
- `GameView.tsx` — event banner, threat meter and objective chips in the HUD; Crossroads card panel.
- Storage: record best wave in `src/game/storage.ts` for the personal-best marker.

Applies to Survival, Savage and Super Savage (Savage modes get harsher event variants).
