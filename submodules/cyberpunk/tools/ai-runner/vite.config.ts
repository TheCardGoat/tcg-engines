import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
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
