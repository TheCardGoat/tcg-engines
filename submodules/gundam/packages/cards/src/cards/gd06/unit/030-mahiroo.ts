import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Mahiroo030: UnitCard = {
  cardNumber: "GD06-030",
  name: "Mahiroo",
  type: "unit",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-030",
  canonicalId: "GD06-030",
  externalIds: { bandai: "gundam:gd06-030" },
  slug: "mahiroo-gd06-030",
  displayName: "Mahiroo",
  rulesText:
    "While you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, this Unit gets AP+2.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-030",
  printings: [
    {
      id: "GD06-030",
      artId: "GD06-030",
      setCode: "GD06",
      collectorNumber: "GD06-030",
      cardNumber: "GD06-030",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-030.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-030",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-030.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 3,
  cost: 2,
  ap: 2,
  hp: 4,
  battlefieldZones: ["space", "earth"],
  effect:
    "While you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, this Unit gets AP+2.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 3,
            hasTrait: ["ghingnham fleet", "long-range weapon"],
            excludeSelf: true,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 2,
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "While you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, this Unit gets AP+2.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
