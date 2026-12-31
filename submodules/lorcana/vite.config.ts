import { defineConfig } from "vite-plus";

const turboConcurrency = process.env.VP_RUN_CONCURRENCY_LIMIT;
const turboConcurrencyFlag = turboConcurrency ? ` --concurrency=${turboConcurrency}` : "";

export default defineConfig({
  fmt: {
    // The catalog importer compares the source snapshots and image index byte for byte.
    ignorePatterns: [
      "packages/lorcana/lorcana-cards/data/inputs/lorcast-input.json",
      "packages/lorcana/lorcana-cards/data/inputs/ravensburger-input*.json",
      "packages/lorcana/lorcana-cards/src/utils/project-images.generated.json",
    ],
  },
  run: {
    cache: {
      tasks: true,
      scripts: false,
    },
    tasks: {
      "ci:check": {
        command: `pnpm exec turbo run lint check-types test${turboConcurrencyFlag}`,
        cache: false,
      },
      "ci:full": {
        command: `vp run ci:check && pnpm exec turbo run build${turboConcurrencyFlag}`,
        cache: false,
      },
    },
  },
  test: {
    exclude: ["**/node_modules/**", "**/dist/**", "**/e2e/**"],
  },
});
