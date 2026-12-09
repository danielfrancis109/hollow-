# Cleanup Pass: Progress, Art, Abilities, Unleash

## 1. Move Progress into the Bag
- Remove the floating "◎ Progress" button from the HUD.
- Add a **Progress** tab to the bag panel (alongside Consumables, Weapon, Skills, Passives, Companions, Threats), holding the current run objectives, threat ladder, milestones, and active mode/event details.
- Keep the 7-second event banner as-is; the bag is where details live.

## 2. Unique art for every named monster
These names currently reuse other monsters' art and will each get their own painted chibi portrait in the existing violet/gold gacha style:
gnat, ghoul, knight, sniper, hexer, golem, revenant, colossus, juggernaut, destroyer, arcaneguardian, behemoth, overlord, leviathan.
Each gets a generated sprite, uploaded as a CDN asset and wired into the sprite map, so no two named foes share a look.

## 3. Remove "Foes" from Collection
- Delete the Foes/bestiary tab from the Collection page since the Codex already covers monsters. Remaining tabs stay unchanged.

## 4. More distinct special-attack effects
Several abilities currently fall back on the same ring/burst pattern. Rework the visual routines so each family reads differently while staying inside the aesthetic (violet/indigo + gold, cel-shaded, sparkles):
- Beams/lances: layered core + refracting shards, screen-aligned streak.
- Summons (wolves, phantom, mirrors): trailing after-images with fade ghosts.
- Ground effects (quake, firewall, blight, eclipse): decal-first, rising motes, no ring reuse.
- Pull effects (gravity well, void rift, abyss maw): inward spiral streaks + lens warp instead of a generic pulse.
- Sky effects (starfall, judgment, meteor, comet): impact shadow markers before landing, distinct impact bloom shapes per move.
Level 2/3 tiers keep transforming (extra arcs, brighter mix) but with per-family shapes rather than a shared scale-up.

## 5. Companion Unleash control
Replace the current Unleash panel with a single round **Unleash** button with a small attached sub-button showing two arrows (⇄). Tapping the arrows cycles which rank-5 companion is queued; tapping the main button deploys it. Deployed companions still run on independent timers.

## 6. Loose-ends sweep
- Verify every route loads, no dead buttons or references to removed UI.
- Confirm keyboard hints match actual bindings after the HUD changes.
- Check each mode (Campaign, Survival, Savage, Super Savage, Trek, Labyrinth) starts, pauses, and ends cleanly.
- Confirm ability, perk, and upgrade caps still hold and every ability id has art.

## Technical notes
- HUD/bag work in `src/components/game/GameView.tsx`; progress data already exists in the hud object.
- Ability visuals live in the ability switch inside `src/game/engine.ts`; tiering stays in `src/game/abilities.ts`.
- New monster art: generate, upload via lovable-assets, add pointers to `src/game/sprites.ts`.
- Collection tab removal in `src/routes/collection.tsx`.
