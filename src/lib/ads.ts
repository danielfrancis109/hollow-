// Full-screen ads exist only in the iOS app. The web build (Pages / the
// Cloudflare worker) has no Capacitor bridge, so this returns immediately and
// never throws. A missing, unfilled, or frequency-capped ad must not block
// the death screen or restart.

type HollowAdsPlugin = {
  showInterstitial?: (options?: Record<string, never>) => Promise<unknown>;
};

type NativeCapacitor = {
  isNativePlatform?: () => boolean;
  Plugins?: { HollowAds?: HollowAdsPlugin };
};

export function showDeathAd(): void {
  try {
    if (typeof window === "undefined") return;
    const cap = (window as unknown as { Capacitor?: NativeCapacitor }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const show = cap.Plugins?.HollowAds?.showInterstitial;
    if (!show) return;
    void Promise.resolve(show({})).catch(() => {
      /* native bridge rejected: keep playing */
    });
  } catch {
    /* never let an ad failure interrupt the game */
  }
}
