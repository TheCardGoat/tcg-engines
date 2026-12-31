import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OfficialSiteScraper } from "../src/scrapers/official-site.ts";
import type { RawGundamCard, RawSet } from "../src/types/scraper.ts";
import { RateLimiter } from "../src/utils/rate-limiter.ts";
import { mergeSetList, prepareSet, type SnapshotManifest } from "../src/snapshot.ts";
import { REPO_ROOT } from "./_helpers.ts";

const DATA_DIR = join(REPO_ROOT, "tools/gundam-card-parser/data/scraped");
const DEFAULT_RPS = 4;

function usage(): never {
  console.error(
    [
      "Usage: node --experimental-strip-types tools/gundam-card-parser/scripts/scrape-official-to-json.ts [set...]",
      "",
      "Examples:",
      "  ... scrape-official-to-json.ts",
      "  ... scrape-official-to-json.ts gd03 st07",
      "  ... scrape-official-to-json.ts 616103",
    ].join("\n"),
  );
  process.exit(1);
}

function filenameForSet(set: RawSet): string {
  return `${set.id.toLowerCase()}.json`;
}

const requested = process.argv
  .slice(2)
  .filter((arg) => arg !== "--")
  .map((arg) => arg.toLowerCase());
if (requested.includes("-h") || requested.includes("--help")) usage();

const scraper = new OfficialSiteScraper(
  new RateLimiter(Number(process.env["GUNDAM_SCRAPER_RPS"] ?? DEFAULT_RPS)),
);
const sets = await scraper.scrapeSetList();
const selected =
  requested.length === 0
    ? sets
    : sets.filter(
        (set) =>
          requested.includes(set.id.toLowerCase()) || requested.includes(set.packageId ?? ""),
      );

const missing = requested.filter(
  (arg) => !sets.some((set) => set.id.toLowerCase() === arg || set.packageId === arg),
);
if (missing.length > 0) {
  console.error(`Unknown set(s): ${missing.join(", ")}`);
  console.error(
    `Known sets: ${sets.map((s) => `${s.id}${s.packageId ? `(${s.packageId})` : ""}`).join(", ")}`,
  );
  process.exit(1);
}

mkdirSync(DATA_DIR, { recursive: true });

const manifestPath = join(DATA_DIR, "manifest.json");
const previous: SnapshotManifest | undefined = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : undefined;
const observed: SnapshotManifest["sets"] = [];
const changes = new Map<string, string>();

// Complete all requests and validate the full batch before touching tracked data.
for (const set of selected) {
  console.log("Scraping " + set.id + " (" + set.name + ")...");
  const path = join(DATA_DIR, filenameForSet(set));
  const before = existsSync(path) ? readFileSync(path, "utf8") : undefined;
  const prior: RawGundamCard[] = before ? JSON.parse(before) : [];
  const cards = prepareSet(set.id, await scraper.scrapeCards(set.id), prior);
  const body = JSON.stringify(cards, null, 2) + "\n";
  if (body !== before) changes.set(path, body);
  observed.push({
    id: set.id,
    name: set.name,
    ...(set.packageId && { packageId: set.packageId }),
    count: cards.length,
  });
}

const partial = requested.length > 0;
const merged = mergeSetList(previous?.sets ?? [], observed, partial);
for (const [path, body] of changes) writeFileSync(path, body);
if (!previous || changes.size || JSON.stringify(merged) !== JSON.stringify(previous.sets)) {
  const manifest: SnapshotManifest = {
    source: scraper.source,
    // A partial request cannot attest to the freshness of the other sets.
    scrapedAt: partial && previous ? previous.scrapedAt : new Date().toISOString(),
    sets: merged,
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
}
console.log("Checked " + selected.length + " sets. Updated " + changes.size + " files.");
