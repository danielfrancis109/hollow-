import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

const assets = path.resolve(__dirname, "src/assets");
const local = fs.readdirSync(assets).filter((f) => /\.(png|jpe?g)$/.test(f));

/**
 * Lovable-hosted images (*.asset.json) only load on the published site. For
 * this standalone build, point each one at the closest local image instead.
 */
const SPECIAL: Record<string, string> = {
  "hero-form": "sprite-heroine.png",
  "heroine-form": "sprite-heroine.png",
  "companion-": "", // evolved companion -> its base art, handled below
  "coin-gold": "pickup-coin.png",
  "armor-shard": "merge-essence-shard.png",
  keyart: "keyart-title.jpg",
  "eproj-": "proj-",
  "slash-boss-arc": "proj-",
  "proj-slash-arc": "proj-",
};
function substitute(name: string) {
  if (name.startsWith("companion-")) {
    const base = name.replace("-evo", "");
    if (local.includes(base)) return base;
  }
  for (const [k, v] of Object.entries(SPECIAL)) {
    if (!name.startsWith(k) || !v) continue;
    if (local.includes(v)) return v;
    const hit = local.find((f) => f.startsWith(v));
    if (hit) return hit;
  }
  // same family: "mob-x" -> another "mob-", "proj-bow-2" -> "proj-bow-..."
  const parts = name.replace(/\.(png|jpe?g)$/, "").split("-");
  for (let n = parts.length - 1; n >= 1; n--) {
    const pre = parts.slice(0, n).join("-") + "-";
    const hit = local.find((f) => f.startsWith(pre));
    if (hit) return hit;
  }
  return local.find((f) => f.startsWith("sprite-")) ?? local[0];
}

/** Static hosts have no Lovable/Supabase credentials. Swap the client so guest play still boots. */
const guestSupabase: Plugin = {
  name: "guest-supabase",
  enforce: "pre",
  resolveId(source) {
    const spec = source.replace(/\\/g, "/");
    if (
      spec === "@/integrations/supabase/client" ||
      spec.endsWith("/integrations/supabase/client") ||
      spec.endsWith("/supabase/client")
    ) {
      return path.resolve(__dirname, "spa/guest-supabase.ts");
    }
    return null;
  },
};

const hostedAssets: Plugin = {
  name: "hosted-asset-stand-ins",
  enforce: "pre",
  // swap to a virtual id so Vite's JSON loader never sees the file
  resolveId(source) {
    if (!source.endsWith(".asset.json")) return null;
    return "\0hosted:" + path.basename(source, ".asset.json");
  },
  load(id) {
    if (!id.startsWith("\0hosted:")) return null;
    const name = id.slice("\0hosted:".length);
    // the real hosted image, fetched into hosted-art/ (see tools), when we have it
    const real = path.resolve(__dirname, "hosted-art", name.replace(/\.(png|jpe?g)$/, "") + ".webp");
    if (fs.existsSync(real)) return `import url from ${JSON.stringify(real)};\nexport default { url };`;
    const sub = substitute(name);
    return `import url from ${JSON.stringify(path.join(assets, sub))};\nexport default { url };`;
  },
};

export default defineConfig({
  root: path.resolve(__dirname, "spa"),
  base: "./",
  envDir: __dirname,
  plugins: [guestSupabase, hostedAssets, react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  build: {
    outDir: path.resolve(__dirname, "../spa-dist"),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 5000,
  },
});
