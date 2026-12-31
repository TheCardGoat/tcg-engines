import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  allCards,
  getCard,
  hasCard,
  officialCardData,
  officialSourceMeta,
  previewDeckIds,
  previewSet,
} from "./index.ts";

interface JsonPrinting {
  readonly groupId: number;
  readonly setName: string;
  readonly collectorNumber: string;
  readonly rarity: string | null;
  readonly productId: number;
}

interface JsonCard {
  readonly id: string;
  readonly name: string;
  readonly [key: string]: unknown;
}

interface JsonUnauthored {
  readonly id: string | null;
  readonly name: string;
  readonly printedCardType: string;
  readonly text: string;
  readonly printings: readonly JsonPrinting[];
}

interface CatalogJson {
  readonly source: Record<string, unknown>;
  readonly cards: readonly JsonCard[];
  readonly unauthored: readonly JsonUnauthored[];
}

const BehaviorKeys = new Set(["abilities", "effects", "keywords", "keywordValues"]);

function readCatalogJson(): CatalogJson {
  const jsonPath = path.join(import.meta.dirname, "generated/alpha-clash-card-data.json");
  const parsed: unknown = JSON.parse(readFileSync(jsonPath, "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("cards" in parsed)) {
    throw new Error("Printed catalog JSON is missing its cards array");
  }
  const record = parsed as Record<string, unknown>;
  return {
    source: (record.source ?? {}) as Record<string, unknown>,
    cards: record.cards as readonly JsonCard[],
    unauthored: (record.unauthored ?? []) as readonly JsonUnauthored[],
  };
}

describe("Alpha Clash preview fixture catalog", () => {
  it("exposes a unique, resolvable card catalog", () => {
    const cards = allCards();
    const ids = new Set(cards.map((card) => card.id));
    expect(ids.size).toBe(cards.length);
    expect(hasCard("acx-contender-titan")).toBe(true);
    expect(hasCard("not-a-card")).toBe(false);
    expect(getCard("acx-skirmisher").name).toBe("Rookie Skirmisher");
  });

  it("builds a deck-legal 50-card list (100.2a, 100.4a, 306.4)", () => {
    const deckIds = previewDeckIds();
    expect(deckIds).toHaveLength(50);
    const names = new Map<string, number>();
    let clashBuffs = 0;
    for (const definitionId of deckIds) {
      const definition = getCard(definitionId);
      expect(definition.cardType).not.toBe("contender");
      names.set(definition.name, (names.get(definition.name) ?? 0) + 1);
      if (definition.cardType === "action" && definition.subtype === "clash-buff") {
        clashBuffs += 1;
      }
    }
    for (const count of names.values()) {
      expect(count).toBeLessThanOrEqual(4);
    }
    expect(clashBuffs).toBeLessThanOrEqual(4);
  });
});

describe("Alpha Clash official catalog", () => {
  it("merges official cards into the catalog without id collisions", () => {
    expect(officialCardData.length).toBeGreaterThan(500);
    const officialIds = new Set(officialCardData.map((card) => card.id));
    expect(officialIds.size).toBe(officialCardData.length);
    for (const card of previewSet) {
      expect(officialIds.has(card.id)).toBe(false);
    }
    const firstOfficial = officialCardData.at(0);
    if (firstOfficial === undefined) throw new Error("Official catalog is empty");
    expect(hasCard(firstOfficial.id)).toBe(true);
  });

  it("keeps one canonical definition per English name (rule 201.3)", () => {
    const names = new Set(officialCardData.map((card) => card.name));
    expect(names.size).toBe(officialCardData.length);
    // Deck limits (100.2a), Bound (704.19c), and Exclusive (704.7) all match
    // by card name across the whole catalog, so no definition may share a
    // name with a preview fixture either.
    const previewNames = new Set(previewSet.map((card) => card.name));
    for (const card of officialCardData) {
      expect(previewNames.has(card.name)).toBe(false);
    }
  });

  it("accounts for every printed record in the source meta", () => {
    const catalog = readCatalogJson();
    expect(officialSourceMeta.provider).toBe("tcgcsv");
    expect(officialSourceMeta.categoryId).toBe(78);
    expect(officialSourceMeta.printedCount).toBe(catalog.cards.length);
    expect(officialSourceMeta.printingCount).toBe(
      officialSourceMeta.printedCount + officialSourceMeta.reprintCount,
    );
    const printingTotal = officialCardData.reduce(
      (sum, card) => sum + (card.printings?.length ?? 1),
      0,
    );
    expect(printingTotal).toBeGreaterThan(0);
    // Every printing list includes its canonical printing, even without reprints.
    for (const card of officialCardData) {
      const printings = card.printings;
      if (printings === undefined) continue;
      expect(printings.length).toBeGreaterThan(0);
      expect(printings.every((printing) => printing.productId > 0)).toBe(true);
      expect(printings.every((printing) => printing.setName.length > 0)).toBe(true);
      expect(printings.every((printing) => printing.collectorNumber.length > 0)).toBe(true);
    }
  });

  it("serves each authored card exactly as its printed record plus behavior", () => {
    const catalog = readCatalogJson();
    const printedById = new Map(catalog.cards.map((card) => [card.id, card]));
    expect(printedById.size).toBe(catalog.cards.length);
    for (const card of officialCardData) {
      const printed = printedById.get(card.id);
      if (printed === undefined) {
        throw new Error(`Authored card ${card.id} has no printed record`);
      }
      const cardFields: Record<string, unknown> = Object.fromEntries(Object.entries(card));
      for (const [key, value] of Object.entries(printed)) {
        // Counter - Trap on Death is an in-play ability, not permission to
        // play an Ambush from hand. Preserve the printed tags in the printed
        // catalog while explicitly checking this authored interpretation.
        if (card.id === "ac-sotv-003" && key === "counterTags") {
          expect(value).toEqual(["counter-trap"]);
          expect(cardFields.counterTags).toEqual([]);
          expect(card.abilities).toContainEqual(
            expect.objectContaining({ kind: "activated", counter: "trap" }),
          );
          continue;
        }
        expect(BehaviorKeys.has(key)).toBe(false);
        expect(JSON.stringify(cardFields[key])).toBe(JSON.stringify(value));
      }
    }
  });

  it("keeps unauthored products visible with verbatim printed data", () => {
    const catalog = readCatalogJson();
    const authoredIds = new Set(officialCardData.map((card) => card.id));
    const unauthoredIds = new Set<string>();
    expect(catalog.unauthored.length).toBe(officialSourceMeta.unauthoredCount);
    for (const record of catalog.unauthored) {
      if (record.id !== null) {
        expect(unauthoredIds.has(record.id)).toBe(false);
        expect(authoredIds.has(record.id)).toBe(false);
        unauthoredIds.add(record.id);
      }
      expect(record.name.length).toBeGreaterThan(0);
      expect(record.printings.length).toBeGreaterThan(0);
    }
    // Printed records split into authored (playable) and debt (awaiting).
    const typedDebt = catalog.cards.filter((card) => !authoredIds.has(card.id));
    expect(typedDebt.length).toBeGreaterThan(0);
    expect(authoredIds.size + typedDebt.length).toBe(catalog.cards.length);
  });
});

describe("physical printing lookup", () => {
  it("resolves every authored physical printing to its canonical rules definition", () => {
    for (const definition of officialCardData) {
      for (const printing of definition.printings ?? []) {
        expect(hasCard(printing.id)).toBe(true);
        expect(getCard(printing.id)).toBe(definition);
      }
    }
  });
  it("keeps both Genesis collector numbers under the printed English title", () => {
    const common = getCard("ac-ac4-157");
    const rare = getCard("ac-ac4-163");
    expect(rare).toBe(common);
    expect(common.name).toBe("Genesis, the Inevitable");
    expect(common.printings?.map((printing) => printing.id)).toEqual(["ac-ac4-157", "ac-ac4-163"]);
    expect(common.printings?.map((printing) => printing.rarity)).toEqual([
      "legendary",
      "alpha-rare",
    ]);
    expect(officialCardData.filter((card) => card.name === common.name)).toHaveLength(1);
  });
});
