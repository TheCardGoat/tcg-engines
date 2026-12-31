import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06CoreBase045: UnitCard = {
  cardNumber: "GD06-045",
  name: "Core Base",
  type: "unit",
  color: "red",
  traits: ["aeug", "gundam team"],
  id: "GD06-045",
  canonicalId: "GD06-045",
  externalIds: { bandai: "gundam:gd06-045" },
  slug: "core-base-gd06-045",
  displayName: "Core Base",
  rulesText: "【Destroyed】Choose 1 enemy Unit that is Lv.5 or lower. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-045",
  printings: [
    {
      id: "GD06-045",
      artId: "GD06-045",
      setCode: "GD06",
      collectorNumber: "GD06-045",
      cardNumber: "GD06-045",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-045.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-045",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-045.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 2,
  battlefieldZones: ["space", "earth"],
  effect: "【Destroyed】Choose 1 enemy Unit that is Lv.5 or lower. Deal 1 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText: "【Destroyed】Choose 1 enemy Unit that is Lv.5 or lower. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
