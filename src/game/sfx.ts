// Layered WebAudio sound effects — synthesised live, no asset downloads, mutable from the HUD.
// Each sound mixes a few voices (filtered noise for air and impact, oscillators for
// tone and body) through a shared compressor and a short generated reverb.

export type SfxId =
  | "swing"
  | "shoot"
  | "hit"
  | "crit"
  | "hurt"
  | "pickup"
  | "coin"
  | "levelup"
  | "evolve"
  | "die"
  // weapon voices
  | "bow"
  | "crossbow"
  | "axes"
  | "knives"
  | "staff"
  | "prism"
  | "storm"
  | "pyre"
  | "explode"
  | "zap";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wet: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
const lastAt: Partial<Record<SfxId, number>> = {};
let voices = 0;

export function setMuted(m: boolean) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function setup(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const c = new AC();
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 5;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  comp.connect(c.destination);
  master = c.createGain();
  master.gain.value = 0.7;
  master.connect(comp);
  // short room reverb from decaying stereo noise
  const len = Math.floor(c.sampleRate * 1.3);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const verb = c.createConvolver();
  verb.buffer = ir;
  wet = c.createGain();
  wet.gain.value = 0.22;
  wet.connect(verb).connect(comp);
  // one second of white noise shared by every noisy voice
  noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const n = noiseBuf.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  ctx = c;
  return c;
}

interface Env {
  /** start delay, seconds */
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** amount sent to the reverb, 0..1 */
  verb?: number;
}

function out(c: AudioContext, g: GainNode, e: Env) {
  g.connect(master!);
  if (e.verb) {
    const s = c.createGain();
    s.gain.value = e.verb;
    g.connect(s).connect(wet!);
  }
}

function envelope(c: AudioContext, e: Env, t: number) {
  const g = c.createGain();
  const a = e.attack ?? 0.004;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(e.gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + e.dur);
  return g;
}

/** a pitched voice gliding from f0 to f1 */
function tone(c: AudioContext, t0: number, type: OscillatorType, f0: number, f1: number, e: Env, pitch: number) {
  const t = t0 + (e.at ?? 0);
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), t + (e.attack ?? 0.004) + e.dur);
  const g = envelope(c, e, t);
  o.connect(g);
  out(c, g, e);
  o.start(t);
  o.stop(t + (e.attack ?? 0.004) + e.dur + 0.05);
}

/** filtered noise sweeping its filter from f0 to f1 (air, whooshes, impacts) */
function noise(c: AudioContext, t0: number, kind: BiquadFilterType, f0: number, f1: number, q: number, e: Env) {
  const t = t0 + (e.at ?? 0);
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = c.createBiquadFilter();
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + (e.attack ?? 0.004) + e.dur);
  const g = envelope(c, e, t);
  s.connect(f).connect(g);
  out(c, g, e);
  s.start(t, Math.random() * 0.5);
  s.stop(t + (e.attack ?? 0.004) + e.dur + 0.05);
}

/** a small bell / ping: a sine with a quieter inharmonic partial */
function bell(c: AudioContext, t0: number, f: number, e: Env, pitch: number) {
  tone(c, t0, "sine", f, f * 0.995, e, pitch);
  tone(c, t0, "sine", f * 2.76, f * 2.74, { ...e, gain: e.gain * 0.3, dur: e.dur * 0.6 }, pitch);
}

const SOUNDS: Record<SfxId, (c: AudioContext, t: number, p: number) => void> = {
  // ---- weapons
  bow: (c, t, p) => {
    tone(c, t, "triangle", 330, 196, { dur: 0.12, gain: 0.12 }, p); // string twang
    tone(c, t, "sawtooth", 110, 90, { dur: 0.06, gain: 0.05 }, p);
    noise(c, t, "bandpass", 2600, 700, 1.4, { at: 0.01, dur: 0.16, gain: 0.16, attack: 0.02 }); // arrow whoosh
  },
  crossbow: (c, t, p) => {
    noise(c, t, "highpass", 3500, 2500, 0.8, { dur: 0.03, gain: 0.22 }); // trigger clack
    tone(c, t, "square", 150, 55, { dur: 0.08, gain: 0.08 }, p); // heavy thunk
    noise(c, t, "bandpass", 1800, 500, 1.2, { at: 0.015, dur: 0.12, gain: 0.14, attack: 0.012 });
  },
  axes: (c, t, p) => {
    noise(c, t, "bandpass", 700, 260, 1.6, { dur: 0.24, gain: 0.2, attack: 0.04 }); // heavy swoosh
    noise(c, t, "bandpass", 1400, 500, 2, { at: 0.07, dur: 0.16, gain: 0.1, attack: 0.03 });
    bell(c, t, 1900, { at: 0.01, dur: 0.12, gain: 0.025 }, p);
  },
  knives: (c, t, p) => {
    noise(c, t, "bandpass", 5200, 2400, 2.5, { dur: 0.07, gain: 0.14, attack: 0.008 }); // zip
    noise(c, t, "bandpass", 4600, 2000, 2.5, { at: 0.045, dur: 0.07, gain: 0.1, attack: 0.008 });
    bell(c, t, 3200, { dur: 0.06, gain: 0.03 }, p); // steel tick
  },
  swing: (c, t, p) => {
    noise(c, t, "bandpass", 1600, 380, 1.3, { dur: 0.2, gain: 0.22, attack: 0.03 }); // blade through air
    tone(c, t, "sine", 190, 90, { dur: 0.16, gain: 0.06, attack: 0.02 }, p);
    bell(c, t, 2300, { at: 0.02, dur: 0.18, gain: 0.02, verb: 0.3 }, p); // a little ring of steel
  },
  staff: (c, t, p) => {
    tone(c, t, "sine", 392, 784, { dur: 0.22, gain: 0.08, attack: 0.02, verb: 0.6 }, p);
    tone(c, t, "sine", 588, 1176, { dur: 0.2, gain: 0.05, attack: 0.02, verb: 0.6 }, p * 1.004);
    noise(c, t, "highpass", 5000, 8000, 0.7, { dur: 0.25, gain: 0.05, attack: 0.03, verb: 0.5 }); // shimmer
    tone(c, t, "triangle", 120, 70, { dur: 0.14, gain: 0.07 }, p); // body
  },
  prism: (c, t, p) => {
    bell(c, t, 1318, { dur: 0.32, gain: 0.07, verb: 0.6 }, p);
    bell(c, t, 1976, { at: 0.03, dur: 0.28, gain: 0.05, verb: 0.6 }, p);
    tone(c, t, "sine", 2640, 3520, { dur: 0.12, gain: 0.03, verb: 0.4 }, p);
    noise(c, t, "highpass", 6000, 3000, 1, { dur: 0.1, gain: 0.06 });
  },
  storm: (c, t, p) => {
    tone(c, t, "sawtooth", 1500, 160, { dur: 0.14, gain: 0.07 }, p); // electric snap
    noise(c, t, "highpass", 2000, 6000, 0.9, { dur: 0.09, gain: 0.18 }); // crackle
    noise(c, t, "highpass", 3000, 1200, 0.9, { at: 0.06, dur: 0.07, gain: 0.12 });
    tone(c, t, "square", 60, 45, { dur: 0.1, gain: 0.05 }, p); // hum
  },
  pyre: (c, t, p) => {
    noise(c, t, "lowpass", 2200, 300, 0.8, { dur: 0.32, gain: 0.24, attack: 0.03, verb: 0.2 }); // whoomp of flame
    tone(c, t, "sine", 110, 55, { dur: 0.25, gain: 0.1, attack: 0.02 }, p);
    noise(c, t, "bandpass", 3000, 1500, 3, { at: 0.08, dur: 0.18, gain: 0.04 }); // crackle
  },
  shoot: (c, t, p) => SOUNDS.bow(c, t, p),
  zap: (c, t, p) => {
    noise(c, t, "highpass", 3000, 7000, 0.8, { dur: 0.06, gain: 0.14 });
    tone(c, t, "sawtooth", 2200, 400, { dur: 0.07, gain: 0.04 }, p);
  },
  // ---- impacts
  hit: (c, t, p) => {
    tone(c, t, "sine", 170, 60, { dur: 0.1, gain: 0.16 }, p); // body thud
    noise(c, t, "lowpass", 3000, 600, 0.7, { dur: 0.05, gain: 0.14 }); // smack
  },
  crit: (c, t, p) => {
    tone(c, t, "sine", 150, 45, { dur: 0.16, gain: 0.2 }, p);
    noise(c, t, "bandpass", 2600, 900, 1, { dur: 0.08, gain: 0.2 });
    bell(c, t, 1760, { at: 0.01, dur: 0.35, gain: 0.07, verb: 0.6 }, p); // bright ring
    bell(c, t, 2637, { at: 0.04, dur: 0.3, gain: 0.04, verb: 0.6 }, p);
  },
  explode: (c, t, p) => {
    noise(c, t, "lowpass", 1800, 90, 0.7, { dur: 0.6, gain: 0.32, attack: 0.008, verb: 0.35 });
    tone(c, t, "sine", 85, 32, { dur: 0.5, gain: 0.26, attack: 0.006 }, p); // sub boom
    noise(c, t, "bandpass", 4000, 1200, 1.5, { at: 0.03, dur: 0.25, gain: 0.06 }); // debris
  },
  hurt: (c, t, p) => {
    tone(c, t, "sawtooth", 240, 95, { dur: 0.18, gain: 0.09 }, p);
    noise(c, t, "lowpass", 1400, 300, 1, { dur: 0.12, gain: 0.18 });
    tone(c, t, "sine", 110, 50, { dur: 0.16, gain: 0.14 }, p);
  },
  die: (c, t, p) => {
    noise(c, t, "bandpass", 1800, 200, 1.1, { dur: 0.35, gain: 0.2, attack: 0.01, verb: 0.4 }); // poof
    tone(c, t, "triangle", 300, 70, { dur: 0.4, gain: 0.1 }, p);
    bell(c, t, 880, { at: 0.06, dur: 0.3, gain: 0.03, verb: 0.7 }, p); // soul ping
  },
  // ---- rewards
  pickup: (c, t, p) => {
    bell(c, t, 1046, { dur: 0.1, gain: 0.07, verb: 0.3 }, p);
    bell(c, t, 1568, { at: 0.05, dur: 0.14, gain: 0.07, verb: 0.3 }, p);
  },
  coin: (c, t, p) => {
    tone(c, t, "square", 1318, 1318, { dur: 0.05, gain: 0.035 }, p);
    tone(c, t, "square", 1760, 1760, { at: 0.05, dur: 0.16, gain: 0.035, verb: 0.3 }, p);
    bell(c, t, 2637, { at: 0.05, dur: 0.18, gain: 0.03 }, p);
  },
  levelup: (c, t, p) => {
    [523, 659, 784, 1046].forEach((f, i) => {
      tone(c, t, "triangle", f, f, { at: i * 0.075, dur: 0.22, gain: 0.07, verb: 0.5 }, p);
      bell(c, t, f * 2, { at: i * 0.075, dur: 0.18, gain: 0.025, verb: 0.5 }, p);
    });
    noise(c, t, "highpass", 6000, 9000, 0.7, { at: 0.2, dur: 0.4, gain: 0.04, attack: 0.1, verb: 0.6 });
  },
  evolve: (c, t, p) => {
    for (const [f, d] of [[262, 0], [330, 0.004], [392, -0.004], [523, 0.002]] as const)
      tone(c, t, "sawtooth", f, f * 2, { dur: 0.75, gain: 0.025, attack: 0.25, verb: 0.7 }, p * (1 + d));
    tone(c, t, "sine", 65, 130, { dur: 0.8, gain: 0.12, attack: 0.2, verb: 0.3 }, p);
    noise(c, t, "bandpass", 800, 7000, 1.2, { dur: 0.8, gain: 0.08, attack: 0.3, verb: 0.6 }); // rising whoosh
    [1046, 1318, 1568, 2093].forEach((f, i) => bell(c, t, f, { at: 0.55 + i * 0.06, dur: 0.4, gain: 0.04, verb: 0.8 }, p));
  },
};

const GAP: Partial<Record<SfxId, number>> = { hit: 40, zap: 60, coin: 45, pickup: 45, explode: 90 };

export function playSfx(id: SfxId) {
  if (muted || typeof window === "undefined") return;
  const now = performance.now();
  // throttle repeats so held-down attacks and big crowds don't turn into a buzzsaw
  if (now - (lastAt[id] ?? 0) < (GAP[id] ?? 55)) return;
  if (voices > 18) return;
  lastAt[id] = now;
  try {
    const c = setup();
    if (!c) return;
    if (c.state === "suspended") void c.resume();
    voices++;
    setTimeout(() => voices--, 250);
    // a touch of pitch variety so repeats never sound identical
    SOUNDS[id](c, c.currentTime + 0.005, 0.94 + Math.random() * 0.12);
  } catch {
    /* audio unavailable */
  }
}

/** the firing sound of each weapon */
export function weaponSfx(weapon: string): SfxId {
  switch (weapon) {
    case "crossbow":
    case "axes":
    case "knives":
    case "staff":
    case "prism":
    case "storm":
    case "pyre":
    case "bow":
      return weapon;
    case "shortsword":
      return "swing";
    default:
      return "bow";
  }
}
