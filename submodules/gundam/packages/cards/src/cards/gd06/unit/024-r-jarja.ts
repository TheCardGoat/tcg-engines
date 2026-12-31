import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06RJarja024: UnitCard = {
  cardNumber: "GD06-024",
  name: "R-Jarja",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-024",
  canonicalId: "GD06-024",
  externalIds: { bandai: "gundam:gd06-024" },
  slug: "r-jarja-gd06-024",
  displayName: "R-Jarja",
  rulesText: "【Destroyed】Choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-024",
  printings: [
    {
      id: "GD06-024",
      artId: "GD06-024",
      setCode: "GD06",
      collectorNumber: "GD06-024",
      cardNumber: "GD06-024",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-024.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-024",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-024.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "[Chara Soon]",
  battlefieldZones: ["space", "earth"],
  effect: "【Destroyed】Choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
      },
      directives: [
        {
          action: {
            action: "destroy",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 3,
                },
              ],
              hasKeyword: "Blocker",
            },
          },
        },
      ],
      sourceText: "【Destroyed】Choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
