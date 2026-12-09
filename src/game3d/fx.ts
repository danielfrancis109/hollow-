// Pooled particles plus short-lived effect meshes (rings, beams, pillars).
import * as THREE from "three";
import { radialTexture } from "@/game/render3d";

const MAX = 1400;

interface Temp {
  obj: THREE.Object3D;
  t: number;
  dur: number;
  update?: (k: number, dt: number) => void;
  done?: () => void;
}

export class Fx {
  private scene: THREE.Scene;
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private base = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private max = new Float32Array(MAX);
  private grav = new Float32Array(MAX);
  private cursor = 0;
  private geo = new THREE.BufferGeometry();
  private temps: Temp[] = [];
  private tmpC = new THREE.Color();
  readonly glowTex = radialTexture();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const pts = new THREE.Points(
      this.geo,
      new THREE.PointsMaterial({
        size: 0.22,
        map: this.glowTex,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    pts.frustumCulled = false;
    scene.add(pts);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -999;
  }

  /** a spray of glowing particles */
  burst(p: THREE.Vector3, color: string, count = 14, speed = 3, opts: { up?: number; life?: number; gravity?: number; spread?: number } = {}) {
    const c = this.tmpC.set(color);
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() * 2 - 1) * (opts.spread ?? 1);
      const s = speed * (0.4 + Math.random() * 0.8);
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * 0.2;
      this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.2;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.2;
      this.vel[i * 3] = Math.cos(a) * s;
      this.vel[i * 3 + 1] = (opts.up ?? 2) * (0.5 + Math.random()) + e * s * 0.5;
      this.vel[i * 3 + 2] = Math.sin(a) * s;
      this.base[i * 3] = c.r;
      this.base[i * 3 + 1] = c.g;
      this.base[i * 3 + 2] = c.b;
      this.max[i] = this.life[i] = (opts.life ?? 0.6) * (0.6 + Math.random() * 0.6);
      this.grav[i] = opts.gravity ?? -9;
    }
  }

  /** a ring that expands flat across the ground and fades */
  ring(x: number, z: number, color: string, radius: number, dur = 0.5, y = 0.08, width = 0.25) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(1 - width, 1, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.temp(m, dur, (k) => {
      m.scale.setScalar(0.2 + radius * (1 - Math.pow(1 - k, 2)));
      (m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    });
    return m;
  }

  /** a telegraph disc that fills in before something lands */
  telegraph(x: number, z: number, color: string, radius: number, dur: number) {
    const g = new THREE.Group();
    const edge = new THREE.Mesh(
      new THREE.RingGeometry(0.93, 1, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }),
    );
    g.add(edge, fill);
    g.rotation.x = -Math.PI / 2;
    g.position.set(x, 0.07, z);
    g.scale.setScalar(radius);
    this.temp(g, dur, (k) => fill.scale.setScalar(k));
    return g;
  }

  /** add any object for a fixed time; update gets 0..1 progress */
  temp(obj: THREE.Object3D, dur: number, update?: (k: number, dt: number) => void, done?: () => void) {
    this.scene.add(obj);
    this.temps.push({ obj, t: 0, dur, update, done });
    update?.(0, 0);
  }

  update(dt: number) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[i * 3 + 1] = -999;
        continue;
      }
      this.vel[i * 3 + 1] += this.grav[i] * dt;
      this.vel[i * 3] *= 1 - dt * 1.5;
      this.vel[i * 3 + 2] *= 1 - dt * 1.5;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(0.03, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const k = this.life[i] / this.max[i];
      this.col[i * 3] = this.base[i * 3] * k;
      this.col[i * 3 + 1] = this.base[i * 3 + 1] * k;
      this.col[i * 3 + 2] = this.base[i * 3 + 2] * k;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    for (let i = this.temps.length - 1; i >= 0; i--) {
      const tp = this.temps[i];
      tp.t += dt;
      const k = Math.min(1, tp.t / tp.dur);
      tp.update?.(k, dt);
      if (k >= 1) {
        this.scene.remove(tp.obj);
        tp.obj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            const mat = m.material as THREE.Material;
            if (!(mat as THREE.Material & { userData: { shared?: boolean } }).userData.shared) mat.dispose();
          }
        });
        tp.done?.();
        this.temps.splice(i, 1);
      }
    }
  }
}

/** additive glowing material for beams, pillars, flames */
export function glowMat(color: string, opacity = 0.8) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
