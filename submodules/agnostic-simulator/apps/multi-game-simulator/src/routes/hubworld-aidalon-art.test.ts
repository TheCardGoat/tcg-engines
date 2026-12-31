import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { loader } from "./hubworld-aidalon-art";

const load = (id: string) =>
  loader({
    params: { assetId: id },
    request: new Request("https://tcg.online/hubworld-aidalon/simulator/art/" + id),
  });

beforeEach(() => vi.stubEnv("HUBWORLD_ART_DIR", ""));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function localArtDirectory() {
  const dir = await mkdtemp(join(tmpdir(), "hubworld-art-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  vi.stubEnv("HUBWORLD_ART_DIR", dir);
  return dir;
}

it("returns the exact local card bytes without a network request", async () => {
  const dir = await localArtDirectory();
  const cardDir = join(dir, "cards", "prime-collective");
  await mkdir(cardDir, { recursive: true });
  const bytes = Uint8Array.of(0x52, 0x49, 0x46, 0x46, 0, 0xff);
  await writeFile(join(cardDir, "PRC-001.webp"), bytes);
  const fetchArt = vi.fn();
  vi.stubGlobal("fetch", fetchArt);
  const response = await load("PRC-001");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  expect(fetchArt).not.toHaveBeenCalled();
});

it("requests missing local scenery from the CDN", async () => {
  await localArtDirectory();
  const fetchArt = vi
    .fn()
    .mockResolvedValue(new Response("city", { headers: { "content-type": "image/webp" } }));
  vi.stubGlobal("fetch", fetchArt);
  const response = await load("banner");
  expect(await response.text()).toBe("city");
  expect(fetchArt.mock.calls.map(([url]) => url)).toEqual([
    "https://cdn.tcg.online/public/hubworld-aidalon/simulator/v1/banner.webp",
  ]);
});

it("surfaces an invalid local directory without a network request", async () => {
  const dir = await localArtDirectory();
  await writeFile(join(dir, "cards"), "This path must be a directory.");
  const fetchArt = vi.fn();
  vi.stubGlobal("fetch", fetchArt);
  await expect(load("PRC-001")).rejects.toMatchObject({ code: "ENOTDIR" });
  expect(fetchArt).not.toHaveBeenCalled();
});

it("only requests art for a known printing or scene", async () => {
  const fetchArt = vi.fn();
  vi.stubGlobal("fetch", fetchArt);
  expect((await load("constructor")).status).toBe(404);
  expect(fetchArt).not.toHaveBeenCalled();
});

it("serves catalog art as same-origin WebP", async () => {
  const fetchArt = vi
    .fn()
    .mockResolvedValue(new Response("face", { headers: { "content-type": "image/webp" } }));
  vi.stubGlobal("fetch", fetchArt);
  const response = await load("PRC-001");
  expect(await response.text()).toBe("face");
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(response.headers.get("cache-control")).toContain("public");
  expect(fetchArt.mock.calls[0][0]).toBe(
    "https://cdn.tcg.online/public/hubworld-aidalon/cards/prime-collective/PRC-001.webp",
  );
});

it("does not proxy a card source on CDN failure or for a printing without a supplied face", async () => {
  const fetchArt = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetchArt);
  expect((await load("PRC-002")).status).toBe(404);
  expect((await load("PRC-001")).status).toBe(502);
  expect(fetchArt.mock.calls.map(([url]) => url)).toEqual([
    "https://cdn.tcg.online/public/hubworld-aidalon/cards/prime-collective/PRC-001.webp",
  ]);
});

it("uses the publisher scenery during CDN outages and reports a total outage", async () => {
  const fetchArt = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response("city", { headers: { "content-type": "image/webp" } }))
    .mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetchArt);
  expect(await (await load("cover")).text()).toBe("city");
  expect(fetchArt.mock.calls[1][0]).toBe(
    "https://earthbornegames.com/wp-content/uploads/cover-aidalon.webp",
  );
  expect((await load("PRC-001")).status).toBe(502);
});

it.each([
  "skyrail-key",
  "skyrail-sign",
  "skyrail-carriage",
  "skyrail-station",
  "skyrail-punch",
  "skyrail-railcar",
  "skyrail-districts",
  "skyrail-ticket-identity",
  "skyrail-ticket-priority",
  "skyrail-symbols",
])("resolves %s from the versioned simulator art directory", async (id) => {
  const fetchArt = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetchArt);
  expect((await load(id)).status).toBe(502);
  expect(fetchArt.mock.calls.map(([url]) => url)).toEqual([
    "https://cdn.tcg.online/public/hubworld-aidalon/simulator/skyrail/v1/" + id + ".webp",
  ]);
});
