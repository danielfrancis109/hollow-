// Standalone entry for the first-person rebuild (level 1 + powers).
import { HudView } from "../src/game3d/hud";
import { Game } from "../src/game3d/game";
import { SurvivalGame } from "../src/game3d/survival";

const hud = new HudView(document.getElementById("app")!);
let game: Game | null = null;

function make() {
  game?.dispose();
  game = hud.mode === "survival" ? new SurvivalGame(hud.canvas, hud, hud.input) : new Game(hud.canvas, hud, hud.input);
  game.onFrame = (dt) => hud.frame(dt);
  hud.game = game;
  return game;
}

try {
  make().preview();
  hud.showStart();
} catch (err) {
  // no WebGL (old device, or graphics acceleration switched off): say so instead of a blank screen
  console.error(err);
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font:16px/1.5 Inter,system-ui,sans-serif;color:#f1ecff;background:#0b0614;z-index:9";
  box.innerHTML = "<div style='max-width:420px'><h2 style='font-family:Cinzel,Georgia,serif;margin:0 0 8px'>3D is not available</h2>This game needs WebGL. Try another browser, or turn on hardware acceleration in your browser settings, then reload.</div>";
  document.body.append(box);
}
// the preview behind the menu is the survival field; the campaign gets its own arena
hud.onPlay = () => void make().start();
hud.onRestart = () => void make().start();
window.addEventListener("resize", () => game?.resize());

// ?debug exposes the running game for automated playtests
if (new URLSearchParams(location.search).has("debug")) {
  (window as unknown as { __game: () => Game | null }).__game = () => game;
}
