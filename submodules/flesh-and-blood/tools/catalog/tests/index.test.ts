import { pendingReleases } from "../src/release-eligibility.ts";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  hydrateFleshAndBloodCatalog,
  hydrateFleshAndBloodCatalogParts,
  type FleshAndBloodRawSnapshot,
} from "@tcg/flesh-and-blood-types/catalog";
import { hydrateFleshAndBloodCatalogSourceParts } from "../../../packages/types/src/catalog-defaults.ts";

import { checkedCachedSnapshot } from "../src/refresh-snapshot.ts";
import {
  assertNoCatalogRemovals,
  auditFleshAndBloodCatalog,
  catalogFromSnapshot,
  compactFleshAndBloodCatalog,
  diffFleshAndBloodCatalogs,
  extractFleshAndBloodTranslations,
  fabCubeImageSourcesFromSnapshot,
  fleshAndBloodAssetPrintingsFromManifest,
  FleshAndBloodCatalogError,
  normalizeFabCubeCatalog,
  splitFleshAndBloodCatalog,
  verifyFleshAndBloodTranslationCatalog,
} from "../src/index.ts";

const rawSet = {
  unique_id: "set-001",
  id: "WTR",
  name: "Welcome to Rathe",
  printings: [
    { initial_release_date: "2019-10-11T00:00:00.000Z" },
    { initial_release_date: "2019-10-18T00:00:00.000Z" },
  ],
};

const rawCard = {
  unique_id: "card-001",
  name: "Romping Club",
  color: "",
  pitch: "",
  cost: "",
  power: "4",
  defense: "",
  health: "",
  intelligence: "",
  arcane: "",
  types: ["Brute", "Weapon", "Club", "2H"],
  traits: [],
  card_keywords: [],
  abilities_and_effects: ["Once per Turn Action"],
  ability_and_effect_keywords: ["Attack"],
  granted_keywords: [],
  removed_keywords: [],
  interacts_with_keywords: [],
  functional_text: "**Once per Turn Action** - {r}{r}: **Attack**",
  functional_text_plain: "Once per Turn Action - {r}{r}: Attack",
  type_text: "Brute Weapon - Club (2H)",
  played_horizontally: false,
  blitz_legal: true,
  cc_legal: true,
  commoner_legal: true,
  ll_legal: true,
  silver_age_legal: true,
  blitz_living_legend: false,
  cc_living_legend: false,
  blitz_banned: false,
  cc_banned: false,
  commoner_banned: false,
  ll_banned: false,
  silver_age_banned: false,
  upf_banned: false,
  blitz_suspended: false,
  cc_suspended: false,
  commoner_suspended: false,
  ll_restricted: false,
  printings: [
    {
      unique_id: "printing-001",
      set_printing_unique_id: "art-001",
      id: "WTR003",
      set_id: "WTR",
      edition: "A",
      foiling: "S",
      rarity: "C",
      expansion_slot: false,
      artists: ["Artist"],
      art_variations: [],
      flavor_text: "",
      flavor_text_plain: "",
      image_url: "https://example.com/wtr003.png",
      image_rotation_degrees: 0,
      tcgplayer_product_id: "225104",
      tcgplayer_url: "https://www.tcgplayer.com/product/225104",
    },
    {
      unique_id: "printing-002",
      set_printing_unique_id: "art-001",
      id: "WTR003",
      set_id: "WTR",
      edition: "U",
      foiling: "R",
      rarity: "C",
      expansion_slot: false,
      artists: ["Artist"],
      art_variations: [],
      flavor_text: "",
      flavor_text_plain: "",
      image_url: "https://example.com/wtr003.png",
      image_rotation_degrees: 0,
      tcgplayer_product_id: "225104",
      tcgplayer_url: "https://www.tcgplayer.com/product/225104",
    },
  ],
};

const rawSnapshotPayload = {
  cards: [rawCard],
  sets: [rawSet],
  totalCards: 1,
  totalSets: 1,
};

const rawSnapshot: FleshAndBloodRawSnapshot = {
  schemaVersion: 2,
  source: "fab-cube",
  sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
  sourceRef: "test-ref",
  sourceVersion: "a".repeat(40),
  locale: "en-US",
  fetchedAt: "2026-07-29T08:00:00.000Z",
  artifacts: [],
  sha256: createHash("sha256").update(JSON.stringify(rawSnapshotPayload)).digest("hex"),
  payload: rawSnapshotPayload,
};

function assetPrintings(
  entries: ReadonlyArray<readonly [printingId: string, cardCanonicalId: string, hash: string]>,
) {
  return fleshAndBloodAssetPrintingsFromManifest({
    schemaVersion: 4,
    printings: Object.fromEntries(
      entries.map(([printingId, cardCanonicalId, hash]) => [
        printingId,
        {
          cardCanonicalId,
          boardPath: `fab/assets/board/${hash}.webp`,
          fullPath: `fab/assets/full/${hash}.webp`,
        },
      ]),
    ),
  });
}

describe("Tournament release and rarity checks", () => {
  function normalize(
    date: string,
    variants: [string, string, string][],
    options: { cc_banned?: boolean; ll_restricted?: boolean } = {},
  ) {
    const cards = [
      {
        ...rawCard,
        ...options,
        printings: variants.map(([set_id, id, rarity], i) => ({
          ...rawCard.printings[0],
          unique_id: "edition-" + i,
          set_id,
          id,
          rarity,
        })),
      },
    ];
    const sets = [...new Set(variants.map(([id]) => id))].map((id) =>
      id === "WTR"
        ? rawSet
        : {
            unique_id: "set-" + id,
            id,
            name: id,
            printings: [{ initial_release_date: id === "ABC" ? "2027-07-12T00:00:00.000Z" : null }],
          },
    );
    const data = normalizeFabCubeCatalog(
      { cards, sets },
      { ...rawSnapshot, fetchedAt: date + "T00:00:00.000Z" },
    );
    return { flags: data.cards[0].legalities, sets: data.sets, data };
  }

  it.each([
    ["OBK", "2027-02-12"],
    ["SLV", "2027-02-05"],
    ["SFC", "2027-02-05"],
    ["AMG", "2027-02-05"],
    ["MPB", "2027-04-02"],
    ["ABC", "2027-07-12"],
  ])("holds %s until the first release while keeping bans and copy limits", (set, date) => {
    const row: [string, string, string] = [set, set + "001", "R"];
    const { flags, sets } = normalize("2026-12-20", [row], {
      cc_banned: true,
      ll_restricted: true,
    });
    expect(sets[0].releaseDate).toBe(date + "T00:00:00.000Z");
    expect(Object.values(flags).every((f) => !f.legal)).toBe(true);
    expect(flags.cc.banned).toBe(true);
    expect(flags.ll.restricted).toBe(true);
    const released = normalize(date, [row], { cc_banned: true, ll_restricted: true }).flags;
    expect(released.cc.legal).toBe(true);
    expect(released.cc.banned).toBe(true);
    expect(released.ll.restricted).toBe(true);
    expect(released.silverAge.legal).toBe(true);
  });

  it.each([
    ["SBA", "2026-06-05"],
    ["SBL", "2026-06-05"],
    ["SBZ", "2026-06-05"],
    ["SGB", "2026-06-05"],
    ["SLY", "2026-06-05"],
    ["SPW", "2026-10-30"],
  ])("fills the missing %s retail date", (code, date) => {
    expect(normalize("2026-12-20", [[code, code + "001", "R"]]).sets[0].releaseDate).toBe(
      date + "T00:00:00.000Z",
    );
  });

  it.each([
    ["MPW", "2026-07-08", "2026-08-07"],
    ["AMA", "2026-09-25", "2026-09-18"],
    ["AZS", "2026-05-29", "2026-05-29"],
    ["MPW", "2026-08-14", "2026-08-14"],
  ])("corrects only the reviewed %s date %s", (code, reported, expected) => {
    const date = reported + "T00:00:00.000Z";
    const data = normalizeFabCubeCatalog(
      {
        cards: [
          { ...rawCard, printings: [{ ...rawCard.printings[0], set_id: code, id: code + "001" }] },
        ],
        sets: [{ ...rawSet, id: code, printings: [{ initial_release_date: date }] }],
      },
      { ...rawSnapshot, fetchedAt: "2026-12-20T00:00:00.000Z" },
    );
    expect(data.sets[0].releaseDate).toBe(expected + "T00:00:00.000Z");
  });

  it("blocks a stale preview flag and lists the actual first release for a review", () => {
    const { data } = normalize("2026-12-20", [
      ["OBK", "OBK006", "V"],
      ["AMG", "AMG001", "M"],
    ]);
    expect(pendingReleases(data)).toEqual({
      snapshotDay: "2026-12-20",
      checked: 1,
      undated: [],
      pending: [{ slug: "romping-club", scope: "debut", day: "2027-02-05" }],
    });
    data.cards[0].legalities.blitz.legal = true;
    expect(() => pendingReleases(data)).toThrow(/Unreleased/);
  });

  it("reports a later change of rarity and an undated legacy product separately", () => {
    const { data } = normalize("2026-12-20", [
      ["LGS", "LGS999", "P"],
      ["OBK", "OBK001", "R"],
    ]);
    expect(pendingReleases(data)).toMatchObject({
      undated: ["LGS"],
      pending: [{ scope: "silverAge", day: "2027-02-12" }],
    });
    data.cards[0].legalities.silverAge.legal = true;
    expect(() => pendingReleases(data)).toThrow(/Silver Age/);
  });

  it("uses the first eligible product and does not treat an announced promo as a release", () => {
    const promo: [string, string, string] = ["JDG", "JDG093", "P"];
    const main: [string, string, string] = ["OBK", "OBK089", "B"];
    const starter: [string, string, string] = ["SFC", "SFC001", "R"];
    expect(normalize("2027-02-04", [main, promo, starter]).flags.blitz.legal).toBe(false);
    expect(normalize("2027-02-05", [starter, main, promo]).flags.blitz.legal).toBe(true);
    expect(normalize("2027-02-05", [main, ["WTR", "WTR003", "C"]]).flags.cc.legal).toBe(true);
    expect(normalize("2027-02-05", [main, ["FAB", "FAB525", "P"]]).flags.cc.legal).toBe(false);
    expect(normalize("2027-02-12", [main, ["FAB", "FAB525", "P"]]).flags.cc.legal).toBe(true);
  });

  it("waits for the first qualifying rarity without removing an existing printing from other formats", () => {
    const printings: [string, string, string][] = [
      ["WTR", "WTR003", "S"],
      ["OBK", "OBK089", "R"],
    ];
    const before = normalize("2027-02-11", printings).flags;
    expect(before.cc.legal).toBe(true);
    expect(before.silverAge.legal).toBe(false);
    expect(normalize("2027-02-12", printings).flags.silverAge.legal).toBe(true);
  });

  it.each([
    ["T", true],
    ["B", true],
    ["C", true],
    ["R", true],
    ["S", false],
    ["M", false],
    ["P", false],
  ] as const)("applies the Silver Age rarity rule to %s", (rarity, allowed) => {
    const { flags } = normalize("2026-12-20", [["WTR", "WTR003", rarity]]);
    expect(flags.silverAge.legal).toBe(allowed);
    expect(flags.blitz.legal).toBe(true);
  });
});

describe("Flesh and Blood catalog parser", () => {
  it.each([
    ["X", 1, 0],
    ["XX", 2, 0],
    ["XXX", 3, 0],
    ["X1", 1, 1],
    ["X3", 1, 3],
  ] as const)("preserves the printed cost %s in the source identity", (cost, multiplier, fixed) => {
    const catalog = normalizeFabCubeCatalog(
      { ...rawSnapshotPayload, cards: [{ ...rawCard, cost }] },
      rawSnapshot,
    );
    const parts = splitFleshAndBloodCatalog(catalog);
    expect(parts.cardData.cards[0]).toMatchObject({ cost: fixed, costXMultiplier: multiplier });
    const joined = hydrateFleshAndBloodCatalogSourceParts(parts.cardData, parts.printingData);
    expect(joined.cards[0]).toMatchObject({ cost: fixed, costXMultiplier: multiplier });
  });

  it("reports unsupported X notation instead of discarding a printed cost", () => {
    expect(() =>
      normalizeFabCubeCatalog(
        { ...rawSnapshotPayload, cards: [{ ...rawCard, cost: "XX?" }] },
        rawSnapshot,
      ),
    ).toThrow(/printed cost/);
  });

  it("normalizes a The FAB Cube payload into a catalog", () => {
    const catalog = normalizeFabCubeCatalog(
      rawSnapshot.payload,
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
      fleshAndBloodAssetPrintingsFromManifest({
        schemaVersion: 4,
        printings: {
          "printing-001": {
            cardCanonicalId: "card-001",
            boardPath: `fab/assets/board/${"a".repeat(64)}.webp`,
            fullPath: `fab/assets/full/${"b".repeat(64)}.webp`,
          },
        },
      }),
    );

    expect(catalog.cards).toHaveLength(1);
    expect(catalog.sets).toHaveLength(1);
    expect(catalog.sets[0]?.releaseDate).toBe("2019-10-11T00:00:00.000Z");

    const card = catalog.cards[0]!;
    expect(card.canonicalId).toBe("card-001");
    expect(card.slug).toBe("romping-club");
    expect(card.name).toBe("Romping Club");
    expect(card.power).toBe(4);
    expect(card.types).toEqual(["Brute", "Weapon", "Club", "2H"]);
    expect(card.typeText).toBe("Brute Weapon - Club (2H)");
    expect(card.legalities.cc.legal).toBe(true);
    expect(card.legalities.cc.banned).toBe(false);

    expect(card.printings).toHaveLength(2);
    const [standard, rainbow] = card.printings;
    expect(standard?.finish).toBe("S");
    expect(standard?.edition).toBe("A");
    expect(standard?.artId).toBe("art-001");
    expect(standard?.setPrintingId).toBe("art-001");
    expect(standard?.artists).toEqual(["Artist"]);
    expect(standard?.locale).toBe("en-US");
    expect(standard?.externalIds?.tcgPlayer).toBe("225104");
    expect(standard?.externalIds?.fabCube).toBe("printing-001");
    expect(standard?.imageUrl).toBe(
      `https://cdn.tcg.online/public/fab/assets/full/${"b".repeat(64)}.webp`,
    );
    expect(standard?.boardImageUrl).toBe(
      `https://cdn.tcg.online/public/fab/assets/board/${"a".repeat(64)}.webp`,
    );
    expect(rainbow?.imageUrl).toBe("");
    expect(rainbow?.boardImageUrl).toBe("");
    expect(rainbow?.finish).toBe("R");
    expect(rainbow?.edition).toBe("U");
    expect(rainbow?.artId).toBe("art-001");
    expect(standard?.id).not.toBe(rainbow?.id);
  });

  it("removes pre-reset Blitz bans and retirements only from reviewed 2026 snapshots", () => {
    const blitz = (
      fetchedAt: string,
      sourceVersion = "f30ed316a87721f16cdbf6c4dda539290d362f2d",
      eligible = true,
    ) =>
      normalizeFabCubeCatalog(
        {
          cards: [
            { ...rawCard, blitz_legal: eligible, blitz_banned: true, blitz_living_legend: true },
          ],
          sets: [rawSet],
        },
        { ...rawSnapshot, sourceVersion, fetchedAt },
      ).cards[0]?.legalities.blitz;
    const before = { banned: true, livingLegend: true, legal: true };
    expect(blitz("2025-12-31T23:59:59Z")).toMatchObject(before);
    expect(blitz("2026-01-01T00:00:00Z")).toMatchObject({
      banned: false,
      livingLegend: false,
      legal: true,
    });
    expect(blitz("2026-09-10T00:00:00Z", undefined, false)?.legal).toBe(false);
    expect(blitz("2026-12-01T00:00:00Z", "a".repeat(40))).toMatchObject(before);
  });

  it("limits the missed October 26 changes to the verified Cube snapshots and pitches", () => {
    const normalize = (
      name: string,
      pitch: string,
      sourceVersion = "f30ed316a87721f16cdbf6c4dda539290d362f2d",
      fetchedAt = "2026-11-30T05:00:55.000Z",
    ) => {
      const row = {
        ...rawCard,
        name,
        pitch,
        cc_banned: name !== "Traverse the Universe",
        silver_age_banned: true,
      };
      return normalizeFabCubeCatalog(
        { cards: [row], sets: [rawSet] },
        { ...rawSnapshot, sourceVersion, fetchedAt },
      ).cards.find((card) => card.name === name)?.legalities;
    };
    expect(normalize("Traverse the Universe", "")?.cc.banned).toBe(true);
    for (const pitch of ["1", "2", "3"]) {
      expect(normalize("Entwine Lightning", pitch)?.cc.banned).toBe(false);
      expect(normalize("Orb-Weaver Spinneret", pitch)?.cc.banned).toBe(pitch === "1");
      expect(normalize("Absorb in Aether", pitch)?.silverAge.banned).toBe(false);
      expect(normalize("Absorb in Aether", pitch)?.cc.banned).toBe(true);
    }
    expect(normalize("Traverse the Universe", "", "a".repeat(40))?.cc.banned).toBe(false);
    expect(normalize("Entwine Lightning", "1", undefined, "2026-10-25T00:00:00Z")?.cc.banned).toBe(
      true,
    );
    expect(normalize("Chane", "", "a".repeat(40), "2027-02-05T00:00:00Z")?.silverAge.legal).toBe(
      false,
    );
    expect(normalize("Briar", "", "a".repeat(40), "2027-02-05T00:00:00Z")?.silverAge.legal).toBe(
      true,
    );
  });

  it("distinguishes seasonal benching from a ban and respects updated source legalities", () => {
    const overrideCard = (
      uniqueId: string,
      name: string,
      flags: Partial<{
        cc_banned: boolean;
        silver_age_legal: boolean;
      }>,
    ) => ({
      ...rawCard,
      unique_id: uniqueId,
      name,
      printings: rawCard.printings.map((printing, index) => ({
        ...printing,
        unique_id: `${uniqueId}-printing-${index + 1}`,
        set_printing_unique_id: `${uniqueId}-art-${index + 1}`,
      })),
      ...flags,
    });
    const catalog = normalizeFabCubeCatalog(
      {
        cards: [
          overrideCard("card-entwine", "Entwine Lightning", { cc_banned: false }),
          overrideCard("card-brand", "Brand with Cinderclaw", { cc_banned: true }),
          overrideCard("card-briar", "Briar", { silver_age_legal: true }),
        ],
        sets: [rawSet],
      },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-09-18T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
    );

    const entwine = catalog.cards.find((card) => card.name === "Entwine Lightning");
    expect(entwine?.legalities.cc.banned).toBe(false);
    expect(entwine?.legalities.blitz.banned).toBe(false);

    const brand = catalog.cards.find((card) => card.name === "Brand with Cinderclaw");
    expect(brand?.legalities.cc.banned).toBe(true);
    expect(brand?.legalities.cc.legal).toBe(true);

    const briar = catalog.cards.find((card) => card.name === "Briar");
    expect(briar?.legalities.silverAge.legal).toBe(false);
    expect(briar?.legalities.silverAge.banned).toBe(false);
    expect(briar?.legalities.blitz.legal).toBe(true);
  });

  it("keeps snapshot unique_ids whose printings array is still empty", () => {
    const unpublished = {
      ...rawCard,
      unique_id: "unpublished-001",
      name: "Rise to the Challenge",
      color: "Red",
      pitch: "1",
      types: ["Brute", "Block"],
      type_text: "Brute Block",
      functional_text: "",
      functional_text_plain: "",
      printings: [],
    };
    const catalog = normalizeFabCubeCatalog(
      { cards: [unpublished], sets: [rawSet], totalCards: 1, totalSets: 1 },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-09-11T00:00:00.000Z",
        sha256: "b".repeat(64),
      },
      fleshAndBloodAssetPrintingsFromManifest({ schemaVersion: 4, printings: {} }),
    );

    expect(catalog.cards).toHaveLength(1);
    expect(catalog.cards[0]).toMatchObject({
      canonicalId: "unpublished-001",
      name: "Rise to the Challenge",
      slug: "rise-to-the-challenge-red",
      pitch: "1",
      printings: [],
    });
    const { cardData, printingData } = splitFleshAndBloodCatalog(catalog);
    expect(printingData.printingsByCanonicalId["unpublished-001"]).toEqual([]);
    expect(
      hydrateFleshAndBloodCatalogSourceParts(cardData, printingData).cards[0]?.canonicalId,
    ).toBe("unpublished-001");
  });

  it("admits official IAR release-note identities that Cube has not published yet", () => {
    const malice = {
      ...rawCard,
      unique_id: "malice-001",
      name: "Malice, Domina of the Dead",
      types: ["Shadow", "Necromancer", "Hero"],
      type_text: "Shadow Necromancer Hero",
      printings: [],
    };
    const catalog = normalizeFabCubeCatalog(
      { cards: [malice], sets: [rawSet], totalCards: 1, totalSets: 1 },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-09-11T00:00:00.000Z",
        sha256: "b".repeat(64),
      },
    );

    expect(catalog.cards.map((card) => card.name).sort()).toEqual([
      "Clambering Corpses",
      "Malice, Domina of the Dead",
      "Otherworldly Ossuary",
    ]);
    expect(catalog.cards.find((card) => card.name === "Clambering Corpses")).toMatchObject({
      canonicalId: "2vfyA32UrTDEvWN89DzbY",
      slug: "clambering-corpses-blue",
      pitch: "3",
      power: 1,
      defense: 3,
      printings: [],
    });
    expect(catalog.cards.find((card) => card.name === "Otherworldly Ossuary")).toMatchObject({
      canonicalId: "yZVKqsVG5nMJ5jkmz466z",
      slug: "otherworldly-ossuary-blue",
      pitch: "3",
      cost: 1,
      defense: 3,
      printings: [],
    });
  });

  it("rejects invented or mismatched asset-manifest paths", () => {
    expect(() =>
      fleshAndBloodAssetPrintingsFromManifest({
        schemaVersion: 4,
        printings: {
          "printing-001": {
            cardCanonicalId: "card-001",
            boardPath: `fab/assets/board/${"a".repeat(64)}.webp`,
            fullPath: "fab/printings/printing-001/full.webp",
          },
        },
      }),
    ).toThrow(FleshAndBloodCatalogError);

    const mismatched = fleshAndBloodAssetPrintingsFromManifest({
      schemaVersion: 4,
      printings: {
        "printing-001": {
          cardCanonicalId: "another-card",
          boardPath: `fab/assets/board/${"b".repeat(64)}.webp`,
          fullPath: `fab/assets/full/${"c".repeat(64)}.webp`,
        },
      },
    });
    expect(() =>
      normalizeFabCubeCatalog(
        rawSnapshot.payload,
        {
          source: "fab-cube",
          sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
          sourceRef: "test-ref",
          sourceVersion: "a".repeat(40),
          locale: "en-US",
          fetchedAt: "2026-07-29T08:00:00.000Z",
          sha256: "a".repeat(64),
        },
        mismatched,
      ),
    ).toThrow("belongs to another-card, not card-001");
  });

  it("round-trips canonical catalog defaults through the sparse JSON contract", () => {
    const catalog = catalogFromSnapshot(
      rawSnapshot,
      assetPrintings([["printing-001", "card-001", "1".repeat(64)]]),
    );
    const compact = JSON.parse(JSON.stringify(compactFleshAndBloodCatalog(catalog)));
    const card = compact.cards[0]!;
    const printing = card.printings[0]!;

    expect(card).not.toHaveProperty("traits");
    expect(card).not.toHaveProperty("playedHorizontally");
    expect(card).not.toHaveProperty("grantedKeywords");
    expect(card).not.toHaveProperty("legalities");
    expect(printing).not.toHaveProperty("artVariationIds");
    expect(printing).not.toHaveProperty("imageRotationDegrees");
    const hydrated = hydrateFleshAndBloodCatalog(compact);
    expect(hydrated.cards[0]).toMatchObject({
      canonicalId: "card-001",
      slug: "romping-club",
      name: "Romping Club",
      typeText: "Brute Weapon - Club (2H)",
    });
    expect(hydrated.cards[0]).not.toHaveProperty("power");
    expect(hydrated.cards[0]).not.toHaveProperty("types");
    expect(hydrated.cards[0]).not.toHaveProperty("abilitiesAndEffects");
  });

  it("round-trips independently loadable card and printing catalog shards", () => {
    const catalog = catalogFromSnapshot(
      rawSnapshot,
      assetPrintings([["printing-001", "card-001", "1".repeat(64)]]),
    );
    const { cardData, printingData } = splitFleshAndBloodCatalog(catalog);

    expect(cardData.cards[0]).not.toHaveProperty("printings");
    expect(printingData.printingsByCanonicalId["card-001"]).toHaveLength(
      catalog.cards[0]?.printings.length,
    );
    const hydrated = hydrateFleshAndBloodCatalogParts(cardData, printingData);
    expect(hydrated.cards[0]).not.toHaveProperty("power");
    expect(hydrated.cards[0]).not.toHaveProperty("types");
    expect(hydrated.cards[0]).not.toHaveProperty("abilitiesAndEffects");
    expect(hydrateFleshAndBloodCatalogSourceParts(cardData, printingData)).toEqual(catalog);
    expect(() =>
      hydrateFleshAndBloodCatalogParts(cardData, {
        ...printingData,
        catalogSha256: "different-source",
      }),
    ).toThrow("do not describe the same source");
  });

  it("normalizes hybrid card-pool supertype alternatives", () => {
    const catalog = normalizeFabCubeCatalog(
      {
        cards: [
          {
            ...rawCard,
            unique_id: "hybrid-001",
            name: "Hybrid Attack",
            types: ["Assassin", "Ninja", "Action", "Attack"],
            type_text: "Assassin / Ninja Action - Attack",
          },
        ],
        sets: [rawSet],
      },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
    );

    expect(catalog.cards[0]?.supertypeSets).toEqual([["Assassin"], ["Ninja"]]);
  });

  it("uses printed type text when an upstream primary-type array contradicts it", () => {
    const catalog = normalizeFabCubeCatalog(
      {
        cards: [
          {
            ...rawCard,
            unique_id: "instant-001",
            types: ["Lightning", "Wizard", "Action"],
            type_text: "Lightning Wizard Instant",
          },
        ],
        sets: [rawSet],
      },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
    );

    expect(catalog.cards[0]?.types).toEqual(["Lightning", "Wizard", "Instant"]);
  });

  it.each(["BRdKgPG6pJk8pGT7CWCpB", "kLgnHP8nHtnMwHfqN9zkp", "Mbrg9P78qm9PGCdPLbncD"])(
    "corrects Comet Collision metadata when upstream still reports Instant (%s)",
    (canonicalId) => {
      const catalog = normalizeFabCubeCatalog(
        {
          cards: [
            {
              ...rawCard,
              unique_id: canonicalId,
              name: "Comet Collision",
              types: ["Lightning", "Wizard", "Instant"],
              type_text: "Lightning Wizard Instant",
            },
          ],
          sets: [rawSet],
        },
        {
          source: "fab-cube",
          sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
          sourceRef: "test-ref",
          sourceVersion: "a".repeat(40),
          locale: "en-US",
          fetchedAt: "2026-07-29T08:00:00.000Z",
          sha256: "a".repeat(64),
        },
      );

      expect(catalog.cards[0]).toMatchObject({
        types: ["Lightning", "Wizard", "Action"],
        typeText: "Lightning Wizard Action",
      });
    },
  );

  it("includes pitch color in the slug for colored cards", () => {
    const payload = {
      cards: [
        {
          ...rawCard,
          unique_id: "card-002",
          name: "Overpower",
          color: "Yellow",
          pitch: "2",
          types: ["Warrior", "Attack Reaction"],
        },
      ],
      sets: [rawSet],
    };

    const catalog = normalizeFabCubeCatalog(payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });

    expect(catalog.cards).toHaveLength(1);
    expect(catalog.cards[0]?.slug).toBe("overpower-yellow");
  });

  it("preserves printings with missing image URLs for metadata validation", () => {
    const payload = {
      cards: [
        {
          ...rawCard,
          printings: [
            {
              ...rawCard.printings[0],
              image_url: null,
            },
          ],
        },
      ],
      sets: [rawSet],
    };

    const catalog = normalizeFabCubeCatalog(payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });

    expect(catalog.cards).toHaveLength(1);
    expect(catalog.cards[0]?.printings[0]?.imageUrl).toBe("");
    expect(auditFleshAndBloodCatalog(catalog).missingImagePrintingIds).toEqual(["printing-001"]);
  });

  it("preserves source quality order before replacing URLs with the first-party CDN", () => {
    const catalog = normalizeFabCubeCatalog(
      {
        cards: [
          {
            ...rawCard,
            printings: [
              {
                ...rawCard.printings[0],
                unique_id: "thumbnail-printing",
                image_url: "https://source.example/media/images/WTR003.webp",
              },
              {
                ...rawCard.printings[1],
                unique_id: "large-printing",
                image_url: "https://source.example/media/cards/large/WTR003.webp",
              },
            ],
          },
        ],
        sets: [rawSet],
      },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
      assetPrintings([
        ["large-printing", "card-001", "d".repeat(64)],
        ["thumbnail-printing", "card-001", "e".repeat(64)],
      ]),
    );

    expect(catalog.cards[0]?.printings.map((printing) => printing.id)).toEqual([
      "large-printing",
      "thumbnail-printing",
    ]);
    expect(catalog.cards[0]?.printings[0]?.imageUrl).toBe(
      `https://cdn.tcg.online/public/fab/assets/full/${"d".repeat(64)}.webp`,
    );
  });

  it("derives set stubs for sets referenced by cards but missing from the source", () => {
    const payload = {
      cards: [rawCard],
      sets: [],
    };

    const catalog = normalizeFabCubeCatalog(payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });

    expect(catalog.sets).toHaveLength(1);
    expect(catalog.sets[0]?.id).toBe("WTR");
  });

  it("validates and normalizes from a raw snapshot", () => {
    const catalog = catalogFromSnapshot(rawSnapshot);
    expect(catalog.cards).toHaveLength(1);
    expect(catalog.provenance.source).toBe("fab-cube");
  });

  it("throws when snapshot SHA-256 does not match", () => {
    const tampered = {
      ...rawSnapshot,
      sha256: "b".repeat(64),
    };
    expect(() => catalogFromSnapshot(tampered)).toThrow(FleshAndBloodCatalogError);
  });

  it("classifies shared source images without deleting valid printings", () => {
    const catalog = normalizeFabCubeCatalog(
      rawSnapshot.payload,
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
      assetPrintings([
        ["printing-001", "card-001", "f".repeat(64)],
        ["printing-002", "card-001", "0".repeat(64)],
      ]),
    );
    const audit = auditFleshAndBloodCatalog(catalog);
    expect(audit.printingCount).toBe(2);
    expect(audit.uniqueSourceImageCount).toBe(2);
    expect(audit.printingsSharingSourceImages).toBe(0);
    expect(audit.crossCardArtworkGroups).toEqual({});
  });

  it("requires translation catalogs to cover the canonical catalog exactly", () => {
    const catalog = normalizeFabCubeCatalog(rawSnapshot.payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });
    const translations = extractFleshAndBloodTranslations(catalog);
    expect(() => verifyFleshAndBloodTranslationCatalog(translations, catalog)).not.toThrow();
    expect(() =>
      verifyFleshAndBloodTranslationCatalog(
        { ...translations, cards: [...translations.cards, translations.cards[0]!] },
        catalog,
      ),
    ).toThrow("Duplicate translated card identity");
  });

  it("allows partial non-English catalogs for cards not printed in that language", () => {
    const catalog = normalizeFabCubeCatalog(rawSnapshot.payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });
    const english = extractFleshAndBloodTranslations(catalog);
    expect(() =>
      verifyFleshAndBloodTranslationCatalog(
        {
          ...english,
          locale: "de-DE",
          provenance: english.provenance ? { ...english.provenance, locale: "de-DE" } : null,
          cards: [],
          sets: [],
        },
        catalog,
      ),
    ).not.toThrow();
  });

  it("normalizes Disease without retaining UPF metadata", () => {
    const catalog = normalizeFabCubeCatalog(
      {
        cards: [
          {
            ...rawCard,
            unique_id: "disease-001",
            types: ["Token", "Disease"],
            type_text: "Token - Disease",
          },
        ],
        sets: [rawSet],
      },
      {
        source: "fab-cube",
        sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
        sourceRef: "test-ref",
        sourceVersion: "a".repeat(40),
        locale: "en-US",
        fetchedAt: "2026-07-29T08:00:00.000Z",
        sha256: "a".repeat(64),
      },
    );

    expect(catalog.cards[0]?.types).toEqual(["Token", "Disease"]);
    expect(catalog.cards[0]?.legalities).not.toHaveProperty("upf");
  });

  it("diffs regenerated source against hydrated data without key-order noise", () => {
    const current = catalogFromSnapshot(rawSnapshot);
    const sparse = splitFleshAndBloodCatalog(current);
    const previous = hydrateFleshAndBloodCatalogSourceParts(
      JSON.parse(JSON.stringify(sparse.cardData)),
      JSON.parse(JSON.stringify(sparse.printingData)),
    );
    const report = diffFleshAndBloodCatalogs(previous, current);
    expect(report.changedCardIds).toEqual([]);
    expect(report.changedPrintingIds).toEqual([]);
    expect(report.changedStableIdentityCardIds).toEqual([]);
    expect(report.changedLegalityCardIds).toEqual([]);
  });

  it("allows additions and printing reordering, but rejects displaced or modified identities", () => {
    const base = catalogFromSnapshot(rawSnapshot);
    const card = base.cards[0]!;
    const printing = card.printings[0]!;
    const reprint = { ...printing, id: "another-printing" };
    const next = { ...base, cards: [{ ...card, printings: [reprint, ...card.printings] }] };
    const added = diffFleshAndBloodCatalogs(base, next);
    expect(added.addedPrintingIds).toEqual([reprint.id]);
    expect(added.changedStableIdentityCardIds).toEqual([]);
    expect(() => assertNoCatalogRemovals(added)).not.toThrow();
    for (const field of ["artId", "collectorNumber", "setCode"]) {
      const changed = {
        ...next,
        cards: [{ ...card, printings: [{ ...printing, [field]: "changed" }, reprint] }],
      };
      const moved = diffFleshAndBloodCatalogs(next, changed);
      expect(moved.changedStableIdentityCardIds).toEqual([card.canonicalId]);
      expect(() => assertNoCatalogRemovals(moved)).toThrow("stable identity change");
    }
  });

  it("requires the pinned commit, source, locale and payload digest for offline refresh", () => {
    const cached = { ...rawSnapshot, language: "english" };
    const check = (v: unknown) => checkedCachedSnapshot(v, "test-ref", "a".repeat(40), "english");
    expect(check(cached)).toEqual(cached);
    for (const key of ["sourceRef", "sourceUrl", "sourceVersion", "locale", "language"]) {
      expect(() => check({ ...cached, [key]: "b".repeat(40) })).toThrow();
    }
    expect(() => check({ ...cached, payload: {} })).toThrow("SHA-256");
  });

  it("reports and rejects stable identity removals", () => {
    const previous = normalizeFabCubeCatalog(rawSnapshot.payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });
    const next = { ...previous, cards: [] };
    const report = diffFleshAndBloodCatalogs(previous, next);

    expect(report.removedCardIds).toEqual(["card-001"]);
    expect(() => assertNoCatalogRemovals(report)).toThrow("explicit removal flag");
  });

  it("reports upstream image-source changes even when runtime CDN URLs stay stable", () => {
    const catalog = normalizeFabCubeCatalog(rawSnapshot.payload, {
      source: "fab-cube",
      sourceUrl: "https://github.com/the-fab-cube/flesh-and-blood-cards",
      sourceRef: "test-ref",
      sourceVersion: "a".repeat(40),
      locale: "en-US",
      fetchedAt: "2026-07-29T08:00:00.000Z",
      sha256: "a".repeat(64),
    });
    const nextSources = new Map(fabCubeImageSourcesFromSnapshot(rawSnapshot));
    nextSources.set("printing-001", "https://example.com/replaced.png");

    const report = diffFleshAndBloodCatalogs(catalog, catalog, {
      previous: fabCubeImageSourcesFromSnapshot(rawSnapshot),
      next: nextSources,
    });

    expect(report.changedImageSourcePrintingIds).toEqual(["printing-001"]);
  });
});
