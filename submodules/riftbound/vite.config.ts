import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      "ci:check": {
        command:
          'bun fmt --no-script "**/*.{ts,json}" --check && vp run check-types && vp run test',
        cache: false,
      },
      "ci:full": {
        command: "vp run ci:check && vp run -r build",
        cache: false,
      },
    },
  },
});
