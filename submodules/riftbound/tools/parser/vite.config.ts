import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    dts: { tsgo: true },
    // Keep this private tool's manifest unchanged when bundling the formatter.
    exports: { inlinedDependencies: false },
  },
});
