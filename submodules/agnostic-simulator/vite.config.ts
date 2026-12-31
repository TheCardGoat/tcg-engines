import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {},
  run: {
    cache: true,
    tasks: {
      "ci:check": {
        command: "pnpm run check && vp run -r test",
        cache: false,
      },
      "ci:full": {
        // The app builds Lorcana fixtures first. A recursive build also launches
        // the fixture package in parallel and races on the same SvelteKit output.
        command: "vp run ci:check && pnpm run build",
        cache: false,
      },
    },
  },
});
