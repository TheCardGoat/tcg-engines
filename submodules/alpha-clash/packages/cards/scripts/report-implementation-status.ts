/** Report recorded implementation debt; absence of debt is not a rules audit. */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { officialCardData } from "../src/index.ts";
import { stagedCardData } from "../src/generated/staged-registry.generated.ts";

const packageRoot = path.resolve(import.meta.dirname, "..");
const cardsRoot = path.join(packageRoot, "src/cards");
const sourceById = new Map<string, { path: string; gapNotes: string[] }>();

async function inspectSources(directory: string): Promise<void> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await inspectSources(filename);
      continue;
    }
    if (!entry.name.endsWith(".ts")) continue;
    const source = await readFile(filename, "utf8");
    const identityImport = source.match(/from ["']([^"']+card-identities\/[^"']+)["']/)?.[1];
    if (!identityImport) continue;
    const identity = await readFile(path.resolve(directory, identityImport), "utf8");
    const id = identity.match(/\bid: "([^"]+)"/)?.[1];
    if (!id) throw new Error(`Missing identity id: ${filename}`);
    const gapNotes = source
      .split("\n")
      .filter((line) => /\/\/\s*Gap:/.test(line))
      .map((line) => line.trim());
    sourceById.set(id, { path: path.relative(packageRoot, filename), gapNotes });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

await inspectSources(cardsRoot);
const raw: unknown = JSON.parse(
  await readFile(path.join(packageRoot, "src/generated/alpha-clash-card-data.json"), "utf8"),
);
if (!isRecord(raw) || !Array.isArray(raw.cards) || !Array.isArray(raw.unauthored))
  throw new Error("Missing printed card catalog");
if (
  !isRecord(raw.review) ||
  !Array.isArray(raw.review.cards) ||
  !Array.isArray(raw.review.sources) ||
  !Array.isArray(raw.review.unmatched)
)
  throw new Error("Missing staged gallery report");
const stagedIds = new Set(stagedCardData.map((card) => card.id));
const stagedAwaitingAuthoring = raw.review.cards.flatMap((card: unknown) => {
  if (!isRecord(card) || typeof card.id !== "string" || typeof card.name !== "string")
    throw new Error("Invalid staged identity");
  return stagedIds.has(card.id) ? [] : [{ id: card.id, name: card.name }];
});
// The raw list predates the gallery. Count a product only once, even
// when it has both a feed entry and a resolved gallery identity.
const printedIds = new Set(
  [...raw.cards, ...raw.review.cards].map((card: unknown) => {
    if (!isRecord(card) || typeof card.id !== "string") throw new Error("Missing printed identity");
    return card.id;
  }),
);
const resolvedProducts = new Set<number>();
const reviewProducts = new Set<number>();
const formatReferences: { id: string; name: string; format: string }[] = [];
const sourceIssues: { id: string; issue: string; name: string; products: number[] }[] = [];
function trackProduct(source: unknown, products: unknown[], id: string) {
  if (!isRecord(source) || typeof source.name !== "string") throw new Error("Invalid source " + id);
  if (typeof source.cardId === "string" && !printedIds.has(source.cardId)) {
    throw new Error("Missing reviewed identity " + source.cardId);
  }
  const numbers = products.map((product) => {
    if (!isRecord(product) || typeof product.productId !== "number")
      throw new Error("Missing product " + id);
    if (reviewProducts.has(product.productId))
      throw new Error("Duplicate review product " + product.productId);
    reviewProducts.add(product.productId);
    return product.productId;
  });
  if (typeof source.format === "string") {
    formatReferences.push({ id, name: source.name, format: source.format });
  } else if (typeof source.cardId !== "string" && typeof source.reference !== "string") {
    sourceIssues.push({
      id,
      issue: typeof source.issue === "string" ? source.issue : "no-gallery-match",
      name: source.name,
      products: numbers,
    });
    return;
  }
  for (const number of numbers) resolvedProducts.add(number);
}
for (const face of raw.review.sources) {
  if (!isRecord(face) || typeof face.collector !== "string" || !Array.isArray(face.products))
    throw new Error("Invalid gallery face");
  trackProduct(face, face.products, face.collector);
}
for (const product of raw.review.unmatched) {
  if (!isRecord(product) || typeof product.productId !== "number")
    throw new Error("Invalid gallery product");
  trackProduct(product, [product], "product-" + product.productId);
}
const gapProducts = new Set<number>();
const importGaps = raw.unauthored.flatMap((card: unknown) => {
  if (
    !isRecord(card) ||
    typeof card.id !== "string" ||
    typeof card.name !== "string" ||
    typeof card.printedCardType !== "string" ||
    !Array.isArray(card.printings)
  )
    throw new Error("Invalid unmapped source record");
  const missing = card.printings.flatMap((printing: unknown) => {
    if (!isRecord(printing) || typeof printing.productId !== "number")
      throw new Error("Invalid unmapped printing");
    if (resolvedProducts.has(printing.productId)) return [];
    gapProducts.add(printing.productId);
    return [printing.productId];
  });
  if (card.printings.length && !missing.length) return [];
  return [
    { id: card.id, name: card.name, printedCardType: card.printedCardType, products: missing },
  ];
});
// A new gallery-only issue has no entry in the older importer.
const galleryGaps = sourceIssues.filter(
  (entry) => !entry.products.length || entry.products.some((number) => !gapProducts.has(number)),
);
const authoredIds = new Set(officialCardData.map((card) => card.id));
const awaitingAuthoring = raw.cards.flatMap((card: unknown) => {
  if (!isRecord(card) || typeof card.id !== "string" || typeof card.name !== "string")
    throw new Error("Invalid printed card identity");
  return authoredIds.has(card.id) ? [] : [{ id: card.id, name: card.name }];
});
const authoredDebt = officialCardData.flatMap((card) => {
  const source = sourceById.get(card.id);
  if (!source) throw new Error(`Missing source module: ${card.id}`);
  const skippedSegments =
    "abilities" in card
      ? (card.abilities ?? []).filter((ability) => ability.kind === "unparsed").length
      : 0;
  return skippedSegments || source.gapNotes.length
    ? [
        {
          id: card.id,
          name: card.name,
          path: source.path,
          skippedSegments,
          gapNotes: source.gapNotes,
        },
      ]
    : [];
});
const behaviorKeys = new Set([
  "abilities",
  "effects",
  "counterEffects",
  "modes",
  "keywords",
  "keywordValues",
  "selfCostReduction",
  "alternateCost",
  "replay",
  "playCondition",
  "attachRestriction",
]);
// Some empty modules omit unparsed markers entirely. These need a printed-text review;
// keyword-only text or attach instructions can be valid, so do not label them defects.
const printedTextReviewCandidates = officialCardData
  .filter(
    (card) =>
      card.text?.trim() &&
      !Object.entries(card).some(
        ([key, value]) =>
          behaviorKeys.has(key) &&
          value !== undefined &&
          (!Array.isArray(value) || value.length > 0),
      ),
  )
  .map((card) => ({
    id: card.id,
    name: card.name,
    path: sourceById.get(card.id)?.path,
    text: card.text,
  }));
console.log(
  JSON.stringify(
    {
      scope:
        "Recorded debt only. Cards without recorded debt still require printed-text and rules validation.",
      totals: {
        printedCards: raw.cards.length,
        stagedDefinitions: raw.review.cards.length,
        stagedAuthored: stagedCardData.length,
        stagedSources: raw.review.sources.length,
        unmatchedProducts: raw.review.unmatched.length,
        rawUnmappedRecords: raw.unauthored.length,
        separateFormatProducts: formatReferences.length,
        reviewedProducts: reviewProducts.size,
        resolvedProducts: resolvedProducts.size,
        openSourceIssues: sourceIssues.length,
        unmappedSourceRecords: importGaps.length,
        unmappedContenderRecords: importGaps.filter((card) => card.printedCardType === "Contender")
          .length,
        authoredCards: officialCardData.length,
        awaitingAuthoring: awaitingAuthoring.length,
        cardsWithSkippedBehavior: authoredDebt.filter((card) => card.skippedSegments > 0).length,
        skippedSegments: authoredDebt.reduce((total, card) => total + card.skippedSegments, 0),
        cardsWithGapNotes: authoredDebt.filter((card) => card.gapNotes.length > 0).length,
        authoredCardsWithRecordedDebt: authoredDebt.length,
        authoredCardsWithoutRecordedDebt: officialCardData.length - authoredDebt.length,
        printedTextReviewCandidates: printedTextReviewCandidates.length,
      },
      sourceIssues,
      formatReferences,
      galleryGaps,
      importGaps,
      // Authoring does not admit a source or a face to the playable release.
      stagedForReview: stagedCardData.map(({ id, name }) => ({ id, name })),
      stagedAwaitingAuthoring,
      awaitingAuthoring,
      authoredDebt,
      printedTextReviewCandidates,
    },
    null,
    2,
  ),
);
