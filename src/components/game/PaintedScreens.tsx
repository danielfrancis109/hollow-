// Trailer-style screens for the painted "Hollow Run Hero" build:
// the title card, the wide boss health bar and the gold level-cleared list.
import { useState, type ReactNode } from "react";
import type React from "react";
import coinArt from "@/assets/pickup-coin.png";
import keyartWide from "@/assets/keyart-wide.png.asset.json";

const CSS = `
.ph-title{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;
  background:radial-gradient(ellipse at 50% 45%,rgba(90,40,160,.45),rgba(8,4,18,.9) 70%),linear-gradient(rgba(10,6,22,.72),rgba(10,6,22,.72)),var(--ka) center 70%/cover no-repeat,#0b0614;animation:phFade .4s ease-out;overflow:hidden}
.ph-h{margin:0;font:900 clamp(38px,8vw,84px)/1 "Cinzel",Georgia,serif;letter-spacing:.02em;
  background:linear-gradient(#ffffff,#d8dcf0 50%,#8d93b8);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 3px 0 #1a0e30) drop-shadow(0 0 24px rgba(170,120,255,.55))}
.ph-sub{margin:0;font:900 clamp(15px,2.6vw,24px) "Cinzel",Georgia,serif;letter-spacing:.12em;color:#efe6ff;text-shadow:0 2px 0 #1a0e30}
.ph-orn{width:min(320px,70vw);height:2px;background:linear-gradient(90deg,transparent,#ffcf6a,transparent);position:relative}
.ph-orn::after{content:"";position:absolute;left:50%;top:50%;width:9px;height:9px;transform:translate(-50%,-50%) rotate(45deg);border:2px solid #ffcf6a;background:#1a0e30}
.ph-play{margin-top:14px;padding:12px 44px;border-radius:12px;border:2px solid #d8ffb0;cursor:pointer;
  font:900 clamp(18px,3vw,24px) "Cinzel",Georgia,serif;color:#fff;letter-spacing:.06em;text-shadow:0 2px 0 #1d5a10;
  background:linear-gradient(#8ef05a,#3fb02a 55%,#2a8a1c);box-shadow:0 6px 0 #1d5a10,0 0 30px rgba(120,255,90,.45);animation:phPulse 1.6s ease-in-out infinite}
.ph-play:active{transform:translateY(3px);box-shadow:0 3px 0 #1d5a10}
.ph-ask{margin:6px 0 0;font:700 14px "Cinzel",Georgia,serif;letter-spacing:.1em;color:#c8b8ec}
.ph-crys{position:absolute;bottom:-4px;width:min(30vw,300px);height:auto;pointer-events:none;filter:drop-shadow(0 0 22px rgba(155,92,255,.8))}
.ph-gem{position:absolute;width:26px;pointer-events:none;filter:drop-shadow(0 0 10px #c08bff);animation:phFloat 4s ease-in-out infinite}
@keyframes phFade{from{opacity:0}to{opacity:1}}
@keyframes phPulse{0%,100%{box-shadow:0 6px 0 #1d5a10,0 0 22px rgba(120,255,90,.35)}50%{box-shadow:0 6px 0 #1d5a10,0 0 44px rgba(120,255,90,.8)}}
@keyframes phFloat{0%,100%{transform:translateY(0) rotate(-8deg)}50%{transform:translateY(-12px) rotate(8deg)}}

.pb-wrap{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 62px);transform:translateX(-50%);z-index:20;width:min(560px,86vw);pointer-events:none}
.pb-name{display:flex;justify-content:space-between;align-items:baseline;font:900 13px "Cinzel",Georgia,serif;letter-spacing:.06em;color:#ffd0dc;text-shadow:0 2px 0 #2a0610;margin-bottom:3px}
.pb-bar{position:relative;height:16px;background:#1a0812;border:2px solid #d8a64a;border-radius:3px;clip-path:polygon(0 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,0 100%)}
.pb-fill{height:100%;background:linear-gradient(#ff7a8a,#e01a3a 55%,#8a0a20);transition:width .15s;box-shadow:inset 0 2px 0 rgba(255,255,255,.35)}
.pb-num{position:absolute;inset:0;display:grid;place-items:center;font:900 11px "Lilita One",ui-sans-serif,system-ui;color:#fff;text-shadow:0 1px 2px #000}

.pe-wrap{position:absolute;inset:0;z-index:45;overflow-y:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:28px 16px;
  background:radial-gradient(ellipse at 50% 35%,rgba(90,50,20,.55),rgba(8,4,18,.94) 70%)}
.pe-h{margin:0;text-align:center;font:900 clamp(30px,6vw,54px)/1.05 "Cinzel",Georgia,serif;
  background:linear-gradient(#fff6c4,#ffc23a 55%,#e0760e);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 3px 0 #2a1004) drop-shadow(0 0 22px rgba(255,170,40,.55));animation:peIn .5s cubic-bezier(.2,1.4,.4,1)}
.pe-list{list-style:none;margin:4px 0;padding:0;display:grid;gap:7px;width:min(360px,92vw)}
.pe-list li{display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:10px;background:linear-gradient(90deg,rgba(40,24,64,.95),rgba(26,16,46,.95));
  border:1.5px solid #d8a64a;font:900 15px "Cinzel",Georgia,serif;color:#fff0c8;letter-spacing:.03em;animation:peRow .45s both}
.pe-list li i{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:13px;color:#2a1004;background:radial-gradient(circle at 35% 30%,#fff6c4,#ffc23a 60%,#c07010)}
.pe-list li span{margin-left:auto;font:900 15px "Lilita One",ui-sans-serif,system-ui;color:#ffd34a;white-space:nowrap}
.pe-btns{display:grid;gap:8px;width:min(300px,86vw);margin-top:6px}
.pe-btns>*{width:100%}
.pe-coin{position:fixed;top:-40px;width:30px;height:30px;z-index:46;pointer-events:none;animation:peFall linear forwards}
@keyframes peIn{from{opacity:0;transform:scale(1.5)}to{opacity:1;transform:none}}
@keyframes peRow{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@keyframes peFall{to{transform:translateY(110vh) rotate(540deg)}}
@media (prefers-reduced-motion:reduce){.ph-play,.pe-coin{animation:none}.pe-coin{display:none}}
`;

export function PaintedStyles() {
  return <style>{CSS}</style>;
}

/** "HOLLOW RUN HERO — FIGHT • UPGRADE • EVOLVE — PLAY NOW", shown once per visit */
export function PaintedTitle() {
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem("hrh.title") !== "1";
    } catch {
      return true;
    }
  });
  if (!open) return null;
  const close = () => {
    try {
      sessionStorage.setItem("hrh.title", "1");
    } catch {
      /* storage blocked: it shows again next visit */
    }
    setOpen(false);
  };
  return (
    <div className="ph-title" style={{ ["--ka" as string]: `url(${keyartWide.url})` }}>
      <PaintedStyles />
      <Crystals style={{ left: -10 }} />
      <Crystals style={{ right: -10, transform: "scaleX(-1)" }} />
      {[
        [12, 18, "#c08bff", 0],
        [84, 14, "#ffcf6a", 1.2],
        [22, 62, "#9b5cff", 2.1],
        [76, 58, "#c08bff", 0.6],
      ].map(([x, y, c, d], i) => (
        <svg key={i} className="ph-gem" viewBox="0 0 20 32" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}>
          <path d="M10 0 L20 12 L10 32 L0 12 Z" fill={c as string} />
          <path d="M10 0 L20 12 L10 14 Z" fill="#fff" opacity=".55" />
        </svg>
      ))}
      <h1 className="ph-h">HOLLOW RUN HERO</h1>
      <div className="ph-orn" />
      <p className="ph-sub">FIGHT • UPGRADE • EVOLVE</p>
      <button type="button" className="ph-play" onClick={close}>
        PLAY NOW
      </button>
      <p className="ph-ask">HOW FAR CAN YOU SURVIVE?</p>
    </div>
  );
}

/** a cluster of violet crystals for the title card's corners */
function Crystals({ style }: { style: React.CSSProperties }) {
  const shards: [number, number, number, number][] = [
    [40, 260, 34, -0.18],
    [95, 330, 46, -0.05],
    [150, 220, 30, 0.12],
    [190, 150, 22, 0.28],
    [10, 140, 20, -0.35],
  ];
  return (
    <svg className="ph-crys" viewBox="0 0 240 340" style={style}>
      <defs>
        <linearGradient id="phL" x1="0" x2="1">
          <stop offset="0" stopColor="#f0e0ff" />
          <stop offset=".45" stopColor="#a86bff" />
          <stop offset="1" stopColor="#4a1a9a" />
        </linearGradient>
      </defs>
      {shards.map(([x, h, w, tilt], i) => (
        <g key={i} transform={`translate(${x + w / 2} 340) rotate(${tilt * 57})`}>
          <path d={`M0 ${-h} L${w / 2} ${-h * 0.8} L${w / 2} 0 L${-w / 2} 0 L${-w / 2} ${-h * 0.8} Z`} fill="url(#phL)" />
          <path d={`M0 ${-h} L${w / 2} ${-h * 0.8} L${w / 2} 0 L0 0 Z`} fill="#2a0c5a" opacity=".45" />
          <path d={`M0 ${-h} L0 0`} stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}

/** one wide boss bar across the top of the field */
export function PaintedBossBar({ name, hp, mega, shielded }: { name: string; hp: number; mega: boolean; shielded: boolean }) {
  const pct = Math.max(0, Math.min(1, hp));
  return (
    <div className="pb-wrap">
      <PaintedStyles />
      <div className="pb-name">
        <span>{mega ? "☠ MEGA BOSS · " : "☠ "}{name.toUpperCase()}</span>
        <span>{shielded ? "SHIELDED" : `${Math.ceil(pct * 100)}%`}</span>
      </div>
      <div className="pb-bar">
        <div className="pb-fill" style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

/** the gold end-of-run checklist with a shower of coins */
export function PaintedEnd({
  title,
  rows,
  children,
}: {
  title: string;
  rows: { label: string; value?: string }[];
  children: ReactNode;
}) {
  const [coins] = useState(() =>
    Array.from({ length: 18 }, (_, i) => ({
      left: `${(i * 37) % 100}%`,
      delay: `${(i % 9) * 0.12}s`,
      dur: `${1.6 + (i % 5) * 0.25}s`,
    })),
  );
  return (
    <div className="pe-wrap">
      <PaintedStyles />
      {coins.map((c, i) => (
        <img key={i} className="pe-coin" src={coinArt} alt="" style={{ left: c.left, animationDelay: c.delay, animationDuration: c.dur }} />
      ))}
      <h2 className="pe-h">{title}</h2>
      <ul className="pe-list">
        {rows.map((r, i) => (
          <li key={r.label} style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
            <i>✓</i>
            {r.label}
            {r.value && <span>{r.value}</span>}
          </li>
        ))}
      </ul>
      <div className="pe-btns">{children}</div>
    </div>
  );
}
