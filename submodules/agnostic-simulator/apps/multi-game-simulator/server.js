import compression from "compression";
import express from "express";
import { resolve } from "node:path";
import { lorcanaFixtureRouter } from "./server/lorcana-fixtures.mjs";
import morgan from "morgan";
import { simulatorRuntimeEnvironment } from "./server/staging-runtime.mjs";

Object.assign(process.env, simulatorRuntimeEnvironment(process.env));

const BUILD_PATH = "./build/server/index.js";
const DEVELOPMENT = process.env.NODE_ENV === "development";
const simulatorBasenames = [
  "/cyberpunk/simulator",
  "/gundam/simulator",
  "/hubworld-aidalon/simulator",
  "/naruto/simulator",
  "/one-piece/simulator",
  "/riftbound/simulator",
];

export const app = express();

if (process.env.COMBINED_FRONTEND === "true") {
  app.use((_req, res, next) => {
    res.setHeader("X-TCG-Frontend", "combined");
    if (process.env.RAILWAY_ENVIRONMENT_NAME === "staging")
      res.setHeader("X-Staging-Frontend", "combined");
    next();
  });
}

app.use(compression());
app.disable("x-powered-by");
app.use(lorcanaFixtureRouter({ buildOnDemand: DEVELOPMENT }));

if (DEVELOPMENT) {
  console.log("Starting development server");
  const viteDevServer = await import("vite").then((vite) =>
    vite.createServer({
      server: { middlewareMode: true },
    }),
  );
  app.use(viteDevServer.middlewares);
  app.use(async (req, res, next) => {
    try {
      const source = await viteDevServer.ssrLoadModule("./server/app.ts");
      return await source.app(req, res, next);
    } catch (error) {
      if (typeof error === "object" && error instanceof Error) {
        viteDevServer.ssrFixStacktrace(error);
      }
      next(error);
    }
  });
} else {
  const client = resolve(import.meta.dirname, "build/client");
  const assets = express.static(resolve(client, "assets"), { immutable: true, maxAge: "1y" });
  app.use("/assets", assets);
  app.use(morgan("tiny"));
  for (const basename of simulatorBasenames) {
    app.use(`${basename}/assets`, assets);
    app.use(basename, express.static(client, { maxAge: "1h", redirect: false }));
  }
  app.use(await import(BUILD_PATH).then((mod) => mod.app));
}

export function startServer() {
  const port = Number.parseInt(process.env.PORT || "8080", 10);
  return app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
  });
}

if (import.meta.main) startServer();
