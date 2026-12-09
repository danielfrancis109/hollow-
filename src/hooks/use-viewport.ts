import { useEffect, useState } from "react";

export interface ViewportInfo {
  /** width > height — phone rotated, or a desktop window */
  landscape: boolean;
  /** short viewport: HUD/controls must shrink so they don't overlap */
  compact: boolean;
  /** mouse + keyboard machine */
  desktop: boolean;
}

/** Tracks orientation / size changes so the HUD can re-layout on rotate. */
export function useViewport(): ViewportInfo {
  const [info, setInfo] = useState<ViewportInfo>({
    landscape: false,
    compact: false,
    desktop: false,
  });

  useEffect(() => {
    const read = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const fine = window.matchMedia("(pointer: fine)").matches;
      setInfo({
        landscape: w > h,
        compact: h < 560,
        desktop: fine && w >= 900,
      });
    };
    read();
    window.addEventListener("resize", read);
    window.addEventListener("orientationchange", read);
    return () => {
      window.removeEventListener("resize", read);
      window.removeEventListener("orientationchange", read);
    };
  }, []);

  return info;
}

/** Toggles browser fullscreen — used by the desktop HUD button. */
export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    /* denied by the browser — ignore */
  }
}
