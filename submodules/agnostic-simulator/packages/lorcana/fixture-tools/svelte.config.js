import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

export default {
  preprocess: vitePreprocess(),
  kit: {
    paths: { base: "/lorcana/simulator", relative: false },
    alias: { "@": "./src/lib" },
    appDir: "_fixture-tools",
    typescript: {
      config(config) {
        config.include.push(
          "../e2e/**/*.ts",
          "../playwright.config.ts",
          "../vitest/**/*.ts",
          "../vitest/**/*.svelte",
        );
      },
    },
    adapter: {
      name: "shared-simulator-fixture-assets",
      async adapt(builder) {
        const output = process.env.LORCANA_FIXTURE_DEV === "1" ? "build-dev" : "build";
        builder.rimraf(output);
        builder.generateEnvModule();
        builder.writeClient(output);
        builder.writePrerendered(output);
        await builder.generateFallback(output + "/index.html");
      },
    },
  },
};
