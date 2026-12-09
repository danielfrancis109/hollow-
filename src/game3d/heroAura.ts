// The hero's energy aura: a turning rune circle on the ground, a shimmering energy
// shell, orbiting wisps and rising motes, all growing stronger with each hero form.
// Also the big one-off moments: level up (golden ring rising) and evolving into a
// new form (a pillar of light with shockwaves).
import * as THREE from "three";
import type { AttackFx } from "./attackFx";

const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** a magic circle: rings, rune ticks and a star, drawn in white for tinting */
const RUNE_TEX = canvasTex(512, 512, (g) => {
  g.translate(256, 256);
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.shadowColor = "#fff";
  g.shadowBlur = 10;
  const ring = (r: number, w: number) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  ring(244, 6);
  ring(226, 2);
  ring(150, 3);
  // rune glyphs between the outer rings
  for (let i = 0; i < 24; i++) {
    g.save();
    g.rotate((i / 24) * Math.PI * 2);
    g.lineWidth = 3;
    g.beginPath();
    const k = i % 3;
    if (k === 0) {
      g.moveTo(-6, -232);
      g.lineTo(0, -240);
      g.lineTo(6, -232);
    } else if (k === 1) {
      g.moveTo(0, -230);
      g.lineTo(0, -240);
      g.moveTo(-5, -236);
      g.lineTo(5, -236);
    } else {
      g.arc(0, -235, 4, 0, Math.PI * 2);
    }
    g.stroke();
    g.restore();
  }
  // a six-pointed star inside
  g.lineWidth = 3;
  for (const off of [0, Math.PI / 3]) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * 150;
      const y = Math.sin(a) * 150;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  ring(60, 2);
});

/** soft radial glow under the feet */
const GLOW_TEX = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,0.9)");
  r.addColorStop(0.4, "rgba(255,255,255,0.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

/** the energy shell: bright at the base fading upward, with vertical streaks */
const SHELL_TEX = canvasTex(128, 128, (g) => {
  const img = g.createImageData(128, 128);
  const streak = Array.from({ length: 128 }, () => 0.35 + Math.random() * 0.65);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const up = 1 - y / 127; // canvas top = shell top
      const a = Math.pow(1 - up, 2.2) * streak[x] * (0.6 + 0.4 * Math.sin((x / 128) * Math.PI * 12) ** 2);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  g.putImageData(img, 0, 0);
});
SHELL_TEX.wrapS = THREE.RepeatWrapping;

/** how strong the aura is for each hero form (0 = base) */
const POWER = [0.35, 0.6, 0.85, 1.15];

export class HeroAura {
  root = new THREE.Group();
  private rune: THREE.Mesh;
  private runeMat: THREE.MeshBasicMaterial;
  private glow: THREE.Mesh;
  private glowMat: THREE.MeshBasicMaterial;
  private shell: THREE.Mesh;
  private shellMat: THREE.MeshBasicMaterial;
  private wisps: { m: THREE.Mesh; ph: number; r: number; h: number; sp: number }[] = [];
  private wispMat: THREE.MeshBasicMaterial;
  private halo: THREE.Mesh;
  private haloMat: THREE.MeshBasicMaterial;
  private color = new THREE.Color();
  /** off when the hero's 3D model already wears its own halo */
  haloAllowed = true;
  private moteT = 0;
  private trailT = 0;
  private pillars: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number }[] = [];
  private lifts: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number }[] = [];

  constructor(private fx: AttackFx) {
    this.runeMat = new THREE.MeshBasicMaterial({ map: RUNE_TEX, ...ADD, opacity: 0.5, side: THREE.DoubleSide });
    this.rune = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.runeMat);
    this.rune.position.y = 1.5;
    this.glowMat = new THREE.MeshBasicMaterial({ map: GLOW_TEX, ...ADD, opacity: 0.5 });
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.glowMat);
    this.glow.position.y = 1.2;
    this.shellMat = new THREE.MeshBasicMaterial({ map: SHELL_TEX, ...ADD, opacity: 0.3, side: THREE.DoubleSide });
    this.shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.15, 1, 32, 1, true).translate(0, 0.5, 0), this.shellMat);
    this.wispMat = new THREE.MeshBasicMaterial({ color: "#ffffff", ...ADD, opacity: 0.95 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), this.wispMat);
      this.wisps.push({ m, ph: (i / 6) * Math.PI * 2, r: 30 + (i % 3) * 8, h: 14 + ((i * 17) % 50), sp: 2.2 + (i % 2) * 0.9 });
      this.root.add(m);
    }
    this.haloMat = new THREE.MeshBasicMaterial({ color: "#ffe9a8", ...ADD, opacity: 0.9 });
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(13, 1.4, 8, 40).rotateX(Math.PI / 2), this.haloMat);
    this.root.add(this.glow, this.rune, this.shell, this.halo);
    this.root.renderOrder = 4;
    for (const o of [this.glow, this.rune, this.shell, this.halo]) o.renderOrder = 4;
  }

  /**
   * call every frame
   * @param form hero form 0..3
   * @param color aura colour (form colour, or a buff colour)
   * @param move 0..1 how fast the hero moves
   * @param height hero model height (world px), for the shell and halo
   * @param hidden first person: keep only the ground circle, nothing in the eyes
   */
  update(dt: number, t: number, x: number, y: number, form: number, color: string, move: number, height: number, hidden: boolean) {
    const p = POWER[Math.max(0, Math.min(3, form))];
    this.color.set(color);
    this.root.position.set(x, 0, y);
    const pulse = 0.85 + Math.sin(t * 3.1) * 0.15;

    // ground glow and the turning rune circle
    const R = 46 + form * 10;
    this.glow.scale.setScalar(R * 2.6);
    this.glowMat.color.copy(this.color);
    this.glowMat.opacity = 0.35 * p * pulse;
    this.rune.scale.setScalar(R * 2);
    this.rune.rotation.y = t * (0.5 + form * 0.25);
    this.runeMat.color.copy(this.color);
    this.runeMat.opacity = Math.min(1, 0.32 * p * pulse * (1 - move * 0.35));

    // energy shell from the second form on
    const shellOn = form >= 1 && !hidden;
    this.shell.visible = shellOn;
    if (shellOn) {
      this.shell.scale.set(R * 0.72, height * (0.95 + form * 0.12), R * 0.72);
      this.shellMat.color.copy(this.color);
      this.shellMat.opacity = (0.16 + form * 0.09) * pulse;
      SHELL_TEX.offset.x = t * 0.12;
    }

    // orbiting wisps: 2 at first, up to 6 at the final form
    const nW = hidden ? 0 : 2 + form + (form >= 3 ? 1 : 0);
    this.wispMat.color.copy(this.color).lerp(new THREE.Color("#ffffff"), 0.45);
    this.wisps.forEach((w, i) => {
      w.m.visible = i < nW;
      if (!w.m.visible) return;
      const a = w.ph + t * w.sp * (i % 2 ? -1 : 1);
      const h = w.h * (height / 70) + Math.sin(t * 2 + w.ph) * 8;
      w.m.position.set(Math.cos(a) * w.r, h, Math.sin(a) * w.r);
      w.m.scale.setScalar(1.6 + form * 0.35 + Math.sin(t * 9 + i) * 0.4);
    });
    // wisps leave sparkle trails
    this.trailT -= dt;
    if (this.trailT <= 0 && nW > 0) {
      this.trailT = 0.05;
      for (let i = 0; i < nW; i++) {
        const w = this.wisps[i].m.position;
        this.fx.burst(x + w.x, y + w.z, w.y, color, 1, 8, 5 + form, 0.45, 0, 0, -10);
      }
    }

    // rising motes, more with every form
    this.moteT += dt * (5 + form * 9) * (hidden ? 0.5 : 1);
    while (this.moteT >= 1) {
      this.moteT -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * R * 0.8;
      this.fx.burst(x + Math.cos(a) * r, y + Math.sin(a) * r, 2, color, 1, 10, 6 + form * 1.5, 0.9 + form * 0.2, 0, 0, -(70 + form * 40));
    }

    // a halo over the head at the final form
    this.halo.visible = form >= 3 && !hidden && this.haloAllowed;
    if (this.halo.visible) {
      this.halo.position.y = height * 1.08 + Math.sin(t * 2.4) * 2;
      this.halo.rotation.y = t * 0.8;
      this.haloMat.opacity = 0.75 * pulse;
    }

    // one-shot pillars (evolve) and rising rings (level up)
    this.pillars = this.pillars.filter((c) => {
      c.t += dt;
      const f = c.t / c.life;
      if (f >= 1) {
        this.root.remove(c.m);
        c.mat.dispose();
        return false;
      }
      const grow = Math.min(1, f * 5);
      c.m.scale.set(60 * (1 - f * 0.6) * grow, 900 * grow, 60 * (1 - f * 0.6) * grow);
      c.mat.opacity = (1 - f) * 0.9;
      return true;
    });
    this.lifts = this.lifts.filter((c) => {
      c.t += dt;
      const f = c.t / c.life;
      if (f >= 1) {
        this.root.remove(c.m);
        c.mat.dispose();
        return false;
      }
      c.m.position.y = 4 + f * height * 1.3;
      c.m.scale.setScalar(38 * (1 - f * 0.4));
      c.mat.opacity = f < 0 ? 0 : Math.sin(f * Math.PI) * 0.95;
      return true;
    });
  }

  /** a pillar of light, shockwaves and a storm of sparks: the hero takes a new form */
  evolve(x: number, y: number, color: string, height: number) {
    for (const [c, life, w] of [
      ["#ffffff", 0.7, 0.45],
      [color, 1.4, 1],
    ] as const) {
      const mat = new THREE.MeshBasicMaterial({ map: SHELL_TEX, color: c, ...ADD, opacity: 0.9, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 1.3, 1, 32, 1, true).translate(0, 0.5, 0), mat);
      m.renderOrder = 6;
      this.root.add(m);
      this.pillars.push({ m, mat, t: 0, life });
    }
    this.fx.flash(x, y, height * 0.6, "#ffffff", 120, 0.35);
    this.fx.ring(x, y, color, 320, 0.7);
    this.fx.ring(x, y, "#ffffff", 200, 0.45);
    this.fx.burst(x, y, height * 0.5, color, 70, 420, 16, 1.1, 0, 0, 160);
    this.fx.burst(x, y, 4, "#ffffff", 40, 120, 12, 1.6, 0, 0, -260);
  }

  /** a golden ring sweeping up the body with sparkles */
  levelUp(x: number, y: number) {
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i ? "#ffffff" : "#ffd479", ...ADD, opacity: 0, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, i ? 0.03 : 0.07, 8, 48).rotateX(Math.PI / 2), mat);
      m.renderOrder = 6;
      this.root.add(m);
      this.lifts.push({ m, mat, t: -i * 0.12, life: 0.8 });
    }
    this.fx.ring(x, y, "#ffd479", 110, 0.5);
    this.fx.burst(x, y, 30, "#ffd479", 28, 200, 11, 0.9, 0, 0, -120);
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    for (const m of [this.runeMat, this.glowMat, this.shellMat, this.wispMat, this.haloMat]) m.dispose();
  }
}
