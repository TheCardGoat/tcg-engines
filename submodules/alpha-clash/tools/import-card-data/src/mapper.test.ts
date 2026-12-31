import { describe, expect, it } from "vite-plus/test";
import type { TcgcsvProduct } from "./tcgcsv.ts";
import {
  splitCollectorNumber,
  slugifyName,
  toSourceCardRecord,
  isArtVariantName,
  type SourceCardRecord,
} from "./source.ts";
import {
  cleanRulesText,
  detectCounterTags,
  mapSourceCard,
  parseAttachCost,
  parseCardType,
  parseColors,
  parseResourceCost,
  type MapOutcome,
} from "./mapper.ts";
import { applyPrintedErrata } from "./overrides/printed-errata.ts";
import { contenderHealthOverrides, contenderHealthByName } from "./overrides/contender-health.ts";
import type { AcPrintedCard, AcUnauthoredCard } from "@tcg/alpha-clash-types";

function extended(entries: ReadonlyArray<readonly [string, string]>): TcgcsvProduct {
  return {
    productId: 1,
    name: "Test Card",
    imageUrl: "https://tcgplayer-cdn.tcgplayer.com/product/1_200w.jpg",
    groupId: 23402,
    modifiedOn: "2025-01-01T00:00:00.00",
    extendedData: entries.map(([name, value]) => ({ name, value })),
  };
}

function sourceRecord(entries: ReadonlyArray<readonly [string, string]>): SourceCardRecord {
  const record = toSourceCardRecord(extended(entries), "The Awakening");
  if (record === null) throw new Error("Fixture must produce a source record");
  return record;
}

const noOverrides = {};

function expectPrinted(outcome: MapOutcome): AcPrintedCard {
  if (outcome.kind !== "printed") throw new Error(`Expected a printed record, got ${outcome.kind}`);
  return outcome.card;
}

function expectUnauthored(outcome: MapOutcome): AcUnauthoredCard {
  if (outcome.kind !== "unauthored") {
    throw new Error(`Expected an unauthored record, got ${outcome.kind}`);
  }
  return outcome.card;
}

describe("TCGCSV source normalization", () => {
  it("keeps the first occurrence of repeated extended-data keys", () => {
    const record = toSourceCardRecord(
      extended([
        ["Rarity", "Rare"],
        ["Rarity", "Duplicate"],
      ]),
      "The Awakening",
    );
    expect(record?.rarity).toBe("Rare");
  });

  it("returns null for non-card products without extended data", () => {
    const record = toSourceCardRecord(
      {
        productId: 533338,
        name: "The Awakening Booster Box",
        imageUrl: "",
        groupId: 23402,
        modifiedOn: null,
        extendedData: [],
      },
      "The Awakening",
    );
    expect(record).toBeNull();
  });

  it("splits collector numbers into canonical key and variant suffix", () => {
    expect(splitCollectorNumber("AC1-001")).toEqual({ key: "ac1-001", variant: null });
    expect(splitCollectorNumber("AC1-001 IA")).toEqual({ key: "ac1-001", variant: "IA" });
    expect(splitCollectorNumber("SotV-053")).toEqual({ key: "sotv-053", variant: null });
    expect(splitCollectorNumber("Promo Card")).toEqual({ key: "promo-card", variant: null });
    expect(splitCollectorNumber(null)).toEqual({ key: "", variant: null });
    expect(slugifyName("Clarity, Ageless Defender")).toBe("clarity-ageless-defender");
    expect(isArtVariantName("Clarity, Deadly Duelist (Iconic Art)")).toBe(true);
    expect(isArtVariantName("Clarity, Ageless Defender")).toBe(false);
  });
});

describe("value parsers", () => {
  it("parses resource costs with pips inside the total (rule 115.6)", () => {
    expect(parseResourceCost("B1")).toEqual({
      kind: "ok",
      value: { total: 1, pips: { black: 1 } },
    });
    expect(parseResourceCost("BB2")).toEqual({
      kind: "ok",
      value: { total: 2, pips: { black: 2 } },
    });
    expect(parseResourceCost("3")).toEqual({ kind: "ok", value: { total: 3 } });
    expect(parseResourceCost("0")).toEqual({ kind: "ok", value: { total: 0 } });
    expect(parseResourceCost(null)).toEqual({ kind: "ok", value: null });
    expect(parseResourceCost("X")).toEqual({ kind: "ok", value: { total: 0, x: true } });
    expect(parseResourceCost("BX")).toEqual({
      kind: "ok",
      value: { total: 0, x: true, pips: { black: 1 } },
    });
    expect(parseResourceCost("Q2")).toEqual({
      kind: "gap",
      reason: { kind: "invalid-resource-cost", raw: "Q2" },
    });
  });

  it("rejects card types, colors, and rarities outside the rules model", () => {
    expect(parseCardType("Clash")).toEqual({ kind: "ok", value: "clash" });
    expect(parseCardType("Clash;Token")).toEqual({
      kind: "gap",
      reason: { kind: "unsupported-card-type", raw: "Clash;Token" },
    });
    expect(parseCardType(null)).toEqual({ kind: "gap", reason: { kind: "missing-card-type" } });
    expect(parseColors(["Black"])).toEqual({ kind: "ok", value: ["black"] });
    expect(parseColors(["Black", "Blue"])).toEqual({ kind: "ok", value: ["black", "blue"] });
    expect(parseColors(["Colorless"])).toEqual({ kind: "ok", value: [] });
    expect(parseColors([])).toEqual({ kind: "gap", reason: { kind: "missing-colors" } });
  });

  it("cleans HTML rules text and decodes entities", () => {
    expect(cleanRulesText("Attach: B<br>\nAttached Clash card gets +1/+1.")).toBe(
      "Attach: B\nAttached Clash card gets +1/+1.",
    );
    expect(cleanRulesText("<strong>Trigger - Enter</strong>: You may draw one card.")).toBe(
      "Trigger - Enter: You may draw one card.",
    );
    expect(cleanRulesText("&quot;Focus&quot;&nbsp;Test")).toBe('"Focus" Test');
    expect(cleanRulesText(null)).toBe("");
    expect(cleanRulesText("Reduce by ‚óÜ. Pay ‚óÜ‚óÜ. Pay ◆ or B.")).toBe(
      "Reduce by ◆. Pay ◆◆. Pay ◆ or B.",
    );
  });

  it("detects counter tags without touching prose", () => {
    expect(
      detectCounterTags("Counter - Attack: Send target attacking Clash card to Oblivion."),
    ).toEqual(["counter-attack"]);
    expect(detectCounterTags("No response tags here.")).toEqual([]);
    expect(detectCounterTags("Counter - Attack / Play: Target a Clash card.")).toEqual([
      "counter-attack",
      "counter-play",
    ]);
    expect(detectCounterTags("Counter - Play/Trap: Attach.")).toEqual([
      "counter-play",
      "counter-trap",
    ]);
    expect(detectCounterTags("any time you could activate a Counter - Attack.")).toEqual([]);
  });

  it("parses attach costs", () => {
    expect(parseAttachCost("Attach: B\nAttached Clash card gets +1/+1.")).toEqual({ black: 1 });
    expect(parseAttachCost("Attach : GG\nAttached card gets Brutal 1.")).toEqual({ green: 2 });
    expect(parseAttachCost("  Attach : B\nText")).toEqual({ black: 1 });
    expect(parseAttachCost("No attach line.")).toBeNull();
  });
});

describe("mapSourceCard", () => {
  it("maps a Clashground with location, planet, and pip cost", () => {
    const record = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC1-001"],
      [
        "Description",
        "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +1/+0. <strong>Trigger - Enter</strong>: You may draw two cards, then discard one card.",
      ],
      ["CardType", "Clashground"],
      ["Location Name", "Denver"],
      ["Planet Name", "Earth"],
      ["Color", "Black"],
      ["Resource Cost", "B1"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-001", noOverrides));
    expect(card).toEqual({
      cardType: "clashground",
      id: "ac-ac1-001",
      name: "Test Card",
      colors: ["black"],
      rarity: "common",
      planet: "Earth",
      text: "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +1/+0. Trigger - Enter: You may draw two cards, then discard one card.",
      cost: { total: 1, pips: { black: 1 } },
      locationName: "Denver",
    });
  });

  it("maps a Clash card with affiliation, stats, and character name", () => {
    const record = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC1-003"],
      ["CardType", "Clash"],
      ["Character Name", "Moxie"],
      ["Planet Name", "Earth"],
      ["Color", "Black"],
      ["Resource Cost", "B1"],
      ["Attack", "2"],
      ["Defense", "1"],
      ["Affiliation", "Alpha Hunter"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-003", noOverrides));
    expect(card).toMatchObject({
      cardType: "clash",
      affiliation: "alpha-hunter",
      cost: { total: 1, pips: { black: 1 } },
      attack: 2,
      defense: 1,
      characterName: "Moxie",
    });
    expect(card.cardType === "clash" && "keywords" in card).toBe(false);
    expect(card.cardType === "clash" && "abilities" in card).toBe(false);
  });

  it("maps an Accessory with subtype and attach cost", () => {
    const record = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC1-015"],
      ["Description", "Attach: B<br>\nAttached Clash card gets +1/+1."],
      ["CardType", "Accessory"],
      ["CardSubtype", "Weapon"],
      ["Color", "Black"],
      ["Resource Cost", "B1"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-015", noOverrides));
    expect(card.cardType).toBe("accessory");
    if (card.cardType !== "accessory") return;
    expect(card.subtype).toBe("weapon");
    expect(card.attachCost).toEqual({ black: 1 });
    expect("abilities" in card).toBe(false);
  });

  it("maps a Trap as a printed record with counter tags and no effects", () => {
    const record = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC1-013"],
      [
        "Description",
        "<strong>Counter - Attack</strong>: Send target attacking Clash card to Oblivion after this Clash.",
      ],
      ["CardType", "Accessory"],
      ["CardSubtype", "Trap"],
      ["Color", "Black"],
      ["Resource Cost", "BB3"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-013", noOverrides));
    expect(card.cardType).toBe("accessory");
    if (card.cardType !== "accessory") return;
    expect(card.subtype).toBe("trap");
    expect(card.counterTags).toEqual(["counter-attack"]);
    expect(card.cost).toEqual({ total: 3, pips: { black: 2 } });
    expect("effects" in card).toBe(false);
  });

  it("maps an Action as a printed record without effects", () => {
    const record = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC1-014"],
      ["Description", "Draw two cards, then discard one card."],
      ["CardType", "Action"],
      ["CardSubtype", "Basic"],
      ["Color", "Blue"],
      ["Resource Cost", "U2"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-014", noOverrides));
    expect(card).toMatchObject({
      cardType: "action",
      subtype: "basic",
      cost: { total: 2, pips: { blue: 1 } },
    });
    expect("effects" in card).toBe(false);
  });

  it("keeps a Clash card's printed text verbatim without deriving keywords", () => {
    const record = sourceRecord([
      ["Rarity", "Rare"],
      ["Number", "AC2-010"],
      ["Description", "Flight<br>\n<br>\nWhile attacking, this card deals damage first."],
      ["CardType", "Clash"],
      ["Color", "White"],
      ["Resource Cost", "W2"],
      ["Attack", "3"],
      ["Defense", "2"],
      ["Affiliation", "Alpha"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "synthetic-clash", noOverrides));
    expect(card.cardType).toBe("clash");
    if (card.cardType !== "clash") return;
    expect(card.text).toBe("Flight\n\nWhile attacking, this card deals damage first.");
    expect("keywords" in card).toBe(false);
  });

  it("maps a Contender only with a curated health override", () => {
    const contenderEntries: ReadonlyArray<readonly [string, string]> = [
      ["Rarity", "Common"],
      ["Number", "AC1-047"],
      [
        "Description",
        "30: Look at the top two cards of your deck.<br>\n10: Once per turn, look at the top three cards of your deck.",
      ],
      ["CardType", "Contender"],
      ["Character Name", "Clarity"],
      ["Planet Name", "Earth"],
      ["Color", "White"],
      ["Attack", "1"],
      ["Defense", "0"],
      ["Affiliation", "Rogue"],
    ];
    const record = sourceRecord(contenderEntries);
    const missingHealth = expectUnauthored(mapSourceCard(record, "ac-ac1-047", noOverrides));
    expect(missingHealth.id).toBe("ac-ac1-047");
    expect(missingHealth.name).toBe("Test Card");
    expect(missingHealth.printedCardType).toBe("Contender");
    expect(missingHealth.text).toBe(
      "30: Look at the top two cards of your deck.\n10: Once per turn, look at the top three cards of your deck.",
    );
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-047", { "ac1-047": 30 }));
    expect(card.cardType).toBe("contender");
    if (card.cardType !== "contender") return;
    expect(card.health).toBe(30);
    expect(card.finalHealthThreshold).toBe(10);
    for (const description of [
      "25: First. (Reminder.) 15: Second.",
      "25: First. 15: Second.\n- Magnitude 10: Gain one health.",
      "Opening instruction.\n 25: First.\n 15: Second.",
    ])
      expect(
        expectPrinted(mapSourceCard({ ...record, description }, "ac-ac1-047", { "ac1-047": 30 })),
      ).toMatchObject({ finalHealthThreshold: 15 });
    expect(
      expectPrinted(
        mapSourceCard({ ...record, description: "Magnitude 10: Gain one health." }, "ac-ac1-047", {
          "ac1-047": 30,
        }),
      ),
    ).not.toHaveProperty("finalHealthThreshold");
  });

  it("keeps unsupported upstream vocabulary as unauthored printed records", () => {
    const token = sourceRecord([
      ["CardType", "Clash;Token"],
      ["Color", "Black"],
    ]);
    expect(expectUnauthored(mapSourceCard(token, "ac-token", noOverrides)).printedCardType).toBe(
      "Clash;Token",
    );

    const colorless = sourceRecord([
      ["Number", "AC3-011"],
      ["CardType", "Clash"],
      ["Color", "Colorless"],
      ["Resource Cost", "2"],
      ["Attack", "2"],
      ["Defense", "2"],
      ["Affiliation", "Rogue"],
    ]);
    expect(expectPrinted(mapSourceCard(colorless, "ac-colorless", noOverrides)).colors).toEqual([]);

    const variableCost = sourceRecord([
      ["CardType", "Action"],
      ["CardSubtype", "Basic"],
      ["Color", "Red"],
      ["Resource Cost", "X"],
    ]);
    expect(expectPrinted(mapSourceCard(variableCost, "ac-x", noOverrides))).toMatchObject({
      cost: { total: 0, x: true },
    });
    const dragon = sourceRecord([
      ["Number", "AC4-021"],
      ["CardType", "Clash"],
      ["Color", "Red"],
      ["Resource Cost", "R2"],
      ["Attack", "4"],
      ["Defense", "4"],
      ["Affiliation", "Progenitor;Dragon"],
    ]);
    expect(expectPrinted(mapSourceCard(dragon, "ac-dragon", noOverrides))).toMatchObject({
      affiliation: "progenitor",
      additionalAffiliations: ["dragon"],
    });
    expect(
      expectUnauthored(
        mapSourceCard(
          { ...dragon, affiliation: "Progenitor;Unknown" },
          "ac-unreviewed",
          noOverrides,
        ),
      ).text,
    ).toBe("");

    const omen = sourceRecord([
      ["Rarity", "Common"],
      ["Number", "AC5-090"],
      ["CardType", "Action"],
      ["CardSubtype", "Omen"],
      ["Color", "Blue"],
      ["Resource Cost", "U2"],
    ]);
    expect(expectUnauthored(mapSourceCard(omen, "ac-ac5-090", noOverrides)).id).toBe("ac-ac5-090");

    const noStats = sourceRecord([
      ["Number", "AC6-032"],
      ["CardType", "Clash"],
      ["Color", "Green"],
      ["Resource Cost", "G1"],
      ["Affiliation", "Alpha"],
    ]);
    expect(expectUnauthored(mapSourceCard(noStats, "ac-ac6-032", noOverrides)).id).toBe(
      "ac-ac6-032",
    );
  });

  it.each([
    ["C", "Common"],
    ["UC", "Uncommon"],
    ["R", "Rare"],
    ["E", "Epic"],
    ["IR", "Iconic Rare"],
    ["AR", "Alpha Rare"],
    ["ST", "Starter Rare"],
    ["L", "Legendary"],
    ["P", "Promo"],
  ])("keeps a printed card when TCGCSV uses %s in place of %s", (short, full) => {
    const record = sourceRecord([
      ["Rarity", full],
      ["Number", "AC1-099"],
      ["CardType", "Clash"],
      ["Color", "Green"],
      ["Resource Cost", "G2"],
      ["Attack", "3"],
      ["Defense", "3"],
      ["Affiliation", "Alpha"],
    ]);
    const expected = expectPrinted(mapSourceCard(record, "ac-ac1-099", noOverrides));
    expect(
      expectPrinted(mapSourceCard({ ...record, rarity: short }, "ac-ac1-099", noOverrides)),
    ).toEqual(expected);
    expect(mapSourceCard({ ...record, rarity: "unknown" }, "ac-ac1-099", noOverrides).kind).toBe(
      "unauthored",
    );
  });

  it("maps promo treatment rarities onto the official rarity vocabulary", () => {
    const record = sourceRecord([
      ["Rarity", "Alpha Rare"],
      ["Number", "AC1-099"],
      ["CardType", "Clash"],
      ["Color", "Green"],
      ["Resource Cost", "G2"],
      ["Attack", "3"],
      ["Defense", "3"],
      ["Affiliation", "Alpha"],
    ]);
    const card = expectPrinted(mapSourceCard(record, "ac-ac1-099", noOverrides));
    expect(card.cardType === "clash" && card.rarity).toBe("alpha-rare");
  });
});

describe("curated overrides", () => {
  it("ships the production override set with valid health values", () => {
    for (const [key, health] of Object.entries(contenderHealthOverrides)) {
      expect(key).toMatch(/^[a-z0-9-]+$/);
      expect(Number.isInteger(health)).toBe(true);
      expect(health).toBeGreaterThan(0);
    }
  });
});

it.each(["AC4-023", "AC6-183"])(
  "applies Purging Heat's official errata to printing %s before mapping",
  (number) => {
    const record = {
      ...sourceRecord([
        ["Number", number],
        ["CardType", "Accessory"],
        ["CardSubtype", "Trap"],
        ["Color", "Black"],
        ["Resource Cost", "B1"],
        [
          "Description",
          "Counter - Attack: Discard a non-Clash card from your hand. Then target opponent reveals their hand.",
        ],
      ]),
      name: "Purging Heat",
    };
    const corrected = applyPrintedErrata(record);
    expect(corrected.description).toContain("If you do, target opponent");
    const card = expectPrinted(mapSourceCard(corrected, `ac-${number.toLowerCase()}`, noOverrides));
    expect(card.text).toContain("If you do, target opponent");
    expect(card).toMatchObject({
      cardType: "accessory",
      subtype: "trap",
      counterTags: ["counter-attack"],
      cost: { total: 1, pips: { black: 1 } },
    });
  },
);

it("applies Augmented Reality's blue Rogue gate errata before mapping", () => {
  const record = {
    ...sourceRecord([
      ["Number", "AC3-087"],
      ["CardType", "Action"],
      ["CardSubtype", "Clash Buff"],
      ["Color", "Blue"],
      ["Resource Cost", "U1"],
      ["Description", "You may only play this card if your Contender is blue."],
    ]),
    name: "Augmented Reality",
  };
  const card = expectPrinted(mapSourceCard(applyPrintedErrata(record), "ac-ac3-087", noOverrides));
  expect(card.text).toContain("blue [Rogue]");
  expect(card).toMatchObject({
    cardType: "action",
    subtype: "clash-buff",
    cost: { total: 1, pips: { blue: 1 } },
  });
});

it.each(["AC2-118", "DB1-176"])(
  "preserves Collateral Damage's printed red follow-up payment for %s",
  (number) => {
    const record = {
      ...sourceRecord([
        ["Number", number],
        ["CardType", "Action"],
        ["CardSubtype", "Quick"],
        ["Color", "Red"],
        ["Resource Cost", "2"],
        ["Description", "Counter - Attack: Then you may pay ‚óÜ‚óÜ."],
      ]),
      name: "Collateral Damage",
    };
    const card = expectPrinted(
      mapSourceCard(applyPrintedErrata(record), "ac-" + number.toLowerCase(), noOverrides),
    );
    expect(card.text).toContain("you may pay RR");
    expect(card).toMatchObject({
      cardType: "action",
      subtype: "quick",
      cost: { total: 2 },
      counterTags: ["counter-attack"],
    });
  },
);

it.each([
  ["Impenetrable Armor", "AC2-040", "green"],
  ["Impenetrable Armor", "DB1-064", "green"],
  ["Convergence", "AC2-068", "white"],
])("preserves %s printed attachment color for %s", (name, number, color) => {
  const record = {
    ...sourceRecord([
      ["Number", number],
      ["CardType", "Accessory"],
      ["CardSubtype", "Weapon"],
      ["Resource Cost", "2"],
      ["Color", color === "green" ? "Green" : "White"],
      ["Description", "Attach ‚óÜ"],
    ]),
    name,
  };
  const card = expectPrinted(
    mapSourceCard(applyPrintedErrata(record), "ac-" + number.toLowerCase(), noOverrides),
  );
  expect(card).toMatchObject({
    cardType: "accessory",
    subtype: "weapon",
    attachCost: { [color]: 1 },
  });
  if (name === "Convergence") expect(card.text).toContain("Exclusive");
});

it("preserves Torque, the Lawless One's red prevention payment", () => {
  const record = {
    ...sourceRecord([
      ["Number", "AC2-106"],
      ["Affiliation", "Alpha"],
      ["CardType", "Clash"],
      ["Resource Cost", "4"],
      ["Color", "Red"],
      ["Attack", "5"],
      ["Defense", "2"],
      ["Description", "When this card would be dealt Clash damage, you may pay ‚óÜ‚óÜ."],
    ]),
    name: "Torque, the Lawless One",
  };
  const card = expectPrinted(mapSourceCard(applyPrintedErrata(record), "ac-ac2-106", noOverrides));
  expect(card.text).toContain("you may pay RR");
  expect(card.text).toContain("other target [Torque]");
});

describe("verified Contender Health across exact-name reprints", () => {
  const base = sourceRecord([
    ["Rarity", "Common"],
    ["Number", "AC1-047"],
    ["CardType", "Contender"],
    ["Color", "White"],
    ["Attack", "1"],
    ["Defense", "0"],
    ["Affiliation", "Alpha"],
  ]);
  it.each(["Clarity, Ageless Defender", "Mean-Streak, Ready to Brawl", "Death, Chaos Bringer"])(
    "%s imports with verified Health for any collector number",
    (name) => {
      const printed = expectPrinted(
        mapSourceCard({ ...base, name, number: "DB1-074" }, "ac-test", {}, contenderHealthByName),
      );
      expect(printed).toMatchObject({
        cardType: "contender",
        name,
        health: 30,
        attack: 1,
        defense: 0,
      });
    },
  );
  it("does not infer Health from character names or unverified art-qualified names", () => {
    for (const name of ["Clarity", "Clarity, Ageless Defender (Monochrome)", "Death, Other Form"])
      expect(mapSourceCard({ ...base, name }, "ac-test", {}, contenderHealthByName).kind).toBe(
        "unauthored",
      );
  });
  it("a collector-specific verified value takes precedence over the name", () => {
    const card = expectPrinted(
      mapSourceCard(
        { ...base, name: "Clarity, Ageless Defender" },
        "ac-test",
        { "ac1-047": 25 },
        contenderHealthByName,
      ),
    );
    expect(card).toMatchObject({ cardType: "contender", health: 25 });
  });
});

it.each(["Death, Dwelling in Darkness", "Death, Overseer"])(
  "restores the verified printed character name for %s",
  (name) => {
    const record = {
      ...sourceRecord([
        ["CardType", "Clash"],
        ["Rarity", "Common"],
        ["Color", "Black"],
        ["Number", "AC4-007"],
        ["Affiliation", "Harbinger"],
        ["Resource Cost", "B1"],
        ["Attack", "1"],
        ["Defense", "1"],
      ]),
      name,
      characterName: null,
    };
    const corrected = applyPrintedErrata(record);
    expect(corrected.characterName).toBe("Death");
    const card = expectPrinted(mapSourceCard(corrected, "verified-death", noOverrides));
    expect(card).toMatchObject({ characterName: "Death" });
  },
);

it("preserves Archaic Shield's verified printed Foretell sentence", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Accessory"],
      ["SubType", "Trap"],
      ["Rarity", "Common"],
      ["Color", "White"],
      ["Number", "AC5-082"],
      ["Resource Cost", "W2"],
    ]),
    name: "Archaic Shield",
    description: "Counter - Attack: Foretell two.",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.description).toContain("Foretell two cards.");
  expect(corrected.description).toContain("If you do, prevent the next X damage dealt this turn");
});

it("restores I'm Out!'s printed source restriction and optional after-Clash instruction", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Accessory"],
      ["SubType", "Trap"],
      ["Number", "AC5-024"],
    ]),
    name: "I'm Out",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.name).toBe("I'm Out!");
  expect(corrected.description).toContain("from a Clash card you don't control");
  expect(corrected.description).toContain("Then you may ready target Clash card after this Clash.");
});
it("preserves From Death to Life's printed specified-resource discount", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Action"],
      ["Number", "AC5-088"],
    ]),
    name: "From Death to Life",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.description).toContain("by W for each specified resource on that Clash card");
  expect(corrected.description).toContain("Then banish this card.");
});

it("preserves Gunned Down's printed engagement condition", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Accessory"],
      ["Number", "AC5-110"],
    ]),
    name: "Gunned Down",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.description).toContain(
    "Bounty Counter. If you do, that player diminishes one card.",
  );
});

it("folds Commendation's starter product label without changing printing metadata", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Action"],
      ["Number", "ST5-005"],
    ]),
    name: "Commendation (Starter Rare)",
    rarity: "Starter Rare",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.name).toBe("Commendation");
  expect(corrected.number).toBe("ST5-005");
  expect(corrected.rarity).toBe("Starter Rare");
  expect(corrected.productId).toBe(record.productId);
});

it("preserves From Beginning to End's final printed instruction", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Action"],
      ["Number", "AC5-118"],
    ]),
    name: "From Beginning to End",
  };
  expect(applyPrintedErrata(record).description).toContain("to Oblivion. Then banish this card.");
});

it("preserves Remote Detonation's printed conditional second send", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Accessory"],
      ["Number", "AC5-140"],
    ]),
    name: "Remote Detonation",
  };
  expect(applyPrintedErrata(record).description).toContain(
    "Oblivion. If you do, send target attached Weapon",
  );
});
it("preserves Skypiercer's printed detachment condition", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Accessory"],
      ["Number", "AC5-141"],
    ]),
    name: "Skypiercer",
  };
  expect(applyPrintedErrata(record).description).toContain("control. If you do, deal two damage");
});
it("preserves both engaged resource replacements on At Your Service", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Action"],
      ["Number", "AC5-146"],
    ]),
    name: "At Your Service",
  };
  const text = applyPrintedErrata(record).description;
  expect(text).toContain(
    "each player puts the top card of their deck into their Resource Zone engaged",
  );
  expect(text).not.toContain("ready");
});
it("preserves From Useless to Somewhat Useful's three-card reveal", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Action"],
      ["Number", "AC5-147"],
    ]),
    name: "From Useless to Somewhat Useful",
  };
  const text = applyPrintedErrata(record).description;
  expect(text).toContain("reveal the top three cards");
  expect(text).not.toContain("top five");
  expect(text).toContain("combined initial resource cost of three or less");
});

it("corrects the feed title of Cadavros' Lair before mapping", () => {
  const record = {
    ...sourceRecord([
      ["Number", "AC6-042"],
      ["CardType", "Clashground"],
      ["Color", "Green"],
      ["Resource Cost", "GG3"],
    ]),
    name: "Cadvros' Lair",
  };
  const corrected = applyPrintedErrata(record);
  expect(corrected.name).toBe("Cadavros' Lair");
  expect(expectPrinted(mapSourceCard(corrected, "ac-ac6-042", noOverrides))).toMatchObject({
    name: "Cadavros' Lair",
    cardType: "clashground",
    cost: { total: 3, pips: { green: 2 } },
  });
});
it("preserves SotV-021's three white pips and white Challenge reduction", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Clash"],
      ["Number", "SotV-021"],
      ["Affiliation", "Harbinger"],
      ["Color", "White"],
      ["Rarity", "Promo"],
      ["Resource Cost", "5"],
      ["Attack", "3"],
      ["Defense", "5"],
    ]),
    name: "Conquest, Harbinger of Domination",
    description: "[Exclusive] Fire less.",
  };
  const card = expectPrinted(
    mapSourceCard(applyPrintedErrata(record), "verified-domination", noOverrides),
  );
  expect(card).toMatchObject({ cost: { total: 5, pips: { white: 3 } } });
  expect(card.text).toContain("costs W less");
  expect(card.text).not.toContain("Fire");
});

it("preserves SotV-013's printed green pip", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Clash"],
      ["Number", "SotV-013"],
      ["Affiliation", "Harbinger"],
      ["Color", "Green"],
      ["Resource Cost", "2"],
      ["Attack", "1"],
      ["Defense", "3"],
    ]),
    name: "Pestilence, Toxic Touch",
  };
  expect(
    expectPrinted(mapSourceCard(applyPrintedErrata(record), "verified-toxic-touch", noOverrides)),
  ).toMatchObject({ cost: { total: 2, pips: { green: 1 } } });
});

it("preserves a Contender's printed character identity", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Contender"],
      ["Number", "AC2-001"],
      ["Character Name", "Death"],
      ["Affiliation", "Harbinger"],
      ["Color", "Black"],
      ["Attack", "1"],
      ["Defense", "0"],
    ]),
    name: "Death, Chaos Bringer",
  };
  expect(expectPrinted(mapSourceCard(record, "verified-death", { "ac2-001": 30 }))).toMatchObject({
    cardType: "contender",
    characterName: "Death",
  });
});
it("preserves SotV-002's two printed black pips", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Clash"],
      ["Number", "SotV-002"],
      ["Affiliation", "Harbinger"],
      ["Color", "Black"],
      ["Resource Cost", "4"],
      ["Attack", "3"],
      ["Defense", "4"],
    ]),
    name: "Death, Charging Through",
  };
  expect(
    expectPrinted(mapSourceCard(applyPrintedErrata(record), "verified-charging", noOverrides)),
  ).toMatchObject({ cost: { total: 4, pips: { black: 2 } } });
});

it("preserves SotV-003's two printed black pips", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Clash"],
      ["Number", "SotV-003"],
      ["Affiliation", "Harbinger"],
      ["Color", "Black"],
      ["Resource Cost", "2"],
      ["Attack", "1"],
      ["Defense", "2"],
    ]),
    name: "Death, Critical Moment",
  };
  expect(
    expectPrinted(mapSourceCard(applyPrintedErrata(record), "verified-critical", noOverrides)),
  ).toMatchObject({ cost: { total: 2, pips: { black: 2 } } });
});

describe("Season 3 printed corrections", () => {
  it("imports the two verified Contender health values", () => {
    for (const [name, health] of [
      ["Valen Solariel, Healer of Eldralore", 20],
      ["Kilimanjaro, Power Erupting", 25],
    ] as const) {
      const record = {
        ...sourceRecord([
          ["CardType", "Contender"],
          ["Color", "White"],
          ["Affiliation", "Rogue"],
          ["Attack", "0"],
          ["Defense", "1"],
          ["Number", "AC7-072"],
        ]),
        name,
      };
      expect(
        expectPrinted(mapSourceCard(record, "test-contender", {}, contenderHealthByName)),
      ).toMatchObject({ cardType: "contender", health });
    }
  });
  it("maps Beginning as a Clashground and retains its seven red pips", () => {
    const record = {
      ...sourceRecord([
        ["CardType", "Accessory"],
        ["CardSubtype", "Relic"],
        ["Color", "Red"],
        ["Resource Cost", "RRRRRRR9"],
      ]),
      name: "The Beginning of the End",
    };
    expect(
      expectPrinted(mapSourceCard(applyPrintedErrata(record), "test-ground", {})),
    ).toMatchObject({
      cardType: "clashground",
      cost: { total: 9, pips: { red: 7 } },
      locationName: "Bardaga",
    });
  });
  it("fills missing Harbinger affiliation without dropping the printed stats", () => {
    for (const name of ["War, Bloodlust Commander", "Death, Queen of the Dark"]) {
      const record = {
        ...sourceRecord([
          ["CardType", "Clash"],
          ["Color", "Red"],
          ["Resource Cost", "RR3"],
          ["Attack", "3"],
          ["Defense", "3"],
        ]),
        name,
      };
      expect(
        expectPrinted(mapSourceCard(applyPrintedErrata(record), "test-clash", {})),
      ).toMatchObject({ cardType: "clash", affiliation: "harbinger", attack: 3, defense: 3 });
    }
  });
  it("imports the verified colored costs of the three Vault cards", () => {
    for (const [name, rawCost, color, pips, total, rarity] of [
      ["War's Gauntlets", "2", "red", 1, 2, "common"],
      ["Anzudak, in the Mix", "6", "red", 3, 6, "uncommon"],
      ["Danger Detected", "1", "blue", 1, 1, "uncommon"],
    ] as const) {
      const record = {
        ...sourceRecord([
          [
            "CardType",
            name === "Anzudak, in the Mix"
              ? "Clash"
              : name === "Danger Detected"
                ? "Action"
                : "Accessory",
          ],
          ["CardSubtype", name === "Danger Detected" ? "Basic" : "Contender Weapon"],
          ["Color", color === "blue" ? "Blue" : "Red"],
          ["Affiliation", "Dragon"],
          ["Resource Cost", rawCost],
          ["Attack", "4"],
          ["Defense", "3"],
        ]),
        name,
      };
      expect(
        expectPrinted(mapSourceCard(applyPrintedErrata(record), "test-vault", {})),
      ).toMatchObject({ cost: { total, pips: { [color]: pips } }, rarity });
    }
  });
});

it("keeps lower-left labels independent of the title and guards a reused collector", () => {
  const record = {
    ...sourceRecord([
      ["Number", "AC6-150"],
      ["CardType", "Clash"],
      ["Affiliation", "Harbinger"],
      ["Color", "Red"],
      ["Rarity", "Common"],
    ]),
    name: "Genesis, Harbinger of War",
    attack: "3",
    defense: "3",
    resourceCost: "R3",
    characterName: "Genesis",
  };
  expect(expectPrinted(mapSourceCard(record, "ac-ac6-150", noOverrides))).toMatchObject({
    characterName: "War",
    planet: "Zenith Prime",
  });
  expect(() => mapSourceCard({ ...record, name: "New card" }, "ac-ac6-150", noOverrides)).toThrow(
    /printed label/,
  );
});

it("reads the two specific resources below AC2-059 and stops on a new cost", () => {
  const record = {
    ...sourceRecord([
      ["CardType", "Clash"],
      ["Color", "White"],
      ["Affiliation", "Harbinger"],
      ["Number", "AC2-059"],
    ]),
    name: "Conquest, the Undefeated",
    resourceCost: "2",
    attack: "2",
    defense: "2",
  };
  const map = (resourceCost: string) =>
    mapSourceCard({ ...record, resourceCost }, "ac-ac2-059", noOverrides);
  expect(expectPrinted(map("2"))).toMatchObject({ cost: { total: 2, pips: { white: 2 } } });
  expect(map("WW2")).toEqual(map("2"));
  expect(() => map("WWW2")).toThrow(/printed cost/);
});

it("CR 8, AC6-096 is a Weapon despite the feed's Relic tag", () => {
  const record = {
    ...sourceRecord([
      ["Number", "AC6-096"],
      ["CardType", "Accessory"],
      ["CardSubtype", "Relic"],
      ["Color", "White"],
      ["Resource Cost", "WW3"],
    ]),
    name: "Zephyrstrike",
  };
  const corrected = applyPrintedErrata(record);
  expect(applyPrintedErrata(corrected)).toEqual(corrected);
  const card = expectPrinted(mapSourceCard(corrected, "ac-ac6-096", noOverrides));
  expect(card).toMatchObject({
    cardType: "accessory",
    subtype: "weapon",
    attachCost: { white: 1 },
  });
});

it.each([
  ["Attach ([Windhoof]/[Avenging Guy]): W", { white: 1 }],
  ["Attach ([Cadavros]): BG", { black: 1, green: 1 }],
  ["Attach ((Dragon Symbol)): RR", { red: 2 }],
  ["Attach [Shadowblade]: UUUU – Reduce U for each Bounty Counter", { blue: 4 }],
  ["Attach ([Alpha Hunter]/[Rogue]): B/U – Reduce U", { black: 1 }],
  ["Attach: U Attached Clash card gets a bonus.", { blue: 1 }],
  ["Attach: Banish two cards.", null],
  ["Attach: Send a Clash card you control to Oblivion.", null],
  ["Attach: BWY", null],
] as const)("reads the main attach price in %s", (description, expected) => {
  expect(parseAttachCost(description)).toEqual(expected);
});

it.each([
  [
    "AC4-025",
    "Grenade Launcher",
    "Weapon",
    "BB3",
    "Attach: B",
    { cardType: "accessory", subtype: "contender-weapon", attachCost: { black: 1 } },
  ],
  [
    "AC4-032",
    "Reaper's Embrace",
    "Relic",
    "BB5",
    "Counter - Attack: Banish target attacking Clash card.",
    { cardType: "action", subtype: "quick", counterTags: ["counter-attack"] },
  ],
] as const)("uses the printed type on %s", (number, name, subtype, cost, description, expected) => {
  const card = applyPrintedErrata({
    ...sourceRecord([
      ["Number", number],
      ["CardType", "Accessory"],
      ["CardSubtype", subtype],
      ["Color", "Black"],
      ["Resource Cost", cost],
    ]),
    name,
    description,
  });
  expect(applyPrintedErrata(card)).toEqual(card);
  expect(
    expectPrinted(mapSourceCard(card, "ac-" + number.toLowerCase(), noOverrides)),
  ).toMatchObject(expected);
});
it.each(["Moxie, Preparing for Battle", "Moxie, Preparing For Battle"])(
  "retains the Weapon check from the errata for %s",
  (name) => {
    expect(
      applyPrintedErrata({
        ...sourceRecord([
          ["Number", "AC1-004"],
          ["CardType", "Clash"],
        ]),
        name,
      }).description,
    ).toBe("Trigger - Enter: If you control a Weapon, you may draw a card.");
  },
);
