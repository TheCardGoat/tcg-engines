import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06HopingForPeace120: CommandCard = {
  cardNumber: "GD06-120",
  name: "Hoping for Peace",
  type: "command",
  color: "white",
  traits: [],
  id: "GD06-120",
  canonicalId: "GD06-120",
  externalIds: { bandai: "gundam:gd06-120" },
  slug: "hoping-for-peace-gd06-120",
  displayName: "Hoping for Peace",
  rulesText:
    "【Burst】Choose 1 enemy Unit with 5 or less HP. Rest it.\n【Main】/【Action】Choose 1 enemy Unit. Rest it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-120",
  printings: [
    {
      id: "GD06-120",
      artId: "GD06-120",
      setCode: "GD06",
      collectorNumber: "GD06-120",
      cardNumber: "GD06-120",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-120.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-120",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-120.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 4,
  cost: 1,
  effect:
    "【Burst】Choose 1 enemy Unit with 5 or less HP. Rest it.\n【Main】/【Action】Choose 1 enemy Unit. Rest it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "rest",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText: "【Burst】Choose 1 enemy Unit with 5 or less HP. Rest it.",
    },
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "rest",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText: "【Main】/【Action】Choose 1 enemy Unit. Rest it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
