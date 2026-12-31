import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ZakuF2060: UnitCard = {
  cardNumber: "GD06-060",
  name: "Zaku Ⅱ F2",
  type: "unit",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-060",
  canonicalId: "GD06-060",
  externalIds: { bandai: "gundam:gd06-060" },
  slug: "zaku-ii-f2-gd06-060",
  displayName: "Zaku Ⅱ F2",
  rulesText: "While there are 4 or more (Zeon) Unit cards in your trash, this Unit gets AP+1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-060",
  printings: [
    {
      id: "GD06-060",
      artId: "GD06-060",
      setCode: "GD06",
      collectorNumber: "GD06-060",
      cardNumber: "GD06-060",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-060.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-060",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-060.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 2,
  cost: 1,
  ap: 2,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect: "While there are 4 or more (Zeon) Unit cards in your trash, this Unit gets AP+1.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            cardType: "unit",
            comparison: "gte",
            count: 4,
            hasTrait: "zeon",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 1,
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText: "While there are 4 or more (Zeon) Unit cards in your trash, this Unit gets AP+1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
