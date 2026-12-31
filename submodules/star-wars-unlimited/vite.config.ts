import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

const isWorkspaceRoot = resolve(process.cwd()) === import.meta.dirname;

export default defineConfig({
  fmt: { ignorePatterns: ["generated/tcg-knowledge-cards.json"] },
  run: {
    ...(isWorkspaceRoot ? { cache: { tasks: true, scripts: false } } : {}),
    tasks: {
      "ci:check": {
        command:
          'bun fmt --no-script "**/*.{ts,tsx,css}" --check && bun lint --no-script && pnpm exec turbo run check-types test',
        cache: false,
      },
      "ci:full": {
        command: "vp run ci:check && pnpm exec turbo run build",
        cache: false,
      },
    },
  },
});
