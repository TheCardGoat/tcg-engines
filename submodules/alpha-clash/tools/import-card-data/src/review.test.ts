import { describe, expect, it } from "vite-plus/test";
import { buildReview, galleryFaces, rarityCollectorNumber } from "./review.ts";
import {
  approvedPrintings,
  keepReviewedText,
  requireRetainedIds,
  reviewedReprints,
  retainedCardIds,
} from "./refresh.ts";
import { toSourceCardRecord } from "./source.ts";

const item = {
  id: 8,
  status: "published",
  variant_of: null,
  card_number: "AC8-080",
  img_link: "AC8-080",
  card_series: "Nexus of Power",
  card_name: "Breaker",
  card_type: "Clash",
  card_color: "White",
  card_rarity: "Common",
  card_subtype: null,
  card_skill: "Breakthrough",
  card_affiliation: ["Harbinger"],
  card_roles: null,
  card_planet: "The Vault",
  card_cost: "3",
  card_specific_cost: "WW",
  card_attack: "2",
  card_defense: "4",
  card_health: null,
  card_back_number: null,
};
function product(number: string) {
  const record = toSourceCardRecord(
    {
      name: "Conflicting label",
      productId: 42,
      groupId: 24870,
      imageUrl: "",
      modifiedOn: null,
      extendedData: [
        { name: "Number", value: number },
        { name: "Resource Cost", value: "B1" },
      ],
    },
    "Nexus of Power",
  );
  if (!record) throw new Error("Missing test product");
  return record;
}

describe("staged gallery ingestion", () => {
  it.each(["C", "UC", "IR", "L", "P", "AR"])("recognizes parenthesized rarity %s", (rarity) => {
    expect(rarityCollectorNumber("AC8-080 (" + rarity + ")")).toBe("AC8-080");
  });
  it.each(["AC1-001 IA", "AC3-025 (AxO)", "AC8-080", null])(
    "does not mistake %s for a rarity label",
    (number) => {
      expect(rarityCollectorNumber(number)).toBeUndefined();
    },
  );
  it("uses the publisher-linked gallery for printed characteristics and preserves conflicting product evidence", () => {
    const result = buildReview({ data: [item] }, [product("AC8-080 (C)")], []);
    expect(result.cards).toMatchObject([
      {
        id: "ac-ac8-080",
        name: "Breaker",
        cost: { total: 3, pips: { white: 2 } },
        attack: 2,
        defense: 4,
        text: "Breakthrough",
      },
    ]);
    expect(result.sources[0].products).toEqual([{ productId: 42, name: "Conflicting label" }]);
    expect(result.unmatched).toEqual([]);
  });
  it("keeps the existing identity for a reprint and records both face URLs", () => {
    const first = buildReview({ data: [item] }, [product("AC8-080 (C)")], []);
    const alternate = {
      ...item,
      id: 9,
      variant_of: 8,
      card_number: "AC8-080_AA",
      img_link: "AC8-080_AA",
    };
    const result = buildReview({ data: [alternate, item] }, [product("AC8-080 (C)")], first.cards);
    expect(result.cards).toEqual([]);
    expect(result.sources).toMatchObject([{ cardId: "ac-ac8-080" }, { cardId: "ac-ac8-080" }]);
    expect(new Set(result.sources.map((s) => s.sourceUrl)).size).toBe(2);
  });
  it("stops on an unknown role instead of weakening a deck restriction", () => {
    const unknown = { ...item, card_roles: ["Unknown"] };
    expect(() => galleryFaces({ data: [unknown] }, new Set(["AC8"]))).toThrow(/role/);
  });
  it("extracts a second face without inventing a product", () => {
    const two = {
      ...item,
      card_back_name: "Reverse",
      card_back_type: "Contender",
      card_back_number: "AC8-034",
      card_back_img_link: "AC8-034",
      card_back_skill: "Reverse text",
      card_back_health: "25",
      card_back_color: "Green",
      card_back_affiliation: null,
      card_back_roles: ["Destroyer"],
      card_roles: ["Sentinel"],
      card_back_attack: "1",
      card_back_defense: "0",
    };
    const result = buildReview({ data: [two] }, [product("AC8-080 (C)")], []);
    expect(result.sources).toContainEqual(
      expect.objectContaining({
        collector: "AC8-034",
        roles: ["destroyer"],
        front: "AC8-080",
        products: [],
        issue: "product-match",
      }),
    );
  });
  it("makes unsupported mechanics and unmatched feed products visible", () => {
    const result = buildReview(
      { data: [{ ...item, card_cost: "?" }] },
      [product("AC8-080 (C)"), product("RK7-001 (P)")],
      [],
    );
    expect(result.cards).toEqual([]);
    expect(result.sources[0]).toMatchObject({
      collector: "AC8-080",
      issue: "printed-model",
      cost: "?",
    });
    expect(result.unmatched.map((p) => p.number)).toEqual(["RK7-001 (P)"]);
  });
  it("rejects malformed, partial, duplicated, unsafe and unpublished inputs", () => {
    for (const data of [
      [],
      [item, item],
      [{ ...item, status: "draft" }],
      [{ ...item, img_link: "../../other" }],
      [{ ...item, card_attack: undefined }],
    ]) {
      expect(() => galleryFaces({ data }, new Set(["AC8"]))).toThrow();
    }
    expect(() => requireRetainedIds("printing", ["A", "B"], ["A", "C", "D"])).toThrow(/B/);
    expect(() => requireRetainedIds("printing", [], ["A", "A"])).toThrow(/Duplicate/);
  });
  it("keeps reviewed typography without suppressing a wording or ability-line change", () => {
    const prior = [{ id: "A", text: "Can't\nB" }];
    expect(keepReviewedText(prior, [{ id: "A", text: "Can’t\n\nB" }])).toEqual(prior);
    for (const text of ["Can't B", "Can\nB", "Can't\nC"]) {
      expect(keepReviewedText(prior, [{ id: "A", text }])[0].text).toBe(text);
    }
  });
});

it("keeps dual affiliation, variable costs, star stats and Empowerments in the staged pool", () => {
  const read = (fields: Record<string, unknown>) =>
    buildReview({ data: [{ ...item, ...fields }] }, [product("AC8-080 (C)")], []).cards[0];
  expect(read({ card_affiliation: ["Progenitor", "Dragon", "Dragon"] })).toMatchObject({
    affiliation: "progenitor",
    additionalAffiliations: ["dragon"],
  });
  expect(read({ card_attack: "*", card_defense: "*" })).toMatchObject({
    printedStats: { attack: "*", defense: "*" },
  });
  expect(
    read({ card_type: "Action", card_subtype: "Quick", card_cost: "X", card_specific_cost: "G" }),
  ).toMatchObject({ cost: { x: true, total: 0, pips: { green: 1 } } });
  expect(read({ card_type: "Action", card_subtype: "Empowerment" })).toMatchObject({
    subtype: "empowerment",
  });
});
it("checks both absent printed costs against the exact printing and rejects drift", () => {
  for (const [id, n, name, color, subtype, cost] of [
    [2062, "AC8-096", "Force of Resolve", "White", "Relic", { total: 3, pips: { white: 2 } }],
    [2177, "AC8-199", "Celestial Wrath", "Red", "Trap", { total: 1, pips: { red: 1 } }],
  ] as const) {
    const face = {
      ...item,
      id,
      card_number: n,
      img_link: n,
      card_name: name,
      card_color: color,
      card_type: "Accessory",
      card_subtype: subtype,
      card_cost: null,
      card_specific_cost: null,
    };
    const read = (fields: Record<string, unknown>) =>
      buildReview({ data: [{ ...face, ...fields }] }, [product(n + " (C)")], []).cards[0];
    expect(read({})).toMatchObject({ cost });
    expect(() => read({ card_specific_cost: "Z" })).toThrow(/Review printed cost/);
    expect(() => read({ img_link: "AC8-007" })).toThrow(/Review printed cost/);
  }
});
it("keeps token faces outside decks and retains marketplace-only reprint IDs", () => {
  const token = {
    ...item,
    id: 2186,
    card_number: "AC8-T02",
    card_name: "Synthorian",
    card_type: "Token",
    card_color: "Green",
    card_attack: "0",
    card_defense: "1",
  };
  const result = buildReview(
    { data: [item, token] },
    [product("AC8-080 (C)"), { ...product("RK7-001 (P)"), name: "BREAKER", productId: 61 }],
    [],
  );
  expect(result.cards.map((c) => c.name)).toEqual(["Breaker"]);
  expect(result.sources).toContainEqual(
    expect.objectContaining({ collector: "AC8-T02", reference: "synthorian" }),
  );
  expect(result.unmatched).toMatchObject([{ productId: 61, cardId: "ac-ac8-080" }]);
  expect(() =>
    buildReview({ data: [item, { ...token, card_attack: "2" }] }, [product("AC8-080 (C)")], []),
  ).toThrow(/Review token/);
});

it("keeps an older printing in review until its artwork is registered", () => {
  const printed = buildReview({ data: [item] }, [], [], [product("AC8-080")]);
  expect(printed.sources[0]).toMatchObject({ issue: "name-conflict" });
  const review = buildReview(
    { data: [item] },
    [],
    [],
    [{ ...product("AC8-080"), name: item.card_name }],
  );
  expect(review.cards.map((c) => c.id)).toEqual(["ac-ac8-080"]);
  const manifest = { printings: { a: "full/abc.webp" }, missingPrintings: ["b"] };
  expect([...approvedPrintings(manifest)]).toEqual(["a", "b"]);
  expect(() => approvedPrintings({ ...manifest, missingPrintings: ["a"] })).toThrow(/Duplicate/);
  expect(() => approvedPrintings({})).toThrow(/Missing/);
});

it("separates a linked inverse treatment without accepting duplicate numbers", () => {
  const inverse = { ...item, id: 12, variant_of: item.id, img_link: item.img_link + "_inverse" };
  const result = buildReview({ data: [inverse, item] }, [product("AC8-080 (C)")], []);
  expect(result.sources.map((v) => v.collector)).toEqual(["AC8-080", "AC8-080_inverse"]);
  expect(result.sources).toMatchObject([{ cardId: "ac-ac8-080" }, { cardId: "ac-ac8-080" }]);
  expect(() =>
    buildReview({ data: [{ ...inverse, variant_of: 9 }, item] }, [product("AC8-080 (C)")], []),
  ).toThrow(/Unlinked/);
});

it("does not replace a staged card ID when an earlier incomplete printing turns up", () => {
  const old = { ...item, id: 7, card_number: "AC7-057", img_link: "AC7-057", card_skill: "?" };
  const result = buildReview(
    { data: [old, item] },
    [product("AC8-080 (C)")],
    [],
    [{ ...product("AC7-057"), name: "Breaker", productId: 64 }],
  );
  expect(result.cards).toMatchObject([{ id: "ac-ac8-080", text: "Breakthrough" }]);
  expect(result.sources).toMatchObject([
    { cardId: "ac-ac8-080" },
    { collector: "AC7-057", cardId: "ac-ac8-080" },
  ]);
});

it("keeps Boss cards out of constructed even when the name matches", () => {
  const boss = { ...product("VT-068"), productId: 21, cardType: "Boss", name: item.card_name };
  const output = buildReview({ data: [item] }, [product("AC8-080 (C)")], [], [boss]);
  expect(output.unmatched).toMatchObject([{ productId: 21, format: "vault-trials" }]);
  expect(output.unmatched[0]).not.toHaveProperty("cardId");
});
it("checks gem identity, changed row text and impossible colored costs", () => {
  const read = (fields: Record<string, unknown>) =>
    buildReview({ data: [{ ...item, ...fields }] }, [product("AC8-080 (C)")], []);
  expect(() => read({ card_specific_cost: "WWWW" })).toThrow(/exceed/);
  const n = "AC8-029";
  const original = { ...item, id: 1, card_number: n, img_link: n, card_skill: "Attach: ⯁⯁" };
  expect(() => buildReview({ data: [original] }, [product(n + " (C)")], [])).toThrow(
    /Review rule-box gems/,
  );
});

it("leaves the legacy Support promo for review without borrowing AC1-039's identity", () => {
  const promo = {
    ...product("CVP-004"),
    productId: 620116,
    groupId: 24240,
    name: "Magnate, Power Overflowing (Collectors Vault Promo)",
    cardType: null,
  };
  const output = buildReview({ data: [item] }, [promo, product("AC8-080 (C)")], []);
  expect(output.unmatched).toMatchObject([{ productId: 620116, issue: "legacy-support" }]);
  expect(output.unmatched[0]).not.toHaveProperty("cardId");
});

it("keeps the reviewed reprint only on the correct card, collector and product", () => {
  const id = "ac-ac1-067",
    printing = { id: "ac-vtd2-020-p-white", productId: 699852 };
  expect(retainedCardIds([{ id, printings: [printing] }])).toEqual([id, printing.id]);
  expect(retainedCardIds([{ id: "ac-ac1-068", printings: [printing] }])).toEqual(["ac-ac1-068"]);
  expect(retainedCardIds([{ id, printings: [{ ...printing, productId: 699853 }] }])).toEqual([id]);
  expect(
    retainedCardIds([{ id, printings: [{ ...printing, id: "ac-vtd2-021-p-white" }] }]),
  ).toEqual([id]);
  expect(retainedCardIds([{ id }])).toEqual([id]);
});

it("retains each reviewed alternate only on its own approved printing and product", () => {
  const id = "ac-ac1-011";
  const [one, two] = reviewedReprints.filter(([canonical]) => canonical === id);
  const first = { id: one[1], productId: one[2] },
    second = { id: two[1], productId: two[2] };
  expect(retainedCardIds([{ id, printings: [first, second] }])).toEqual([id, first.id, second.id]);
  expect(
    retainedCardIds([{ id, printings: [{ ...first, productId: second.productId }, second] }]),
  ).toEqual([id, second.id]);
});
