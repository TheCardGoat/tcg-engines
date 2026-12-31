import { describe, expect, it } from "vitest";

import type { PopulatedRiftboundCatalog } from "@tcg/riftbound-types";
import {
  assertProductionEligibleRiftboundCatalog,
  createRiftboundCatalogIndex,
  riftboundCatalog,
  riftboundTranslations,
} from "./index.ts";

const catalog: PopulatedRiftboundCatalog = {
  schemaVersion: 1,
  game: "riftbound",
  provenance: {
    source: "riot-card-gallery",
    sourceUrl: "https://playriftbound.com/en-us/card-gallery/",
    locale: "en-US",
    fetchedAt: "2026-07-20T12:00:00.000Z",
    sha256: "a".repeat(64),
    productionEligible: false,
  },
  sets: [{ id: "OGN", name: "Origins", collectorNumberMax: 298 }],
  cards: [
    {
      canonicalId: "ogn-001-298",
      slug: "ogn-001-298",
      name: "Test Unit",
      printings: [
        {
          id: "ogn-001-298",
          artId: "official-art",
          upstreamPrintingId: "ogn-001-298",
          setCode: "OGN",
          collectorNumber: "001",
          rarity: "common",
          imageUrl: "https://cmsassets.rgpub.io/card.png",
          artist: "Official Artist",
        },
      ],
      cardType: "unit",
      domains: ["order"],
      tags: ["Demacia"],
      keywords: ["Test Keyword"],
      flags: [],
      rulesTextPlain: "Printed reference text.",
      effectTextPlain: "When summoned, ward another allied unit.",
      flavorText: "Stalwart flavor prose.",
      orientation: "portrait",
    },
  ],
};

describe("Riftbound card catalog", () => {
  it("ships all released sets through Radiance with matching translations", () => {
    expect(riftboundCatalog.sets.map((set) => set.id)).toEqual([
      "OGN",
      "OGS",
      "RAD",
      "SFD",
      "UNL",
      "VEN",
    ]);
    expect(riftboundCatalog.cards.length).toBeGreaterThan(1400);
    expect(() => assertProductionEligibleRiftboundCatalog()).not.toThrow();
    expect(riftboundTranslations?.catalogSha256).toBe(riftboundCatalog.provenance?.sha256);
    expect(riftboundTranslations?.cards.map((card) => card.canonicalId)).toEqual(
      riftboundCatalog.cards.map((card) => card.canonicalId),
    );
    const index = createRiftboundCatalogIndex(riftboundCatalog);
    expect(index.getCard("rad-009-167")?.cardType).toBe("unit");
    expect(index.getCard("rad-047-167")?.cardType).toBe("spell");
    for (const set of riftboundCatalog.sets) {
      for (let number = 1; number <= (set.collectorNumberMax ?? 0); number += 1) {
        expect(
          index.cardsBySetCollectorNumber.has(`${set.id}:${String(number).padStart(3, "0")}`),
          `${set.id}:${number}`,
        ).toBe(true);
      }
    }
  });

  it("indexes canonical, printing, set, collector, and search metadata", () => {
    const index = createRiftboundCatalogIndex(catalog);
    expect(index.getCard("ogn-001-298")?.name).toBe("Test Unit");
    expect(index.getSet("OGN")?.name).toBe("Origins");
    expect(index.cardsBySetCollectorNumber.get("OGN:001")?.name).toBe("Test Unit");
    for (const query of [
      "test unit",
      "unit",
      "order",
      "demacia",
      "keyword",
      "ogn",
      "001",
      "ward another allied",
      "stalwart flavor",
    ]) {
      expect(index.search(query), query).toHaveLength(1);
    }
  });

  it.each([
    "https://example.com/en-us/card-gallery/",
    "https://playriftbound.com.evil.example/en-us/card-gallery/",
    "http://playriftbound.com/en-us/card-gallery/",
    "https://playriftbound.com/en-us/news/",
    "https://playriftbound.com/en-us/card-gallery/?source=other",
    "invalid-url",
  ])("rejects falsely approved gallery provenance: %s", (sourceUrl) => {
    expect(() =>
      assertProductionEligibleRiftboundCatalog({
        ...catalog,
        provenance: { ...catalog.provenance, productionEligible: true, sourceUrl },
      }),
    ).toThrow("approved official URL");
  });

  it("rejects catalogs not marked production eligible", () => {
    expect(() => assertProductionEligibleRiftboundCatalog(catalog)).toThrow(
      "official Card Gallery",
    );
  });
});
