import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, get as httpGet } from "node:http";
import { onTestFinished, test } from "vite-plus/test";
import { lorcanaFixtureRouter } from "./lorcana-fixtures.mjs";

test("former simulator hosts preserve the environment, bookmark and probe response", async () => {
  const app = lorcanaFixtureRouter();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  onTestFinished(() => server[Symbol.asyncDispose]());
  const origin = "http://127.0.0.1:" + server.address().port;
  function get(path, host) {
    return new Promise((resolve, reject) => {
      httpGet(origin + path, { headers: { Host: host } }, async (response) => {
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        resolve(
          new Response(chunks.length ? Buffer.concat(chunks) : null, {
            status: response.statusCode,
            headers: response.headers,
          }),
        );
      }).on("error", reject);
    });
  }
  const path = "/replay/saved?step=3";
  for (const [host, status, target] of [
    ["new.lorcanito.com", 308, "https://lorcanito.com" + path],
    ["lorcanito.com", 302, "https://tcg.online/lorcana/simulator" + path],
    ["lorcana-staging.tcg.online", 302, "https://staging.cardgoat.org/lorcana/simulator" + path],
  ]) {
    const response = await get(path, host);
    assert.equal(response.status, status);
    assert.equal(response.headers.get("location"), target);
  }
  assert.equal(
    (await (await get("/health", "lorcanito.com")).json()).service,
    "multi-game-simulator",
  );
  const sellerKey = "UPSTREAM_ADS_TXT_URL";
  const saved = process.env[sellerKey];
  onTestFinished(() => {
    if (saved === undefined) delete process.env[sellerKey];
    else process.env[sellerKey] = saved;
  });
  delete process.env[sellerKey];
  const empty = await get("/ads.txt", "lorcanito.com");
  assert.equal(empty.status, 204);
  assert.equal(empty.headers.get("cache-control"), "public, max-age=86400");
  const upstream = createServer((req, res) => {
    res.statusCode = req.url === "/seller" ? 200 : 404;
    res.end("example.com, 123, DIRECT");
  }).listen(0, "127.0.0.1");
  await once(upstream, "listening");
  onTestFinished(() => upstream[Symbol.asyncDispose]());
  process.env[sellerKey] = "http://127.0.0.1:" + upstream.address().port + "/seller";
  const file = await get("/lorcana/simulator/ads.txt", "localhost");
  assert.equal(file.status, 200);
  assert.equal(await file.text(), "example.com, 123, DIRECT");
  assert.match(file.headers.get("content-type"), /^text\/plain/);
  process.env[sellerKey] += "/missing";
  assert.equal((await get("/ads.txt", "lorcanito.com")).status, 502);
});
