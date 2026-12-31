import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st11Kapool009: UnitCard = {
  cardNumber: "ST11-009",
  name: "Kapool",
  type: "unit",
  color: "purple",
  traits: ["militia", "marine"],
  id: "ST11-009",
  canonicalId: "ST11-009",
  externalIds: { bandai: "gundam:st11-009" },
  slug: "kapool-st11-009",
  displayName: "Kapool",
  rulesText:
    "【Destroyed】If it is your opponent's turn and a friendly (Marine) Unit is in play, draw 1.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-009",
  printings: [
    {
      id: "ST11-009",
      artId: "ST11-009",
      setCode: "ST11",
      collectorNumber: "ST11-009",
      cardNumber: "ST11-009",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-009.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-009-p1",
      artId: "ST11-009_p1",
      setCode: "ST11",
      collectorNumber: "ST11-009-p1",
      cardNumber: "ST11-009",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-009_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-009",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-009.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 1,
  cost: 1,
  ap: 1,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Destroyed】If it is your opponent's turn and a friendly (Marine) Unit is in play, draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
        conditions: [
          {
            type: "and",
            conditions: [
              { type: "isTurn", whose: "opponent" },
              {
                type: "unitCount",
                owner: "friendly",
                comparison: "gte",
                count: 1,
                hasTrait: "marine",
              },
            ],
          },
        ],
      },
      directives: [{ action: { action: "draw", count: 1 } }],
      sourceText:
        "【Destroyed】If it is your opponent's turn and a friendly (Marine) Unit is in play, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
