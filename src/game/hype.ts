// Big trailer-style announcements for the painted "Hollow Run Hero" build:
// WAVE INCOMING!, LEVEL UP!, HERO EVOLUTION READY!, MEGA BOSS INCOMING!,
// kill streaks and the evolution showcase. Drawn on the 2D overlay canvas.

export type HypeStyle = "gold" | "plate" | "boss" | "green" | "evolve" | "streak" | "rank";

interface Banner {
  text: string;
  sub?: string;
  style: HypeStyle;
  t: number;
  life: number;
  img?: HTMLImageElement | null;
  color?: string;
  /** screen height fraction to show at, and a smaller size */
  at?: number;
  small?: boolean;
  /** sub text that counts down (boss warning) */
  countdown?: boolean;
  /** companion rank badge: current rank and the bar's max */
  rank?: number;
  max?: number;
  /** stat-up lines shown beside the evolution showcase */
  stats?: string[];
}

export const TITLE_FONT = `"Cinzel", "Trajan Pro", Georgia, serif`;
export const NUM_FONT = `"Lilita One", "Arial Black", ui-sans-serif, system-ui`;

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function goldFill(ctx: CanvasRenderingContext2D, y: number, size: number, top = "#fff6c4", mid = "#ffc23a", bot = "#e0760e") {
  const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y + size * 0.2);
  g.addColorStop(0, top);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, bot);
  return g;
}

/** outlined, gradient-filled title text */
export function hypeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string | CanvasGradient,
  font = TITLE_FONT,
  italic = false,
) {
  ctx.font = `${italic ? "italic " : ""}900 ${size}px ${font}`;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(30,12,4,0.95)";
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export class Hype {
  private list: Banner[] = [];
  private last = 0;

  push(text: string, style: HypeStyle, opts: Partial<Omit<Banner, "text" | "style" | "t">> = {}) {
    const life = opts.life ?? (style === "evolve" ? 2.6 : style === "boss" ? 3.2 : style === "streak" ? 1.6 : 2.1);
    // a newer banner of the same kind replaces the old one
    this.list = this.list.filter((b) => b.text !== text && !(style === "streak" && b.style === "streak"));
    this.list.push({ text, style, t: 0, life, ...opts });
    // never more than two at once, so they don't stack into a wall of text
    if (this.list.length > 2) this.list.shift();
  }

  get busy() {
    return this.list.length > 0;
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, frozen = false) {
    const now = performance.now() / 1000;
    const dt = this.last ? Math.min(0.1, now - this.last) : 0;
    this.last = now;
    // a choice screen is open: banners wait, unseen, until it closes
    if (!this.list.length || frozen) return;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const scale = Math.min(1.25, Math.max(0.62, w / 900));
    let slot = 0;
    for (const b of this.list) {
      b.t += dt;
      const f = b.t / b.life;
      const inK = ease(b.t / 0.28);
      const out = f > 0.82 ? 1 - (f - 0.82) / 0.18 : 1;
      const alpha = Math.max(0, Math.min(1, inK * out));
      ctx.globalAlpha = alpha;
      if (b.style === "evolve") this.evolve(ctx, b, w, h, scale, inK);
      else if (b.style === "rank") {
        const y = h * 0.2 + slot * 110 * scale + 30 * scale;
        slot++;
        this.rankBanner(ctx, b, w, y, scale, inK, now);
      }
      else if (b.style === "streak") {
        const y = h * 0.2 + slot * 96 * scale;
        slot++;
        const pop = 1 + (1 - inK) * 0.5;
        ctx.save();
        ctx.translate(w / 2, y);
        ctx.scale(pop, pop);
        const num = b.text.split(" ")[0];
        const rest = b.text.slice(num.length + 1);
        const s = 30 * scale;
        ctx.font = `900 ${s * 1.3}px ${NUM_FONT}`;
        const nw = ctx.measureText(num + " ").width;
        ctx.font = `900 ${s}px ${TITLE_FONT}`;
        const rw = ctx.measureText(rest).width;
        const x0 = -(nw + rw) / 2;
        ctx.textAlign = "left";
        hypeText(ctx, num, x0, 0, s * 1.3, goldFill(ctx, 0, s * 1.3), NUM_FONT);
        hypeText(ctx, rest, x0 + nw, 2, s, goldFill(ctx, 2, s));
        if (b.sub) {
          ctx.textAlign = "center";
          hypeText(ctx, b.sub, 0, s * 1.05, s * 0.5, "#fff0c0", TITLE_FONT);
        }
        ctx.restore();
      } else {
        const y = b.at !== undefined ? h * b.at : h * (b.style === "boss" ? 0.3 : 0.2) + slot * 96 * scale;
        if (b.at === undefined) slot++;
        this.titled(ctx, b, w, y, scale, inK, now);
      }
      if (b.t >= b.life) b.t = Infinity;
    }
    this.list = this.list.filter((b) => b.t !== Infinity);
    ctx.restore();
  }

  private titled(ctx: CanvasRenderingContext2D, b: Banner, w: number, y: number, scale: number, inK: number, now: number) {
    const size = (b.small ? 24 : b.style === "boss" ? 34 : b.style === "plate" ? 30 : 34) * scale;
    ctx.font = `900 ${size}px ${TITLE_FONT}`;
    const tw = ctx.measureText(b.text).width;
    const pop = 1 + (1 - inK) * 0.45;
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.scale(pop, pop);
    if (b.style === "plate" || b.style === "boss") {
      const pw = tw + size * 3.2;
      const ph = size * 1.75;
      const red = b.style === "boss";
      // dark band fading at both ends
      const band = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
      const core = red ? "rgba(70,8,24,0.9)" : "rgba(22,14,40,0.86)";
      band.addColorStop(0, "rgba(0,0,0,0)");
      band.addColorStop(0.15, core);
      band.addColorStop(0.85, core);
      band.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      // rims
      const rim = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
      const rc = red ? "#ff4a6a" : "#ffcf6a";
      rim.addColorStop(0, "rgba(0,0,0,0)");
      rim.addColorStop(0.2, rc);
      rim.addColorStop(0.8, rc);
      rim.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rim;
      ctx.fillRect(-pw / 2, -ph / 2, pw, 2.5);
      ctx.fillRect(-pw / 2, ph / 2 - 2.5, pw, 2.5);
      if (red) {
        // pointed frame ends, pulsing
        const k = 0.6 + Math.sin(now * 10) * 0.4;
        ctx.strokeStyle = `rgba(255,70,110,${0.5 + k * 0.5})`;
        ctx.lineWidth = 3;
        ctx.shadowColor = "#ff2a5a";
        ctx.shadowBlur = 16 * k;
        const ex = tw / 2 + size * 1.1;
        ctx.beginPath();
        ctx.moveTo(-ex, -ph * 0.42);
        ctx.lineTo(ex, -ph * 0.42);
        ctx.lineTo(ex + size * 0.6, 0);
        ctx.lineTo(ex, ph * 0.42);
        ctx.lineTo(-ex, ph * 0.42);
        ctx.lineTo(-ex - size * 0.6, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        // diamond studs and a crest on top
        ctx.fillStyle = "#ffcf6a";
        for (const sx of [-1, 1]) {
          ctx.save();
          ctx.translate(sx * (tw / 2 + size * 0.9), 0);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-5, -5, 10, 10);
          ctx.restore();
        }
        ctx.save();
        ctx.translate(0, -ph / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#2a1a40";
        ctx.fillRect(-11, -11, 22, 22);
        ctx.strokeStyle = "#ffcf6a";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-11, -11, 22, 22);
        ctx.restore();
      }
    }
    const fill =
      b.style === "green"
        ? goldFill(ctx, 0, size, "#f4ffd0", "#b8f060", "#5aa020")
        : b.style === "boss"
          ? goldFill(ctx, 0, size, "#ffffff", "#ffd0dc", "#ff7a9a")
          : goldFill(ctx, 0, size);
    // glow behind the words
    ctx.shadowColor = b.style === "boss" ? "rgba(255,40,90,0.8)" : b.style === "green" ? "rgba(140,255,90,0.6)" : "rgba(255,170,40,0.65)";
    ctx.shadowBlur = 18;
    hypeText(ctx, b.text, 0, 0, size, fill, TITLE_FONT, b.style === "gold");
    ctx.shadowBlur = 0;
    if (b.sub) {
      let sub = b.sub;
      if (b.countdown) {
        const n = Math.max(1, 3 - Math.floor((b.t / b.life) * 3.2));
        sub = ["", "1...", "2...1...", "3...2...1..."][n];
      }
      hypeText(ctx, sub, 0, size * (b.style === "plate" || b.style === "boss" ? 1.35 : 1.05), size * (b.countdown ? 0.9 : 0.62), b.style === "green" ? goldFill(ctx, size * 1.05, size * 0.62, "#f4ffd0", "#b8f060", "#5aa020") : "#fff0c8", b.countdown ? NUM_FONT : TITLE_FONT);
    }
    ctx.restore();
  }

  /** companion found / rank up: a numbered shield badge over a plate and a rank bar */
  private rankBanner(ctx: CanvasRenderingContext2D, b: Banner, w: number, y: number, scale: number, inK: number, now: number) {
    const col = b.color ?? "#b46bff";
    const cx = w / 2;
    const bs = 30 * scale * (1 + (1 - inK) * 0.6);
    ctx.save();
    ctx.translate(cx, y - 44 * scale);
    // shield badge
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, -bs);
    ctx.lineTo(bs * 0.9, -bs * 0.6);
    ctx.lineTo(bs * 0.8, bs * 0.35);
    ctx.lineTo(0, bs);
    ctx.lineTo(-bs * 0.8, bs * 0.35);
    ctx.lineTo(-bs * 0.9, -bs * 0.6);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -bs, 0, bs);
    g.addColorStop(0, "#5a3a9a");
    g.addColorStop(1, "#24133f");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffcf6a";
    ctx.stroke();
    hypeText(ctx, String(b.rank ?? 1), 0, -bs * 0.12, bs * 0.95, goldFill(ctx, -bs * 0.12, bs * 0.95), NUM_FONT);
    hypeText(ctx, "RANK", 0, bs * 0.55, bs * 0.3, "#fff0c8", TITLE_FONT);
    ctx.restore();
    this.titled(ctx, { ...b, style: "plate" }, w, y + 6 * scale, scale * 0.82, inK, now);
    // rank bar
    const max = b.max ?? 5;
    const bw = 220 * scale;
    const by = y + 58 * scale;
    ctx.fillStyle = "rgba(20,10,36,0.9)";
    ctx.fillRect(cx - bw / 2 - 2, by - 2, bw + 4, 10);
    const fill = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
    fill.addColorStop(0, "#7a3cff");
    fill.addColorStop(1, col);
    ctx.fillStyle = fill;
    ctx.fillRect(cx - bw / 2, by, (bw * Math.min(max, b.rank ?? 1)) / max, 6);
    ctx.strokeStyle = "#ffcf6a";
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - bw / 2 - 2, by - 2, bw + 4, 10);
  }

  /** the hero's new form, shown big with a purple light behind it */
  private evolve(ctx: CanvasRenderingContext2D, b: Banner, w: number, h: number, scale: number, inK: number) {
    const cx = w / 2;
    const cy = h * 0.52;
    const col = b.color ?? "#b46bff";
    // dim the field a little
    ctx.fillStyle = "rgba(10,6,22,0.35)";
    ctx.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.42;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, col + "cc");
    g.addColorStop(0.45, col + "44");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // light shafts
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) {
      const x = cx + (i - 3) * R * 0.14 + Math.sin(b.t * 3 + i) * 6;
      const sw = R * (0.05 + (i % 3) * 0.03);
      const sg = ctx.createLinearGradient(0, cy - R * 1.3, 0, cy + R * 0.5);
      sg.addColorStop(0, "rgba(0,0,0,0)");
      sg.addColorStop(0.5, col + "55");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(x - sw / 2, cy - R * 1.3, sw, R * 1.8);
    }
    ctx.restore();
    if (b.img && b.img.naturalWidth) {
      const ih = Math.min(h * 0.5, 340 * scale) * (0.7 + inK * 0.3);
      const iw = (ih * b.img.naturalWidth) / b.img.naturalHeight;
      ctx.drawImage(b.img, cx - iw / 2, cy - ih * 0.55, iw, ih);
    }
    const ty = Math.max(46 * scale, cy - Math.min(h * 0.5, 340 * scale) * 0.55 - 40 * scale);
    this.titled(ctx, { ...b, style: "plate", sub: undefined }, w, ty, scale, inK, 0);
    if (b.sub) {
      const s = 22 * scale;
      hypeText(ctx, b.sub, cx, cy + Math.min(h * 0.5, 340 * scale) * 0.5 + s, s, goldFill(ctx, cy, s));
    }
    // stat-up list on the right, one line at a time
    if (b.stats?.length) {
      const s = 16 * scale;
      const x = Math.min(w - 20 * scale, cx + Math.min(w * 0.42, 420 * scale));
      ctx.textAlign = "right";
      b.stats.forEach((line, i) => {
        const k = ease((b.t - 0.3 - i * 0.18) / 0.25);
        if (k <= 0) return;
        const ly = cy - (b.stats!.length * s * 1.7) / 2 + i * s * 1.7;
        ctx.globalAlpha = Math.min(ctx.globalAlpha, k);
        hypeText(ctx, line + "  ", x - s * 1.1 - (1 - k) * 30, ly, s, goldFill(ctx, ly, s));
        hypeText(ctx, "▲", x - (1 - k) * 30, ly, s * 0.9, "#7dff8a", NUM_FONT);
      });
      ctx.textAlign = "center";
    }
  }
}
