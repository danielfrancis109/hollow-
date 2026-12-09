# Roadmap

## In progress (current turn)
- [x] 20 new biome textures + matching props
- [x] Prop hit reactions (shake, red flash, damage bar)
- [x] Juggernaut props (Warded Vault / Titan Geode): 14-18 hits, huge payouts
- [x] Bloodrage special (fast + strong + red glow)
- [x] Carry 2 unused bag items into the next run
- [x] Unlock shop sections progressively

## Labyrinth overhaul (requested 2026-09-01)
- [x] Enemy roles: Chaser (follows), Ambusher (cuts off at intersections), Warden (guards treasure) — distinct looks
- [x] Power orbs: 8s hunt mode — faster, kill on touch, enemies flee, audio shift, kill-combo rewards
- [x] Collection streak: no gap >3s builds gold multiplier up to 5x, reset on hit, meter in HUD
- [x] Portal previews: "Treasure room" / "Rescue a companion" / "Elite fight: rare upgrade"
- [x] Side rooms: smaller arenas, breakable crates + cover, telegraphed attacks, objective ("Survive 30s" / "Defeat the guardian"), instant upgrade reward
- [x] Upgrade picks with visible effects: ricochet arrows, ice traps on freeze, ghost companion mirror
- [x] Treasure thief: flees, catching grants a chest, chase drags you into danger
- [x] Dots charge the exit: opens at 70%, 100% clear grants bonus chest
- [x] Side rooms play exactly like campaign combat (same weapon feel, same special attacks/VFX)
- [x] Juggernaut meter: fills on kills; when full, 8s mode where the hero is 3x bigger and faster

## 2.5D presentation pass (reference video, 2026-09-01)
- [x] Move gameplay away from the flat top-down board toward a tilted 3/4 perspective look (Three.js view, `src/game/render3d.ts`)
- [x] Perspective ground plane with depth-scaled tiles, y-sorted sprites, ground shadows
- [ ] Lighting: vignette, torch/point glows, rim light on hero, colored ambient per biome (done except hero rim light)
- [x] Depth cues: sprite scaling by row, parallax backdrop, foliage/wall props with height (all 52 props are 3D models, arena walls, distance fog)
- [x] Settings → View: 3D / Classic 2D toggle
- [ ] Labyrinth mode still uses its own 2D renderer (LabyrinthView)


- [x] HUD redesign: top bar (portrait/HP/XP/wave/pause + bag), 2x3 ability grid + big attack circle, settings moved into pause menu
- [ ] Divine Touch rebalance: 2x size, no touch-kill; harder hits, faster, damage reduction (titan-like)


- [ ] Bazaar footer: crate completion progress bar + Divine Touch unlock meter

## First-person rebuild (in progress)

A separate first-person version lives in `src/game3d/` with its entry in `fps/`.
Run it with `npm run dev:3d`, build it with `npm run build:3d` (output in `../fps-dist`).

- Done: Level 1 (Mossy Gate), 5 waves, bog slimes, cave rats, the Mosswarden boss (spore volleys, slime summons, jumpable ground slam), the hidden cache, breakable crates and barrels, XP / gold / potions, level-ups with 12 powers and 12 perks, radar, desktop and touch controls.
- Done: Survival mode (`src/game3d/survival.ts`, endless streamed world in `endless.ts`): the original's wave timer (20 s, then 45 s, 5 s after a clear), difficulty +0.22 per wave, an enemy upgrade every wave, the time-based roster of all 21 minions, elite ranks (Tough / Elite / Champion), the original minion behaviours (shooters, artillery, lungers, swarmers, bombers, blinkers, supports, chill, splitting), 16 survival bosses every 5th wave with Cleave / Volley / Shockwave plus summons, slams, charges and beams, 7 mega bosses every 10 minutes with their own three moves and 66% / 33% phases, wave events every 3rd wave, the Crossroads every 5 waves, milestones, power-up potions, mythic relics, money magnets, relic shards and revive, crates and hidden caches, attack forms, all 17 perks, ability tiers, bow forms, hero forms, kill streaks, score and best score. 3D models for every monster in `monsters.ts`.
- Hero view (third person, default): the archer is visible, the camera follows behind, and the bow locks onto the nearest monster in range (bow range + 40 px, as in the original) with auto-fire. V switches to first person; the mouse wheel zooms.
- Bag (B / Tab / 🎒): stores potions and buffs (7 of each, 42 total) with the original's potion modes (drink when hurt, store, use instantly), plus Progress, Weapon, Skills, Passives and Threats tabs.
- Not ported yet: Overdrive, the threat ladder, bonus trials, companions, savage mode, mega-boss armour fragments.
- Next: levels 2+, weapons other than the bow, saving progress into the main game.


## Full game in 3D (current build)
- The page now runs the complete original game (src/game/engine.ts and every route): 28 campaign levels, hero select (Kael / Lyra), shop, all 9 weapons and upgrade paths, companions, Overdrive, threat ladder and objectives, Survival, Savage, Super Savage, Long Trek, Labyrinth, Hollow Bazaar (merge), Vault, Tasks, Codex, saving.
- New default camera "3D Hero view" (src/game/render3d.ts): a low chase camera behind the hero with the horizon in view. Drag the field or press Q / E to turn it; the stick and arrow keys move relative to the camera. Settings has 3D Hero view / 3D Overhead / Classic 2D.
- Heroes and monsters are real 3D models (src/game3d/hero.ts, src/game3d/monsters.ts) instead of flat cards; the hero holds the equipped weapon and animates draws, swings and thrusts.
- Fixed: campaign levels 21-28 could not start (play route capped the level at 20).
- First Person (fps.html) stays available from the main menu.
