import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    alias: {
      "@tcg/riftbound-types": fileURLToPath(new URL("../types/src/index.ts", import.meta.url)),
      "@tcg/riftbound-cards/gameplay": fileURLToPath(
        new URL("./src/gameplay/index.ts", import.meta.url),
      ),
    },
  },
  pack: {
    entry: ["src/index.ts", "src/gameplay/index.ts", "src/display-text.ts", "src/rules-text.ts"],
    // Test helpers import engine source. Keep declaration emit inside the cards package.
    tsconfig: "./tsconfig.build.json",
    dts: { tsgo: true },
    // Preserve the gameplay source type export for clean workspace type checks.
    exports: false,
  },
});
