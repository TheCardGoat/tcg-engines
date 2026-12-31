import express from "express";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve } from "node:path";

// The combined frontend starts in the web package.
const fixtureRoot = resolve(import.meta.dirname, "../../../packages/lorcana/fixture-tools");
const base = "/lorcana/simulator";

export function lorcanaFixtureRouter({ buildOnDemand = false } = {}) {
  const fixtureBuild = resolve(fixtureRoot, buildOnDemand ? "build-dev" : "build");
  let pendingBuild;
  const router = express();
  router.disable("x-powered-by");
  // These domains formerly terminated on the dedicated Railway service.
  router.use((req, res, next) => {
    const host = req.hostname.toLowerCase().replace(/\.$/, "");
    const original = req.originalUrl;
    if (host === "new.lorcanito.com") return res.redirect(308, "https://lorcanito.com" + original);
    const origin =
      host === "lorcanito.com"
        ? "https://tcg.online"
        : host === "lorcana-staging.tcg.online"
          ? "https://staging.cardgoat.org"
          : null;
    if (!origin) return next();
    if (req.path === "/ads.txt" || req.path === "/health") {
      req.url = base + original;
      return next();
    }
    const query = original.includes("?") ? original.slice(original.indexOf("?")) : "";
    if (req.path === "/" || req.path === base || req.path === base + "/") {
      return res.redirect(302, origin + "/lorcana/matchmaking" + query);
    }
    if (
      [
        "/.well-known/assetlinks.json",
        "/.well-known/traffic-advice",
        "/apple-touch-icon-precomposed.png",
        "/apple-touch-icon.png",
        "/app-ads.txt",
        "/favicon.ico",
        "/robots.txt",
        "/sitemaps.txt",
      ].includes(req.path)
    ) {
      return res.set("Cache-Control", "public, max-age=86400").status(204).end();
    }
    return res.redirect(302, origin + (req.path.startsWith(base + "/") ? "" : base) + original);
  });
  router.use(
    base + "/_fixture-tools",
    express.static(resolve(fixtureBuild, "_fixture-tools"), {
      index: false,
      redirect: false,
    }),
  );
  router.get(base + "/health", (_req, res) => {
    res.json({
      status: "healthy",
      service: "multi-game-simulator",
      timestamp: new Date().toISOString(),
    });
  });
  router.get(base + "/ads.txt", async (_req, res) => {
    const upstream = process.env.UPSTREAM_ADS_TXT_URL;
    if (!upstream) return res.set("Cache-Control", "public, max-age=86400").status(204).end();
    try {
      const response = await fetch(upstream);
      if (!response.ok) return res.sendStatus(502);
      res
        .set("Cache-Control", "public, max-age=900")
        .type("text/plain")
        .send(await response.text());
    } catch {
      res.sendStatus(502);
    }
  });
  router.get(
    /^\/lorcana\/simulator\/(?:sandbox\/simulator\/?|tests\/.+)$/,
    async (req, res, next) => {
      const path = req.path.replace(/\/$/, "");
      // These pages use the shared directory and tabletop.
      if (
        path === base + "/tests/regressions" ||
        (/\/tests\/(opening-hand|late-game)$/.test(path) && req.query.view !== "authoritative") ||
        path.endsWith(".data")
      )
        return next();
      const index = resolve(fixtureBuild, "index.html");
      if (buildOnDemand && !existsSync(index)) {
        pendingBuild ??= promisify(execFile)("pnpm", ["run", "build:dev"], {
          env: {
            ...process.env,
            PUBLIC_API_URL: process.env.PUBLIC_API_URL || process.env.VITE_API_URL,
          },
          cwd: fixtureRoot,
          maxBuffer: 8 * 1024 * 1024,
        }).finally(() => {
          pendingBuild = undefined;
        });
        await pendingBuild;
      }
      res.set("Cache-Control", "no-cache").sendFile(index);
    },
  );
  return router;
}
