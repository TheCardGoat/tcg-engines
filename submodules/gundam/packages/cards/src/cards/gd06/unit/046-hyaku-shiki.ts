import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06HyakuShiki046: UnitCard = {
  cardNumber: "GD06-046",
  name: "Hyaku-Shiki",
  type: "unit",
  color: "red",
  traits: ["aeug", "gundam team"],
  id: "GD06-046",
  canonicalId: "GD06-046",
  externalIds: { bandai: "gundam:gd06-046" },
  slug: "hyaku-shiki-gd06-046",
  displayName: "Hyaku-Shiki",
  rulesText: "【Attack】Choose 1 of your other (Gundam Team) Units. It gets AP+2 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-046",
  printings: [
    {
      id: "GD06-046",
      artId: "GD06-046",
      setCode: "GD06",
      collectorNumber: "GD06-046",
      cardNumber: "GD06-046",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-046.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-046",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-046.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 4,
  cost: 3,
  ap: 4,
  hp: 3,
  linkCondition: "(Gundam Team) Trait",
  battlefieldZones: ["space", "earth"],
  effect: "【Attack】Choose 1 of your other (Gundam Team) Units. It gets AP+2 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 2,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "gundam team",
                },
              ],
              excludeSource: true,
            },
          },
        },
      ],
      sourceText:
        "【Attack】Choose 1 of your other (Gundam Team) Units. It gets AP+2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
