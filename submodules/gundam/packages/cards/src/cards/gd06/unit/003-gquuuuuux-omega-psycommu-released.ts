import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GquuuuuuxOmegaPsycommuReleased003: UnitCard = {
  cardNumber: "GD06-003",
  name: "GQuuuuuuX (Omega Psycommu Released)",
  type: "unit",
  color: "blue",
  traits: ["alphacide"],
  id: "GD06-003",
  canonicalId: "GD06-003",
  externalIds: { bandai: "gundam:gd06-003" },
  slug: "gquuuuuux-omega-psycommu-released-gd06-003",
  displayName: "GQuuuuuuX (Omega Psycommu Released)",
  rulesText:
    "Increase this Unit's AP by an amount equal to the number of cards in your hand.\n【Attack】If another friendly (Alphacide) Unit is in play and you have 5 or less cards in your hand, draw 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-003",
  printings: [
    {
      id: "GD06-003",
      artId: "GD06-003",
      setCode: "GD06",
      collectorNumber: "GD06-003",
      cardNumber: "GD06-003",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-003.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-003-p1",
      artId: "GD06-003_p1",
      setCode: "GD06",
      collectorNumber: "GD06-003-p1",
      cardNumber: "GD06-003",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-003_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-003",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-003.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 6,
  cost: 4,
  ap: 2,
  hp: 5,
  linkCondition: "[Amate Yuzuriha (Machu)]",
  battlefieldZones: ["space", "earth"],
  effect:
    "Increase this Unit's AP by an amount equal to the number of cards in your hand.\n【Attack】If another friendly (Alphacide) Unit is in play and you have 5 or less cards in your hand, draw 1.",
  effects: [
    {
      type: "constant",
      activation: {},
      directives: [
        {
          action: {
            action: "statModifierByCount",
            target: {
              owner: "self",
              cardType: "unit",
            },
            countFilter: {
              owner: "friendly",
              zone: "hand",
            },
            stat: "ap",
            amountPerMatch: 1,
            duration: "permanent",
          },
        },
      ],
      sourceText: "Increase this Unit's AP by an amount equal to the number of cards in your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
      },
      directives: [
        {
          condition: {
            type: "and",
            conditions: [
              {
                type: "unitCount",
                owner: "friendly",
                comparison: "gte",
                count: 1,
                excludeSelf: true,
                hasTrait: "alphacide",
              },
              {
                type: "handCount",
                owner: "friendly",
                comparison: "lte",
                count: 5,
              },
            ],
          },
          thenDirectives: [
            {
              action: {
                action: "draw",
                count: 1,
              },
            },
          ],
        },
      ],
      sourceText:
        "【Attack】If another friendly (Alphacide) Unit is in play and you have 5 or less cards in your hand, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
