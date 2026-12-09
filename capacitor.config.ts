import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native shell configuration for the iOS build.
 *
 * The whole game is bundled inside the app (`npm run build:ios` builds the
 * standalone single-page version into dist-ios and copies it into Xcode), so it
 * works offline and always ships the version in this repo.
 */
const config: CapacitorConfig = {
  appId: "cloud.barkbeat.hollowrun",
  appName: "Hollow Run",
  webDir: "dist-ios",
  ios: {
    contentInset: "never",
    backgroundColor: "#0b0614",
  },
};

export default config;
