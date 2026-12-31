import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
  resolve: {
    alias: {
      "@tcg/riftbound-engine/deck-validation": fileURLToPath(
        new URL("../../../../riftbound/packages/engine/src/deck-validation.ts", import.meta.url),
      ),
      "@tcg/riftbound-engine/correction-types": fileURLToPath(
        new URL("../../../../riftbound/packages/engine/src/correction-types.ts", import.meta.url),
      ),
      "@tcg/riftbound-engine": fileURLToPath(
        new URL("../../../../riftbound/packages/engine/src/index.ts", import.meta.url),
      ),
      "@tcg/riftbound-cards/gameplay": fileURLToPath(
        new URL("../../../../riftbound/packages/cards/src/gameplay/index.ts", import.meta.url),
      ),
      "@tcg/riftbound-cards": fileURLToPath(
        new URL("../../../../riftbound/packages/cards/src/index.ts", import.meta.url),
      ),
      "@tcg/riftbound-types": fileURLToPath(
        new URL("../../../../riftbound/packages/types/src/index.ts", import.meta.url),
      ),
      "@tcg/riftbound-decks": fileURLToPath(
        new URL("../../../../riftbound/packages/decks/src/index.ts", import.meta.url),
      ),
      "@tcg/shared/game-adapter": fileURLToPath(
        new URL("../../shared/src/game-adapter/index.ts", import.meta.url),
      ),
    },
  },
});
