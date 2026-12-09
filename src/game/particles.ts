// Pooled 2D particle system. One shared pool, reused forever, so heavy combat
// never allocates during a frame. Every motion is delta-time based.

export type ParticleShape = "spark" | "dust" | "ember" | "shard" | "wisp" | "ring";

export interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** gravity-ish downward pull, px/s^2 */
  g: number;
  /** velocity damping per second */
  drag: number;
  life: number;
  max: number;
  size: number;
  /** size multiplier at the end of life */
  shrink: number;
  rot: number;
  spin: number;
  color: string;
  shape: ParticleShape;
  /** additive blending — used for sparks / embers / magic */
  glow: boolean;
}

const MAX = 520;

function blank(): Particle {
  return {
    alive: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    g: 0,
    drag: 1.6,
    life: 0,
    max: 1,
    size: 3,
    shrink: 0.2,
    rot: 0,
    spin: 0,
    color: "#ffffff",
    shape: "spark",
    glow: true,
  };
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A fixed-size, reusable particle pool (object pooling — zero GC churn). */
export class Particles {
  private pool: Particle[] = Array.from({ length: MAX }, blank);
  private cursor = 0;

  private take(): Particle {
    // find a dead slot, else steal the oldest (round-robin)
    for (let i = 0; i < MAX; i++) {
      const p = this.pool[(this.cursor + i) % MAX];
      if (!p.alive) {
        this.cursor = (this.cursor + i + 1) % MAX;
        return p;
      }
    }
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    return p;
  }

  clear() {
    for (const p of this.pool) p.alive = false;
  }

  spawn(o: Partial<Particle> & { x: number; y: number }) {
    const p = this.take();
    Object.assign(p, blank(), o);
    p.alive = true;
    p.max = p.life;
    return p;
  }

  /** Bright hit sparks flying away from an impact point. */
  sparks(x: number, y: number, color: string, count = 7, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(60, 210) * power;
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        g: 210,
        drag: 2.4,
        life: rand(0.18, 0.42),
        size: rand(2, 4.4) * power,
        color,
        shape: "spark",
        glow: true,
      });
    }
  }

  /** Soft ground dust — footfalls, landings, slides. */
  dust(x: number, y: number, dirX = 0, color = "rgba(210,196,255,0.55)") {
    this.spawn({
      x: x + rand(-3, 3),
      y,
      vx: -dirX * rand(10, 34) + rand(-14, 14),
      vy: rand(-18, -4),
      g: 24,
      drag: 3.2,
      life: rand(0.28, 0.5),
      size: rand(4, 8),
      shrink: 1.9,
      color,
      shape: "dust",
      glow: false,
    });
  }

  /** Rising embers for fire / magic auras. */
  embers(x: number, y: number, color: string, count = 4) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + rand(-10, 10),
        y: y + rand(-6, 6),
        vx: rand(-22, 22),
        vy: rand(-70, -26),
        g: -18,
        drag: 1.1,
        life: rand(0.4, 0.9),
        size: rand(2, 4),
        color,
        shape: "ember",
        glow: true,
      });
    }
  }

  /** Chunky debris when props/crates shatter. */
  shards(x: number, y: number, color: string, count = 9) {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI, 0);
      const s = rand(70, 200);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        g: 520,
        drag: 0.8,
        life: rand(0.4, 0.8),
        size: rand(3, 6.5),
        shrink: 0.7,
        rot: Math.random() * Math.PI,
        spin: rand(-10, 10),
        color,
        shape: "shard",
        glow: false,
      });
    }
  }

  /** Soul wisps drifting up when something dies. */
  souls(x: number, y: number, color: string, count = 6, power = 1) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + rand(-12, 12) * power,
        y: y + rand(-10, 10) * power,
        vx: rand(-40, 40),
        vy: rand(-110, -40) * power,
        g: -30,
        drag: 1.3,
        life: rand(0.5, 1.1),
        size: rand(3, 6) * power,
        color,
        shape: "wisp",
        glow: true,
      });
    }
  }

  /** Expanding impact ring. */
  ring(x: number, y: number, color: string, size = 26, life = 0.3) {
    this.spawn({
      x,
      y,
      life,
      size,
      shrink: 3.2,
      color,
      shape: "ring",
      glow: true,
      drag: 0,
    });
  }

  update(dt: number) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d;
      p.vy = p.vy * d + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }

  /** Draws every live particle. ox/oy is the camera offset. */
  draw(ctx: CanvasRenderingContext2D, ox: number, oy: number, w: number, h: number) {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const x = p.x + ox;
      const y = p.y + oy;
      // culling: skip anything outside the viewport
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      const k = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalAlpha = p.shape === "dust" ? k * 0.6 : k;
      if (p.glow) ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      const size = p.size * (1 - (1 - k) * p.shrink);
      if (p.shape === "ring") {
        ctx.lineWidth = Math.max(1, 4 * k);
        ctx.beginPath();
        ctx.arc(x, y, p.size * (1 + (1 - k) * 1.6), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === "shard") {
        ctx.translate(x, y);
        ctx.rotate(p.rot);
        ctx.fillRect(-size / 2, -size / 2, size, size * 0.7);
      } else if (p.shape === "spark") {
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-size * 1.8, -size * 0.32, size * 3.2, Math.max(1, size * 0.64));
      } else {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.5, size), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
