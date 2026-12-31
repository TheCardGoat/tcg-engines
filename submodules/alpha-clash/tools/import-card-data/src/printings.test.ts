import { describe, expect, it } from "vite-plus/test";
import type { AcPrintedCard } from "@tcg/alpha-clash-types";
import { toSourceCardRecord, type SourceCardRecord } from "./source.ts";
import type { TcgcsvProduct } from "./tcgcsv.ts";
import { foldReprints, type PrintedCard } from "./printings.ts";
import { applyPrintedErrata } from "./overrides/printed-errata.ts";

function product(
  productId: number,
  name: string,
  groupId: number,
  collectorNumber: string,
): TcgcsvProduct {
  return {
    productId,
    name,
    imageUrl: `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_200w.jpg`,
    groupId,
    modifiedOn: "2025-01-01T00:00:00.00",
    extendedData: [
      { name: "CardType", value: "Clash" },
      { name: "Color", value: "Black" },
      { name: "Resource Cost", value: "1" },
      { name: "Attack", value: "1" },
      { name: "Defense", value: "1" },
      { name: "Affiliation", value: "Alpha Hunter" },
      { name: "Rarity", value: "Common" },
      { name: "Number", value: collectorNumber },
    ],
  };
}

function record(
  productId: number,
  name: string,
  groupId: number,
  collectorNumber: string,
): SourceCardRecord {
  const record = toSourceCardRecord(product(productId, name, groupId, collectorNumber), "Set Name");
  if (record === null) throw new Error("Fixture must produce a source record");
  return record;
}

function printed(
  id: string,
  name: string,
  groupId: number,
  publishedAt: number,
  productId = 1,
  collectorNumber = id.replace(/^ac-/, "").toUpperCase(),
): PrintedCard {
  const card = {
    cardType: "clash",
    id,
    name,
    colors: ["black"],
    rarity: "common",
    affiliation: "alpha-hunter",
    cost: { total: 1, pips: { black: 1 } },
    attack: 1,
    defense: 1,
  } as const satisfies AcPrintedCard;
  return {
    card,
    record: record(productId, name, groupId, collectorNumber),
    publishedAt,
  };
}

describe("reprint folding", () => {
  it("keeps one canonical definition per English name with every printing attached", () => {
    const folded = foldReprints([
      printed("ac-db1-004", "Denver", 2, 200),
      printed("ac-ac1-001", "Denver", 1, 100),
      printed("ac-ks-ac1-001", "Denver", 3, 300, 3),
      printed("ac-ac1-002", "United Nations Headquarters", 1, 100),
    ]);

    expect(folded.canonical.map((card) => card.id)).toEqual(["ac-ac1-001", "ac-ac1-002"]);
    expect(folded.reprintCount).toBe(2);
    expect(folded.printingCount).toBe(4);

    const denver = folded.canonical[0];
    if (denver === undefined) throw new Error("canonical[0] missing");
    expect(denver.printings?.map((printing) => printing.collectorNumber)).toEqual([
      "AC1-001",
      "DB1-004",
      "KS-AC1-001",
    ]);
    // The canonical definition's own gameplay fields are untouched.
    expect(denver.id).toBe("ac-ac1-001");
  });

  it("preserves artwork provenance for a card with only one printing", () => {
    const folded = foldReprints([printed("ac-ac1-001", "Denver", 1, 100, 534926)]);
    expect(folded.reprintCount).toBe(0);
    const denver = folded.canonical[0];
    if (denver === undefined) throw new Error("canonical[0] missing");
    expect(denver.printings).toEqual([
      {
        id: "ac-ac1-001",
        groupId: 1,
        setName: "Set Name",
        collectorNumber: "AC1-001",
        rarity: "common",
        productId: 534926,
      },
    ]);
  });

  it("breaks publication-date ties deterministically by card id", () => {
    const folded = foldReprints([
      printed("ac-bb1-001", "Denver", 9, 100),
      printed("ac-aa1-001", "Denver", 8, 100),
    ]);
    expect(folded.canonical.map((card) => card.id)).toEqual(["ac-aa1-001"]);
  });
});

it("folds the verified Genesis product label into its printed name and keeps printing ids", () => {
  const common = printed("ac-ac4-157", "Genesis, the Inevitable", 1, 100);
  const variant = printed("ac-ac4-163", "Genesis, the Inevitable (Alpha Rare)", 1, 100);
  const corrected = applyPrintedErrata(variant.record);
  const folded = foldReprints([
    common,
    { ...variant, record: corrected, card: { ...variant.card, name: corrected.name } },
  ]);
  expect(folded.canonical).toHaveLength(1);
  expect(folded.canonical[0].name).toBe(common.card.name);
  expect(folded.canonical[0].printings?.map((printing) => printing.id)).toEqual([
    common.card.id,
    variant.card.id,
  ]);
});
