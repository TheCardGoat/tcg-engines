import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    dts: true,
    exports: true,
  },
  resolve: {
    alias: {
      "@tcg/op-types": fileURLToPath(new URL("../../packages/types/src/index.ts", import.meta.url)),
    },
  },
});
