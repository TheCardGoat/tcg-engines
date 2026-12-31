import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st14PalaceAthene003: UnitCard = {
  cardNumber: "ST14-003",
  name: "Palace Athene",
  type: "unit",
  color: "white",
  traits: ["titans", "jupitris"],
  id: "ST14-003",
  canonicalId: "ST14-003",
  externalIds: { bandai: "gundam:st14-003" },
  slug: "palace-athene-st14-003",
  displayName: "Palace Athene",
  rulesText:
    "【Deploy】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-003",
  printings: [
    {
      id: "ST14-003",
      artId: "ST14-003",
      setCode: "ST14",
      collectorNumber: "ST14-003",
      cardNumber: "ST14-003",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-003.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-003-p1",
      artId: "ST14-003_p1",
      setCode: "ST14",
      collectorNumber: "ST14-003-p1",
      cardNumber: "ST14-003",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-003_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-003",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-003.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 4,
  linkCondition: "(Jupitris) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "queueEffectForOpponent",
            effect: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "exile",
                    target: { owner: "friendly", cardType: "unit", zone: "trash", count: 2 },
                  },
                },
              ],
              sourceText:
                "That player chooses 2 Unit cards from their trash. Exile them from the game.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
