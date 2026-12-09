import * as THREE from "three";
import { makeMonster } from "../src/game3d/monsters";
import { makeHero } from "../src/game3d/hero";
import { makeFamiliar, makeLoot } from "../src/game3d/companions3d";
const ids = (new URLSearchParams(location.search).get("ids") ?? "slime,rat,mite,gnat,spitter,archer,ghoul,bomber,wisp,sniper,harrier,stalker,brute,hexer,warlock,mortar,knight,frostshade,voidling,golem,bulwark").split(",");
const canvas = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: true });
r.setSize(innerWidth, innerHeight, false);
r.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#2a2440");
scene.add(new THREE.HemisphereLight("#d8ccff", "#3a3050", 1.6));
const sun = new THREE.DirectionalLight("#fff4e0", 1.6); sun.position.set(3, 6, 8); scene.add(sun);
const cols = Math.ceil(Math.sqrt(ids.length * 1.8));
const heroes = new URLSearchParams(location.search).get("heroes");
const models = ids.map((id, i) => {
  if (id.startsWith("fam:") || id.startsWith("loot:")) {
    const [k, a, b] = id.split(":");
    const f = k === "fam" ? makeFamiliar(a, b === "1") : makeLoot(a, b ?? "#c08bff");
    f.root.scale.setScalar(k === "fam" ? 2 : 1.6);
    f.root.position.set((i % cols) * 2.2, -Math.floor(i / cols) * 2.6 - 0.6, 0);
    f.root.rotation.y = 0.4;
    scene.add(f.root);
    if ("pose" in f) f.pose(1.1); else f.update(1.1);
    return { pose() {} } as unknown as ReturnType<typeof makeMonster>;
  }
  if (heroes) {
    const [h, w] = id.split(":");
    const hm = makeHero({ hero: h, weapon: w });
    hm.root.position.set((i % cols) * 2.2, -Math.floor(i / cols) * 2.6 - 0.8, 0);
    hm.root.rotation.y = 0.6;
    scene.add(hm.root);
    hm.pose({ t: 1.3, move: 0, draw: Number(heroes), hurt: 0 });
    return { pose() {} } as unknown as ReturnType<typeof makeMonster>;
  }
  const m = makeMonster(id);
  const s = 1 / Math.max(1, m.top / 1.6);
  m.root.scale.setScalar(s);
  m.root.position.set((i % cols) * 2.2, -Math.floor(i / cols) * 2.6, 0);
  m.root.rotation.y = 0.35;
  scene.add(m.root);
  return m;
});
const rows = Math.ceil(ids.length / cols);
const cam = new THREE.OrthographicCamera(-1.4, cols * 2.2 - 0.8, 2.2, -rows * 2.6 + 1.6, 0.1, 100);
cam.position.set(0, 0, 20);
const t = Number(new URLSearchParams(location.search).get("t") ?? 1.3);
for (const m of models) m.pose({ t, move: 0.6, windup: 0, strike: 0, cast: 0 });
r.render(scene, cam);
(window as any).done = true;
