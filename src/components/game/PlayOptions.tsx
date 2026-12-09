import { useEffect, useState } from "react";
import { loadPrefs, savePrefs, VIEW_CHOICES, type PlayPrefs } from "@/game/view3d";

/** View (Hero / First person / Overhead / Original 2D) plus Auto-aim and Auto-fire switches. */
export function PlayOptions({ compact }: { compact?: boolean }) {
  const [p, setP] = useState<PlayPrefs>({ view: "hero", autoAim: true, autoFire: false });
  useEffect(() => setP(loadPrefs()), []);
  const set = (next: Partial<PlayPrefs>) => {
    const v = { ...p, ...next };
    setP(v);
    savePrefs(v);
  };
  const toggle = (on: boolean, label: string, hint: string, flip: () => void) => (
    <button
      type="button"
      onClick={flip}
      className={`hr-panel flex items-center justify-between gap-2 p-2 text-left active:scale-[0.98] ${on ? "ring-2 ring-primary" : ""}`}
    >
      <span>
        <span className="block text-sm font-bold text-foreground">{label}</span>
        <span className="block text-[10px] text-muted-foreground">{hint}</span>
      </span>
      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
        {on ? "ON" : "OFF"}
      </span>
    </button>
  );
  return (
    <div>
      <div className={`grid gap-2 ${compact ? "grid-cols-4" : "grid-cols-2"}`}>
        {VIEW_CHOICES.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => set({ view: v.id })}
            className={`hr-panel p-2 text-center active:scale-[0.98] ${p.view === v.id ? "text-primary ring-2 ring-primary" : "text-muted-foreground"}`}
          >
            <span className="block text-sm font-bold leading-tight">{v.name}</span>
            {!compact && <span className="block text-[10px] text-muted-foreground">{v.desc}</span>}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {toggle(p.autoAim, "Auto-aim", p.autoAim ? "Locks onto the nearest monster" : "Shoots where you face", () => set({ autoAim: !p.autoAim }))}
        {toggle(p.autoFire, "Auto-fire", p.autoFire ? "Shoots on its own" : "Only when you press fire", () => set({ autoFire: !p.autoFire }))}
      </div>
      {(p.view === "hero" || p.view === "first") && (
        <p className="mt-2 text-[10px] text-muted-foreground">
          Turn the camera: drag across the field, or press Q / E.
        </p>
      )}
    </div>
  );
}
