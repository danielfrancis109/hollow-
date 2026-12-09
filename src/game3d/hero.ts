// The playable heroes in 3D: Kael (violet chrono-knight) and Lyra (golden
// starlight vanguard), chibi proportions like the original painted art, holding
// whichever weapon is equipped. Faces +Z, feet at y = 0, about 1.7 m tall.
import * as THREE from "three";

export interface HeroModel {
  root: THREE.Group;
  /** draw: 0..1 attack progress (bow draw, sword swing, staff thrust) */
  pose(p: { t: number; move: number; draw: number; hurt: number; swing?: number; swingMode?: import("./glbChars").SwingMode }): void;
  /** tunic colour follows the hero form */
  setColor(c: string): void;
}

export interface HeroLook {
  hero?: string;
  weapon?: string;
}

type Style = "bow" | "crossbow" | "staff" | "dual" | "sword" | "lance";
const WEAPON_STYLE: Record<string, Style> = {
  bow: "bow",
  crossbow: "crossbow",
  staff: "staff",
  storm: "staff",
  pyre: "staff",
  axes: "dual",
  knives: "dual",
  shortsword: "sword",
  prism: "lance",
};

const lam = (color: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
const glow = (color: string, k = 1) => lam(color, { emissive: new THREE.Color(color), emissiveIntensity: k });

const ball = new THREE.SphereGeometry(1, 14, 10);
const cap = new THREE.CapsuleGeometry(1, 1, 4, 10);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
const box = new THREE.BoxGeometry(1, 1, 1);
const cone = new THREE.ConeGeometry(1, 1, 8);
const gem = new THREE.OctahedronGeometry(1, 0);

export function makeHero(look: HeroLook = {}): HeroModel {
  const lyra = look.hero === "lyra";
  const weapon = look.weapon ?? "bow";
  const style = WEAPON_STYLE[weapon] ?? "bow";

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = lam("#f2d3b5");
  const tunic = lam(lyra ? "#f0e6ff" : "#5b3f99");
  const dark = lam(lyra ? "#3a2f5a" : "#2a2140");
  const gold = lam("#e8b84a", { emissive: new THREE.Color("#5a3a00"), emissiveIntensity: 0.4 });
  const hairMat = lam(lyra ? "#ffd479" : "#4a2f22");
  const capeMat = lam(lyra ? "#ffb84a" : "#7a3fd1", { side: THREE.DoubleSide });
  const leather = lam("#6b4a2a");
  const wood = lam("#8a5a2b");
  const steel = lam("#cfd6ea", { emissive: new THREE.Color("#3a4060"), emissiveIntensity: 0.3 });

  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], s?: [number, number, number], parent: THREE.Object3D = body) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.position.set(...p);
    if (s) m.scale.set(...s);
    parent.add(m);
    return m;
  };

  // legs swing from the hips
  const legs: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.13, 0.6, 0);
    body.add(hip);
    mesh(cap, dark, [0, -0.25, 0], [0.09, 0.16, 0.09], hip);
    mesh(ball, lyra ? gold : leather, [0, -0.52, 0.04], [0.11, 0.08, 0.15], hip);
    legs.push(hip);
  }
  // torso, belt, chest jewel
  mesh(cap, tunic, [0, 0.88, 0], [0.26, 0.2, 0.2]);
  if (lyra) {
    // breastplate and a short skirt of gold plates
    mesh(ball, gold, [0, 0.95, 0.06], [0.22, 0.17, 0.16]);
    mesh(cone, lam("#f0e6ff"), [0, 0.66, 0], [0.3, 0.24, 0.24]).rotation.x = Math.PI;
  }
  mesh(cyl, gold, [0, 0.72, 0], [0.27, 0.05, 0.21]);
  mesh(gem, glow(lyra ? "#ffd479" : "#c08bff", 0.6), [0, 0.72, 0.2], [0.05, 0.05, 0.03]);
  // pauldrons
  for (const sx of [-1, 1]) mesh(ball, gold, [sx * 0.27, 1.1, 0], [0.12, 0.08, 0.12]);
  // cape
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.75, 1, 4), capeMat);
  cape.castShadow = true;
  cape.position.set(0, 0.78, -0.2);
  cape.rotation.x = 0.12;
  body.add(cape);
  // head
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  body.add(head);
  mesh(ball, skin, [0, 0, 0], [0.27, 0.26, 0.26], head);
  mesh(ball, hairMat, [0, 0.08, -0.03], [0.29, 0.24, 0.28], head);
  mesh(ball, hairMat, [0, -0.02, -0.12], [0.26, 0.24, 0.2], head);
  for (const sx of [-1, 1]) mesh(ball, lam("#1a1226"), [sx * 0.09, -0.02, 0.23], [0.035, 0.05, 0.02], head);
  let tail: THREE.Group | null = null;
  if (lyra) {
    // long ponytail and a star tiara
    tail = new THREE.Group();
    tail.position.set(0, 0.12, -0.24);
    head.add(tail);
    mesh(cap, hairMat, [0, -0.25, -0.05], [0.09, 0.22, 0.09], tail);
    mesh(ball, hairMat, [0, -0.5, -0.08], [0.08, 0.08, 0.08], tail);
    for (const sx of [-1, 1]) mesh(cap, hairMat, [sx * 0.24, -0.12, 0.02], [0.06, 0.12, 0.08], head);
    const star = mesh(gem, glow("#ffe9a0", 0.8), [0, 0.2, 0.2], [0.07, 0.09, 0.03], head);
    star.rotation.z = Math.PI / 4;
  } else {
    // a small gold circlet
    const circlet = mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 24), gold, [0, 0.09, 0], undefined, head);
    circlet.rotation.x = Math.PI / 2;
  }

  // arms. Local frame of a hand when the arm hangs down: -y down, +z forward.
  const arm = (sx: number) => {
    const a = new THREE.Group();
    a.position.set(sx * 0.3, 1.05, 0);
    body.add(a);
    mesh(cap, tunic, [0, -0.18, 0], [0.07, 0.12, 0.07], a);
    mesh(ball, skin, [0, -0.38, 0], [0.07, 0.07, 0.07], a);
    const hand = new THREE.Group();
    hand.position.set(0, -0.4, 0);
    a.add(hand);
    return { a, hand };
  };
  const L = arm(1);
  const R = arm(-1);

  // ---- the weapon
  let string: THREE.Mesh | null = null;
  let arrow: THREE.Mesh | null = null;
  let orb: THREE.Mesh | null = null;
  let pole: THREE.Group | null = null;
  if (style === "bow") {
    const bow = new THREE.Group();
    bow.position.set(0, 0, 0.02);
    L.hand.add(bow);
    bow.rotation.set(Math.PI / 2 - 0.05, 0, 0.25);
    const holder = new THREE.Group();
    holder.rotation.y = Math.PI / 2;
    holder.position.z = -0.42;
    bow.add(holder);
    const limb = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 20, Math.PI * 0.9), wood);
    limb.rotation.z = Math.PI / 2 + Math.PI * 0.05;
    limb.castShadow = true;
    holder.add(limb);
    string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 4), glow("#f1ecff", 0.4));
    bow.add(string);
    arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), glow("#c9e37a", 0.7));
    arrow.rotation.x = Math.PI / 2;
    bow.add(arrow);
  } else if (style === "crossbow") {
    const cb = new THREE.Group();
    R.hand.add(cb);
    // stock runs along the forearm's forward axis
    mesh(box, wood, [0, -0.05, 0.05], [0.07, 0.36, 0.08], cb);
    const prod = mesh(new THREE.TorusGeometry(0.26, 0.022, 6, 16, Math.PI * 0.8), steel, [0, -0.22, 0.05], undefined, cb);
    prod.rotation.set(Math.PI / 2, 0, Math.PI * 0.1);
    mesh(cyl, glow("#ffd479", 0.6), [0, -0.2, 0.1], [0.012, 0.4, 0.012], cb);
  } else if (style === "staff") {
    const col = weapon === "storm" ? "#7fd6ff" : weapon === "pyre" ? "#ff7a3a" : "#ffb24b";
    const st = new THREE.Group();
    R.hand.add(st);
    pole = st;
    mesh(cyl, wood, [0, 0.25, 0], [0.025, 1.3, 0.025], st);
    if (weapon === "pyre") {
      // a censer swinging from the top on a short chain
      mesh(cyl, gold, [0, 0.82, 0], [0.012, 0.18, 0.012], st);
      orb = mesh(ball, glow(col, 1.2), [0, 0.68, 0], [0.09, 0.11, 0.09], st);
      mesh(new THREE.TorusGeometry(0.1, 0.015, 5, 12), gold, [0, 0.68, 0], undefined, st).rotation.x = Math.PI / 2;
    } else {
      mesh(new THREE.TorusGeometry(0.09, 0.018, 5, 14), gold, [0, 0.95, 0], undefined, st);
      orb = mesh(weapon === "storm" ? gem : ball, glow(col, 1.3), [0, 0.95, 0], [0.07, 0.07, 0.07], st);
    }
  } else if (style === "dual") {
    for (const h of [L.hand, R.hand]) {
      const w = new THREE.Group();
      h.add(w);
      if (weapon === "axes") {
        mesh(cyl, wood, [0, 0.1, 0], [0.02, 0.36, 0.02], w);
        mesh(box, steel, [0, 0.24, 0.07], [0.02, 0.14, 0.12], w);
      } else {
        mesh(cyl, leather, [0, 0.02, 0], [0.018, 0.1, 0.018], w);
        mesh(cone, steel, [0, 0.17, 0], [0.03, 0.22, 0.012], w);
      }
    }
  } else if (style === "sword") {
    const sw = new THREE.Group();
    R.hand.add(sw);
    mesh(cyl, leather, [0, 0, 0], [0.02, 0.12, 0.02], sw);
    mesh(box, gold, [0, 0.07, 0], [0.16, 0.025, 0.04], sw);
    mesh(box, steel, [0, 0.36, 0], [0.05, 0.55, 0.015], sw);
    mesh(cone, steel, [0, 0.67, 0], [0.035, 0.08, 0.01], sw).scale.set(0.035, 0.08, 0.01);
  } else {
    const ln = new THREE.Group();
    R.hand.add(ln);
    pole = ln;
    mesh(cyl, lam("#e8e0ff"), [0, 0.2, 0], [0.02, 1.4, 0.02], ln);
    orb = mesh(gem, glow("#9fe8ff", 1.2), [0, 0.98, 0], [0.06, 0.16, 0.06], ln);
  }

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  return {
    root,
    pose({ t, move, draw, hurt }) {
      const sw = Math.sin(t * 11) * 0.7 * move;
      legs[0].rotation.x = sw;
      legs[1].rotation.x = -sw;
      body.position.y = Math.abs(Math.sin(t * 11)) * 0.06 * move;
      body.rotation.z = hurt * Math.sin(t * 60) * 0.15;
      head.rotation.y = Math.sin(t * 1.3) * 0.08 * (1 - move);
      cape.rotation.x = 0.12 + move * 0.45 + Math.sin(t * 6) * 0.05;
      if (tail) tail.rotation.x = -0.3 - move * 0.5 + Math.sin(t * 5) * 0.08;
      // swing = a fast strike that eases back; draw rises then snaps at release
      const strike = Math.sin(Math.min(1, draw) * Math.PI);
      L.a.position.z = R.a.position.z = 0;
      L.a.rotation.set(0, 0, 0);
      R.a.rotation.set(0, 0, 0);
      if (style === "bow") {
        L.a.rotation.x = -Math.PI / 2 + 0.05;
        L.a.rotation.z = -0.25;
        R.a.rotation.x = -Math.PI / 2 + 0.2;
        R.a.rotation.z = 0.35 - draw * 0.25;
        R.a.position.z = -draw * 0.12;
        string!.position.set(0, 0, -0.36 - draw * 0.2);
        arrow!.position.set(0, 0, -0.05 - draw * 0.2);
        arrow!.visible = draw > 0.2;
      } else if (style === "crossbow") {
        // both hands on the stock, aimed forward; kick back on the shot
        R.a.rotation.x = -Math.PI / 2 + 0.1 + strike * 0.25;
        R.a.rotation.z = 0.25;
        L.a.rotation.x = -Math.PI / 2 + 0.25;
        L.a.rotation.z = -0.55;
      } else if (style === "staff" || style === "lance") {
        // held upright at rest, thrust toward the target when attacking
        const walk = Math.sin(t * 11) * 0.25 * move;
        R.a.rotation.x = -0.35 - strike * 1.0 - walk;
        R.a.rotation.z = 0.05;
        // keep the pole upright-forward (staff) or levelled like a spear (lance) as the arm thrusts
        pole!.rotation.x = (style === "lance" ? 1.55 : 0.55) + strike * 1.0 + walk;
        L.a.rotation.x = -0.2 + walk - strike * 0.3;
        L.a.rotation.z = -0.15;
        if (orb) orb.scale.setScalar((style === "lance" ? 0.06 : 0.07) * (1 + strike * 0.5 + Math.sin(t * 8) * 0.08));
        if (style === "lance" && orb) orb.scale.y *= 2.6;
      } else if (style === "dual") {
        // alternate overhand throws
        const r = Math.sin(t * 11) * 0.3 * move;
        R.a.rotation.x = -0.4 - r - (draw < 0.5 ? draw * 2 : (1 - draw) * 2) * 2.2;
        L.a.rotation.x = -0.4 + r - strike * 0.6;
        R.a.rotation.z = 0.2;
        L.a.rotation.z = -0.2;
      } else {
        // sword: raised then cut down across the body
        R.a.rotation.x = -0.6 - (1 - strike) * 0 - (draw < 0.35 ? draw / 0.35 : 1 - (draw - 0.35) / 0.65) * 2.1;
        R.a.rotation.z = 0.25 - strike * 0.5;
        L.a.rotation.x = -0.3 + Math.sin(t * 11) * 0.3 * move;
        L.a.rotation.z = -0.15;
      }
    },
    setColor(c) {
      if (lyra) return;
      tunic.color.set(c).lerp(new THREE.Color("#2a1a4a"), 0.45);
    },
  };
}
