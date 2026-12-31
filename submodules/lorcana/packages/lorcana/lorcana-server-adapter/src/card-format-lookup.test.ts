import { expect, test } from "bun:test";
import {
  getEffectiveDeckInkTypes,
  LORCANA_FORMATS,
  validateDeckForFormat,
} from "@tcg/lorcana-types";
import { readFileSync } from "node:fs";
import { cardsAuxKv } from "@tcg/lorcana-cards/data";
import { getLorcanaCardFormatLookup } from "./card-format-lookup";

import { validateDeckForLorcanaFormat } from "./deck-format-legality";

// GATHER THE PARTY; CR 1.2.1, 1.10.1.1 and 5.2.5.1.
const lookup = getLorcanaCardFormatLookup();
const inkRule = (ids: string[]) =>
  validateDeckForFormat(
    ids.map((cardId) => ({ cardId, quantity: 1 })),
    lookup,
    { ...LORCANA_FORMATS.infinity, minDeckSize: ids.length },
  ).rules.find((rule) => rule.kind === "INK_TYPES");

test("real catalog Hunny Sage permits other Hunny characters in different inks", () => {
  expect(inkRule(["JX3", "Fk5", "OKL", "dxV"])?.passed).toBe(true);
  expect(
    getEffectiveDeckInkTypes(
      ["JX3", "Fk5", "OKL", "dxV"].map((cardId) => ({ cardId, quantity: 1 })),
      lookup,
    ).toSorted(),
  ).toEqual(["amethyst", "sapphire"]);
});

test("Hunny inks count normally without Hunny Sage", () => {
  expect(inkRule(["Fk5", "OKL", "dxV"])?.passed).toBe(false);
});

test("Hunny Sage does not exempt an ordinary character", () => {
  expect(inkRule(["JX3", "0O9"])?.passed).toBe(false);
});

test("a zero-quantity Hunny Sage grants no deck permission", () => {
  expect(
    getEffectiveDeckInkTypes(
      [
        { cardId: "JX3", quantity: 0 },
        ...["Fk5", "OKL", "dxV"].map((cardId) => ({ cardId, quantity: 1 })),
      ],
      lookup,
    ).toSorted(),
  ).toEqual(["emerald", "ruby", "steel"]);
});

test("a complete sixty-card Hunny deck passes ordinary format rules through real metadata", () => {
  const deck = [
    "JX3",
    "Fk5",
    "OKL",
    "dxV",
    "K9Q",
    "FIF",
    "oju",
    "AWz",
    "ckw",
    "6c3",
    "m1n",
    "4I7",
    "NXy",
    "Es5",
    "7J0",
  ].map((cardId) => ({ cardId, quantity: 4 }));
  expect(validateDeckForFormat(deck, lookup, LORCANA_FORMATS.infinity).valid).toBe(true);
  expect(
    validateDeckForFormat(
      deck.filter((card) => card.cardId !== "JX3"),
      lookup,
      LORCANA_FORMATS.infinity,
    ).rules.find((rule) => rule.kind === "INK_TYPES")?.passed,
  ).toBe(false);
});

// CR 1.10.1.3. Deck rules apply to the full name across different printings.
test("Hunny Sage retains its deck rule on the iconic printing", () => {
  const iconic = cardsAuxKv.printingIdToShortId["set13-246-iconic"];
  expect(inkRule([iconic, "Fk5", "OKL", "dxV"])?.passed).toBe(true);
});

test("six Tail Wagger printings share one 99-copy allowance", () => {
  const ids = ["set3-04a", "set3-04b", "set3-04c", "set3-04d", "set3-04e", "set8-038"].map(
    (id) => cardsAuxKv.printingIdToShortId[id],
  );
  expect(new Set(ids).size).toBe(6);
  for (const id of ids) {
    expect(lookup(id)?.canonicalId).toBe("ci_kvV");
    expect(lookup(id)?.cardCopyLimit).toBe(99);
  }
  const check = (last: number) =>
    validateDeckForFormat(
      ids.map((cardId, index) => ({ cardId, quantity: index === 5 ? last : 19 })),
      lookup,
      LORCANA_FORMATS.infinity,
    ).rules.find((rule) => rule.kind === "CARD_QUANTITY");
  expect(check(4)?.passed).toBe(true);
  expect(check(5)?.passed).toBe(false);
});

// CR 1.10.1.1 and the 3 November 2026 Constructed format update.
// A card can rotate out without being on that format's ban list.
test("Core and Infinity apply their own bans and preserve historical eligibility", () => {
  const check = (id: string, format: keyof typeof LORCANA_FORMATS) =>
    Object.fromEntries(
      validateDeckForLorcanaFormat(format, [{ cardId: id, quantity: 1 }]).rules.map((rule) => [
        rule.kind,
        rule.passed,
      ]),
    );
  expect(check("ph9", "core-constructed")).toMatchObject({ CARD_SET: true, BANNED_CARD: false });
  expect(check("ph9", "infinity")).toMatchObject({ CARD_SET: true, BANNED_CARD: true });
  expect(check("ph9", "attack-of-the-vine")).toMatchObject({ CARD_SET: true, BANNED_CARD: true });
  expect(check("LsX", "infinity")).toMatchObject({ CARD_SET: true, BANNED_CARD: false });
  for (const id of ["LsX", "PSk"])
    expect(check(id, "core-constructed")).toMatchObject({ CARD_SET: false, BANNED_CARD: true });
  expect(check("PSk", "infinity")).toMatchObject({ CARD_SET: true, BANNED_CARD: true });
});

test("generated Core and Infinity eligibility follows the validator for every printing and reprint", () => {
  const canonicalCardsByPrintingId: Record<
    string,
    { id: string; legalities?: { core?: string; infinity?: string } }
  > = JSON.parse(
    readFileSync(
      new URL("../../lorcana-cards/src/data/canonical-cards.json", import.meta.url),
      "utf8",
    ),
  );
  const failures: string[] = [];
  for (const [printing, card] of Object.entries(canonicalCardsByPrintingId)) {
    const cardId = card.id;
    if (!lookup(cardId)) throw new Error("Missing deck lookup for " + printing);
    for (const [key, format] of [
      ["core", LORCANA_FORMATS["core-constructed"]],
      ["infinity", LORCANA_FORMATS.infinity],
    ] as const) {
      const { rules } = validateDeckForFormat([{ cardId, quantity: 1 }], lookup, format);
      const expected = rules.some((rule) => rule.kind === "BANNED_CARD" && !rule.passed)
        ? "banned"
        : rules.some((rule) => rule.kind === "CARD_SET" && !rule.passed)
          ? "not_legal"
          : "legal";
      if (card.legalities?.[key] !== expected)
        failures.push(`${printing} (${cardId}/${key}): ${card.legalities?.[key]} -> ${expected}`);
    }
  }
  if (failures.length)
    throw new Error(
      `${failures.length} different format flags: ${failures.slice(0, 6).join(", ")}`,
    );
  expect(Object.keys(canonicalCardsByPrintingId).sort()).toEqual(
    Object.keys(cardsAuxKv.printingIdToShortId).sort(),
  );
});
