import { describe, expect, test } from "vite-plus/test";
import type { OPCard } from "@tcg/op-types";
import { allCards, cardCatalog, getAllCards, getCard, hasCard } from "../src/index.ts";
import * as cardDefinitions from "../src/cards/index.ts";

function isCardDefinition(value: unknown): value is OPCard {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<OPCard>;
  return typeof candidate.id === "string" && typeof candidate.cardType === "string";
}

const authoredCards = Object.values(cardDefinitions).filter(isCardDefinition);

function gameplaySignature(card: OPCard): unknown {
  return {
    cardType: card.cardType,
    color: card.color,
    cost: "cost" in card ? card.cost : undefined,
    power: "power" in card ? card.power : undefined,
    life: "life" in card ? card.life : undefined,
    counter: "counter" in card ? card.counter : undefined,
    trigger: "trigger" in card ? card.trigger : undefined,
    traits: card.traits,
    attribute: card.attribute,
    effect: card.effect,
    effects: card.effects,
  };
}

describe("@tcg/op-cards", () => {
  test("exports a populated catalog", () => {
    // Detect duplicate definitions directly, without capping future releases.
    expect(new Set(authoredCards.map((card) => card.canonicalId)).size).toBe(authoredCards.length);
    expect(allCards.length).toBeGreaterThanOrEqual(3038);
    expect(allCards.length).toBe(authoredCards.length);
    expect(getAllCards()).toHaveLength(allCards.length);
  });

  test.each([
    ["EB05", 61],
    ["OP18", 119],
    ["ST37", 17],
    ["ST38", 17],
  ] as const)("covers the official %s base numbers", (set, count) => {
    for (let number = 1; number <= count; number++) {
      const id = `${set}-${String(number).padStart(3, "0")}`;
      expect(getCard(id).canonicalId).toBe(id);
    }
  });

  test("keeps English Asia promo printings with their public card numbers", () => {
    expect(getCard("P-160").name).toBe("Nefeltari Vivi");
    expect(getCard("P-066_p1")).toBe(getCard("P-066"));
  });

  test("supports card lookup helpers", () => {
    const luffy = getCard("OP13-001");

    expect(luffy.id).toBe("OP13-001");
    expect(luffy.i18n.en.name).toBe("Monkey.D.Luffy");
    expect(hasCard("OP13-001")).toBe(true);
    expect(hasCard("NOPE-999")).toBe(false);
    expect(cardCatalog.get("OP13-001")?.id).toBe("OP13-001");

    // A printing id resolves to the card it prints (rules 2-14 / 5-1-2-3).
    const namiSp = getCard("OP08-106_p2");
    expect(namiSp.id).toBe("OP08-106");
    expect(namiSp.canonicalId).toBe("OP08-106");
    expect(namiSp.printings.map((printing) => printing.id)).toContain("OP08-106_p2");
  });

  test("each printing belongs to exactly one gameplay card, including alternate arts and reprints", () => {
    const ids = new Set<string>();
    for (const card of allCards) {
      for (const { id } of card.printings) {
        // Each printing has a separate path even on a case-insensitive checkout.
        expect(ids.has(id.toLowerCase()), id).toBe(false);
        expect(getCard(id).id, id).toBe(card.id);
        ids.add(id.toLowerCase());
      }
    }
    expect(getCard("OP04-016_P1")).toBe(getCard("OP04-016_p1"));
    expect(getCard("OP09-051_p2").id).toBe("OP09-051");
    expect(getCard("ST01-004_p2").id).toBe("ST01-004");
    expect(getCard("OP01-016_p10")).toMatchObject({ id: "OP01-016", counter: 1000 });
    expect(getCard("OP03-112")).toMatchObject({ counter: 1000 });
    expect(getCard("OP06-051")).toMatchObject({ counter: 2000 });
    expect(getCard("ST17-002_r1")).toMatchObject({ counter: 1000 });
  });

  test("includes the canonical DON!! resource card", () => {
    const don = getAllCards().filter((card) => card.cardType === "don");

    expect(don).toHaveLength(1);
    expect(don[0]).toMatchObject({
      id: "DON-001",
      canonicalId: "DON-001",
      name: "DON!!",
      color: [],
      rarity: "DON",
    });
  });

  test("catalog ids are unique and sorted", () => {
    const ids = allCards.map((card) => card.id);
    const uniqueIds = new Set(ids);

    expect(uniqueIds.size).toBe(ids.length);
    expect(ids[0]).toBe([...ids].sort((left, right) => left.localeCompare(right))[0]);
  });

  test("authored card ids are unique before catalog indexing", () => {
    const ids = authoredCards.map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("catalog slugs are unique", () => {
    const slugs = allCards.map((card) => card.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  test("every card carries the cross-game identity model (RFC ADR-11)", () => {
    for (const card of allCards) {
      expect(card.id.length).toBeGreaterThan(0);
      expect(card.canonicalId.length).toBeGreaterThan(0);
      expect(card.slug.length).toBeGreaterThan(0);
      // Display name sourced from i18n.en.name to satisfy BaseCardDefinition.
      expect(card.name).toBe(card.i18n.en.name);
      // At least one printing; each carries id + artId + the full Printing shape.
      expect(card.printings.length).toBeGreaterThanOrEqual(1);
      for (const printing of card.printings) {
        expect(typeof printing.id).toBe("string");
        expect(printing.id.length).toBeGreaterThan(0);
        expect(typeof printing.artId).toBe("string");
        expect(printing.artId.length).toBeGreaterThan(0);
        expect(printing.setCode).toBe(card.setId);
        expect(printing.imageUrl.length).toBeGreaterThan(0);
      }
      // The card's own rarity mirrors its primary print; reprints may carry a
      // different rarity on their printing entry.
      expect(card.printings[0]?.rarity).toBe(card.rarity);
      // Canonical definitions mirror their authored id on the primary print.
      expect(card.printings[0]?.id).toBe(card.id);
      // artVariants is no longer authored; consumers derive it from printings.
      expect(card.artVariants).toBeUndefined();
    }
  });

  test("uses name-based card detail slugs", () => {
    expect(getCard("EB01-050").slug).toBe("i-want-to-live");
    expect(getCard("OP06-081").slug).toBe("absalom/op06-081");
    expect(getCard("OP14-100").slug).toBe("absalom/op14-100");
    expect(getCard("OP14-095").slug).toBe("mr-9/op14-095");
  });

  test("reprints and alternate arts keep gameplay fields in sync", () => {
    const cardsByCanonicalId = new Map<string, OPCard[]>();
    for (const card of authoredCards) {
      const group = cardsByCanonicalId.get(card.canonicalId) ?? [];
      group.push(card);
      cardsByCanonicalId.set(card.canonicalId, group);
    }

    for (const [canonicalId, cards] of cardsByCanonicalId) {
      if (cards.length < 2) {
        continue;
      }

      const [baseCard, ...variants] = cards;
      const baseSignature = gameplaySignature(baseCard);

      for (const variant of variants) {
        expect(gameplaySignature(variant), `${variant.name} drifted from ${canonicalId}`).toEqual(
          baseSignature,
        );
      }
    }
  });
});

test("keeps all three Kalifa illustrations distinct when product image IDs collide", () => {
  const card = getCard("OP03-081");
  expect(card?.printings.map(({ id, artId }) => [id, artId])).toEqual([
    ["OP03-081", "OP03-081"],
    ["OP03-081_OP04", "OP03-081_OP04"],
    ["OP03-081_p1", "OP03-081_p1"],
  ]);
  expect(getCard("OP03-081_OP04")?.canonicalId).toBe("OP03-081");
});
