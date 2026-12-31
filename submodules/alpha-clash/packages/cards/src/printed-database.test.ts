import { getCard, getPrintedCard, getAlphaClashCanonicalForCardId } from "./index.ts";
import { constructedName } from "@tcg/alpha-clash-types";
import { describe, expect, it } from "vite-plus/test";
import { officialCatalog } from "./index.ts";
import {
  getPrintedCardRecord,
  hasPrintedCardRecord,
  printedCatalog,
  printedSets,
} from "./printed-database.ts";
import { hasMissingArtwork, officialCardImageUrl, officialProductImageUrl } from "./artwork.ts";

describe("printed card database", () => {
  it("covers every printed record with unique ids", () => {
    expect(printedCatalog.length).toBeGreaterThan(1000);
    expect(new Set(printedCatalog.map((card) => card.id)).size).toBe(printedCatalog.length);
  });

  it("resolves records by canonical id", () => {
    const denver = getPrintedCardRecord("ac-ac1-001");
    expect(denver.name).toBe("Denver");
    expect(denver.cardType).toBe("clashground");
    expect(hasPrintedCardRecord("ac-ac1-001")).toBe(true);
    expect(hasPrintedCardRecord("ac-nonexistent")).toBe(false);
  });

  it("keeps the executable catalog a subset of the printed database", () => {
    for (const card of officialCatalog) {
      expect(hasPrintedCardRecord(card.id), card.id).toBe(true);
    }
  });

  it("derives the print-set list from folded printings", () => {
    expect(printedSets).toContain("The Awakening");
    expect(printedSets).toContain("Year of the Dragon");
    expect(new Set(printedSets).size).toBe(printedSets.length);
  });
});

describe("official card artwork", () => {
  it.each([
    ["ac-ac4-001", "9e4e3228f745e2cdf1cdebf6f63561d92876d49fe1cf0386b13ce789d319ad7d"],
    ["ac-ac5-012", "51d11b9880879f2fa02b464cc002f7c12643ad84b162b08941e67a3aa79b9514"],
    ["ac-ac5-133", "3034d8a697f4a019a1adc1567f15458642e32d8cc34c4c81171e99b23c02aca2"],
    ["ac-ac7-072", "b6c38e9d080b5c86acbfa1b5045b60a8aedf83f6d7142b3e61ec7c36133ffd1b"],
    ["ac-ac7-205", "e282c69c4f1f3d7183b40fcf3154396a98dd01d8b8dbfd595aa837240c9e356f"],
    ["ac-ac8-181", "a92e58e81e03d6c26dce3a8a540e330317694a578cb1e81d93a2ba6199276238"],
    ["ac-cp-004", "770d1671ba9737d50f22ef7e139365e9618dc8c8dbd1022dbe4360b5818f10cf"],
  ])("resolves restored curated face %s", (id, hash) => {
    const url = `https://cdn.tcg.online/public/alpha-clash/cards/full/${hash}.webp`;
    expect(officialCardImageUrl(id)).toBe(url);
    expect(hasMissingArtwork(id)).toBe(false);
  });

  // The two publisher-only records do not have TCGplayer product metadata.
  it.each([
    ["ac-ac4-001", 586989],
    ["ac-ac5-012", 623670],
    ["ac-ac5-133", 623791],
    ["ac-ac7-072", 677871],
    ["ac-ac7-205", 678009],
  ] as const)("restores the product lookup for %s", (id, productId) => {
    const printing = getPrintedCardRecord(id).printings?.find((entry) => entry.id === id);
    expect(printing?.productId).toBe(productId);
    expect(officialProductImageUrl(productId)).toBe(officialCardImageUrl(id));
  });

  it("pins every canonical card to a CDN asset", () => {
    for (const card of printedCatalog) {
      expect(officialCardImageUrl(card.id), card.id).toMatch(
        /^https:\/\/cdn\.tcg\.online\/public\/alpha-clash\/cards\/full\/[a-f0-9]{64}\.webp$/,
      );
    }
  });

  it("resolves by printing id and product id", () => {
    const printing = getPrintedCardRecord("ac-ac1-001").printings?.[1];
    expect(printing).toBeDefined();
    expect(officialCardImageUrl(printing!.id)).toMatch(
      /^https:\/\/cdn\.tcg\.online\/public\/alpha-clash\/cards\//,
    );
    expect(officialProductImageUrl(printing!.productId)).toMatch(
      /^https:\/\/cdn\.tcg\.online\/public\/alpha-clash\/cards\//,
    );
  });

  it("flags known missing printing faces instead of substituting artwork", () => {
    expect(hasMissingArtwork("ac-cd3-002")).toBe(true);
    expect(officialCardImageUrl("ac-cd3-002")).toBeUndefined();
  });
});

it("resolves corrected Vault Trials reprints at every card lookup", () => {
  for (const [id, canonical, productId] of [
    ["ac-vtd2-020-p-white", "ac-ac1-067", 699852],
    ["ac-vtd1-003-p-black", "ac-ac6-007", 699771],
  ] as const) {
    expect(getAlphaClashCanonicalForCardId(id)).toBe(canonical);
    expect(getPrintedCard(id)).toBe(getPrintedCard(canonical));
    expect(getPrintedCardRecord(id)).toBe(getPrintedCardRecord(canonical));
    expect(getCard(id)).toBe(getCard(canonical));
    expect(getCard(id).printings).toContainEqual(expect.objectContaining({ id, productId }));
  }
});

it("keeps a single printed rules record for every English name (100.2f)", () => {
  const names = printedCatalog.map((c) => constructedName(c.name));
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
it.each(
  printedCatalog.flatMap((c) =>
    (c.printings ?? []).filter((p) => p.id !== c.id).map((p) => [p.id, c.id, p.productId] as const),
  ),
)("printing %s preserves the correct rules and physical artwork", (id, canonical, productId) => {
  // Atelier hides all printings without an approved face. The rules catalog
  // must still resolve their historical deck IDs.
  expect(getAlphaClashCanonicalForCardId(id)).toBe(hasMissingArtwork(id) ? null : canonical);
  expect(getPrintedCard(id)).toBe(getPrintedCard(canonical));
  expect(getPrintedCardRecord(id)).toBe(getPrintedCardRecord(canonical));
  if (officialCatalog.some((c) => c.id === canonical)) expect(getCard(id)).toBe(getCard(canonical));
  const url = officialCardImageUrl(id);
  expect(url).toBe(officialProductImageUrl(productId));
  expect(Boolean(url)).toBe(!hasMissingArtwork(id));
});
it("distinguishes both SotV printings without creating a second rules object", () => {
  for (const [first, second, name] of [
    ["ac-sotv-047", "ac-sotv-055", "Toxic Transfusion"],
    ["ac-sotv-048", "ac-sotv-056", "Gravity Defying Hammer"],
  ] as const) {
    expect(getCard(second)).toBe(getCard(first));
    expect(getCard(first).name).toBe(name);
    expect(officialCardImageUrl(first)).not.toBe(officialCardImageUrl(second));
  }
});
