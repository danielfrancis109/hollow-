// Hand-painted dungeon look for the "Hollow Run Hero" build: a slate
// cobblestone floor, moss and grass, rune plazas, glowing crystal clusters,
// braziers with live flames, crates, barrels and rubble. Everything is painted
// procedurally on canvases at start-up (no downloads) and placed per chunk
// from a seeded hash, so the same spot always looks the same.
import * as THREE from "three";
import { spriteUrl } from "@/game/sprites";

type Ctx = CanvasRenderingContext2D;

const TILE_WORLD = 512; // world px covered by one floor texture repeat
const CHUNK = 520; // decoration chunk size, world px

function hash(a: number, b: number, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function texOf(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ------------------------------------------------------------------ floor

/** seamless slate cobblestones: voronoi stones with bevels, mortar and moss */
function paintFloor(): HTMLCanvasElement {
  const S = 1024;
  const N = 15; // stones per row
  const cell = S / N;
  const rnd = seeded(7);
  const pts: { x: number; y: number; l: number; h: number; moss: number }[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      pts.push({
        x: (i + 0.15 + rnd() * 0.7) * cell,
        y: (j + 0.15 + rnd() * 0.7) * cell,
        l: rnd(),
        h: rnd(),
        moss: rnd(),
      });
  const [c, g] = canvas(S);
  const img = g.createImageData(S, S);
  const d = img.data;
  // smooth value noise for large-scale colour drift and moss
  const nz = (x: number, y: number, f: number, seed: number) => {
    const X = x * f,
      Y = y * f;
    const xi = Math.floor(X),
      yi = Math.floor(Y);
    const xf = X - xi,
      yf = Y - yi;
    const P = Math.round(S * f);
    const v = (a: number, b: number) => hash(((a % P) + P) % P, ((b % P) + P) % P, seed);
    const u = xf * xf * (3 - 2 * xf),
      w = yf * yf * (3 - 2 * yf);
    return (
      (v(xi, yi) * (1 - u) + v(xi + 1, yi) * u) * (1 - w) + (v(xi, yi + 1) * (1 - u) + v(xi + 1, yi + 1) * u) * w
    );
  };
  for (let y = 0; y < S; y++) {
    const cj = Math.floor(y / cell);
    for (let x = 0; x < S; x++) {
      const ci = Math.floor(x / cell);
      let d1 = 1e9,
        d2 = 1e9,
        best = 0,
        bx = 0,
        by = 0;
      for (let oj = -1; oj <= 1; oj++)
        for (let oi = -1; oi <= 1; oi++) {
          const ii = ci + oi,
            jj = cj + oj;
          const wi = ((ii % N) + N) % N,
            wj = ((jj % N) + N) % N;
          const p = pts[wj * N + wi];
          const px = p.x + (ii - wi) * cell,
            py = p.y + (jj - wj) * cell;
          const dd = (x - px) ** 2 + (y - py) ** 2;
          if (dd < d1) {
            d2 = d1;
            d1 = dd;
            best = wj * N + wi;
            bx = px;
            by = py;
          } else if (dd < d2) d2 = dd;
        }
      const p = pts[best];
      const edge = Math.sqrt(d2) - Math.sqrt(d1); // distance to the stone's border
      const big = nz(x, y, 1 / 128, 3);
      const fine = hash(x, y, 9);
      const moss = nz(x, y, 1 / 96, 11);
      // stone body: cool slate, each stone its own shade
      let r = 58 + p.l * 26 + big * 16;
      let gg = 64 + p.l * 26 + big * 14;
      let b = 80 + p.l * 28 + big * 10;
      // warm a few stones, green-tint some
      if (p.h > 0.82) {
        r += 12;
        gg += 6;
        b -= 6;
      } else if (p.h < 0.12) {
        gg += 8;
        b -= 6;
      }
      // bevel: light from the upper left
      const dx = x - bx,
        dy = y - by;
      const len = Math.hypot(dx, dy) || 1;
      const rim = Math.max(0, 1 - edge / 9);
      const lit = ((-dx - dy) / len) * rim * 30;
      r += lit;
      gg += lit;
      b += lit;
      // dome shading and grain
      const dome = Math.min(1, edge / 22);
      const k = 0.78 + dome * 0.22 + (fine - 0.5) * 0.1;
      r *= k;
      gg *= k;
      b *= k;
      // mortar gaps, mossy in damp patches
      if (edge < 3.2) {
        const m = moss > 0.55 ? 1 : 0;
        r = 20 + m * 14;
        gg = 24 + m * 34;
        b = 30 + m * 6;
      } else if (moss > 0.62 && p.moss > 0.35) {
        // moss creeping over stones
        const a = Math.min(1, (moss - 0.62) * 5) * (0.55 + fine * 0.45) * (edge < 10 ? 1 : 0.55);
        r = r * (1 - a) + (46 + fine * 30) * a;
        gg = gg * (1 - a) + (86 + fine * 50) * a;
        b = b * (1 - a) + (40 + fine * 14) * a;
      }
      const o = (y * S + x) * 4;
      d[o] = r;
      d[o + 1] = gg;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // hairline cracks
  const rr = seeded(21);
  g.strokeStyle = "rgba(10,12,18,0.55)";
  g.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    let x = rr() * S,
      y = rr() * S;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (rr() - 0.5) * 26;
      y += (rr() - 0.5) * 26;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

// ------------------------------------------------------------------ decals

function paintMoss(seed: number): HTMLCanvasElement {
  const S = 256;
  const [c, g] = canvas(S);
  const r = seeded(seed);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * 70;
    const x = S / 2 + Math.cos(a) * d,
      y = S / 2 + Math.sin(a) * d;
    const rad = 26 + r() * 36;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const tone = r();
    gr.addColorStop(0, `rgba(${60 + tone * 40},${110 + tone * 50},${44 + tone * 16},0.85)`);
    gr.addColorStop(1, "rgba(40,80,30,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // grass blades
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 90;
    const x = S / 2 + Math.cos(a) * d,
      y = S / 2 + Math.sin(a) * d;
    const h = 6 + r() * 12;
    g.strokeStyle = `rgba(${90 + r() * 70},${150 + r() * 70},${60 + r() * 30},0.9)`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (r() - 0.5) * 6, y - h * 0.6, x + (r() - 0.5) * 8, y - h);
    g.stroke();
  }
  return c;
}

/** a round plaza of fitted stones with a glowing rune ring */
function paintPlaza(): HTMLCanvasElement {
  const S = 1024;
  const [c, g] = canvas(S);
  const C = S / 2;
  const r = seeded(77);
  // outer dark rim
  g.fillStyle = "rgba(20,22,30,0.9)";
  g.beginPath();
  g.arc(C, C, 500, 0, Math.PI * 2);
  g.fill();
  const rings = [
    [470, 410, 26],
    [405, 335, 22],
    [330, 250, 18],
    [245, 160, 14],
    [155, 70, 9],
  ];
  for (const [ro, ri, n] of rings) {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.012;
      const a1 = ((i + 1) / n) * Math.PI * 2 - 0.012;
      const l = 64 + r() * 30;
      const gr = g.createRadialGradient(C, C, ri, C, C, ro);
      gr.addColorStop(0, `rgb(${l - 8},${l - 2},${l + 14})`);
      gr.addColorStop(0.5, `rgb(${l + 8},${l + 12},${l + 26})`);
      gr.addColorStop(1, `rgb(${l - 14},${l - 10},${l + 4})`);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(C, C, ro - 3, a0, a1);
      g.arc(C, C, ri + 3, a1, a0, true);
      g.closePath();
      g.fill();
    }
  }
  // centre stone
  const cg = g.createRadialGradient(C - 20, C - 20, 4, C, C, 66);
  cg.addColorStop(0, "#6c7488");
  cg.addColorStop(1, "#3c4252");
  g.fillStyle = cg;
  g.beginPath();
  g.arc(C, C, 64, 0, Math.PI * 2);
  g.fill();
  // carved rune ring
  g.save();
  g.translate(C, C);
  g.strokeStyle = "rgba(120,200,255,0.55)";
  g.lineWidth = 4;
  g.shadowColor = "rgba(90,180,255,0.9)";
  g.shadowBlur = 14;
  g.beginPath();
  g.arc(0, 0, 372, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 204, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * Math.PI * 2);
    g.translate(0, -288);
    g.beginPath();
    const k = i % 4;
    if (k === 0) {
      g.moveTo(-14, 14);
      g.lineTo(0, -16);
      g.lineTo(14, 14);
      g.moveTo(-8, 2);
      g.lineTo(8, 2);
    } else if (k === 1) {
      g.arc(0, 0, 12, 0, Math.PI * 1.5);
      g.moveTo(0, -18);
      g.lineTo(0, 18);
    } else if (k === 2) {
      g.moveTo(-12, -14);
      g.lineTo(12, 14);
      g.moveTo(12, -14);
      g.lineTo(-12, 14);
    } else {
      g.moveTo(0, -18);
      g.lineTo(12, 0);
      g.lineTo(0, 18);
      g.lineTo(-12, 0);
      g.closePath();
    }
    g.stroke();
    g.restore();
  }
  g.restore();
  // soft edge so it sits into the floor
  const fade = g.createRadialGradient(C, C, 440, C, C, 512);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = fade;
  g.fillRect(0, 0, S, S);
  return c;
}

// ------------------------------------------------------------------ objects

function paintCrystals(seed: number, hue: number): HTMLCanvasElement {
  const W = 256,
    H = 320;
  const [c, g] = canvas(W, H);
  const r = seeded(seed);
  const base = H - 30;
  // rocky base
  g.fillStyle = "#2c2f3c";
  g.beginPath();
  g.ellipse(W / 2, base, 90, 26, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3d4254";
  g.beginPath();
  g.ellipse(W / 2 - 10, base - 6, 70, 18, 0, 0, Math.PI * 2);
  g.fill();
  const shards = 4 + Math.floor(r() * 3);
  const list: { x: number; h: number; w: number; tilt: number }[] = [];
  for (let i = 0; i < shards; i++) {
    const center = i === Math.floor(shards / 2);
    list.push({
      x: W / 2 + (i - shards / 2 + 0.5) * 30 + (r() - 0.5) * 14,
      h: center ? 210 + r() * 40 : 90 + r() * 110,
      w: center ? 34 : 18 + r() * 14,
      tilt: (i - shards / 2 + 0.5) * 0.2 + (r() - 0.5) * 0.2,
    });
  }
  list.sort((a, b) => a.h - b.h);
  for (const s of list) {
    g.save();
    g.translate(s.x, base);
    g.rotate(s.tilt);
    const { h, w } = s;
    // left face (lit), right face (shaded), tip
    const lf = g.createLinearGradient(-w, -h, 0, 0);
    lf.addColorStop(0, `hsl(${hue},100%,88%)`);
    lf.addColorStop(0.4, `hsl(${hue},95%,64%)`);
    lf.addColorStop(1, `hsl(${hue + 10},85%,32%)`);
    g.fillStyle = lf;
    g.beginPath();
    g.moveTo(0, -h);
    g.lineTo(-w / 2, -h * 0.78);
    g.lineTo(-w / 2, 0);
    g.lineTo(0, 4);
    g.closePath();
    g.fill();
    const rf = g.createLinearGradient(0, -h, w, 0);
    rf.addColorStop(0, `hsl(${hue},90%,70%)`);
    rf.addColorStop(1, `hsl(${hue + 15},80%,22%)`);
    g.fillStyle = rf;
    g.beginPath();
    g.moveTo(0, -h);
    g.lineTo(w / 2, -h * 0.78);
    g.lineTo(w / 2, 0);
    g.lineTo(0, 4);
    g.closePath();
    g.fill();
    g.strokeStyle = `hsla(${hue},100%,92%,0.9)`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -h);
    g.lineTo(0, 2);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-w / 2 + 4, -h * 0.72);
    g.lineTo(-w / 2 + 4, -h * 0.3);
    g.stroke();
    g.restore();
  }
  return c;
}

function paintBrazier(): HTMLCanvasElement {
  const W = 192,
    H = 220;
  const [c, g] = canvas(W, H);
  const cx = W / 2;
  // stone pedestal
  const ped = g.createLinearGradient(cx - 40, 0, cx + 40, 0);
  ped.addColorStop(0, "#5a5f70");
  ped.addColorStop(0.5, "#454a5a");
  ped.addColorStop(1, "#2a2e3a");
  g.fillStyle = ped;
  g.beginPath();
  g.moveTo(cx - 44, H - 10);
  g.lineTo(cx - 30, H - 100);
  g.lineTo(cx + 30, H - 100);
  g.lineTo(cx + 44, H - 10);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(15,16,24,0.7)";
  g.lineWidth = 2;
  for (const y of [H - 40, H - 72]) {
    g.beginPath();
    g.moveTo(cx - 40, y);
    g.lineTo(cx + 40, y);
    g.stroke();
  }
  // iron bowl
  g.fillStyle = "#26222a";
  g.beginPath();
  g.ellipse(cx, H - 108, 62, 22, 0, 0, Math.PI);
  g.fill();
  g.fillStyle = "#3b3238";
  g.beginPath();
  g.ellipse(cx, H - 112, 62, 16, 0, 0, Math.PI * 2);
  g.fill();
  // embers
  const eg = g.createRadialGradient(cx, H - 114, 2, cx, H - 114, 56);
  eg.addColorStop(0, "#fff1a0");
  eg.addColorStop(0.35, "#ff9a2e");
  eg.addColorStop(1, "rgba(120,30,10,0.9)");
  g.fillStyle = eg;
  g.beginPath();
  g.ellipse(cx, H - 114, 52, 12, 0, 0, Math.PI * 2);
  g.fill();
  return c;
}

function paintFlame(): HTMLCanvasElement {
  const W = 128,
    H = 192;
  const [c, g] = canvas(W, H);
  const layer = (w: number, h: number, inner: string, outer: string) => {
    const gr = g.createRadialGradient(W / 2, H - h * 0.32, 2, W / 2, H - h * 0.4, h * 0.62);
    gr.addColorStop(0, inner);
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(W / 2, H - h);
    g.bezierCurveTo(W / 2 + w * 0.7, H - h * 0.55, W / 2 + w, H - 8, W / 2, H - 4);
    g.bezierCurveTo(W / 2 - w, H - 8, W / 2 - w * 0.7, H - h * 0.55, W / 2, H - h);
    g.fill();
  };
  layer(54, 186, "rgba(255,140,40,0.9)", "rgba(200,40,10,0)");
  layer(38, 140, "rgba(255,200,80,1)", "rgba(255,110,20,0)");
  layer(20, 86, "rgba(255,250,210,1)", "rgba(255,200,90,0)");
  return c;
}

function paintCrate(): HTMLCanvasElement {
  const W = 200,
    H = 210;
  const [c, g] = canvas(W, H);
  // front face
  const fx = 22,
    fy = 74,
    fw = 128,
    fh = 120;
  const wood = (x: number, y: number, w: number, h: number, l: number) => {
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, `hsl(30,48%,${l + 8}%)`);
    gr.addColorStop(1, `hsl(26,52%,${l - 6}%)`);
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
  };
  wood(fx, fy, fw, fh, 38);
  // top face
  g.fillStyle = "#b9844a";
  g.beginPath();
  g.moveTo(fx, fy);
  g.lineTo(fx + 44, fy - 50);
  g.lineTo(fx + fw + 44, fy - 50);
  g.lineTo(fx + fw, fy);
  g.closePath();
  g.fill();
  // side face
  g.fillStyle = "#5e3a1c";
  g.beginPath();
  g.moveTo(fx + fw, fy);
  g.lineTo(fx + fw + 44, fy - 50);
  g.lineTo(fx + fw + 44, fy + fh - 50);
  g.lineTo(fx + fw, fy + fh);
  g.closePath();
  g.fill();
  // planks and frame
  g.strokeStyle = "rgba(40,22,10,0.8)";
  g.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(fx, fy + (fh / 4) * i);
    g.lineTo(fx + fw, fy + (fh / 4) * i);
    g.stroke();
  }
  g.strokeStyle = "#7a4c26";
  g.lineWidth = 12;
  g.strokeRect(fx + 6, fy + 6, fw - 12, fh - 12);
  g.beginPath();
  g.moveTo(fx + 8, fy + fh - 8);
  g.lineTo(fx + fw - 8, fy + 8);
  g.stroke();
  g.strokeStyle = "rgba(255,210,150,0.35)";
  g.lineWidth = 2;
  g.strokeRect(fx + 1, fy + 1, fw - 2, fh - 2);
  // nails
  g.fillStyle = "#c9c4b8";
  for (const [x, y] of [
    [fx + 6, fy + 6],
    [fx + fw - 6, fy + 6],
    [fx + 6, fy + fh - 6],
    [fx + fw - 6, fy + fh - 6],
  ]) {
    g.beginPath();
    g.arc(x, y, 3, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function paintBarrel(): HTMLCanvasElement {
  const W = 150,
    H = 200;
  const [c, g] = canvas(W, H);
  const cx = W / 2,
    top = 34,
    bot = H - 14,
    rw = 52;
  const body = g.createLinearGradient(cx - rw, 0, cx + rw, 0);
  body.addColorStop(0, "#4a2a14");
  body.addColorStop(0.35, "#a66a36");
  body.addColorStop(0.6, "#8a5428");
  body.addColorStop(1, "#3a200e");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(cx - rw + 6, top);
  g.quadraticCurveTo(cx - rw - 10, (top + bot) / 2, cx - rw + 6, bot);
  g.lineTo(cx + rw - 6, bot);
  g.quadraticCurveTo(cx + rw + 10, (top + bot) / 2, cx + rw - 6, top);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(40,20,8,0.6)";
  g.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.moveTo(cx + i * 18, top + 4);
    g.quadraticCurveTo(cx + i * 22, (top + bot) / 2, cx + i * 18, bot - 2);
    g.stroke();
  }
  g.strokeStyle = "#3a3a44";
  g.lineWidth = 8;
  for (const y of [top + 26, bot - 26]) {
    g.beginPath();
    g.moveTo(cx - rw - 2, y);
    g.quadraticCurveTo(cx, y + 10, cx + rw + 2, y);
    g.stroke();
  }
  g.fillStyle = "#6a4020";
  g.beginPath();
  g.ellipse(cx, top, rw - 6, 14, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#2e1a0c";
  g.lineWidth = 3;
  g.stroke();
  return c;
}

function paintRocks(seed: number): HTMLCanvasElement {
  const W = 180,
    H = 120;
  const [c, g] = canvas(W, H);
  const r = seeded(seed);
  for (let i = 0; i < 4; i++) {
    const x = 40 + r() * 100,
      y = 70 + r() * 30,
      rx = 18 + r() * 26,
      ry = 12 + r() * 16;
    const gr = g.createRadialGradient(x - rx * 0.3, y - ry * 0.5, 2, x, y, rx);
    gr.addColorStop(0, "#7c8294");
    gr.addColorStop(1, "#2e3240");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function paintGlow(color: string): HTMLCanvasElement {
  const [c, g] = canvas(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color);
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/** dark stone wall face with moss on top, for arena edges */
function paintWall(): HTMLCanvasElement {
  const W = 512,
    H = 256;
  const [c, g] = canvas(W, H);
  g.fillStyle = "#262a36";
  g.fillRect(0, 0, W, H);
  const r = seeded(5);
  for (let row = 0; row < 6; row++) {
    const y = row * 44;
    let x = -r() * 60;
    while (x < W) {
      const w = 60 + r() * 50;
      const l = 40 + r() * 22;
      const gr = g.createLinearGradient(0, y, 0, y + 42);
      gr.addColorStop(0, `rgb(${l + 10},${l + 14},${l + 26})`);
      gr.addColorStop(1, `rgb(${l - 16},${l - 12},${l})`);
      g.fillStyle = gr;
      g.fillRect(x + 2, y + 2, w - 4, 40);
      x += w;
    }
  }
  // moss lip
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${50 + r() * 40},${100 + r() * 50},${40 + r() * 20},0.8)`;
    g.beginPath();
    g.arc(r() * W, r() * 22, 6 + r() * 12, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}


function paintCanopy(seed: number, hueBase: number, trunk: boolean, berries = false): HTMLCanvasElement {
  const W = 256,
    H = trunk ? 320 : 200;
  const [c, g] = canvas(W, H);
  const r = seeded(seed);
  const cy = trunk ? 120 : H - 90;
  if (trunk) {
    const tg = g.createLinearGradient(W / 2 - 18, 0, W / 2 + 18, 0);
    tg.addColorStop(0, "#5a3a22");
    tg.addColorStop(0.5, "#7a5030");
    tg.addColorStop(1, "#3a2414");
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(W / 2 - 16, H - 8);
    g.lineTo(W / 2 - 10, cy + 40);
    g.lineTo(W / 2 + 10, cy + 40);
    g.lineTo(W / 2 + 20, H - 8);
    g.closePath();
    g.fill();
    g.fillStyle = "#3a2414";
    g.beginPath();
    g.ellipse(W / 2 + 2, H - 8, 30, 8, 0, 0, Math.PI * 2);
    g.fill();
  }
  const blobs: [number, number, number][] = [];
  const n = trunk ? 16 : 11;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * (trunk ? 70 : 60);
    blobs.push([W / 2 + Math.cos(a) * d * 1.2, cy + Math.sin(a) * d * 0.8, (trunk ? 42 : 34) + r() * 22]);
  }
  blobs.sort((a, b) => a[1] - b[1]);
  // dark underside first, then lit leaf clumps
  for (const [x, y, rad] of blobs) {
    g.fillStyle = `hsl(${hueBase},45%,14%)`;
    g.beginPath();
    g.arc(x, y + 8, rad, 0, Math.PI * 2);
    g.fill();
  }
  for (const [x, y, rad] of blobs) {
    const gr = g.createRadialGradient(x - rad * 0.4, y - rad * 0.5, 2, x, y, rad);
    gr.addColorStop(0, `hsl(${hueBase - 10},60%,${52 + r() * 10}%)`);
    gr.addColorStop(0.6, `hsl(${hueBase},50%,30%)`);
    gr.addColorStop(1, `hsl(${hueBase + 10},50%,18%)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // leaf flecks
  for (let i = 0; i < 70; i++) {
    const [x, y, rad] = blobs[Math.floor(r() * blobs.length)];
    g.fillStyle = `hsla(${hueBase - 20},70%,${60 + r() * 20}%,0.6)`;
    g.beginPath();
    g.ellipse(x + (r() - 0.6) * rad, y + (r() - 0.7) * rad, 4, 2.5, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  if (berries)
    for (let i = 0; i < 14; i++) {
      const [x, y, rad] = blobs[Math.floor(r() * blobs.length)];
      g.fillStyle = "#ff3a5a";
      g.beginPath();
      g.arc(x + (r() - 0.5) * rad, y + (r() - 0.5) * rad, 4, 0, Math.PI * 2);
      g.fill();
    }
  return c;
}

function paintDeadTree(): HTMLCanvasElement {
  const W = 256,
    H = 320;
  const [c, g] = canvas(W, H);
  const r = seeded(31);
  g.lineCap = "round";
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(a) * len,
      y2 = y + Math.sin(a) * len;
    g.strokeStyle = depth > 2 ? "#3c3036" : "#4e3e40";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    if (depth < 4) {
      branch(x2, y2, a - 0.4 - r() * 0.3, len * 0.7, w * 0.62, depth + 1);
      branch(x2, y2, a + 0.4 + r() * 0.3, len * 0.66, w * 0.62, depth + 1);
    }
  };
  branch(W / 2, H - 10, -Math.PI / 2, 110, 22, 0);
  return c;
}

function paintStump(): HTMLCanvasElement {
  const W = 160,
    H = 130;
  const [c, g] = canvas(W, H);
  const side = g.createLinearGradient(30, 0, 130, 0);
  side.addColorStop(0, "#4a2e18");
  side.addColorStop(0.5, "#7a5030");
  side.addColorStop(1, "#3a2210");
  g.fillStyle = side;
  g.fillRect(34, 50, 92, 62);
  g.beginPath();
  g.ellipse(80, 112, 46, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#c79a62";
  g.beginPath();
  g.ellipse(80, 50, 46, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#8a6038";
  g.lineWidth = 2;
  for (const k of [0.75, 0.5, 0.25]) {
    g.beginPath();
    g.ellipse(80, 50, 46 * k, 16 * k, 0, 0, Math.PI * 2);
    g.stroke();
  }
  return c;
}

function paintPillar(): HTMLCanvasElement {
  const W = 160,
    H = 300;
  const [c, g] = canvas(W, H);
  const body = g.createLinearGradient(40, 0, 120, 0);
  body.addColorStop(0, "#7a8094");
  body.addColorStop(0.45, "#5a6074");
  body.addColorStop(1, "#2e3242");
  g.fillStyle = "#2a2e3a";
  g.fillRect(26, H - 40, 108, 32);
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(42, H - 40);
  g.lineTo(42, 70);
  g.lineTo(60, 52);
  g.lineTo(78, 76);
  g.lineTo(98, 46);
  g.lineTo(118, 64);
  g.lineTo(118, H - 40);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(20,22,30,0.5)";
  g.lineWidth = 3;
  for (const x of [62, 80, 98]) {
    g.beginPath();
    g.moveTo(x, 80);
    g.lineTo(x, H - 42);
    g.stroke();
  }
  g.fillStyle = "rgba(70,120,50,0.85)";
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.arc(44 + (i % 4) * 22, H - 44 - Math.floor(i / 4) * 12, 8, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function paintMushrooms(): HTMLCanvasElement {
  const W = 160,
    H = 140;
  const [c, g] = canvas(W, H);
  for (const [x, h, rad] of [
    [60, 70, 30],
    [104, 46, 20],
    [36, 36, 14],
  ]) {
    g.fillStyle = "#d8d0c0";
    g.fillRect(x - 5, H - 10 - h, 10, h);
    const gr = g.createRadialGradient(x - rad * 0.3, H - 14 - h, 2, x, H - 10 - h, rad);
    gr.addColorStop(0, "#c8ffff");
    gr.addColorStop(0.5, "#3cd8e8");
    gr.addColorStop(1, "#1a6a90");
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(x, H - 10 - h, rad, rad * 0.6, 0, Math.PI, 0);
    g.fill();
  }
  return c;
}

function paintRing(): HTMLCanvasElement {
  const [c, g] = canvas(256);
  g.translate(128, 128);
  const glow = g.createRadialGradient(0, 0, 60, 0, 0, 126);
  glow.addColorStop(0, "rgba(60,170,255,0)");
  glow.addColorStop(0.72, "rgba(60,170,255,0.55)");
  glow.addColorStop(0.8, "rgba(200,240,255,1)");
  glow.addColorStop(0.88, "rgba(60,170,255,0.5)");
  glow.addColorStop(1, "rgba(60,170,255,0)");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(0, 0, 128, 0, Math.PI * 2);
  g.fill();
  const inner = g.createRadialGradient(0, 0, 0, 0, 0, 90);
  inner.addColorStop(0, "rgba(60,170,255,0.08)");
  inner.addColorStop(1, "rgba(60,170,255,0)");
  g.fillStyle = inner;
  g.beginPath();
  g.arc(0, 0, 92, 0, Math.PI * 2);
  g.fill();
  return c;
}

/** falling water: bright streaks over deep blue, tiling vertically */
function paintFall(): HTMLCanvasElement {
  const [c, g] = canvas(64, 256);
  const bg = g.createLinearGradient(0, 0, 64, 0);
  bg.addColorStop(0, "rgba(60,140,220,0)");
  bg.addColorStop(0.2, "rgba(70,160,235,0.85)");
  bg.addColorStop(0.8, "rgba(70,160,235,0.85)");
  bg.addColorStop(1, "rgba(60,140,220,0)");
  g.fillStyle = bg;
  g.fillRect(0, 0, 64, 256);
  const r = seeded(12);
  for (let i = 0; i < 40; i++) {
    const x = 10 + r() * 44;
    const y = r() * 256;
    const len = 30 + r() * 70;
    g.strokeStyle = `rgba(220,245,255,${0.35 + r() * 0.5})`;
    g.lineWidth = 1 + r() * 2.5;
    for (const dy of [0, 256]) {
      g.beginPath();
      g.moveTo(x, y - dy);
      g.lineTo(x + (r() - 0.5) * 2, y + len - dy);
      g.stroke();
    }
  }
  return c;
}

// ------------------------------------------------------------------ world

/** a soft dark oval that sits under a prop so it reads as standing on the floor */
function paintShadow(): HTMLCanvasElement {
  const [c, x] = canvas(128);
  x.translate(64, 64);
  x.scale(1, 0.62);
  const g = x.createRadialGradient(0, 0, 4, 0, 0, 62);
  g.addColorStop(0, "rgba(4,6,14,0.78)");
  g.addColorStop(0.55, "rgba(4,6,14,0.45)");
  g.addColorStop(1, "rgba(4,6,14,0)");
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, 62, 0, Math.PI * 2);
  x.fill();
  return c;
}

/** the game's painted prop artwork, trimmed to the drawing (box = left, top, right, bottom of a w x h image) */
const ART: Record<string, { key: string; w: number; h: number; box: [number, number, number, number] }> = {
  aCrate: { key: "prop-crate", w: 768, h: 768, box: [57, 93, 694, 608] },
  aRocks: { key: "prop-rocks", w: 768, h: 768, box: [55, 95, 713, 600] },
  aTree: { key: "prop-tree", w: 768, h: 768, box: [51, 45, 709, 659] },
  aLamp: { key: "prop-lamp", w: 512, h: 768, box: [175, 17, 337, 707] },
  aChest: { key: "prop-chest", w: 768, h: 768, box: [58, 122, 715, 592] },
};
/** overall size of the painted prop art against the hero */
const ART_SIZE = 0.85;
/** height / width of each trimmed artwork */
const ART_RATIO: Record<string, number> = Object.fromEntries(
  Object.entries(ART).map(([k, a]) => [k, (a.box[3] - a.box[1]) / (a.box[2] - a.box[0])]),
);

function artTexture(id: string): THREE.Texture {
  const a = ART[id];
  const [c, x] = canvas(4, 4);
  const t = texOf(c);
  const url = spriteUrl(a.key);
  if (!url) return t;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    // the shipped image may be resized from the source: scale the trim box to it
    const sx = img.naturalWidth / a.w,
      sy = img.naturalHeight / a.h;
    const [l, tp, r, b] = a.box;
    const w = Math.round((r - l) * sx),
      h = Math.round((b - tp) * sy);
    const scale = Math.min(1, 512 / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    x.drawImage(img, l * sx, tp * sy, w, h, 0, 0, c.width, c.height);
    t.dispose();
    t.needsUpdate = true;
  };
  img.src = url;
  return t;
}

interface Deco {
  obj: THREE.Object3D;
  flame?: THREE.Sprite[];
  glow?: THREE.Sprite;
  light?: { x: number; z: number };
  phase: number;
}

interface Obstacle {
  x: number;
  y: number;
  radius: number;
}

export class PaintedWorld {
  readonly root = new THREE.Group();
  readonly floor: THREE.Texture;
  private tex: Record<string, THREE.Texture> = {};
  private mats = new Map<string, THREE.SpriteMaterial>();
  private chunks = new Map<string, Deco[]>();
  private plazaAt: { x: number; y: number } | null = null;
  private plaza: THREE.Mesh | null = null;
  private lights: THREE.PointLight[] = [];
  private worldSize = Infinity;
  private walls: THREE.Group | null = null;
  private falls: THREE.Texture[] = [];

  constructor(scene: THREE.Scene) {
    this.floor = texOf(paintFloor(), true);
    this.floor.repeat.set(6144 / TILE_WORLD, 6144 / TILE_WORLD);
    const t = this.tex;
    for (let i = 0; i < 3; i++) t["moss" + i] = texOf(paintMoss(100 + i));
    t.plaza = texOf(paintPlaza());
    t.crysB = texOf(paintCrystals(3, 200));
    t.crysB2 = texOf(paintCrystals(9, 195));
    t.crysP = texOf(paintCrystals(5, 270));
    t.brazier = texOf(paintBrazier());
    t.flame = texOf(paintFlame());
    t.crate = texOf(paintCrate());
    t.barrel = texOf(paintBarrel());
    t.rocks = texOf(paintRocks(4));
    t.rocks2 = texOf(paintRocks(8));
    t.glowB = texOf(paintGlow("rgba(90,180,255,0.75)"));
    t.glowP = texOf(paintGlow("rgba(190,110,255,0.7)"));
    t.glowF = texOf(paintGlow("rgba(255,150,60,0.8)"));
    t.wall = texOf(paintWall(), true);
    t.ring = texOf(paintRing());
    t.tree = texOf(paintCanopy(41, 115, true));
    t.pine = texOf(paintCanopy(43, 150, true));
    t.bush = texOf(paintCanopy(45, 110, false));
    t.thorn = texOf(paintCanopy(47, 95, false, true));
    t.dead = texOf(paintDeadTree());
    t.stump = texOf(paintStump());
    t.pillar = texOf(paintPillar());
    t.shrooms = texOf(paintMushrooms());
    t.shadow = texOf(paintShadow());
    for (const id of Object.keys(ART)) t[id] = artTexture(id);
    scene.add(this.root);
    // a few warm point lights follow the nearest braziers
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xff9a48, 0, 320, 1.2);
      this.lights.push(l);
      scene.add(l);
    }
  }

  private mat(key: string, additive = false) {
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.SpriteMaterial({
        map: this.tex[key],
        transparent: true,
        alphaTest: additive ? 0 : 0.05,
        fog: true,
        depthWrite: !additive,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      // sprites are unlit: dim and cool them to the night lighting the floor gets,
      // so props sit in the scene instead of glowing on top of it
      if (!additive) m.color.set(key in ART ? "#c9c3dc" : "#d6d0e4");
      this.mats.set(key, m);
    }
    return m;
  }

  private sprite(key: string, x: number, y: number, w: number, h: number, additive = false, lift = 0) {
    const s = new THREE.Sprite(this.mat(key, additive));
    s.center.set(0.5, additive ? 0.5 : 0.04);
    s.scale.set(w, h, 1);
    s.position.set(x, lift, y);
    s.renderOrder = additive ? 4 : 3;
    s.userData.base = w;
    return s;
  }

  private decal(key: string, x: number, y: number, size: number, rot: number, opacity = 1) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshLambertMaterial({
        map: this.tex[key],
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    m.rotation.set(-Math.PI / 2, 0, rot);
    m.position.set(x, 0.4, y);
    m.renderOrder = 0;
    m.receiveShadow = true;
    return m;
  }

  /** painted artwork standing on the floor, w wide, with a contact shadow under it */
  private art(id: string, x: number, y: number, w: number, shadow = 1) {
    w *= ART_SIZE;
    const g = new THREE.Group();
    g.position.set(x, 0, y);
    g.add(this.decal("shadow", 0, w * 0.06, w * 1.15 * shadow, 0, 0.9));
    const s = this.sprite(id, 0, 0, w, w * ART_RATIO[id]);
    s.center.set(0.5, 0.06);
    g.add(s);
    return g;
  }

  private ring: THREE.Mesh | null = null;
  /** the glowing blue ring under the hero's feet */
  heroRing(x: number, y: number, t: number, color: string, visible: boolean) {
    if (!this.ring) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: this.tex.ring, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      this.ring = m;
      this.root.add(m);
    }
    const k = 1 + Math.sin(t * 4) * 0.04;
    this.ring.visible = visible;
    this.ring.position.set(x, 1.6, y);
    this.ring.scale.set(96 * k, 96 * k, 1);
    (this.ring.material as THREE.MeshBasicMaterial).color.set(color).lerp(new THREE.Color("#58b8ff"), 0.6);
  }

  /** painted stand-ins for gameplay props that have a matching look, sized in world px */
  propGroup(kind: string, radius: number, seed: number): THREE.Group | null {
    const g = new THREE.Group();
    const k = radius / 16;
    const add = (o: THREE.Object3D) => g.add(o);
    switch (kind) {
      case "crate":
      case "cache":
        add(kind === "cache" ? this.art("aChest", 0, 0, 92 * k) : this.art("aCrate", 0, 0, 84 * k));
        break;
      case "barrel":
      case "urn":
        add(this.decal("shadow", 0, 3 * k, 60 * k, 0, 0.85));
        add(this.sprite("barrel", 0, 0, 50 * k, 66 * k));
        break;
      case "crystal":
      case "iceshard":
      case "glowpod":
      case "runestone": {
        const purple = kind === "glowpod" || kind === "runestone";
        // the level's own crystals stay smaller and softer than the scenery ones, so dense biomes don't glare
        add(this.sprite(purple ? "crysP" : seed % 2 ? "crysB" : "crysB2", 0, 0, 76 * k, 95 * k));
        add(this.sprite(purple ? "glowP" : "glowB", 0, 0, 110 * k, 110 * k, true, 30 * k));
        if (seed % 3 === 0) add(this.decal(purple ? "glowP" : "glowB", 0, 0, 150 * k, 0, 0.5));
        break;
      }
      case "brazier":
        add(this.sprite("brazier", 0, 0, 64 * k * 1.1, 74 * k * 1.1));
        add(this.sprite("flame", 0, 0, 44 * k, 66 * k, true, 52 * k));
        add(this.sprite("glowF", 0, 0, 150 * k, 150 * k, true, 64 * k));
        add(this.decal("glowF", 0, 0, 240 * k, 0, 0.55));
        break;
      case "tree":
      case "pine":
        add(this.art("aTree", 0, 0, 150 * k, 0.8));
        break;
      case "deadtree":
      case "charred":
        add(this.art("aTree", 0, 0, 140 * k, 0.8));
        break;
      case "bush":
      case "thornbush":
        add(this.art("aRocks", 0, 0, 84 * k));
        break;
      case "stump":
        add(this.decal("shadow", 0, 3 * k, 70 * k, 0, 0.85));
        add(this.sprite("stump", 0, 0, 62 * k, 50 * k));
        break;
      case "pillar":
      case "statue":
      case "obelisk":
      case "grave":
        add(this.decal("shadow", 0, 4 * k, 80 * k, 0, 0.85));
        add(this.sprite("pillar", 0, 0, 62 * k, 116 * k));
        break;
      case "mushroom":
        add(this.sprite("shrooms", 0, 0, 56 * k, 50 * k));
        add(this.sprite("glowB", 0, 0, 90 * k, 90 * k, true, 18 * k));
        break;
      case "rock":
      case "snowrock":
      case "pebbles":
        add(this.art("aRocks", 0, 0, (seed % 2 ? 88 : 76) * k));
        break;
      default:
        return null;
    }
    // flames in this group start at their base
    for (const c of g.children) if ((c as THREE.Sprite).isSprite && (c as THREE.Sprite).material === this.mats.get("flame")) (c as THREE.Sprite).center.set(0.5, 0.05);
    return g;
  }

  /** set the arena size: finite arenas get painted stone walls at the edge */
  setWorld(size: number) {
    if (size === this.worldSize) return;
    this.worldSize = size;
    for (const k of [...this.chunks.keys()]) this.dropChunk(k);
    if (this.walls) this.root.remove(this.walls);
    this.walls = null;
    if (!Number.isFinite(size)) return;
    const g = new THREE.Group();
    const H = 120;
    const T = 60;
    const sides: [number, number, number, number][] = [
      [size / 2, -T / 2, size + T * 2, T],
      [size / 2, size + T / 2, size + T * 2, T],
      [-T / 2, size / 2, T, size],
      [size + T / 2, size / 2, T, size],
    ];
    for (const [x, z, w, d] of sides) {
      const tex = this.tex.wall.clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(w, d) / 260, 1);
      const side = new THREE.MeshLambertMaterial({ map: tex });
      const top = new THREE.MeshLambertMaterial({ color: "#3e6a36" });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), [side, side, top, side, side, side]);
      m.position.set(x, H / 2, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // waterfalls spill down the inner faces of the north, west and east walls
    this.falls = [];
    const fallTex = this.tex.fall ?? (this.tex.fall = texOf(paintFall(), true));
    const addFall = (x: number, z: number, ry: number) => {
      const tex = fallTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1, 1.5);
      this.falls.push(tex);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(64, H + 4),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }),
      );
      m.position.set(x, H / 2, z);
      m.rotation.y = ry;
      m.renderOrder = 2;
      g.add(m);
      const pool = this.decal("glowB", x + Math.sin(ry) * 30, z + Math.cos(ry) * 30, 150, 0, 0.9);
      g.add(pool);
      const mist = this.sprite("glowB", x + Math.sin(ry) * 22, z + Math.cos(ry) * 22, 120, 70, true, 12);
      g.add(mist);
    };
    const step = 640;
    for (let x = step / 2; x < size; x += step) addFall(x + ((x * 7) % 120) - 60, 1.5, 0);
    for (let z = step; z < size; z += step * 1.4) {
      addFall(1.5, z, Math.PI / 2);
      addFall(size - 1.5, z + step * 0.5, -Math.PI / 2);
    }
    this.walls = g;
    this.root.add(g);
  }

  private dropChunk(k: string) {
    const list = this.chunks.get(k);
    if (!list) return;
    for (const d of list) {
      this.root.remove(d.obj);
      d.obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        }
      });
    }
    this.chunks.delete(k);
  }

  private buildChunk(ci: number, cj: number, avoid: Obstacle[], start: { x: number; y: number }) {
    const out: Deco[] = [];
    const r = seeded(Math.floor(hash(ci, cj, 1) * 1e9));
    const x0 = ci * CHUNK,
      y0 = cj * CHUNK;
    const S = this.worldSize;
    const free = (x: number, y: number, rad: number) => {
      if (Number.isFinite(S) && (x < rad + 30 || y < rad + 30 || x > S - rad - 30 || y > S - rad - 30)) return false;
      if (Math.hypot(x - start.x, y - start.y) < 280) return false; // keep the plaza clear
      for (const o of avoid) if (Math.hypot(x - o.x, y - o.y) < o.radius + rad + 20) return false;
      for (const d of out) {
        const p = d.obj.position;
        if (Math.hypot(x - p.x, y - p.z) < rad + 50) return false;
      }
      return true;
    };
    const add = (obj: THREE.Object3D, extra: Partial<Deco> = {}) => {
      this.root.add(obj);
      out.push({ obj, phase: r() * 10, ...extra });
    };
    // moss & grass patches
    const nm = 1 + Math.floor(r() * 3);
    for (let i = 0; i < nm; i++) {
      const x = x0 + r() * CHUNK,
        y = y0 + r() * CHUNK;
      add(this.decal("moss" + Math.floor(r() * 3), x, y, 140 + r() * 170, r() * 6.28, 0.95));
    }
    const pick = r();
    const at = () => ({ x: x0 + 40 + r() * (CHUNK - 80), y: y0 + 40 + r() * (CHUNK - 80) });
    // crystal cluster
    if (pick < 0.55) {
      const p = at();
      if (free(p.x, p.y, 40)) {
        const purple = r() < 0.25;
        const g = new THREE.Group();
        g.position.set(p.x, 0, p.y);
        const k = 0.7 + r() * 0.4;
        g.add(this.sprite(purple ? "crysP" : r() < 0.5 ? "crysB" : "crysB2", 0, 0, 100 * k, 125 * k));
        const glow = this.sprite(purple ? "glowP" : "glowB", 0, 0, 190 * k, 190 * k, true, 40 * k);
        g.add(glow);
        g.add(this.decal(purple ? "glowP" : "glowB", 0, 0, 220 * k, 0, 0.8));
        add(g, { glow });
      }
    }
    // brazier
    if (r() < 0.42) {
      const p = at();
      if (free(p.x, p.y, 34)) {
        const g = new THREE.Group();
        g.position.set(p.x, 0, p.y);
        g.add(this.decal("shadow", 0, 4, 80, 0, 0.85));
        g.add(this.sprite("brazier", 0, 0, 64, 74));
        const f1 = this.sprite("flame", 0, 0, 44, 66, true, 50);
        const f2 = this.sprite("flame", 0, 0, 30, 46, true, 50);
        f1.center.set(0.5, 0.05);
        f2.center.set(0.5, 0.05);
        const glow = this.sprite("glowF", 0, 0, 150, 150, true, 62);
        g.add(f1, f2, glow);
        g.add(this.decal("glowF", 0, 0, 260, 0, 0.55));
        add(g, { flame: [f1, f2], glow, light: { x: p.x, z: p.y } });
      }
    }
    // crates, a chest now and then, and a barrel in small stacks
    if (r() < 0.5) {
      const p = at();
      if (free(p.x, p.y, 50)) {
        const g = new THREE.Group();
        g.position.set(p.x, 0, p.y);
        const n = 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const ox = (i - (n - 1) / 2) * 52,
            oy = i % 2 ? -18 : 12;
          const roll = r();
          if (roll < 0.6) g.add(this.art("aCrate", ox, oy, 70 + r() * 12));
          else if (roll < 0.75) g.add(this.art("aChest", ox, oy, 76));
          else {
            g.add(this.decal("shadow", ox, oy + 3, 56, 0, 0.85));
            g.add(this.sprite("barrel", ox, oy, 46, 62));
          }
        }
        add(g);
      }
    }
    // a violet tree
    if (r() < 0.3) {
      const p = at();
      if (free(p.x, p.y, 60)) add(this.art("aTree", p.x, p.y, 170 + r() * 50, 0.7));
    }
    // an iron lamp post with a violet light
    if (r() < 0.28) {
      const p = at();
      if (free(p.x, p.y, 24)) {
        const g = this.art("aLamp", p.x, p.y, 36, 1.6);
        const glow = this.sprite("glowP", 0, 0, 90, 90, true, 136);
        g.add(glow);
        g.add(this.decal("glowP", 0, 0, 170, 0, 0.45));
        add(g, { glow });
      }
    }
    // rubble
    const nr = Math.floor(r() * 3);
    for (let i = 0; i < nr; i++) {
      const p = at();
      if (free(p.x, p.y, 26)) add(this.art("aRocks", p.x, p.y, 56 + r() * 40));
    }
    return out;
  }

  /** keep decorations around the camera, flicker flames, light the nearest braziers */
  update(cx: number, cy: number, t: number, start: { x: number; y: number }, avoid: Obstacle[]) {
    for (const f of this.falls) f.offset.y = (t * 0.9) % 1;
    if (!this.plazaAt || Math.hypot(this.plazaAt.x - start.x, this.plazaAt.y - start.y) > 1) {
      this.plazaAt = { ...start };
      if (this.plaza) this.root.remove(this.plaza);
      this.plaza = this.decal("plaza", start.x, start.y, 460, 0);
      this.plaza.position.y = 0.3;
      this.root.add(this.plaza);
      for (const k of [...this.chunks.keys()]) this.dropChunk(k);
    }
    const ci = Math.floor(cx / CHUNK),
      cj = Math.floor(cy / CHUNK);
    const want = new Set<string>();
    for (let j = cj - 2; j <= cj + 2; j++)
      for (let i = ci - 2; i <= ci + 2; i++) {
        const k = i + "," + j;
        want.add(k);
        if (!this.chunks.has(k)) this.chunks.set(k, this.buildChunk(i, j, avoid, start));
      }
    for (const k of [...this.chunks.keys()]) if (!want.has(k)) this.dropChunk(k);
    // animate
    const near: { x: number; z: number; d: number; ph: number }[] = [];
    for (const list of this.chunks.values())
      for (const d of list) {
        const ph = d.phase;
        if (d.flame) {
          const a = 0.85 + Math.sin(t * 11 + ph) * 0.1 + Math.sin(t * 23 + ph * 2) * 0.06;
          d.flame[0].scale.set(44 * (2 - a), 66 * a, 1);
          d.flame[1].scale.set(30, 46 * (0.9 + Math.sin(t * 17 + ph) * 0.12), 1);
          d.flame[0].material.rotation = Math.sin(t * 3 + ph) * 0.06;
        }
        if (d.glow) {
          const k = 1 + Math.sin(t * (d.flame ? 9 : 1.6) + ph) * (d.flame ? 0.08 : 0.12);
          d.glow.scale.setScalar(d.glow.userData.base * k);
        }
        if (d.light) near.push({ ...d.light, d: Math.hypot(d.light.x - cx, d.light.z - cy), ph });
      }
    near.sort((a, b) => a.d - b.d);
    this.lights.forEach((l, i) => {
      const n = near[i];
      if (!n || n.d > 900) {
        l.intensity = 0;
        return;
      }
      l.position.set(n.x, 70, n.z);
      l.intensity = 2.4 + Math.sin(t * 13 + n.ph) * 0.3 + Math.sin(t * 29 + n.ph) * 0.15;
    });
  }

  dispose() {
    for (const k of [...this.chunks.keys()]) this.dropChunk(k);
    for (const t of Object.values(this.tex)) t.dispose();
    this.floor.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}
