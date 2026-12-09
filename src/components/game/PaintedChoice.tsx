// Trailer-style level-up screen for the painted "Hollow Run Hero" build:
// a gold LEVEL UP! plate and ornate purple-and-gold upgrade cards over the field.
interface Opt {
  key: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
}

const CSS = `
.pc-wrap{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;
  background:radial-gradient(ellipse at 50% 45%,rgba(40,20,70,.55),rgba(6,4,14,.82));animation:pcFade .25s ease-out}
.pc-plate{position:relative;padding:6px 46px;background:linear-gradient(90deg,transparent,rgba(26,16,46,.95) 18%,rgba(26,16,46,.95) 82%,transparent);
  border-top:2px solid #ffcf6a;border-bottom:2px solid #ffcf6a;border-image:linear-gradient(90deg,transparent,#ffcf6a 20%,#ffcf6a 80%,transparent) 1}
.pc-t{font:900 clamp(22px,4.4vw,34px) "Cinzel",Georgia,serif;letter-spacing:.04em;margin:0;text-align:center;
  background:linear-gradient(#fff6c4,#ffc23a 55%,#e0760e);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 2px 0 #2a1004) drop-shadow(0 0 12px rgba(255,170,40,.55))}
.pc-s{font:900 clamp(15px,3vw,22px) "Cinzel",Georgia,serif;margin:0;text-align:center;color:#fff0c8;text-shadow:0 2px 0 #2a1004,0 0 10px rgba(180,120,255,.6)}
.pc-cards{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;max-width:760px}
.pc-card{position:relative;width:min(200px,42vw);min-height:230px;padding:16px 12px 14px;border-radius:14px;cursor:pointer;text-align:center;
  background:linear-gradient(180deg,#3a2468,#1c1236 70%);border:2px solid #d8a64a;
  box-shadow:inset 0 0 0 3px #1c1236,inset 0 0 0 5px rgba(255,207,106,.45),0 8px 24px rgba(0,0,0,.6),0 0 22px var(--c);
  animation:pcIn .4s cubic-bezier(.2,1.4,.4,1) both;transition:transform .12s,box-shadow .12s}
.pc-card:hover,.pc-card:focus-visible{transform:translateY(-4px) scale(1.03);box-shadow:inset 0 0 0 3px #1c1236,inset 0 0 0 5px #ffcf6a,0 10px 30px rgba(0,0,0,.6),0 0 40px var(--c);outline:none}
.pc-card:active{transform:scale(.97)}
.pc-card::before{content:"";position:absolute;left:50%;top:-9px;width:14px;height:14px;transform:translateX(-50%) rotate(45deg);background:#ffcf6a;box-shadow:0 0 8px #ffcf6a}
.pc-medal{width:92px;height:92px;margin:4px auto 12px;border-radius:50%;display:grid;place-items:center;font-size:44px;
  background:radial-gradient(circle at 40% 35%,color-mix(in srgb,var(--c) 70%,white),color-mix(in srgb,var(--c) 45%,#120a24) 60%,#120a24);
  border:3px solid #ffcf6a;box-shadow:0 0 18px var(--c),inset 0 0 14px rgba(0,0,0,.5);color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.6)}
.pc-name{font:900 15px "Cinzel",Georgia,serif;color:#fff0c8;letter-spacing:.03em;text-transform:uppercase;margin:0 0 6px;text-shadow:0 2px 0 #12081e}
.pc-desc{font:600 12px/1.35 ui-sans-serif,system-ui;color:#d8c8f0;margin:0}
@keyframes pcIn{from{opacity:0;transform:translateY(30px) scale(.8)}to{opacity:1;transform:none}}
@keyframes pcFade{from{opacity:0}to{opacity:1}}
@media (max-width:520px){.pc-card{min-height:200px}.pc-medal{width:72px;height:72px;font-size:34px}}
`;

export function PaintedChoice({
  kind,
  level,
  options,
  onPick,
}: {
  kind: string;
  level: number;
  options: Opt[];
  onPick: (i: number) => void;
}) {
  const title =
    kind === "cross" ? "THE CROSSROADS" : kind === "form" ? "HERO EVOLUTION READY!" : kind === "ability" ? "NEW POWER!" : "LEVEL UP!";
  const sub =
    kind === "cross" ? `WAVE ${level} · CHOOSE YOUR FATE` : kind === "form" ? "CLAIM YOUR NEXT FORM" : "CHOOSE YOUR UPGRADE!";
  return (
    <div className="pc-wrap">
      <style>{CSS}</style>
      <div className="pc-plate">
        <p className="pc-t">{title}</p>
      </div>
      <p className="pc-s">{sub}</p>
      <div className="pc-cards">
        {options.map((o, i) => (
          <button
            key={o.key}
            type="button"
            className="pc-card"
            style={{ ["--c" as string]: o.color, animationDelay: `${i * 0.08}s` }}
            onClick={() => onPick(i)}
          >
            <div className="pc-medal">{o.icon}</div>
            <p className="pc-name">{o.name}</p>
            <p className="pc-desc">{o.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
