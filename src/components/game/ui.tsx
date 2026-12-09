import type { ReactNode } from "react";
import keyartWide from "@/assets/keyart-wide.png.asset.json";

/** Painted concept-art backdrop shared by every menu screen. */
export function PageBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <img
        src={keyartWide.url}
        alt=""
        className="size-full object-cover opacity-35 blur-[2px]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/85 to-background" />
    </div>
  );
}

interface GaugeProps {
  value: number;
  max?: number;
  /** visual flavour */
  variant?: "hp" | "xp" | "weapon";
  className?: string;
  height?: string;
  label?: ReactNode;
}

/** Chunky RPG gauge with inner shadow and a glossy sheen. */
export function Gauge({
  value,
  max = 1,
  variant = "xp",
  className = "",
  height = "h-3",
  label,
}: GaugeProps) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const fill =
    variant === "hp" ? "hr-fill-hp" : variant === "weapon" ? "hr-fill-weapon" : "hr-fill-xp";
  return (
    <div className={`hr-gauge ${height} ${className}`}>
      <div className={`hr-gauge-fill ${fill}`} style={{ width: `${pct}%` }} />
      {label && (
        <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-bold text-foreground drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {label}
        </span>
      )}
    </div>
  );
}
