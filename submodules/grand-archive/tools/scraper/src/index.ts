import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import type { GrandArchiveRawSnapshot } from "@tcg/grand-archive-types";

export const GATCG_INDEX_API_URL = "https://api.gatcg.com/cards/search";
export const GATCG_OPENAPI_URL = "https://api.gatcg.com/openapi.json";
const PAGE_SIZE = 50;

export class GrandArchiveScrapeError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "GrandArchiveScrapeError";
  }
}
interface SearchPage {
  readonly data: readonly unknown[];
  readonly total_pages: number;
  readonly total_cards: number;
}

function isSearchPage(value: unknown, page: number): value is SearchPage {
  return (
    typeof value === "object" &&
    value !== null &&
    "data" in value &&
    Array.isArray(value.data) &&
    "page" in value &&
    value.page === page &&
    "page_size" in value &&
    value.page_size === PAGE_SIZE &&
    "total_cards" in value &&
    typeof value.total_cards === "number" &&
    Number.isSafeInteger(value.total_cards) &&
    value.total_cards > 0 &&
    "total_pages" in value &&
    value.total_pages === Math.ceil(value.total_cards / PAGE_SIZE) &&
    "has_more" in value &&
    value.has_more === page < value.total_pages &&
    value.data.length === Math.min(PAGE_SIZE, value.total_cards - (page - 1) * PAGE_SIZE)
  );
}

async function fetchPage(fetchImpl: typeof fetch, page: number): Promise<SearchPage> {
  const response = await fetchImpl(`${GATCG_INDEX_API_URL}?page=${page}&page_size=${PAGE_SIZE}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw new GrandArchiveScrapeError(
      `Grand Archive Index page ${page} failed with HTTP ${response.status}.`,
    );
  const value: unknown = await response.json();
  if (!isSearchPage(value, page))
    throw new GrandArchiveScrapeError(`Grand Archive Index page ${page} had an unexpected shape.`);
  return value;
}
export async function scrapeGrandArchiveIndex(
  fetchImpl: typeof fetch = fetch,
): Promise<GrandArchiveRawSnapshot> {
  const first = await fetchPage(fetchImpl, 1);
  const cards: unknown[] = [...first.data];
  for (let page = 2; page <= first.total_pages; page += 1) {
    const current = await fetchPage(fetchImpl, page);
    if (current.total_cards !== first.total_cards)
      throw new GrandArchiveScrapeError(
        "The Index changed during pagination. Retry the full snapshot.",
      );
    cards.push(...current.data);
  }
  const ids = new Set<string>();
  for (const card of cards) {
    if (
      !card ||
      typeof card !== "object" ||
      !("uuid" in card) ||
      typeof card.uuid !== "string" ||
      !card.uuid.trim() ||
      ids.has(card.uuid)
    )
      throw new GrandArchiveScrapeError("Missing or repeated Index card UUID.");
    ids.add(card.uuid);
  }
  const payload = { cards };
  const fetchedAt = new Date().toISOString();
  return {
    schemaVersion: 1,
    source: "gatcg-index-api",
    sourceUrl: GATCG_INDEX_API_URL,
    openApiUrl: GATCG_OPENAPI_URL,
    fetchedAt,
    sha256: createHash("sha256").update(JSON.stringify(payload)).digest("hex"),
    payload,
  };
}
// A plain scrape must never become the next art-bound release implicitly.
export const defaultSnapshotDirectory = fileURLToPath(
  new URL("../../catalog/incoming/", import.meta.url),
);
export async function writeRawSnapshot(
  snapshot: GrandArchiveRawSnapshot,
  outputRoot = defaultSnapshotDirectory,
): Promise<string> {
  const target = path.join(
    outputRoot,
    `gatcg-index-${snapshot.fetchedAt.replaceAll(":", "-")}.json.gz`,
  );
  const temporary = `${target}.tmp`;
  await mkdir(outputRoot, { recursive: true });
  await writeFile(temporary, gzipSync(`${JSON.stringify(snapshot, null, 2)}\n`));
  await rename(temporary, target);
  return target;
}
