import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GrandArchiveRawSnapshot } from "@tcg/grand-archive-types";
import { defaultSnapshotDirectory, scrapeGrandArchiveIndex, writeRawSnapshot } from "./index.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

describe("Grand Archive scraper snapshots", () => {
  it("keeps a default fetch outside both reviewed directories", () => {
    expect(path.basename(defaultSnapshotDirectory)).toBe("incoming");
    expect(path.basename(path.dirname(defaultSnapshotDirectory))).toBe("catalog");
  });

  it("writes the maintained gzip snapshot format without manual conversion", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "grand-archive-snapshot-"));
    temporaryDirectories.push(directory);
    const snapshot: GrandArchiveRawSnapshot = {
      schemaVersion: 1,
      source: "gatcg-index-api",
      sourceUrl: "https://api.gatcg.com/cards/search",
      openApiUrl: "https://api.gatcg.com/openapi.json",
      fetchedAt: "2026-08-26T10:00:00.000Z",
      sha256: "fixture",
      payload: { cards: [] },
    };
    const target = await writeRawSnapshot(snapshot, directory);
    expect(path.basename(target)).toBe("gatcg-index-2026-08-26T10-00-00.000Z.json.gz");
    expect(JSON.parse(gunzipSync(await readFile(target)).toString("utf8"))).toEqual(snapshot);
  });
});

function page(number: number, total: number, ids: string[]) {
  return Response.json({
    page: number,
    page_size: 50,
    total_cards: total,
    total_pages: Math.ceil(total / 50),
    has_more: number * 50 < total,
    data: ids.map((uuid) => ({ uuid })),
  });
}
const first = () =>
  page(
    1,
    51,
    Array.from({ length: 50 }, (_, i) => String(i)),
  );

describe("complete Index ingestion", () => {
  it("reads every unique card across pages", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(first())
      .mockResolvedValueOnce(page(2, 51, ["50"]));
    const { payload } = await scrapeGrandArchiveIndex(fetchImpl);
    expect(payload).toEqual({ cards: Array.from({ length: 51 }, (_, i) => ({ uuid: String(i) })) });
  });
  it.each([
    ["repeated page", first, /unexpected shape/],
    ["truncated page", () => page(2, 51, []), /unexpected shape/],
    ["changed source", () => page(2, 52, ["50", "51"]), /changed during pagination/],
    ["duplicate card", () => page(2, 51, ["49"]), /repeated Index/],
  ] as const)("rejects %s", async (_, last, error) => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(first())
      .mockResolvedValueOnce(last());
    await expect(scrapeGrandArchiveIndex(fetchImpl)).rejects.toThrow(error);
  });
});
