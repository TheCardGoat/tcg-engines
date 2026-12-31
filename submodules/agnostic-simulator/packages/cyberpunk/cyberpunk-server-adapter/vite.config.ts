import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "@tcg/cyberpunk-engine/priority": fileURLToPath(
        new URL("../../../../cyberpunk/packages/engine/src/state/turn-info.ts", import.meta.url),
      ),
      "@tcg/cyberpunk-engine/runtime-metadata": fileURLToPath(
        new URL("../../../../cyberpunk/packages/engine/src/runtime-metadata.ts", import.meta.url),
      ),
      "@tcg/cyberpunk-engine/practice-catalog": fileURLToPath(
        new URL(
          "../../../../cyberpunk/packages/engine/src/automation/strategy-metadata.ts",
          import.meta.url,
        ),
      ),
      "@tcg/cyberpunk-cards": fileURLToPath(
        new URL("../../../../cyberpunk/packages/cards/src/index.ts", import.meta.url),
      ),
      "@tcg/cyberpunk-engine": fileURLToPath(
        new URL("../../../../cyberpunk/packages/engine/src/index.ts", import.meta.url),
      ),
      "@tcg/cyberpunk-types": fileURLToPath(
        new URL("../../../../cyberpunk/packages/types/src/index.ts", import.meta.url),
      ),
    },
  },
});
