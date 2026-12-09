import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native shell configuration for the iOS build.
 *
 * The game is a server-rendered TanStack Start app, so the native wrapper loads
 * the published site rather than a static bundle. `webDir` still has to point at
 * something valid for the CLI, so it points at the built client assets.
 */
const config: CapacitorConfig = {
  appId: "cloud.barkbeat.hollowrun",
  appName: "Hollow Run",
  webDir: "dist/client",
  server: {
    url: "https://bark-and-beat.lovable.app",
    cleartext: false,
  },
  ios: {
    contentInset: "never",
    backgroundColor: "#0b0614",
  },
};

export default config;
