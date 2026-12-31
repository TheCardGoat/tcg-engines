import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, lazyPlugins, loadEnv, type PluginOption, type UserConfig } from "vite-plus";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, URL } from "node:url";

const packageRoot = fileURLToPath(new URL(".", import.meta.url));

// Vite+ reads package metadata from the workspace root. Only load plugins
// for the fixture app so SvelteKit generates its paths from this package.
async function fixturePlugins(): Promise<PluginOption[]> {
  const { sveltekit } = await import("@sveltejs/kit/vite");
  return [
    tailwindcss(),
    await sveltekit(),
    paraglideVitePlugin({ project: "./project.inlang", outdir: "./src/lib/paraglide" }),
  ];
}

export default defineConfig(({ mode }): UserConfig => {
  const env = loadEnv(mode, packageRoot, "");
  const hotUpdateDelayMs = Number(env.HOT_UPDATE_DELAY_MS ?? 0);
  const shouldDelayHotUpdates = Number.isFinite(hotUpdateDelayMs) && hotUpdateDelayMs > 0;
  const paraglideWatchIgnore = ["**/src/lib/paraglide/**"];
  // pnpm can place dependencies such as @sveltejs/kit above the simulator
  // workspace. Check the repository layout before extending Vite's fs.allow.
  // In a standalone checkout the candidate can be the filesystem root.
  const candidateOuterRoot = fileURLToPath(new URL("../../../../../", import.meta.url));
  const isNestedInConsumingMonorepo = existsSync(
    join(candidateOuterRoot, "submodules/lorcana/pnpm-workspace.yaml"),
  );
  const extraFsAllow = isNestedInConsumingMonorepo ? [candidateOuterRoot] : undefined;

  return {
    server: {
      port: 5173, // your preferred starting port
      strictPort: false, // fall through to next available
      ...(extraFsAllow && {
        fs: { allow: extraFsAllow },
      }),
      watch: {
        // Paraglide regenerates this directory during dev. Watching it causes
        // Vite to invalidate the graph from its own generated output.
        ignored: paraglideWatchIgnore,
      },
    },
    resolve: {
      conditions: mode === "test" ? ["browser"] : undefined,
      alias: {
        "node:events": fileURLToPath(new URL("./src/lib/shims/node-events.ts", import.meta.url)),
        "node:module": fileURLToPath(new URL("./src/lib/shims/node-module.ts", import.meta.url)),
        // daisyui has `"browser": "./daisyui.css"` which Vite's resolver picks up via
        // browser conditions, causing @tailwindcss/vite to fail loading it as a JS plugin.
        // Force resolution to the JS entry point.
        daisyui: fileURLToPath(import.meta.resolve("daisyui/index.js")),
      },
    },
    plugins: lazyPlugins(fixturePlugins),
    optimizeDeps: {
      include: [
        "@tcg/lorcana-cards/cards/001",
        "@tcg/lorcana-cards/cards/002",
        "@tcg/lorcana-cards/cards/003",
        "@tcg/lorcana-cards/cards/004",
        "@tcg/lorcana-cards/cards/005",
        "@tcg/lorcana-cards/cards/006",
        "@tcg/lorcana-cards/cards/007",
        "@tcg/lorcana-cards/cards/008",
        "@tcg/lorcana-cards/cards/009",
        "@tcg/lorcana-cards/cards/010",
        "@tcg/lorcana-cards/cards/011",
        "@tcg/lorcana-cards/cards/012",
        "@tcg/lorcana-cards/cards/013",
        "@tcg/lorcana-cards/deck-list-resolver",
      ],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("lorcana-engine")) return "lorcana-engine";
            if (id.includes("lorcana-cards")) return "lorcana-cards";
          },
        },
      },
    },
  };
});
