import { describe, expect, it } from "vitest";
import { authoredBotLabDeckSpecs, validateDeck } from "@tcg/cyberpunk-utils";
import { createBridgeCatalog, resolveDeck } from "../src/cyberpunk-adapter.ts";
import { cyberpunkBridgeDeckSpecs, namedDeckList, resolveNamedDeck } from "../src/decks.ts";

const RAM_BUDGETS: Record<string, Record<string, number>> = {
  "openspiel-4y2r-smasher-tempo": { yellow: 4, red: 2 },
  "openspiel-4b2g-towerfall-control": { blue: 4, green: 2 },
  "openspiel-4r2g-smasher-steel-dragon": { red: 4, green: 2 },
};

describe("cyberpunk bridge decks", () => {
  const catalog = createBridgeCatalog();

  it("exposes exactly the three first-test lists", () => {
    expect(cyberpunkBridgeDeckSpecs.map((deck) => deck.id)).toEqual([
      "openspiel-4y2r-smasher-tempo",
      "openspiel-4b2g-towerfall-control",
      "openspiel-4r2g-smasher-steel-dragon",
    ]);
  });

  for (const spec of cyberpunkBridgeDeckSpecs) {
    it(`resolves and validates ${spec.id}`, () => {
      const resolved = resolveNamedDeck(spec.id);
      expect(resolved.legends).toHaveLength(3);
      expect(resolved.mainDeck).toHaveLength(40);

      const ramByColor: Record<string, number> = {};
      for (const legend of resolved.legends) {
        if (legend.color && legend.ram) {
          ramByColor[legend.color] = (ramByColor[legend.color] ?? 0) + legend.ram;
        }
      }
      expect(ramByColor).toEqual(RAM_BUDGETS[spec.id]);

      const issues = validateDeck(resolved.legends, resolved.mainDeck);
      expect(issues).toEqual([]);
    });

    it(`builds a slug DeckList for ${spec.id}`, () => {
      const deck = namedDeckList(spec.id, "p1");
      expect(deck.playerId).toBe("p1");
      expect(deck.legends).toHaveLength(3);
      expect(deck.mainDeck).toHaveLength(40);
      for (const slug of [...deck.legends, ...deck.mainDeck]) {
        expect(catalog.get(slug), slug).toBeDefined();
      }
    });
  }
});

describe("named authored bot-lab decks", () => {
  const catalog = createBridgeCatalog();
  const fallback = { playerId: "p2", playerName: "Anyone", legends: [], mainDeck: [] };

  it("repeats the bridge lists under its meta ids", () => {
    const metas = authoredBotLabDeckSpecs.filter((deck) => deck.id.startsWith("meta-"));
    expect(metas).toHaveLength(cyberpunkBridgeDeckSpecs.length);
    for (const [index, meta] of metas.entries()) {
      expect(meta.legends).toEqual([...cyberpunkBridgeDeckSpecs[index]!.legends]);
      expect(meta.mainDeck).toEqual(cyberpunkBridgeDeckSpecs[index]!.mainDeck);
    }
  });

  for (const spec of authoredBotLabDeckSpecs) {
    it(`names ${spec.id} in a request`, () => {
      const resolved = resolveNamedDeck(spec.id);
      expect(validateDeck(resolved.legends, resolved.mainDeck)).toEqual([]);
      const deck = resolveDeck(spec.id, fallback);
      expect(deck).toEqual(namedDeckList(spec.id, "p2"));
      expect(deck.playerId).toBe("p2");
      expect(deck.legends).toHaveLength(3);
      expect(deck.mainDeck).toHaveLength(40);
      for (const slug of [...deck.legends, ...deck.mainDeck]) {
        expect(catalog.get(slug), slug).toBeDefined();
      }
    });
  }

  it("refuses an unknown name and lists the decks it knows", () => {
    expect(() => resolveDeck("authored-myths", fallback)).toThrow(
      /^Unknown deck "authored-myths"; available: openspiel-4y2r-smasher-tempo, .*, meta-4r2g-smasher-steel-dragon$/,
    );
  });
});
