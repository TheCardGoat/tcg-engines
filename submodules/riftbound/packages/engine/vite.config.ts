import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    // Card edits must be exercised directly; a stale dist bundle must not mask failures.
    alias: {
      "@tcg/riftbound-types": fileURLToPath(new URL("../types/src/index.ts", import.meta.url)),
      "@tcg/riftbound-cards/gameplay": fileURLToPath(
        new URL("../cards/src/gameplay/index.ts", import.meta.url),
      ),
    },
  },
  pack: { dts: { tsgo: true }, exports: true },
});
