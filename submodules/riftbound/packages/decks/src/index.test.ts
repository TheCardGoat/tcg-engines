import { describe, expect, it } from "vitest";

import type {
  RiftboundCardDefinition,
  RiftboundCatalog,
  RiftboundDeckBoards,
  RiftboundDeckDocument,
} from "@tcg/riftbound-types";
import {
  matchesRiftboundLegendDomains,
  flattenRiftboundDeckBoards,
  inspectRiftboundDeckStructure,
  inspectRiftboundDeckRegistration,
  listRiftboundChosenChampions,
  parseRiftboundDeckJson,
  parseRiftboundDeckText,
  partitionRiftboundDeckEntries,
  retainRiftboundChosenChampionId,
  RiftboundDeckParseError,
  riftboundDeckListIdentityEntries,
  serializeRiftboundDeckJson,
  serializeRiftboundDeckText,
} from "./index.ts";

describe("Legend domain catalog filtering", () => {
  const legend = { domains: ["fury", "body"] };
  it("shows all cards before a Legend is selected and keeps replacement Legends visible", () => {
    expect(matchesRiftboundLegendDomains({ cardType: "Unit", domains: ["mind"] }, null)).toBe(true);
    expect(
      matchesRiftboundLegendDomains({ cardType: "Champion Legend", domains: ["mind"] }, legend),
    ).toBe(true);
  });
  it("treats the catalog colorless marker as no domain requirement", () => {
    expect(
      matchesRiftboundLegendDomains({ cardType: "Battlefield", domains: ["colorless"] }, legend),
    ).toBe(true);
  });
  it("allows domainless and matching cards but requires every domain on a multicolor card", () => {
    expect(matchesRiftboundLegendDomains({ cardType: "Battlefield", domains: [] }, legend)).toBe(
      true,
    );
    expect(matchesRiftboundLegendDomains({ cardType: "Rune", domains: ["fury"] }, legend)).toBe(
      true,
    );
    expect(
      matchesRiftboundLegendDomains({ cardType: "Spell", domains: ["fury", "body"] }, legend),
    ).toBe(true);
    expect(
      matchesRiftboundLegendDomains({ cardType: "Spell", domains: ["fury", "mind"] }, legend),
    ).toBe(false);
    expect(matchesRiftboundLegendDomains({ cardType: "Rune", domains: ["mind"] }, legend)).toBe(
      false,
    );
  });
});

function card(
  canonicalId: string,
  name: string,
  cardType: string,
  collectorNumber: string,
  tags: string[] = [],
): RiftboundCardDefinition {
  return {
    canonicalId,
    slug: canonicalId,
    name,
    printings: [
      {
        id: `${canonicalId}-standard`,
        artId: `${canonicalId}-art`,
        upstreamPrintingId: `${canonicalId}-standard`,
        setCode: "TST",
        collectorNumber,
        rarity: "common",
        imageUrl: `https://cmsassets.rgpub.io/${canonicalId}.png`,
        artist: "Riot Artist",
      },
    ],
    cardType,
    domains: ["order"],
    tags,
    keywords: [],
    flags: [],
    orientation: "portrait",
  };
}

const cards = {
  legend: card("legend-1", "Test Legend", "legend", "001", ["Test Champion"]),
  champion: card("champion-1", "Test Champion", "champion unit", "006", ["Test Champion"]),
  unit: card("unit-1", "Test Unit", "unit", "002"),
  secondUnit: card("unit-2", "Second Unit", "unit", "003"),
  battlefield: card("battlefield-1", "Test Battlefield", "battlefield", "004"),
  rune: card("rune-1", "Test Rune", "basic rune", "005"),
};

const catalog: RiftboundCatalog = {
  schemaVersion: 1,
  game: "riftbound",
  provenance: {
    source: "riot-card-gallery",
    sourceUrl: "https://playriftbound.com/en-us/card-gallery/",
    locale: "en-US",
    fetchedAt: "2026-07-21T12:00:00.000Z",
    sha256: "a".repeat(64),
    productionEligible: false,
  },
  sets: [{ id: "TST", name: "Test Set" }],
  cards: Object.values(cards),
};

function entry(cardDefinition: RiftboundCardDefinition, quantity: number) {
  return {
    canonicalId: cardDefinition.canonicalId,
    printingId: cardDefinition.printings[0]!.id,
    quantity,
  };
}

const completeBoards: RiftboundDeckBoards = {
  legend: entry(cards.legend, 1),
  mainDeck: [entry(cards.champion, 1), entry(cards.unit, 3), entry(cards.secondUnit, 36)],
  battlefields: [entry(cards.battlefield, 3)],
  runes: [entry(cards.rune, 12)],
  sideboard: [],
  bench: [],
};

const document: RiftboundDeckDocument = {
  schemaVersion: 2,
  game: "riftbound",
  name: "Reference Deck",
  boards: completeBoards,
  declarations: { chosenChampionId: cards.champion.canonicalId },
};

describe("Riftbound deck boards", () => {
  it("counts differently named signatures across registered boards even before a champion is chosen", () => {
    const spell = card("spell", "Signature Spell", "signature spell", "007", ["Test Champion"]);
    const gear = card("gear", "Signature Gear", "signature gear", "008", ["Test Champion"]);
    const other = card("unit", "Foreign Signature", "signature unit", "009", ["Other"]);
    const pool = { cards: [...catalog.cards, spell, gear, other] };
    const boards = {
      ...completeBoards,
      mainDeck: [...completeBoards.mainDeck, entry(spell, 2)],
      sideboard: [entry(gear, 1)],
      bench: [entry(other, 3)],
    };
    const signatureIssues = (sideboard: RiftboundDeckBoards["sideboard"]) =>
      inspectRiftboundDeckRegistration({ ...boards, sideboard }, null, pool).filter((issue) =>
        issue.code.startsWith("SIGNATURE"),
      );
    expect(signatureIssues(boards.sideboard)).toEqual([]);
    expect(signatureIssues([entry(gear, 2)]).map((issue) => issue.code)).toEqual([
      "SIGNATURE_LIMIT",
    ]);
    expect(signatureIssues([entry(other, 1)])).toMatchObject([
      { code: "SIGNATURE_TAG", board: "sideboard", canonicalId: other.canonicalId },
    ]);
  });
  it("partitions persisted boards by catalog metadata and preserves printing identity", () => {
    const persisted = flattenRiftboundDeckBoards(completeBoards);
    const hydrated = partitionRiftboundDeckEntries(persisted, catalog);

    expect(hydrated).toEqual(completeBoards);
    expect(hydrated.legend?.printingId).toBe("legend-1-standard");
  });

  it("registers 39 Spiderlings with a chosen champion and more Spiderlings in the sideboard", () => {
    const spider = card("ven-097-166", "Spiderling", "unit", "097");
    const fields = ["West", "East", "North"].map((name) => card(name, name, "battlefield", name));
    const boards = {
      ...completeBoards,
      mainDeck: [entry(cards.champion, 1), entry(spider, 39)],
      battlefields: fields.map((field) => entry(field, 1)),
      sideboard: [entry(spider, 10)],
    };
    const pool = { cards: [...catalog.cards, spider, ...fields] };
    expect(inspectRiftboundDeckRegistration(boards, cards.champion.canonicalId, pool)).toEqual([]);
    expect(
      inspectRiftboundDeckStructure({ ...boards, sideboard: [entry(spider, 11)] }, pool),
    ).toMatchObject([{ code: "SIDEBOARD_COUNT" }]);
  });

  it.each(["Forgefire Cape", "Rabadon's Deathcrown", "Shurelya's Requiem"])(
    "limits %s to one registered copy across printings while ignoring bench copies",
    (name) => {
      const first = card("first", name, "gear", "100");
      const second = card("second", name, "gear", "101");
      const pool = { cards: [...catalog.cards, first, second] };
      const boards = { ...completeBoards, mainDeck: [entry(first, 1)], bench: [entry(second, 1)] };
      const copies = (sideboard: RiftboundDeckBoards["sideboard"]) =>
        inspectRiftboundDeckStructure({ ...boards, sideboard }, pool).filter(
          (issue) => issue.code === "COPY_LIMIT",
        );
      expect(copies([])).toEqual([]);
      expect(copies([entry(second, 1)])).toMatchObject([
        { canonicalId: "first", message: "first: 2/1 copies" },
      ]);
    },
  );

  it("reports structure without treating rune quantities as an ordinary copy-limit violation", () => {
    const issues = inspectRiftboundDeckStructure(completeBoards, catalog);

    expect(issues).not.toContainEqual(
      expect.objectContaining({ board: "runes", code: "COPY_LIMIT" }),
    );
    expect(issues).toContainEqual(
      expect.objectContaining({ canonicalId: "unit-2", code: "COPY_LIMIT" }),
    );
  });

  it("requires an eligible registered Chosen Champion and exposes valid candidates", () => {
    expect(listRiftboundChosenChampions(completeBoards, catalog)).toEqual([cards.champion]);
    expect(
      inspectRiftboundDeckRegistration(completeBoards, cards.champion.canonicalId, catalog),
    ).not.toContainEqual(expect.objectContaining({ code: expect.stringContaining("CHOSEN_") }));
    expect(inspectRiftboundDeckRegistration(completeBoards, null, catalog)).toContainEqual(
      expect.objectContaining({ code: "CHOSEN_CHAMPION_REQUIRED" }),
    );
    expect(
      inspectRiftboundDeckRegistration(completeBoards, cards.unit.canonicalId, catalog),
    ).toContainEqual(expect.objectContaining({ code: "CHOSEN_CHAMPION_TYPE" }));
  });

  it("clears a Chosen Champion after that Champion leaves the Main Deck", () => {
    expect(
      retainRiftboundChosenChampionId(cards.champion.canonicalId, completeBoards, catalog),
    ).toBe(cards.champion.canonicalId);
    expect(
      retainRiftboundChosenChampionId(
        cards.champion.canonicalId,
        { ...completeBoards, mainDeck: completeBoards.mainDeck.slice(1) },
        catalog,
      ),
    ).toBeNull();
  });

  it("accepts up to ten cards in a constructed sideboard", () => {
    expect(
      inspectRiftboundDeckStructure(
        { ...completeBoards, sideboard: [entry(cards.unit, 11)] },
        catalog,
      ),
    ).toContainEqual(expect.objectContaining({ code: "SIDEBOARD_COUNT" }));
    expect(
      inspectRiftboundDeckStructure(
        { ...completeBoards, sideboard: [entry(cards.unit, 10)] },
        catalog,
      ),
    ).not.toContainEqual(expect.objectContaining({ code: "SIDEBOARD_COUNT" }));
  });

  it("hashes playable canonical quantities while ignoring printing choice and bench", () => {
    const alternate: RiftboundDeckBoards = {
      ...completeBoards,
      mainDeck: completeBoards.mainDeck.map((item) =>
        item.canonicalId === cards.unit.canonicalId
          ? { ...item, printingId: "unit-1-alternate" }
          : item,
      ),
      bench: [entry(cards.unit, 99)],
    };

    expect(riftboundDeckListIdentityEntries(alternate)).toEqual(
      riftboundDeckListIdentityEntries(completeBoards),
    );
    expect(
      riftboundDeckListIdentityEntries({
        ...completeBoards,
        mainDeck: [{ ...completeBoards.mainDeck[0]!, quantity: 2 }, completeBoards.mainDeck[1]!],
      }),
    ).not.toEqual(riftboundDeckListIdentityEntries(completeBoards));
  });
});

describe("Riftbound deck interchange", () => {
  it("round-trips deterministic JSON against the current supplied card data", () => {
    const serialized = serializeRiftboundDeckJson(document);
    expect(serializeRiftboundDeckJson(parseRiftboundDeckJson(serialized, catalog).document)).toBe(
      serialized,
    );

    const legacySerialized = JSON.stringify({
      ...document,
      catalog: { sha256: "old-catalog" },
    });
    expect(parseRiftboundDeckJson(legacySerialized, catalog).document).toEqual(document);
  });

  it("rejects malformed JSON declarations instead of silently dropping them", () => {
    const malformed = JSON.stringify({
      ...document,
      declarations: { chosenChampionId: 123 },
    });

    expect(() => parseRiftboundDeckJson(malformed, catalog)).toThrow(
      "declarations.chosenChampionId must be a non-empty string",
    );
  });

  it("round-trips deterministic text using canonical and printing IDs", () => {
    const serialized = serializeRiftboundDeckText(document);
    const parsed = parseRiftboundDeckText(serialized, catalog);

    expect(parsed.warnings).toEqual([]);
    expect(parsed.document.declarations?.chosenChampionId).toBe(cards.champion.canonicalId);
    expect(serializeRiftboundDeckText(parsed.document)).toBe(serialized);
  });

  it("skips unknown cards with a warning instead of failing the whole list", () => {
    const parsed = parseRiftboundDeckText("[Main Deck]\n1 Test Unit\n1 Missing Card\n", catalog);
    expect(parsed.document.boards.mainDeck[0]).toEqual(entry(cards.unit, 1));
    expect(parsed.warnings.some((warning) => /Missing Card/.test(warning))).toBe(true);
  });

  it("rejects a list when no card can be resolved", () => {
    expect(() => parseRiftboundDeckText("[Main Deck]\n1 Missing Card\n", catalog)).toThrow(
      /Missing Card/,
    );
  });

  it("allows a unique name fallback with a warning and rejects ambiguous names", () => {
    const unique = parseRiftboundDeckText("[Main Deck]\n1 Test Unit\n", catalog);
    expect(unique.document.boards.mainDeck[0]).toEqual(entry(cards.unit, 1));
    expect(unique.warnings).toHaveLength(1);

    const ambiguousCatalog: RiftboundCatalog = {
      ...catalog,
      cards: [...catalog.cards, card("unit-3", "Test Unit", "unit", "006")],
    };
    expect(() => parseRiftboundDeckText("[Main Deck]\n1 Test Unit\n", ambiguousCatalog)).toThrow(
      RiftboundDeckParseError,
    );
  });

  it("does not add executable rule fields to interchange output", () => {
    const output = `${serializeRiftboundDeckJson(document)}${serializeRiftboundDeckText(document)}`;
    for (const forbidden of ["Ability", "Effect", "Trigger", "Target", "legalAction", "prompt"]) {
      expect(output).not.toContain(forbidden);
    }
  });
});

// Current Tournament Rules 601.1.c and Rules Hub (September 18, 2026).
describe("official Constructed policy in deck registration", () => {
  it.each(Array.from({ length: 11 }, (_, n) => n))("accepts a %i-card sideboard", (quantity) => {
    const boards = { ...completeBoards, sideboard: quantity ? [entry(cards.unit, quantity)] : [] };
    expect(inspectRiftboundDeckStructure(boards, catalog)).not.toContainEqual(
      expect.objectContaining({ code: "SIDEBOARD_COUNT" }),
    );
  });
  it("accepts a main-deck card in the sideboard without a board type error", () => {
    expect(
      inspectRiftboundDeckStructure(
        { ...completeBoards, sideboard: [entry(cards.unit, 1)] },
        catalog,
      ),
    ).not.toContainEqual(
      expect.objectContaining({ code: "BOARD_TYPE_MISMATCH", board: "sideboard" }),
    );
  });
  it.each([cards.legend, cards.rune, cards.battlefield])(
    "rejects non-main card $name in the sideboard",
    (card) => {
      expect(
        inspectRiftboundDeckStructure({ ...completeBoards, sideboard: [entry(card, 1)] }, catalog),
      ).toContainEqual(
        expect.objectContaining({ code: "BOARD_TYPE_MISMATCH", board: "sideboard" }),
      );
    },
  );
  it("counts the same full name across different canonical IDs and sideboard entries", () => {
    const other = {
      ...cards.unit,
      canonicalId: "reprinted-unit",
      name: cards.unit.name,
      printings: [{ ...cards.unit.printings[0]!, id: "reprinted-unit-standard" }],
    };
    const boards = { ...completeBoards, sideboard: [entry(other, 1)] };
    const issues = inspectRiftboundDeckStructure(boards, { cards: [...catalog.cards, other] });
    expect(issues).toContainEqual(
      expect.objectContaining({ code: "COPY_LIMIT", canonicalId: cards.unit.canonicalId }),
    );
  });
  it("requires three differently named battlefields, even across printings", () => {
    expect(inspectRiftboundDeckStructure(completeBoards, catalog)).toContainEqual(
      expect.objectContaining({ code: "BATTLEFIELD_DUPLICATE" }),
    );
    const other = {
      ...cards.battlefield,
      canonicalId: "alternate-field",
      printings: [{ ...cards.battlefield.printings[0]!, id: "alternate-field-standard" }],
    };
    expect(
      inspectRiftboundDeckStructure(
        { ...completeBoards, battlefields: [entry(cards.battlefield, 1), entry(other, 1)] },
        { cards: [...catalog.cards, other] },
      ),
    ).toContainEqual(expect.objectContaining({ code: "BATTLEFIELD_DUPLICATE" }));
  });
  for (const board of ["mainDeck", "sideboard"] as const)
    it(`checks banned cards in the registered ${board} while allowing them in the bench`, () => {
      const banned = { ...cards.unit, name: "Called Shot", canonicalId: "called-shot" };
      const extended = { cards: [...catalog.cards, banned] };
      const boards = { ...completeBoards, [board]: [entry(banned, 1)], bench: [entry(banned, 1)] };
      const issues = inspectRiftboundDeckRegistration(
        boards,
        cards.champion.canonicalId,
        extended,
        "standard",
      ).filter((i) => i.code === "BANNED_CARD");
      expect(issues).toEqual([
        expect.objectContaining({
          board,
          canonicalId: banned.canonicalId,
          message: "Banned in standard: Called Shot",
        }),
      ]);
      expect(
        inspectRiftboundDeckRegistration(boards, cards.champion.canonicalId, extended),
      ).not.toContainEqual(expect.objectContaining({ code: "BANNED_CARD" }));
    });
  it("applies the event ban list to Hourglass in a registered 2v2 sideboard", () => {
    const gear = { ...cards.unit, name: "Zhonya’s Hourglass", canonicalId: "hourglass" };
    const extended = { cards: [...catalog.cards, gear] };
    const boards = { ...completeBoards, sideboard: [entry(gear, 1)] };
    const issue = expect.objectContaining({ code: "BANNED_CARD", board: "sideboard" });
    const champion = cards.champion.canonicalId;
    expect(inspectRiftboundDeckRegistration(boards, champion, extended, "2v2")).toContainEqual(
      issue,
    );
    expect(
      inspectRiftboundDeckRegistration(boards, champion, extended, "2v2", "2026-09-18"),
    ).not.toContainEqual(issue);
  });
  it("applies the additional legend ban only when checking 2v2 registration", () => {
    const legend = { ...cards.legend, name: "Wuju Bladesman, Starter" },
      extended = {
        cards: [...catalog.cards.filter((c) => c.canonicalId !== legend.canonicalId), legend],
      };
    expect(
      inspectRiftboundDeckRegistration(
        completeBoards,
        cards.champion.canonicalId,
        extended,
        "standard",
      ),
    ).not.toContainEqual(expect.objectContaining({ code: "BANNED_CARD" }));
    expect(
      inspectRiftboundDeckRegistration(completeBoards, cards.champion.canonicalId, extended, "2v2"),
    ).toContainEqual(expect.objectContaining({ code: "BANNED_CARD", board: "legend" }));
  });
});
