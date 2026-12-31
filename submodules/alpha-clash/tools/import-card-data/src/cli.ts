/**
 * Official printed-catalog ingestion CLI.
 *
 * `generate` fetches every Alpha Clash set from TCGCSV (TCGplayer categoryId
 * 78) and emits the printed catalog — names, printed text, costs, stats, and
 * printings with provenance — into
 * `packages/cards/src/generated/alpha-clash-card-data.json`. Products that do
 * not yet fit the typed printed model are emitted as unauthored records
 * carrying their printed data verbatim — never dropped.
 *
 * The tool owns printed metadata only. Behavior (abilities, effects,
 * keywords) is never generated: every card is hand-authored as an executable
 * specification in `packages/cards/src/cards`.
 *
 * `generate --check` re-emits in memory (with the fetch timestamp normalized)
 * and fails when the checked-in file would change — the drift gate.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AcOfficialSourceMeta, AcPrintedCard, AcUnauthoredCard } from "@tcg/alpha-clash-types";
import {
  isArtVariantName,
  splitCollectorNumber,
  toSourceCardRecord,
  type SourceCardRecord,
} from "./source.ts";
import { buildReview, fetchGallery, rarityCollectorNumber, type ReviewCatalog } from "./review.ts";
import {
  approvedPrintings,
  keepReviewedText,
  requireRetainedIds,
  retainedCardIds,
} from "./refresh.ts";
import { fetchGroups, fetchProducts } from "./tcgcsv.ts";
import { mapSourceCard, unauthored as preserveSource } from "./mapper.ts";
import { foldReprints, type PrintedCard } from "./printings.ts";
import { contenderHealthOverrides, contenderHealthByName } from "./overrides/contender-health.ts";
import { applyPrintedErrata } from "./overrides/printed-errata.ts";
import { supplementalPrintedCards } from "./overrides/supplemental-printed.ts";

const categoryId = 78;
const toolDir = path.dirname(fileURLToPath(import.meta.url));
const catalogJsonPath = path.resolve(
  toolDir,
  "../../../packages/cards/src/generated/alpha-clash-card-data.json",
);

const command = process.argv[2] ?? "";
const checkMode = process.argv[3] === "--check";
if (command !== "generate" || (process.argv[3] !== undefined && !checkMode)) {
  console.error("Usage: node --experimental-transform-types src/cli.ts generate [--check]");
  process.exit(1);
}

interface CatalogFile {
  readonly schemaVersion: 1;
  readonly game: "alpha-clash";
  readonly source: AcOfficialSourceMeta;
  /** Printed records one per unique English name (rule 201.3), id-sorted. */
  readonly cards: readonly AcPrintedCard[];
  /** Products awaiting hand authoring, printed data kept verbatim. */
  readonly unauthored: readonly AcUnauthoredCard[];
  readonly review?: ReviewCatalog;
}

interface CanonicalEntry {
  readonly record: SourceCardRecord;
}

function publishedTimestamp(group: { readonly publishedOn: string | null }): number {
  if (group.publishedOn === null) return Number.MAX_SAFE_INTEGER;
  const timestamp = Date.parse(group.publishedOn);
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
}

async function collectCatalog(): Promise<CatalogFile> {
  const reviewProducts: SourceCardRecord[] = [];
  // Parsing a previously unsupported cost must not publish the card. Only
  // promote a printing with a reviewed entry in the local artwork manifest.
  const held: SourceCardRecord[] = [];
  const treatments: SourceCardRecord[] = [];
  const pinned = await fs.readFile(
    path.join(path.dirname(catalogJsonPath), "card-artwork.json"),
    "utf8",
  );
  const released = approvedPrintings(JSON.parse(pinned));
  const groups = [...(await fetchGroups(categoryId))].sort(
    (left, right) =>
      publishedTimestamp(left) - publishedTimestamp(right) || left.groupId - right.groupId,
  );

  let productCount = 0;
  let skippedNonCardCount = 0;
  let variantCount = 0;
  const canonical = new Map<string, CanonicalEntry>();
  const publishedAtByGroupId = new Map<number, number>();
  for (const group of groups) {
    publishedAtByGroupId.set(group.groupId, publishedTimestamp(group));
  }

  for (const group of groups) {
    const products = await fetchProducts(categoryId, group.groupId);
    for (const product of products) {
      productCount += 1;
      const rawRecord = toSourceCardRecord(product, group.name);
      if (rawRecord === null) {
        skippedNonCardCount += 1;
        continue;
      }
      const record = applyPrintedErrata(rawRecord);
      if (rarityCollectorNumber(record.number)) {
        reviewProducts.push(record);
        continue;
      }
      const { key, variant } = splitCollectorNumber(record.number);
      if (variant !== null || isArtVariantName(record.name) || canonical.has(key))
        treatments.push(record);
      if (variant !== null || key === "" || isArtVariantName(record.name)) {
        variantCount += 1;
        continue;
      }
      if (canonical.has(key)) {
        // A later printing of an already-canonical collector number (precon
        // and promo reuse) — the earliest published printing stays canonical.
        variantCount += 1;
        continue;
      }
      canonical.set(key, { record });
    }
  }

  const printed: PrintedCard[] = [];
  const unauthored: AcUnauthoredCard[] = [];
  const keys = [...canonical.keys()].sort();
  for (const key of keys) {
    const entry = canonical.get(key);
    if (entry === undefined) continue;
    const cardId = `ac-${key}`;
    // Held products are mapped only after the gallery has reconciled their
    // names, collector numbers and characteristics. Preserve the raw row here.
    if (!released.has(cardId)) {
      held.push(entry.record);
      unauthored.push(preserveSource(entry.record, cardId).card);
      continue;
    }
    const outcome = mapSourceCard(
      entry.record,
      cardId,
      contenderHealthOverrides,
      contenderHealthByName,
    );
    if (outcome.kind === "printed") {
      printed.push({
        card: outcome.card,
        record: entry.record,
        publishedAt: publishedAtByGroupId.get(entry.record.groupId) ?? Number.MAX_SAFE_INTEGER,
      });
      continue;
    }
    held.push(entry.record);
    unauthored.push(outcome.card);
  }

  // Reprints (rule 201.3 interchangeable names) fold into their canonical
  // printed record; one record per unique English name survives.
  const folded = foldReprints(printed);
  const supplemental = supplementalPrintedCards.filter(
    (card) => !folded.canonical.some((existing) => existing.name === card.name),
  );
  const canonicalCards = [...folded.canonical, ...supplemental].sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  const source: AcOfficialSourceMeta = {
    provider: "tcgcsv",
    categoryId,
    fetchedAt: new Date().toISOString(),
    setCount: groups.length,
    productCount,
    skippedNonCardCount,
    variantCount,
    printedCount: canonicalCards.length,
    reprintCount: folded.reprintCount,
    printingCount: folded.printingCount + supplemental.length,
    supplementalPrintedCount: supplemental.length,
    unauthoredCount: unauthored.length,
  };
  return {
    schemaVersion: 1,
    game: "alpha-clash",
    source,
    cards: canonicalCards,
    unauthored,
    review: buildReview(await fetchGallery(), reviewProducts, canonicalCards, held, treatments),
  };
}

function assertPrintedInvariants(catalog: CatalogFile): void {
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  for (const card of catalog.cards) {
    if (seenIds.has(card.id)) {
      throw new Error(`Duplicate printed card id generated: ${card.id}`);
    }
    if (seenNames.has(card.name)) {
      throw new Error(
        `Duplicate printed card name after reprint folding: ${card.name} (${card.id})`,
      );
    }
    seenIds.add(card.id);
    seenNames.add(card.name);
  }
  const seenUnauthoredIds = new Set<string>();
  for (const record of catalog.unauthored) {
    if (record.id === null) continue;
    if (seenIds.has(record.id) || seenUnauthoredIds.has(record.id)) {
      throw new Error(`Unauthored record id collides with a canonical id: ${record.id}`);
    }
    seenUnauthoredIds.add(record.id);
  }
}

function renderCatalog(catalog: CatalogFile): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

/** Catalog fingerprint with the volatile fetch timestamp normalized away. */
function fingerprint(catalog: CatalogFile): string {
  return renderCatalog({ ...catalog, source: { ...catalog.source, fetchedAt: "" } });
}

function printReport(catalog: CatalogFile): void {
  const { source } = catalog;
  console.log(`Alpha Clash printed catalog — TCGCSV categoryId ${source.categoryId}`);
  console.log(`  sets fetched:        ${source.setCount}`);
  console.log(`  products seen:       ${source.productCount}`);
  console.log(`  non-card products:   ${source.skippedNonCardCount}`);
  console.log(`  variant/duplicates:  ${source.variantCount}`);
  console.log(`  printed records:     ${source.printedCount}`);
  console.log(`  reprints folded:     ${source.reprintCount}`);
  console.log(`  printings total:     ${source.printingCount}`);
  console.log(`  unauthored:          ${source.unauthoredCount}`);

  if (catalog.review) {
    console.log("  gallery faces:       " + catalog.review.sources.length);
    console.log("  staged definitions:  " + catalog.review.cards.length);
    console.log("  unmatched products:  " + catalog.review.unmatched.length);
  }

  const byCardType = new Map<string, number>();
  for (const card of catalog.cards) {
    byCardType.set(card.cardType, (byCardType.get(card.cardType) ?? 0) + 1);
  }
  console.log("  printed records by card type:");
  for (const cardType of [...byCardType.keys()].sort()) {
    console.log(`    ${cardType.padEnd(12)} ${byCardType.get(cardType)}`);
  }
}

function physicalIds(catalog: CatalogFile): string[] {
  return [...catalog.cards, ...catalog.unauthored].flatMap(
    (card) => card.printings?.map((p) => p.id) ?? (card.id ? [card.id] : []),
  );
}

const fresh = await collectCatalog();
const current: CatalogFile | undefined = await fs.readFile(catalogJsonPath, "utf8").then(
  (text) => JSON.parse(text),
  (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  },
);
const catalog = {
  ...fresh,
  cards: keepReviewedText(current?.cards ?? [], fresh.cards),
  unauthored: keepReviewedText(current?.unauthored ?? [], fresh.unauthored),
};
assertPrintedInvariants(catalog);
requireRetainedIds(
  "published card",
  current?.cards.map((c) => c.id) ?? [],
  retainedCardIds(catalog.cards),
);
requireRetainedIds("printing", current ? physicalIds(current) : [], physicalIds(catalog));
requireRetainedIds(
  "review face",
  current?.review?.sources.map((c) => c.collector) ?? [],
  catalog.review?.sources.map((c) => c.collector) ?? [],
);
function reviewProductIds(review?: ReviewCatalog): string[] {
  return review
    ? [...review.sources.flatMap((face) => face.products), ...review.unmatched].map((product) =>
        String(product.productId),
      )
    : [];
}
requireRetainedIds(
  "staged product",
  reviewProductIds(current?.review),
  reviewProductIds(catalog.review),
);
requireRetainedIds(
  "card",
  [...(current?.review?.cards ?? []), ...(current?.cards ?? [])].map((c) => c.id),
  [...retainedCardIds(catalog.cards), ...(catalog.review?.cards ?? []).map((c) => c.id)],
);

if (current && fingerprint(catalog) === fingerprint(current)) {
  console.log("Printed catalog is up to date.");
} else if (checkMode) {
  console.error("Printed catalog is stale: re-run pnpm run import in tools/import-card-data.");
  process.exitCode = 1;
} else {
  await fs.mkdir(path.dirname(catalogJsonPath), { recursive: true });
  const staging = catalogJsonPath + "." + process.pid + ".tmp";
  await fs.writeFile(staging, renderCatalog(catalog), { flag: "wx" });
  try {
    await fs.rename(staging, catalogJsonPath);
  } finally {
    await fs.rm(staging, { force: true });
  }
}
printReport(catalog);
