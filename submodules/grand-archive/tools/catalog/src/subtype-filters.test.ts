import { describe, expect, it } from "vitest";
import {
  assertGrandArchiveSubtypeFilters,
  grandArchiveSubtypeVocabulary,
} from "../../../packages/cards/scripts/subtype-filters.ts";
import { grandArchiveCatalog } from "../../../packages/cards/src/generated/grand-archive-catalog.ts";

describe("Grand Archive type list", () => {
  const known = grandArchiveSubtypeVocabulary(grandArchiveCatalog.cards);
  const check = (name: string) =>
    assertGrandArchiveSubtypeFilters(
      "example",
      {
        abilities: [
          {
            effects: [
              { cost: { filter: { kind: "all", filters: [{ kind: "subtype", oneOf: [name] }] } } },
            ],
          },
        ],
      },
      known,
    );
  for (const name of ["PROGRAM", "SONG", "SIGNATURE", "ASCENDANT", "SHENJU", "AUTOMATON"]) {
    it(`allows ${name} in the Index or current glossary`, () =>
      expect(() => check(name)).not.toThrow());
  }
  for (const name of ["UNIQUE", "FOSTERED", "WIND", "ARGUS", "VIRGILIAN", "PRIME", "UNLOCKABLE"]) {
    it(`rejects ${name} as a subtype even inside an ability cost`, () =>
      expect(() => check(name)).toThrow(name));
  }
  it("allows these words in their own filters", () => {
    expect(() =>
      assertGrandArchiveSubtypeFilters(
        "example",
        [
          { kind: "element", oneOf: ["WIND"] },
          { kind: "supertype", oneOf: ["UNIQUE", "UNLOCKABLE"] },
          { kind: "object-state", state: "fostered" },
          { kind: "name", value: "Eye of Argus" },
        ],
        known,
      ),
    ).not.toThrow();
  });
});
