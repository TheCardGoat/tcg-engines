import { resolve } from "node:path";
import { defineConfig } from "vite-plus";

const isWorkspaceRoot = resolve(process.cwd()) === import.meta.dirname;

export default defineConfig({
  fmt: {
    ignorePatterns: [
      "**/dist/**",
      "**/build/**",
      "**/.turbo/**",
      "generated/tcg-knowledge-cards.json",
    ],
  },
  test: {
    exclude: ["**/node_modules/**", "**/dist/**", "**/e2e/**"],
  },
  run: {
    ...(isWorkspaceRoot ? { cache: { tasks: true, scripts: false } } : {}),
    tasks: {
      "ci:check": {
        command: "bun fmt --no-script --check && bun lint --no-script && pnpm exec turbo run test",
        cache: false,
      },
      "ci:full": {
        command: "vp run ci:check && pnpm exec turbo run build",
        cache: false,
      },
      pack: {
        command: "pnpm exec turbo run build --filter='./packages/*' --filter='./tools/*'",
        untrackedEnv: ["TURBO_TOKEN", "TURBO_TEAM", "TURBO_REMOTE_CACHE_SIGNATURE_KEY"],
        input: [{ auto: true }, "!**/*.tsbuildinfo", "!**/dist/**", "!**/build/**", "!**/.vite/**"],
      },
    },
  },
});
