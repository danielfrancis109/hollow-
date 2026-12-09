import { useEffect, useRef, useState } from "react";

interface Props {
  onChange: (x: number, y: number) => void;
  /** hide the ring/knob entirely — the zone still controls movement */
  invisible?: boolean;
}

const RADIUS = 56;

/**
 * Floating thumb stick. The whole bottom-left half of the screen is the control
 * zone: touch anywhere in it and the stick springs up under your thumb.
 */
export function Joystick({ onChange, invisible }: Props) {
  const origin = useRef<{ x: number; y: number } | null>(null);
  const pointerId = useRef<number | null>(null);
  const [stick, setStick] = useState<{ ox: number; oy: number; kx: number; ky: number } | null>(
    null,
  );

  const apply = (cx: number, cy: number) => {
    const o = origin.current;
    if (!o) return;
    let dx = cx - o.x;
    let dy = cy - o.y;
    const mag = Math.hypot(dx, dy);
    if (mag > RADIUS) {
      dx = (dx / mag) * RADIUS;
      dy = (dy / mag) * RADIUS;
    }
    setStick({ ox: o.x, oy: o.y, kx: dx, ky: dy });
    onChange(dx / RADIUS, dy / RADIUS);
  };

  const end = () => {
    origin.current = null;
    pointerId.current = null;
    setStick(null);
    onChange(0, 0);
  };
  const endRef = useRef(end);
  endRef.current = end;

  // Never leave the hero running when the release is missed: switching apps or tabs,
  // the window losing focus, the browser dropping the touch, or this control unmounting.
  useEffect(() => {
    const stop = () => {
      if (pointerId.current !== null) endRef.current();
    };
    const hidden = () => {
      if (document.hidden) stop();
    };
    // a release that lands anywhere on the page also counts
    const up = (e: PointerEvent) => {
      if (pointerId.current === e.pointerId) stop();
    };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      endRef.current();
    };
  }, []);

  return (
    <div
      className="pointer-events-auto absolute bottom-0 left-0 h-[55%] w-1/2 touch-none"
      aria-label="Movement zone"
      onPointerDown={(e) => {
        // a stick still held by a finger that is no longer down (lost release): take over
        if (pointerId.current !== null && pointerId.current !== e.pointerId && e.isPrimary) end();
        if (pointerId.current !== null) return;
        pointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = { x: e.clientX, y: e.clientY };
        apply(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerId.current !== e.pointerId) return;
        apply(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerId.current === e.pointerId) end();
      }}
      onPointerCancel={(e) => {
        if (pointerId.current === e.pointerId) end();
      }}
      onLostPointerCapture={(e) => {
        if (pointerId.current === e.pointerId) end();
      }}
    >
      {stick && !invisible && (
        <>
          <div
            className="pointer-events-none fixed size-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/30 bg-card/40 backdrop-blur-sm"
            style={{ left: stick.ox, top: stick.oy }}
          />
          <div
            className="pointer-events-none fixed size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/50 bg-primary/70"
            style={{ left: stick.ox + stick.kx, top: stick.oy + stick.ky }}
          />
        </>
      )}
    </div>
  );
}
