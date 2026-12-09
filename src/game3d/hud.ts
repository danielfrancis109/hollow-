// DOM overlay for the first-person game: HUD, menus and controls
// (keyboard + mouse with pointer lock, or touch sticks and buttons).
import * as THREE from "three";
import { isMuted, setMuted } from "@/game/sfx";
import { LEVEL, powerArt, xpToNext } from "./data";
import { loadSettings, saveSettings, type Choice, type Game, type Hud, type Input, type RunResult, type Settings } from "./game";
import { PERKS } from "@/game/perks";
import { ATTACK_FORMS, SURVIVAL_FORM_XP } from "@/game/config";
import type { SurvivalGame, SurvivalResult } from "./survival";

export type Mode = "survival" | "campaign";

const CSS = `
.hr3{position:fixed;inset:0;overflow:hidden;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#f1ecff;user-select:none;-webkit-user-select:none;touch-action:none}
.hr3 canvas.view{position:absolute;inset:0;width:100%;height:100%;display:block}
.hr3 .layer{position:absolute;inset:0;pointer-events:none}
.hr3 .panel{background:rgba(18,12,32,.78);border:1px solid rgba(168,120,255,.35);border-radius:14px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.hr3 .title{font-family:Cinzel,Georgia,serif;letter-spacing:.04em}
.hr3 .top{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))}
.hr3 .hero{display:flex;gap:10px;align-items:center;padding:8px 12px 8px 8px;min-width:0}
.hr3 .lvl{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:15px;background:radial-gradient(circle at 35% 30%,#c08bff,#5b2a9a);box-shadow:0 0 12px rgba(192,139,255,.6);flex:none}
.hr3 .bars{display:flex;flex-direction:column;gap:5px;width:min(30vw,190px)}
.hr3 .bar{height:12px;border-radius:7px;background:rgba(0,0,0,.55);overflow:hidden;position:relative}
.hr3 .bar>i{position:absolute;inset:0;width:100%;transform-origin:left;transition:transform .15s}
.hr3 .bar.hp>i{background:linear-gradient(90deg,#ff4d6d,#ff8f6b)}
.hr3 .bar.xp{height:6px}.hr3 .bar.xp>i{background:linear-gradient(90deg,#7ee0a8,#c9e37a)}
.hr3 .bar>b{position:absolute;inset:0;font-size:9.5px;line-height:12px;text-align:center;font-weight:700;text-shadow:0 1px 2px #000}
.hr3 .wave{text-align:center;padding:6px 14px;min-width:0}
.hr3 .wave .t{font-weight:800;font-size:16px}
.hr3 .wave .s{font-size:11.5px;color:#cbbfe8;margin-top:1px}
.hr3 .right{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.hr3 .radar{width:104px;height:104px;border-radius:50%;display:block}
.hr3 .stats{padding:5px 10px;font-size:12px;font-variant-numeric:tabular-nums;display:flex;gap:10px;white-space:nowrap}
.hr3 .boss{position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 64px);width:min(70vw,460px);text-align:center;display:none}
.hr3 .boss .n{font-family:Cinzel,Georgia,serif;font-weight:700;font-size:14px;margin-bottom:4px;text-shadow:0 1px 3px #000}
.hr3 .boss .bar{height:10px;border:1px solid rgba(255,255,255,.2)}
.hr3 .boss .bar>i{background:linear-gradient(90deg,#3fd07a,#9be36a)}
.hr3 .cross{position:absolute;left:50%;top:50%;width:26px;height:26px;transform:translate(-50%,-50%)}
.hr3 .cross:before,.hr3 .cross:after{content:"";position:absolute;background:rgba(255,255,255,.9);box-shadow:0 0 3px #000}
.hr3 .cross:before{left:12px;top:3px;width:2px;height:20px;clip-path:polygon(0 0,100% 0,100% 30%,0 30%,0 70%,100% 70%,100% 100%,0 100%)}
.hr3 .cross:after{top:12px;left:3px;height:2px;width:20px;clip-path:polygon(0 0,30% 0,30% 100%,0 100%,70% 0,100% 0,100% 100%,70% 100%)}
.hr3 .cross i{position:absolute;left:11px;top:11px;width:4px;height:4px;border-radius:50%;background:#c9e37a}
.hr3 .banner{position:absolute;left:0;right:0;top:26%;text-align:center;opacity:0;transition:opacity .35s,transform .35s;transform:translateY(8px);padding:0 16px}
.hr3 .banner.on{opacity:1;transform:none}
.hr3 .banner .t{font-family:Cinzel,Georgia,serif;font-size:clamp(26px,6vw,46px);font-weight:700;text-shadow:0 2px 14px rgba(0,0,0,.8)}
.hr3 .banner .s{font-size:clamp(13px,2.6vw,16px);color:#e0d6ff;margin-top:6px;text-shadow:0 1px 6px #000}
.hr3 .floater{position:absolute;font-weight:800;text-shadow:0 1px 3px #000,0 0 8px rgba(0,0,0,.6);transform:translate(-50%,-50%);white-space:nowrap;will-change:transform}
.hr3 .hurt{position:absolute;left:50%;top:50%;width:min(60vw,60vh);height:min(60vw,60vh);margin:calc(min(60vw,60vh)/-2) 0 0 calc(min(60vw,60vh)/-2);border-radius:50%;border-top:10px solid rgba(255,40,40,.85);filter:blur(3px);transition:opacity .6s;mask:linear-gradient(#000 40%,transparent 60%);-webkit-mask:linear-gradient(#000 40%,transparent 60%)}
.hr3 .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(200,0,30,.55));opacity:0;transition:opacity .25s}
.hr3 .powers{position:absolute;display:flex;gap:10px;pointer-events:auto}
.hr3 .pw{position:relative;width:58px;height:58px;border-radius:14px;border:2px solid var(--c);background:rgba(18,12,32,.8) center/cover;box-shadow:0 0 10px color-mix(in srgb,var(--c) 45%,transparent);overflow:hidden;touch-action:none}
.hr3 .pw .cd{position:absolute;inset:0;background:conic-gradient(rgba(0,0,0,.72) var(--p),transparent 0)}
.hr3 .pw .k{position:absolute;right:4px;bottom:2px;font-size:11px;font-weight:800;text-shadow:0 1px 2px #000}
.hr3 .pw .sec{position:absolute;inset:0;display:grid;place-items:center;font-weight:800;font-size:17px;text-shadow:0 1px 3px #000}
.hr3 .pw.empty{border-style:dashed;border-color:rgba(255,255,255,.18);box-shadow:none}
.hr3 .tbtn{position:absolute;border-radius:50%;display:grid;place-items:center;font-weight:800;pointer-events:auto;touch-action:none;background:rgba(18,12,32,.6);border:2px solid rgba(255,255,255,.25);color:#fff}
.hr3 .tbtn.down{background:rgba(168,85,247,.45)}
.hr3 .fire{width:92px;height:92px;border-color:#c9e37a;font-size:13px}
.hr3 .stick{position:absolute;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:rgba(255,255,255,.05);display:none}
.hr3 .stick i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:rgba(255,255,255,.35)}
.hr3 .modal{position:absolute;inset:0;display:none;background:rgba(8,5,16,.55);pointer-events:auto;padding:16px;overflow:auto}
.hr3 .modal.on{display:flex}.hr3 .modal>.box{margin:auto}
.hr3 .box{padding:22px;max-width:760px;width:100%;text-align:center}
.hr3 .box h1{font-family:Cinzel,Georgia,serif;font-size:clamp(28px,6vw,44px);margin:0}
.hr3 .box h2{font-family:Cinzel,Georgia,serif;font-size:clamp(20px,4.5vw,28px);margin:0 0 4px}
.hr3 .box p{color:#cbbfe8;margin:6px 0 0;font-size:14px;line-height:1.5}
.hr3 .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:16px}
.hr3 .card{cursor:pointer;text-align:left;padding:12px;border-radius:14px;border:2px solid color-mix(in srgb,var(--c) 70%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--c) 18%,#170f2a),#120c20);color:inherit;font:inherit;display:flex;flex-direction:column;gap:6px;transition:transform .12s}
.hr3 .card:hover,.hr3 .card:focus-visible{transform:translateY(-3px);outline:none;box-shadow:0 0 0 2px var(--c)}
.hr3 .card .art{width:100%;aspect-ratio:1/1;border-radius:10px;background:#0c0816 center/cover;display:grid;place-items:center;font-size:44px}
.hr3 .card b{font-size:16px;color:var(--c)}
.hr3 .card span{font-size:13px;color:#ddd3f5;line-height:1.4}
.hr3 .card small{font-size:11px;color:#a99bc9}
.hr3 .card kbd{float:right;font-size:11px;padding:0 6px;border-radius:5px;background:rgba(255,255,255,.12)}
.hr3 .btn{pointer-events:auto;cursor:pointer;border:0;border-radius:12px;padding:13px 22px;font:700 15px Inter,system-ui,sans-serif;color:#fff;background:linear-gradient(90deg,#a855f7,#ec4899);box-shadow:0 6px 20px rgba(168,85,247,.35);min-width:180px}
.hr3 .btn.alt{background:rgba(255,255,255,.08);box-shadow:none;border:1px solid rgba(255,255,255,.2)}
.hr3.heroview .cross{display:none}
.hr3 .opts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:14px 0 4px}
.hr3 .opt{font:600 12px Inter,system-ui,sans-serif;color:#efe6ff;background:rgba(40,26,70,.8);border:1px solid rgba(192,139,255,.35);border-radius:999px;padding:7px 12px;cursor:pointer}
.hr3 .opt b{color:#ffd479;font-weight:700}
.hr3 .bagbtn{position:absolute;width:44px;height:44px;display:grid;place-items:center;font-size:22px;cursor:pointer;pointer-events:auto;padding:0}
.hr3 .bagbtn small{position:absolute;right:-4px;bottom:-4px;background:#c08bff;color:#1a1030;font:800 10px Inter,sans-serif;border-radius:999px;padding:1px 5px}
.hr3 .bag{width:min(560px,86vw);margin:0 auto;text-align:left}.hr3 .bag h2,.hr3 .bag .btns{text-align:center}
.hr3 .bag h2{margin:0 0 10px}
.hr3 .tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.hr3 .tabs button{font:700 12px Inter,sans-serif;color:#cdbdf0;background:rgba(30,20,52,.8);border:1px solid rgba(192,139,255,.25);border-radius:8px;padding:6px 10px;cursor:pointer}
.hr3 .tabs button.on{background:#c08bff;color:#1a1030}
.hr3 .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.hr3 .item{display:flex;align-items:center;gap:8px;text-align:left;font:600 13px Inter,sans-serif;color:#f1ecff;background:rgba(30,20,52,.85);border:1px solid color-mix(in srgb,var(--c) 55%,transparent);border-radius:10px;padding:9px 10px;cursor:pointer}
.hr3 .item:hover{background:rgba(60,40,100,.9)}
.hr3 .item i{font-style:normal;font-size:20px}
.hr3 .item small{margin-left:auto;color:var(--c);font-weight:800}
.hr3 .rows{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font:13px/1.4 Inter,sans-serif;text-align:left}
.hr3 .rows dt{color:#a99bc9}.hr3 .rows dd{margin:0;color:#f1ecff;font-weight:600}
.hr3 .bag .empty{color:#a99bc9;font:13px Inter,sans-serif;padding:14px 0}
.hr3 .bag .hint{color:#a99bc9;font:12px Inter,sans-serif;margin-top:10px}
.hr3 .btns{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:18px}
.hr3 .keys{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;text-align:left;font-size:13px;color:#ddd3f5;margin:14px auto 0;max-width:380px}
.hr3 .keys kbd{font:700 11px Inter,system-ui;padding:2px 6px;border-radius:5px;background:rgba(255,255,255,.12);white-space:nowrap}
.hr3 .stars{font-size:38px;letter-spacing:6px;margin-top:8px;color:#ffd479;text-shadow:0 0 12px rgba(255,212,121,.6)}
.hr3 .stars .off{color:rgba(255,255,255,.18);text-shadow:none}
.hr3 .grid{display:grid;grid-template-columns:1fr auto;gap:6px 18px;max-width:280px;margin:14px auto 0;font-size:14px;font-variant-numeric:tabular-nums;text-align:left}
.hr3 .grid b{text-align:right}
.hr3 .pause{position:absolute;pointer-events:auto;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:900;cursor:pointer}
.hr3.menu .tbtn,.hr3.menu .stick,.hr3.menu .pause{display:none!important}
.hr3.menu .floater{display:none}
.hr3 .card .art.noart{aspect-ratio:auto;height:86px}
.hr3 .feed{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(18px,env(safe-area-inset-bottom)) + 92px);display:flex;flex-direction:column;align-items:center;gap:3px;width:min(90vw,520px);text-align:center}
.hr3 .feed div{font-weight:800;text-shadow:0 1px 3px #000,0 0 10px rgba(0,0,0,.7);transition:opacity .5s,transform .3s;animation:hr3in .25s ease-out}
@keyframes hr3in{from{opacity:0;transform:translateY(-6px)}}
.hr3 .tint{position:absolute;inset:0;transition:background .8s;mix-blend-mode:screen}
.hr3 .buffs{position:absolute;left:max(12px,env(safe-area-inset-left));top:calc(max(10px,env(safe-area-inset-top)) + 116px);display:flex;flex-direction:column;gap:5px}
.hr3 .buff{display:flex;align-items:center;gap:7px;padding:3px 9px 3px 4px;font-size:12px;font-weight:700;border-radius:999px;background:rgba(18,12,32,.78);border:1px solid var(--c);position:relative;overflow:hidden;white-space:nowrap}
.hr3 .buff i{font-style:normal;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 35%,#120c20)}
.hr3 .buff u{position:absolute;left:0;bottom:0;height:2px;background:var(--c);text-decoration:none}
.hr3 .buff.rare{box-shadow:0 0 10px var(--c)}
.hr3 .ups{font-size:10.5px;color:#ff9a9a;margin-top:2px}
.hr3 .modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:16px}
.hr3 .mode{cursor:pointer;text-align:left;padding:16px;border-radius:16px;border:2px solid color-mix(in srgb,var(--c) 70%,transparent);background:linear-gradient(180deg,color-mix(in srgb,var(--c) 20%,#170f2a),#120c20);color:inherit;font:inherit;transition:transform .12s}
.hr3 .mode:hover,.hr3 .mode:focus-visible{transform:translateY(-3px);outline:none;box-shadow:0 0 0 2px var(--c)}
.hr3 .mode b{display:block;font-family:Cinzel,Georgia,serif;font-size:20px;color:var(--c)}
.hr3 .mode span{display:block;font-size:13px;color:#ddd3f5;line-height:1.45;margin-top:4px}
.hr3 .mode small{display:block;font-size:11px;color:#a99bc9;margin-top:8px}
@media (max-width:560px){.hr3 .feed{bottom:calc(max(14px,env(safe-area-inset-bottom)) + 236px)}.hr3 .hero{flex:none}.hr3 .bars{width:26vw}.hr3 .wave{max-width:40vw;min-width:100px;flex:0 1 auto;padding:5px 8px}.hr3 .wave .s{font-size:10.5px}.hr3 .ups{display:none}.hr3 .stats{flex-wrap:wrap;justify-content:flex-end;max-width:128px;white-space:normal;gap:2px 8px}.hr3.surv .boss{top:calc(max(10px,env(safe-area-inset-top)) + 150px);width:56vw}.hr3 .buff span{display:none}.hr3 .boss{top:calc(max(10px,env(safe-area-inset-top)) + 92px)}.hr3 .cards{grid-template-columns:1fr;gap:8px;margin-top:12px}.hr3 .card{display:grid;grid-template-columns:64px 1fr;column-gap:12px;row-gap:2px;align-items:center;padding:10px}.hr3 .card .art{grid-row:1/4;width:64px;font-size:30px}.hr3 .box{padding:16px}.hr3 .wave .t{font-size:14px}.hr3 .radar{width:84px;height:84px}.hr3 .stats{font-size:11px;gap:7px}.hr3 .pw{width:50px;height:50px}}
@media (prefers-reduced-motion:reduce){.hr3 .banner,.hr3 .card{transition:none}}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, html = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  parent?.appendChild(e);
  return e;
}

function bestLine() {
  try {
    const b = JSON.parse(localStorage.getItem("hollowrun3d-survival-best") ?? "null");
    if (b?.score) return `Best: ${b.score.toLocaleString()} · wave ${b.wave}`;
  } catch {
    /* storage unavailable */
  }
  return "No run yet";
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export class HudView implements Hud {
  readonly root: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly input: Input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, jump: false, shove: false, power: -1, touch: false };
  game: Game | null = null;
  /** called when the player asks to restart */
  onRestart: () => void = () => {};
  /** called when the player picks a mode on the start screen */
  onPlay: (mode: Mode) => void = () => {};
  mode: Mode = "survival";
  private tintEl!: HTMLElement;
  private buffBox!: HTMLElement;
  private upsEl!: HTMLElement;
  private feed!: HTMLElement;

  private touch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  private locked = false;
  private lockFailed = false;
  private lockFails = 0;
  private playing = false;
  private keys = new Set<string>();

  private hpBar!: HTMLElement;
  private hpTxt!: HTMLElement;
  private xpBar!: HTMLElement;
  private lvl!: HTMLElement;
  private waveT!: HTMLElement;
  private waveS!: HTMLElement;
  private radar!: HTMLCanvasElement;
  private stats!: HTMLElement;
  private bossBox!: HTMLElement;
  private bossName!: HTMLElement;
  private bossBar!: HTMLElement;
  private bannerEl!: HTMLElement;
  private bannerTimer = 0;
  private vig!: HTMLElement;
  private powerBox!: HTMLElement;
  private shoveBtn: HTMLElement | null = null;
  private floaters: { e: HTMLElement; pos: THREE.Vector3; t: number }[] = [];
  private modal!: HTMLElement;
  private modalBox!: HTMLElement;
  private chooseResolve: ((i: number) => void) | null = null;
  private chooseCount = 0;
  private stick!: HTMLElement;
  readonly settings: Settings = loadSettings();
  private bagBtn!: HTMLElement;
  private bagTab = "items";

  constructor(mount: HTMLElement) {
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    this.root = el("div", "hr3", mount);
    this.canvas = el("canvas", "view", this.root);
    this.input.touch = this.touch;
    this.build();
    this.bindKeys();
    this.bindMouse();
    if (this.touch) this.bindTouch();
  }

  // ---------------------------------------------------------------- layout

  private build() {
    const layer = el("div", "layer", this.root);
    const top = el("div", "top", layer);
    const hero = el("div", "panel hero", top);
    this.lvl = el("div", "lvl", hero, "1");
    const bars = el("div", "bars", hero);
    const hp = el("div", "bar hp", bars);
    this.hpBar = el("i", "", hp);
    this.hpTxt = el("b", "", hp);
    const xp = el("div", "bar xp", bars);
    this.xpBar = el("i", "", xp);
    const wave = el("div", "panel wave", top);
    this.waveT = el("div", "t", wave, "Mossy Gate");
    this.waveS = el("div", "s", wave);
    this.upsEl = el("div", "ups", wave);
    const right = el("div", "right", top);
    this.radar = el("canvas", "radar", right);
    this.radar.width = this.radar.height = 208;
    this.stats = el("div", "panel stats", right);

    this.bossBox = el("div", "boss", layer);
    this.bossName = el("div", "n", this.bossBox);
    const bb = el("div", "bar", this.bossBox);
    this.bossBar = el("i", "", bb);

    el("div", "cross", layer, "<i></i>");
    this.tintEl = el("div", "tint", layer);
    layer.prepend(this.tintEl);
    this.vig = el("div", "vig", layer);
    this.buffBox = el("div", "buffs", layer);
    this.feed = el("div", "feed", layer);
    this.bannerEl = el("div", "banner", layer, `<div class="t"></div><div class="s"></div>`);

    this.powerBox = el("div", "powers", this.root);
    if (this.touch) {
      Object.assign(this.powerBox.style, { right: "max(14px, env(safe-area-inset-right))", bottom: "calc(max(14px, env(safe-area-inset-bottom)) + 160px)", flexDirection: "row" });
    } else {
      Object.assign(this.powerBox.style, { left: "50%", transform: "translateX(-50%)", bottom: "max(18px, env(safe-area-inset-bottom))" });
    }
    const pause = el("div", "panel pause", this.root, "II");
    Object.assign(pause.style, { left: "max(12px, env(safe-area-inset-left))", top: "calc(max(10px, env(safe-area-inset-top)) + 66px)", display: this.touch ? "grid" : "none" });
    pause.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      this.showPause();
    });
    this.stick = el("div", "stick", this.root, "<i></i>");
    this.bagBtn = el("div", "panel bagbtn", this.root, "🎒<small>0</small>");
    Object.assign(this.bagBtn.style, { left: this.touch ? "calc(max(12px, env(safe-area-inset-left)) + 52px)" : "max(12px, env(safe-area-inset-left))", top: "calc(max(10px, env(safe-area-inset-top)) + 66px)" });
    this.bagBtn.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      this.showBag();
    });
    this.bagBtn.style.display = "none";
    this.root.classList.toggle("heroview", this.settings.view === "hero");

    this.modal = el("div", "modal", this.root);
    this.modalBox = el("div", "panel box", this.modal);
  }

  // ---------------------------------------------------------------- screens

  showStart() {
    const controls = this.touch
      ? `<div class="keys"><kbd>Left thumb</kbd><span>Drag anywhere on the left to move</span><kbd>Right thumb</kbd><span>Drag to look around</span><kbd>Fire</kbd><span>Hold to shoot (Hero view auto-fires at the nearest monster)</span><kbd>Power icons</kbd><span>Tap to cast</span><kbd>Shove</kbd><span>Push back monsters that crowd you</span></div>`
      : `<div class="keys"><kbd>W A S D</kbd><span>Move</span><kbd>Mouse</kbd><span>Look · hold left button to shoot</span><kbd>Space</kbd><span>Jump (dodges slams and shockwaves)</span><kbd>1 2 3 4</kbd><span>Cast powers (also Q E R T)</span><kbd>F</kbd><span>Shove monsters away</span><kbd>B / Tab</kbd><span>Open the bag</span><kbd>V</kbd><span>Switch Hero view / first person · wheel zooms</span><kbd>Esc</kbd><span>Pause</span></div>`;
    this.openModal(`
      <p style="text-transform:uppercase;letter-spacing:.18em;font-size:11px;color:#c08bff;margin:0">Hollow Run · 3D</p>
      <h1>Hollow Run 3D</h1>
      <div class="modes">
        <button class="mode" style="--c:#ff8f5c" data-m="survival"><b>Survival</b><span>Endless waves that never stop. Elites, enemy upgrades, a boss every 5th wave and a mega boss every 10 minutes. Potions, mythic relics, money magnets, relic shards and wave events.</span><small>${bestLine()}</small></button>
        <button class="mode" style="--c:#7ee0a8" data-m="campaign"><b>Level ${LEVEL.index} · ${LEVEL.name}</b><span>${LEVEL.intro}. Survive ${LEVEL.waves.length} waves, find the hidden cache, and break the Mosswarden to open the gate.</span><small>Campaign</small></button>
      </div>
      ${this.optsHtml()}
      ${controls}
      ${history.length > 1 ? `<div class="btns"><button class="btn alt" data-a="back">← Back to the main game</button></div>` : ""}`);
    const back = this.modalBox.querySelector<HTMLButtonElement>("[data-a=back]");
    if (back) back.onclick = () => history.back();
    this.bindOpts();
    this.modalBox.querySelectorAll<HTMLButtonElement>("[data-m]").forEach((b) => {
      b.onclick = () => {
        this.mode = b.dataset.m as Mode;
        this.closeModal();
        this.playing = true;
        this.lock();
        this.onPlay(this.mode);
      };
    });
  }

  private showPause() {
    if (!this.playing || !this.game || this.game.over || this.chooseResolve) return;
    this.game.paused = true;
    this.clearInput();
    this.openModal(`<h2>Paused</h2>
      <div class="btns"><button class="btn" data-a="resume">Resume</button><button class="btn alt" data-a="restart">Restart</button><button class="btn alt" data-a="menu">Change mode</button><button class="btn alt" data-a="sound">${isMuted() ? "Sound off" : "Sound on"}</button></div>${this.optsHtml()}`);
    this.bindOpts();
    const q = (a: string) => this.modalBox.querySelector<HTMLButtonElement>(`[data-a=${a}]`)!;
    q("resume").onclick = () => this.resume();
    q("restart").onclick = () => {
      this.closeModal();
      this.lock();
      this.onRestart();
    };
    q("menu").onclick = () => {
      this.closeModal();
      this.playing = false;
      if (this.game) this.game.over = true;
      this.showStart();
    };
    q("sound").onclick = () => {
      setMuted(!isMuted());
      q("sound").textContent = isMuted() ? "Sound off" : "Sound on";
    };
  }

  private optsHtml() {
    const st = this.settings;
    const pot = { hurt: "Drink when hurt", store: "Store in bag", instant: "Use instantly" }[st.potions];
    return `<div class="opts"><button class="opt" data-o="view">View: <b>${st.view === "hero" ? "Hero (see your archer)" : "First person"}</b></button><button class="opt" data-o="auto">Auto-fire: <b>${st.autoFire ? "On" : "Off"}</b></button><button class="opt" data-o="pot">Potions: <b>${pot}</b></button></div>`;
  }
  private bindOpts() {
    this.modalBox.querySelectorAll<HTMLButtonElement>("[data-o]").forEach((b) => {
      b.onclick = () => {
        const st = this.settings;
        if (b.dataset.o === "view") st.view = st.view === "hero" ? "first" : "hero";
        if (b.dataset.o === "auto") st.autoFire = !st.autoFire;
        if (b.dataset.o === "pot") st.potions = st.potions === "hurt" ? "store" : st.potions === "store" ? "instant" : "hurt";
        this.applySettings();
        const box = b.parentElement!;
        box.outerHTML = this.optsHtml();
        this.bindOpts();
      };
    });
  }
  private applySettings() {
    saveSettings(this.settings);
    this.root.classList.toggle("heroview", this.settings.view === "hero");
    if (this.game) Object.assign(this.game.settings, this.settings);
  }

  /** the bag: consumables to use, plus everything about the run so far */
  private showBag(tab = this.bagTab) {
    const g = this.game;
    if (!this.playing || !g || g.over || this.chooseResolve) return;
    if (this.modal.classList.contains("on") && !this.modalBox.querySelector(".bag")) return;
    this.bagTab = tab;
    g.paused = true;
    this.clearInput();
    const sv = g.mode === "survival" ? (g as SurvivalGame) : null;
    const tabs: [string, string][] = [["items", "Consumables"], ["progress", "Progress"], ["weapon", "Weapon"], ["skills", "Skills"], ["passives", "Passives"]];
    if (sv) tabs.push(["threats", "Threats"]);
    const rows = (r: [string, string][]) => (r.length ? `<dl class="rows">${r.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>` : `<div class="empty">Nothing yet.</div>`);
    let body = "";
    if (tab === "items") {
      const items = g.bagInfo();
      body = items.length
        ? `<div class="grid">${items.map((it) => `<button class="item" style="--c:${it.color}" data-use="${it.slot}"><i>${it.icon}</i>${it.name}<small>×${it.count}</small></button>`).join("")}</div><div class="hint">Tap an item to use it. ${g.bag.length}/42 slots · up to 7 of each.</div>`
        : `<div class="empty">Your bag is empty. Potions and buffs you pick up are stored here (see the Potions setting).</div>`;
    } else if (tab === "progress") {
      body = sv
        ? rows([["Wave", String(sv.wave)], ["Time", fmt(sv.time)], ["Score", String(Math.round(sv.score))], ["Level", String(sv.level)], ["Kills", String(sv.kills)], ["Gold", String(sv.coins)], ["Event", sv.event ? sv.event.name : "None"], ["Money Magnets", String(sv.magnets)], ["Relic shards", `${sv.shardsHeld} / 5`], ["Revives", String(sv.revives)]])
        : rows([["Level", `${LEVEL.index} · ${LEVEL.name}`], ["Wave", `${g.wave} / ${g.waveCount}`], ["Time", fmt(g.time)], ["Hero level", String(g.level)], ["Kills", String(g.kills)], ["Gold", String(g.coins)], ["Secrets", `${g.secrets} / ${LEVEL.secrets}`]]);
    } else if (tab === "weapon") {
      if (sv) {
        const st = sv.weaponStats();
        const need = SURVIVAL_FORM_XP[sv.weaponForm + 1];
        body = rows([["Weapon", "Bow"], ["Form", sv.formName], ["Next form", need ? `${Math.floor(sv.weaponXp)} / ${need} weapon xp` : "Max form"], ["Damage", String(Math.round(st.dmg))], ["Shots", String(st.count)], ["Pierce", String(st.pierce)], ["Crit", `${Math.round(st.crit * 100)}%`], ["Fire rate", `${(1 / st.cd).toFixed(1)}/s`]]);
      } else body = rows([["Weapon", "Bow"], ["Damage", "Grows with Might"]]);
    } else if (tab === "skills") {
      body = g.slots.length
        ? `<div class="grid">${g.slots.map((s) => `<div class="item" style="--c:${s.def.color ?? "#c08bff"}">${s.def.name}<small>Lv ${s.lvl} · ${s.cd > 0 ? Math.ceil(s.cd) + "s" : "ready"}</small></div>`).join("")}</div>`
        : `<div class="empty">No powers yet.</div>`;
    } else if (tab === "passives") {
      const r: [string, string][] = [];
      if (sv) {
        for (const p of PERKS) if (sv.perks[p.id]) r.push([`${p.icon} ${p.name}`, `×${sv.perks[p.id]} · ${p.desc}`]);
        for (const f of ATTACK_FORMS) if (sv.forms[f.id]) r.push([f.name, `×${sv.forms[f.id]} · ${f.desc}`]);
        for (const b of sv.buffList()) r.push([`${b.icon} ${b.name}`, `${Math.ceil(b.t)}s left`]);
      }
      body = rows(r);
    } else if (tab === "threats" && sv) {
      body = rows(sv.upgradeNames.map((n, i) => [`#${i + 1}`, n]));
      if (!sv.upgradeNames.length) body = `<div class="empty">No enemy upgrades yet. One arrives every few waves.</div>`;
    }
    this.openModal(`<div class="bag"><h2>🎒 Inventory</h2><div class="tabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("")}</div>${body}<div class="btns"><button class="btn" data-a="close">Back to the fight</button></div></div>`);
    this.modalBox.querySelectorAll<HTMLButtonElement>("[data-t]").forEach((b) => (b.onclick = () => this.showBag(b.dataset.t)));
    this.modalBox.querySelectorAll<HTMLButtonElement>("[data-use]").forEach((b) => {
      b.onclick = () => {
        g.useItem(Number(b.dataset.use));
        this.showBag("items");
      };
    });
    this.modalBox.querySelector<HTMLButtonElement>("[data-a=close]")!.onclick = () => this.resume();
  }

  private resume() {
    this.closeModal();
    this.lock();
    if (this.game) this.game.paused = false;
  }

  private openModal(html: string) {
    this.modalBox.innerHTML = html;
    this.modal.classList.add("on");
    this.root.classList.add("menu");
    this.unlock();
  }
  private closeModal() {
    this.modal.classList.remove("on");
    this.root.classList.remove("menu");
  }

  // ---------------------------------------------------------------- Hud interface

  banner(title: string, sub = "", color = "#f1ecff") {
    const t = this.bannerEl.querySelector<HTMLElement>(".t")!;
    t.textContent = title;
    t.style.color = color;
    this.bannerEl.querySelector<HTMLElement>(".s")!.textContent = sub;
    this.bannerEl.classList.add("on");
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove("on"), 2400);
  }

  floater(pos: THREE.Vector3, text: string, color: string, size = 15) {
    if (this.floaters.length > 40) this.floaters.shift()!.e.remove();
    const e = el("div", "floater", this.root);
    e.textContent = text;
    e.style.color = color;
    e.style.fontSize = `${size}px`;
    this.floaters.push({ e, pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)), t: 0 });
  }

  notify(text: string, color: string, size = 16) {
    const e = el("div", "", this.feed);
    e.textContent = text;
    e.style.color = color;
    e.style.fontSize = `${Math.min(size, 18)}px`;
    while (this.feed.children.length > 4) this.feed.firstElementChild!.remove();
    setTimeout(() => (e.style.opacity = "0"), 2200);
    setTimeout(() => e.remove(), 2800);
  }

  hurt(angle: number) {
    const e = el("div", "hurt", this.root);
    e.style.transform = `rotate(${-angle}rad)`;
    requestAnimationFrame(() => (e.style.opacity = "0"));
    setTimeout(() => e.remove(), 700);
  }

  choose(title: string, options: Choice[]): Promise<number> {
    this.clearInput();
    this.chooseCount = options.length;
    const cards = options
      .map(
        (o, i) => `<button class="card" style="--c:${o.color}" data-i="${i}">
          <div class="art${o.art ? "" : " noart"}" style="${o.art ? `background-image:url('${o.art}')` : ""}">${o.art ? "" : o.icon}</div>
          <b>${o.name}${this.touch ? "" : `<kbd>${i + 1}</kbd>`}</b><span>${o.desc}</span><small>${o.rank ?? ""}</small></button>`,
      )
      .join("");
    const kind = options[0]?.kind === "power" ? "Pick a power" : "Pick an upgrade";
    this.openModal(`<p style="text-transform:uppercase;letter-spacing:.18em;font-size:11px;color:#c08bff;margin:0">${kind}</p><h2>${title}</h2><div class="cards">${cards}</div>`);
    return new Promise((resolve) => {
      this.chooseResolve = (i) => {
        this.chooseResolve = null;
        this.closeModal();
        this.lock();
        resolve(i);
      };
      this.modalBox.querySelectorAll<HTMLButtonElement>(".card").forEach((b) => {
        b.onclick = () => this.chooseResolve?.(Number(b.dataset.i));
      });
    });
  }

  end(r: RunResult) {
    this.playing = false;
    this.clearInput();
    const stars = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? "" : "off"}">★</span>`).join("");
    this.openModal(`
      <h1 style="color:${r.won ? "#7ee0a8" : "#ff6b8f"}">${r.won ? "Level cleared" : "You fell"}</h1>
      <p>${r.won ? `The Mossy Gate stands open.` : `The Hollowwood claims another wanderer.`}</p>
      ${r.won ? `<div class="stars">${stars}</div>` : ""}
      <div class="grid"><span>Time</span><b>${fmt(r.time)}</b><span>Monsters slain</span><b>${r.kills}</b><span>Gold</span><b>${r.coins}</b><span>Hero level</span><b>${r.level}</b><span>Secrets</span><b>${r.secrets} / ${LEVEL.secrets}</b></div>
      <div class="btns"><button class="btn" data-a="again">${r.won ? "Play again" : "Try again"}</button></div>`);
    this.modalBox.querySelector<HTMLButtonElement>("[data-a=again]")!.onclick = () => {
      this.closeModal();
      this.playing = true;
      this.lock();
      this.onRestart();
    };
  }

  survivalEnd(r: SurvivalResult) {
    this.playing = false;
    this.clearInput();
    this.openModal(`
      <h1 style="color:#ff6b8f">You fell</h1>
      <p>Wave ${r.wave} · ${fmt(r.time)} survived${r.newBest ? ` · <b style="color:#ffd479">new best score!</b>` : ""}</p>
      <div class="grid"><span>Score</span><b style="color:#ffd479">${r.score.toLocaleString()}</b><span>Time</span><b>${fmt(r.time)}</b><span>Wave</span><b>${r.wave}</b><span>Monsters slain</span><b>${r.kills}</b><span>Gold</span><b>${r.coins}</b><span>Hero level</span><b>${r.level}</b><span>Best score</span><b>${r.best.score.toLocaleString()}</b><span>Best wave</span><b>${r.best.wave}</b></div>
      <div class="btns"><button class="btn" data-a="again">Try again</button><button class="btn alt" data-a="menu">Change mode</button></div>`);
    this.modalBox.querySelector<HTMLButtonElement>("[data-a=again]")!.onclick = () => {
      this.closeModal();
      this.playing = true;
      this.lock();
      this.onRestart();
    };
    this.modalBox.querySelector<HTMLButtonElement>("[data-a=menu]")!.onclick = () => this.showStart();
  }

  // ---------------------------------------------------------------- per-frame

  frame(dt: number) {
    const g = this.game;
    if (!g) return;
    this.hpBar.style.transform = `scaleX(${Math.max(0, g.hp / g.maxHp)})`;
    this.hpTxt.textContent = `${Math.ceil(g.hp)} / ${g.maxHp}`;
    this.xpBar.style.transform = `scaleX(${Math.min(1, g.xp / Math.max(1, xpToNext(g.level)))})`;
    this.lvl.textContent = String(g.level);
    if (g.settings.view !== this.settings.view || g.settings.autoFire !== this.settings.autoFire || g.settings.potions !== this.settings.potions) Object.assign(g.settings, this.settings);
    (this.bagBtn.lastElementChild as HTMLElement).textContent = String(g.bag.length);
    this.bagBtn.style.display = this.playing ? "grid" : "none";
    this.vig.style.opacity = String(g.hp / g.maxHp < 0.3 ? 0.5 + Math.sin(performance.now() / 180) * 0.25 : 0);

    if (g.mode === "survival") this.survivalFrame(g as SurvivalGame);
    else if (g.wave === 0) {
      this.waveT.textContent = LEVEL.name;
      this.waveS.textContent = g.slots.length ? `Wave 1 in ${Math.max(0, Math.ceil(g.waveGap))}` : "Choose a power";
    } else {
      this.waveT.textContent = `Wave ${g.wave} / ${g.waveCount}`;
      const left = g.monstersLeft;
      this.waveS.textContent = left > 0 ? `${left} monster${left === 1 ? "" : "s"} left` : g.waveGap > 0 ? `Next wave in ${Math.ceil(g.waveGap)}` : "Cleared";
    }
    if (g.mode !== "survival") {
      this.stats.innerHTML = `<span>⏱ ${fmt(g.time)}</span><span style="color:#ffd479">● ${g.coins}</span><span>☠ ${g.kills}</span><span style="color:${g.secrets ? "#ffd479" : "#a99bc9"}">◆ ${g.secrets}/${LEVEL.secrets}</span>`;
      this.upsEl.textContent = "";
      this.root.classList.remove("surv");
      this.tintEl.style.background = "";
      this.buffBox.innerHTML = "";
    }

    if (g.boss) {
      this.bossBox.style.display = "block";
      this.bossName.textContent = `${g.boss.def.name} · ${g.boss.def.title ?? ""}`;
      this.bossName.style.color = g.boss.def.color;
      this.bossBar.style.transform = `scaleX(${Math.max(0, g.boss.hp / g.boss.maxHp)})`;
    } else this.bossBox.style.display = "none";

    this.drawRadar(g);
    this.drawPowers(g);

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      const p = g.project(f.pos.clone().add(new THREE.Vector3(0, f.t * 1.2, 0)));
      f.e.style.display = p.visible ? "block" : "none";
      f.e.style.left = `${p.x}px`;
      f.e.style.top = `${p.y}px`;
      f.e.style.opacity = String(Math.max(0, 1 - Math.max(0, f.t - 0.45) / 0.45));
      if (f.t > 0.9) {
        f.e.remove();
        this.floaters.splice(i, 1);
      }
    }
    this.applyKeys();
  }

  private buffKey = "";
  private survivalFrame(g: SurvivalGame) {
    this.root.classList.add("surv");
    if (g.wave === 0) {
      this.waveT.textContent = "Survival";
      this.waveS.textContent = g.slots.length ? `Wave 1 in ${Math.max(0, Math.ceil(g.nextWaveT))}` : "Choose a power";
    } else {
      this.waveT.textContent = g.event && g.eventBannerT > 0 ? `${g.event.name}` : `Wave ${g.wave}`;
      if (g.event) this.waveT.style.color = g.event.color;
      else this.waveT.style.color = "";
      const left = g.monstersLeft;
      this.waveS.textContent = `Next in ${Math.max(0, Math.ceil(g.nextWaveT))}s · ${left} left`;
    }
    this.upsEl.textContent = g.upgradeNames.length ? `Monsters: ${g.upgradeNames.join(" · ")}` : "";
    const shards = g.revives > 0 ? `<span style="color:#ffd479">✚ revive</span>` : `<span style="color:${g.shardsHeld ? "#ffd479" : "#a99bc9"}">◆ ${g.shardsHeld}/5</span>`;
    this.stats.innerHTML = `<span>⏱ ${fmt(g.time)}</span><span style="color:#ffe066">★ ${g.score.toLocaleString()}</span><span style="color:#ffd479">● ${g.coins}</span><span>☠ ${g.kills}</span>${g.magnets ? `<span style="color:#ff6b6b">🧲 ${g.magnets}</span>` : ""}${shards}`;
    this.tintEl.style.background = g.tint;
    const list = g.buffList();
    const key = list.map((b) => b.id).join(",");
    if (key !== this.buffKey) {
      this.buffKey = key;
      this.buffBox.innerHTML = list.map((b) => `<div class="buff${b.rare ? " rare" : ""}" style="--c:${b.color}"><i>${b.icon}</i><span>${b.name}</span><b></b><u></u></div>`).join("");
    }
    const els = this.buffBox.children;
    list.forEach((b, i) => {
      const e = els[i] as HTMLElement | undefined;
      if (!e) return;
      e.querySelector("b")!.textContent = `${Math.ceil(b.t)}s`;
      (e.querySelector("u") as HTMLElement).style.width = `${(b.t / b.max) * 100}%`;
    });
  }

  private drawRadar(g: Game) {
    const c = this.radar.getContext("2d")!;
    const R = 104;
    const range = 26;
    c.clearRect(0, 0, 208, 208);
    c.save();
    c.translate(104, 104);
    c.fillStyle = "rgba(18,12,32,.78)";
    c.strokeStyle = "rgba(168,120,255,.45)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, R - 2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,.08)";
    c.beginPath();
    c.arc(0, 0, R / 2, 0, Math.PI * 2);
    c.stroke();
    // view cone
    c.fillStyle = "rgba(201,227,122,.12)";
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, R - 4, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6);
    c.fill();
    for (const m of g.radar()) {
      const d = Math.hypot(m.x, m.z);
      const k = Math.min(1, d / range) * (R - 10);
      const x = (m.x / Math.max(0.01, d)) * k;
      const y = (m.z / Math.max(0.01, d)) * k;
      c.fillStyle = m.boss ? "#ff6b6b" : d < 6 ? "#ff8f6b" : m.color;
      c.beginPath();
      c.arc(x, y, m.boss ? 9 : 5, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(6, 6);
    c.lineTo(-6, 6);
    c.closePath();
    c.fill();
    c.restore();
  }

  private powerEls: HTMLElement[] = [];
  private drawPowers(g: Game) {
    const n = g.slotCap;
    if (this.powerEls.length !== n) {
      this.powerBox.innerHTML = "";
      this.powerEls = [];
      for (let i = 0; i < n; i++) {
        const b = el("div", "pw empty", this.powerBox, `<div class="cd"></div><div class="sec"></div>${this.touch ? "" : `<div class="k">${i + 1}</div>`}`);
        b.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.input.power = i;
        });
        this.powerEls.push(b);
      }
    }
    for (let i = 0; i < n; i++) {
      const b = this.powerEls[i];
      const s = g.slots[i];
      if (!s) {
        b.className = "pw empty";
        b.style.backgroundImage = "";
        continue;
      }
      b.className = "pw";
      b.style.setProperty("--c", s.def.color);
      const src = powerArt(s.def);
      const art = src ? `url('${src}')` : "";
      if (b.dataset.id !== s.def.id) {
        b.dataset.id = s.def.id;
        b.style.backgroundImage = art;
        b.title = `${s.def.name}: ${s.def.desc}`;
      }
      b.querySelector<HTMLElement>(".cd")!.style.setProperty("--p", `${(s.cd / (s.max ?? s.def.cooldown)) * 100}%`);
      b.style.outline = s.lvl > 1 ? `${s.lvl}px solid ${s.lvl > 2 ? "#ffd479" : "#ffffff88"}` : "";
      b.querySelector<HTMLElement>(".sec")!.textContent = s.cd > 0 ? String(Math.ceil(s.cd)) : "";
    }
    if (this.shoveBtn) {
      this.shoveBtn.textContent = g.shoveCd > 0 ? String(Math.ceil(g.shoveCd)) : "SHOVE";
      this.shoveBtn.style.opacity = g.shoveCd > 0 ? "0.5" : "1";
    }
  }

  // ---------------------------------------------------------------- input

  private clearInput() {
    this.keys.clear();
    Object.assign(this.input, { moveX: 0, moveY: 0, fire: false, lookX: 0, lookY: 0 });
    this.stick.style.display = "none";
  }

  private lock() {
    if (this.touch || this.lockFailed) return;
    try {
      const r = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      r?.catch?.(() => this.lockFail());
    } catch {
      this.lockFail();
    }
  }
  /** browsers refuse a re-lock right after Esc; only give up (and use drag-to-look) after repeated refusals */
  private lockFail() {
    this.lockFails++;
    if (this.lockFails >= 3) this.lockFailed = true;
  }
  private unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private bindKeys() {
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (this.chooseResolve) {
        const n = Number(k);
        if (n >= 1 && n <= this.chooseCount) this.chooseResolve(n - 1);
        return;
      }
      if (!this.playing) return;
      if (k === "escape" || k === "p") {
        if (this.game?.paused) this.resume();
        else this.showPause();
        return;
      }
      if (k === "b" || k === "tab" || k === "i") {
        e.preventDefault();
        if (this.modalBox.querySelector(".bag") && this.modal.classList.contains("on")) this.resume();
        else if (!this.game?.paused) this.showBag();
        return;
      }
      if (this.game?.paused) return;
      this.keys.add(k);
      if (k === " ") {
        this.input.jump = true;
        e.preventDefault();
      }
      if (k === "f") this.input.shove = true;
      if (k === "v") {
        this.settings.view = this.settings.view === "hero" ? "first" : "hero";
        this.applySettings();
      }
      const slot = ["1", "2", "3", "4"].indexOf(k) >= 0 ? ["1", "2", "3", "4"].indexOf(k) : ["q", "e", "r", "t"].indexOf(k);
      if (slot >= 0) this.input.power = slot;
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.clearInput());
  }

  private applyKeys() {
    if (this.touch) return;
    const k = this.keys;
    const x = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
    const y = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
    this.input.moveX = x;
    this.input.moveY = y;
  }

  private bindMouse() {
    if (this.touch) return;
    const SENS = 0.0022;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    document.addEventListener("pointerlockchange", () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      // the lock can arrive after a menu has opened (e.g. the first power pick
      // right after Play); a locked mouse cannot click cards, so let it go
      if (this.locked && this.modal.classList.contains("on")) {
        document.exitPointerLock();
        return;
      }
      if (this.locked) this.lockFails = 0;
      // pressing Esc releases the lock: treat that as pause
      if (was && !this.locked && this.playing && !this.modal.classList.contains("on")) this.showPause();
    });
    document.addEventListener("pointerlockerror", () => this.lockFail());
    this.canvas.addEventListener("mousedown", (e) => {
      if (!this.playing || this.game?.paused) return;
      if (!this.locked && !this.lockFailed) this.lock();
      if (e.button === 0) this.input.fire = true;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.input.fire = false;
      dragging = false;
    });
    window.addEventListener("mousemove", (e) => {
      if (!this.playing || this.game?.paused) return;
      // with pointer lock, every movement turns; without it (some embedded
      // views refuse the lock), drag with the button held to look around
      let dx = 0;
      let dy = 0;
      if (this.locked) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (dragging) {
        dx = e.clientX - lastX;
        dy = e.clientY - lastY;
      }
      lastX = e.clientX;
      lastY = e.clientY;
      // some browsers occasionally report a huge jump; ignore those
      if (Math.abs(dx) > 250 || Math.abs(dy) > 250) return;
      this.input.lookX += dx * SENS;
      this.input.lookY += dy * SENS;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        const g = this.game;
        if (!g || this.settings.view !== "hero") return;
        e.preventDefault();
        g.camDist = Math.max(5, Math.min(16, g.camDist * (e.deltaY > 0 ? 1.1 : 0.9)));
      },
      { passive: false },
    );
  }

  private bindTouch() {
    const SENS = 0.0055;
    // buttons on the right
    const mk = (label: string, cls: string, right: string, bottom: string, size: number) => {
      const b = el("div", `tbtn ${cls}`, this.root, label);
      Object.assign(b.style, { right, bottom, width: `${size}px`, height: `${size}px`, fontSize: size > 80 ? "13px" : "11px" });
      return b;
    };
    const fire = mk("FIRE", "fire", "max(18px, env(safe-area-inset-right))", "max(18px, env(safe-area-inset-bottom))", 92);
    const jump = mk("JUMP", "", "calc(max(18px, env(safe-area-inset-right)) + 104px)", "max(18px, env(safe-area-inset-bottom))", 58);
    this.shoveBtn = mk("SHOVE", "", "calc(max(18px, env(safe-area-inset-right)) + 104px)", "calc(max(18px, env(safe-area-inset-bottom)) + 66px)", 58);
    const press = (b: HTMLElement, on: () => void, off?: () => void) => {
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.classList.add("down");
        on();
        // fire also turns the view when you slide your thumb on it
        let lx = e.clientX;
        let ly = e.clientY;
        const move = (m: PointerEvent) => {
          if (m.pointerId !== e.pointerId) return;
          if (b === fire) {
            this.input.lookX += (m.clientX - lx) * SENS;
            this.input.lookY += (m.clientY - ly) * SENS;
          }
          lx = m.clientX;
          ly = m.clientY;
        };
        const up = (u: PointerEvent) => {
          if (u.pointerId !== e.pointerId) return;
          b.classList.remove("down");
          off?.();
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      });
    };
    press(fire, () => (this.input.fire = true), () => (this.input.fire = false));
    press(jump, () => (this.input.jump = true));
    press(this.shoveBtn, () => (this.input.shove = true));

    // left half: floating move stick; right half: look
    let moveId = -1;
    let ox = 0;
    let oy = 0;
    let lookId = -1;
    let lx = 0;
    let ly = 0;
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.playing || this.game?.paused) return;
      if (e.clientX < window.innerWidth * 0.45 && moveId < 0) {
        moveId = e.pointerId;
        ox = e.clientX;
        oy = e.clientY;
        this.stick.style.display = "block";
        this.stick.style.left = `${ox}px`;
        this.stick.style.top = `${oy}px`;
      } else if (lookId < 0) {
        lookId = e.pointerId;
        lx = e.clientX;
        ly = e.clientY;
      }
    });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerId === moveId) {
        const dx = e.clientX - ox;
        const dy = e.clientY - oy;
        const d = Math.hypot(dx, dy);
        const k = Math.min(1, d / 50);
        this.input.moveX = (dx / Math.max(1, d)) * k;
        this.input.moveY = (-dy / Math.max(1, d)) * k;
        const knob = this.stick.firstElementChild as HTMLElement;
        knob.style.transform = `translate(${(dx / Math.max(1, d)) * k * 32}px, ${(dy / Math.max(1, d)) * k * 32}px)`;
      } else if (e.pointerId === lookId) {
        this.input.lookX += (e.clientX - lx) * SENS;
        this.input.lookY += (e.clientY - ly) * SENS;
        lx = e.clientX;
        ly = e.clientY;
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === moveId) {
        moveId = -1;
        this.input.moveX = this.input.moveY = 0;
        this.stick.style.display = "none";
      }
      if (e.pointerId === lookId) lookId = -1;
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }
}
