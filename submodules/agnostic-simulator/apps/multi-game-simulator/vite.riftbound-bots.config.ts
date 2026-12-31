import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import { resolve } from "node:path";
import { loader as cardArt } from "./src/routes/riftbound-card-art.js";

const appRoot = import.meta.dirname;
const repoRoot = resolve(appRoot, "../../../..");

/** Separate automated entry: the human fixture build keeps its engine-import guard. */
export default defineConfig({
  root: resolve(appRoot, "riftbound-bot-preview"),
  publicDir: resolve(appRoot, "public"),
  build: { outDir: resolve(repoRoot, ".cache/riftbound-bots-build"), emptyOutDir: true },
  resolve: {
    dedupe: ["react", "react-dom", "three", "@mantine/core", "@mantine/hooks"],
    alias: [
      {
        find: /^@tcg\/riftbound-cards\/display-text$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/cards/src/display-text.ts"),
      },
      {
        find: /^@tcg\/riftbound-cards\/rules-text$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/cards/src/rules-text.ts"),
      },
      {
        find: /^@tcg\/riftbound-decks$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/decks/src/index.ts"),
      },
      {
        find: /^@tcg\/riftbound-engine$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/engine/src/index.ts"),
      },
      {
        find: /^@tcg\/riftbound-cards\/gameplay$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/cards/src/gameplay/index.ts"),
      },
      {
        find: /^@tcg\/riftbound-cards$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/cards/src/index.ts"),
      },
      {
        find: /^@tcg\/riftbound-types$/,
        replacement: resolve(appRoot, "../../../riftbound/packages/types/src/index.ts"),
      },
    ],
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "riftbound-bot-card-art",
      configureServer(server) {
        server.middlewares.use(cardArtMiddleware);
      },
      configurePreviewServer(server) {
        server.middlewares.use(cardArtMiddleware);
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5195, strictPort: true, fs: { allow: [repoRoot] } },
});

const cardArtMiddleware: import("vite").Connect.NextHandleFunction = async (req, res, next) => {
  if (!req.url?.startsWith("/riftbound/simulator/card-art?")) return next();
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  try {
    const response = await cardArt({ request: new Request("http://127.0.0.1" + req.url) });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(req.method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    next(error);
  }
};
