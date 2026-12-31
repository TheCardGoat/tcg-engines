import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import { relative, resolve } from "node:path";
import { loader as cardArt } from "./src/routes/riftbound-card-art";

const appRoot = import.meta.dirname;
const repoRoot = resolve(appRoot, "../../../..");
export default defineConfig({
  root: resolve(appRoot, "riftbound-fixture-preview"),
  publicDir: resolve(appRoot, "public"),
  build: { outDir: resolve(repoRoot, ".cache/riftbound-fixtures-build"), emptyOutDir: true },
  resolve: { dedupe: ["react", "react-dom", "three", "@mantine/core", "@mantine/hooks"] },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "riftbound-fixture-art-and-runtime-boundary",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url?.startsWith("/riftbound/simulator/card-art?")) {
            next();
            return;
          }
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
        });
      },
      generateBundle() {
        const ids = [...this.getModuleIds()];
        const forbidden = ids.filter((id) =>
          /riftbound\/packages\/(engine|cards\/(src|dist)\/gameplay)\/|riftbound\/(practice\.ts|practice-projection\.ts|bot-decision\.worker\.ts)/.test(
            id,
          ),
        );
        if (forbidden.length)
          this.error("Human fixture imported automated rules: " + forbidden.join(", "));
        this.emitFile({
          type: "asset",
          fileName: "human-runtime-boundary.json",
          source: JSON.stringify(
            {
              entry: "RiftboundManualFixturesPage",
              moduleCount: ids.length,
              forbidden,
              riftboundModules: ids
                .filter(
                  (id) => id.includes("/games/riftbound/") || id.includes("/riftbound-tabletop/"),
                )
                .map((id) => relative(repoRoot, id)),
            },
            null,
            2,
          ),
        });
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5193, strictPort: true, fs: { allow: [repoRoot] } },
});
