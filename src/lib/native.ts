// True inside the iOS app (Capacitor). The app build sets VITE_NATIVE=1; the
// runtime check covers a web build that happens to be loaded in the native shell.
declare global {
  interface Window {
    Capacitor?: { isNativePlatform?: () => boolean };
  }
}

export const NATIVE =
  import.meta.env.VITE_NATIVE === "1" ||
  (typeof window !== "undefined" && !!window.Capacitor?.isNativePlatform?.());
