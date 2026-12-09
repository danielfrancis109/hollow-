// Procedural character animation. Instead of sprite sheets, each chibi sprite
// is driven by a tiny animation state machine that squashes, bobs, leans and
// lunges it. Everything is delta-time driven so it looks identical at any FPS.

export type AnimState = "idle" | "run" | "attack" | "hurt" | "death";

export interface AnimPose {
  /** vertical offset (negative = up) */
  bob: number;
  /** horizontal offset, used for attack lunges */
  push: number;
  /** horizontal scale */
  sx: number;
  /** vertical scale */
  sy: number;
  /** body lean, radians */
  tilt: number;
  /** 0..1 white flash amount */
  flash: number;
  /** 0..1 alpha */
  alpha: number;
}

const NEUTRAL: AnimPose = { bob: 0, push: 0, sx: 1, sy: 1, tilt: 0, flash: 0, alpha: 1 };

export interface AnimInput {
  /** run clock, seconds */
  time: number;
  /** per-entity phase so a crowd doesn't animate in lockstep */
  phase: number;
  /** 0..1 movement magnitude */
  speed: number;
  /** seconds left of the attack animation */
  attackT: number;
  /** total length of the attack animation */
  attackMax: number;
  /** seconds left of the hurt reaction */
  hurtT: number;
  /** seconds left of the death animation, 0 if alive */
  deathT?: number;
  deathMax?: number;
  /** scales the whole animation (big bosses move heavier/slower) */
  weight?: number;
}

/** Which clip should be playing right now. */
export function animState(i: AnimInput): AnimState {
  if (i.deathT && i.deathT > 0) return "death";
  if (i.hurtT > 0) return "hurt";
  if (i.attackT > 0) return "attack";
  return i.speed > 0.12 ? "run" : "idle";
}

/**
 * Blends the clips into a single pose. Adjacent clips overlap rather than
 * snapping, which reads as a smooth transition.
 */
export function pose(i: AnimInput): AnimPose {
  const w = i.weight ?? 1;
  const heavy = 1 / Math.max(0.6, w);
  const t = i.time * heavy + i.phase;
  const p: AnimPose = { ...NEUTRAL };

  // idle: slow breathing
  const breathe = Math.sin(t * 2.6) * 0.5 + 0.5;
  const idleAmt = 1 - Math.min(1, i.speed / 0.3);
  p.sy += breathe * 0.045 * idleAmt;
  p.sx -= breathe * 0.03 * idleAmt;
  p.bob -= breathe * 1.6 * idleAmt;

  // run: step bounce + alternating body tilt + forward lean
  if (i.speed > 0.05) {
    const step = Math.sin(t * 13 * Math.min(1.4, 0.6 + i.speed));
    const amt = Math.min(1, i.speed);
    p.bob -= Math.abs(step) * 3.4 * amt;
    p.tilt += step * 0.07 * amt;
    p.sy += Math.abs(step) * 0.05 * amt;
    p.sx -= Math.abs(step) * 0.04 * amt;
  }

  // attack: anticipation squash, then a snappy lunge, then recovery
  if (i.attackT > 0 && i.attackMax > 0) {
    const k = 1 - i.attackT / i.attackMax; // 0 -> 1 through the swing
    if (k < 0.28) {
      const a = k / 0.28;
      p.sx += 0.16 * a;
      p.sy -= 0.14 * a;
      p.push -= 5 * a;
      p.tilt -= 0.1 * a;
    } else {
      const a = (k - 0.28) / 0.72;
      const ease = Math.sin(a * Math.PI);
      p.push += 13 * ease;
      p.sx -= 0.1 * ease;
      p.sy += 0.16 * ease;
      p.tilt += 0.2 * ease;
    }
  }

  // hurt: white flash, recoil and a shudder
  if (i.hurtT > 0) {
    const a = Math.min(1, i.hurtT / 0.25);
    p.flash = a;
    p.push -= 7 * a;
    p.sx += 0.12 * a;
    p.sy -= 0.12 * a;
    p.tilt += Math.sin(i.time * 60) * 0.12 * a;
  }

  // death: spin out, flatten and fade
  if (i.deathT && i.deathT > 0) {
    const k = 1 - i.deathT / (i.deathMax || 0.4);
    p.alpha = Math.max(0, 1 - k);
    p.tilt += k * 1.5;
    p.sy *= 1 - k * 0.5;
    p.sx *= 1 + k * 0.25;
    p.bob -= k * 10;
  }

  return p;
}

/**
 * Applies a pose to the canvas transform. Call between save()/restore().
 * `facing` is -1 to mirror the sprite.
 */
export function applyPose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: AnimPose,
  facing = 1,
) {
  ctx.translate(x + p.push * facing, y + p.bob);
  ctx.rotate(p.tilt * facing);
  ctx.scale(p.sx * facing, p.sy);
  ctx.globalAlpha *= p.alpha;
}
