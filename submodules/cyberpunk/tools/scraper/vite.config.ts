import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    dts: {
      tsgo: true,
    },
    exports: true,
  },
  run: {
    tasks: {
      build: {
        command: "vp pack",
        input: [{ auto: true }, "!dist/**", "!*.tsbuildinfo"],
      },
      check: {
        command: "bun fmt --no-script --check && bun lint --no-script",
        input: [{ auto: true }, "!dist/**", "!*.tsbuildinfo"],
      },
      test: {
        command: "vp test",
        input: [{ auto: true }, "!dist/**", "!coverage/**", "!*.tsbuildinfo"],
      },
    },
  },
});
