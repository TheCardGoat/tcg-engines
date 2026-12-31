import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06SturmUndDrang119: CommandCard = {
  cardNumber: "GD06-119",
  name: "Sturm und Drang",
  type: "command",
  color: "white",
  traits: ["gundam fighter", "special move", "dg cells"],
  id: "GD06-119",
  canonicalId: "GD06-119",
  externalIds: { bandai: "gundam:gd06-119" },
  slug: "sturm-und-drang-gd06-119",
  displayName: "Sturm und Drang",
  rulesText:
    "【Action】Choose 1 enemy Unit with 3 or less HP. Rest it. After activating this card's 【Action】, you may pair this card from your trash with one of your (MF) Units.\n【Pilot】[Schwarz Bruder]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-119",
  printings: [
    {
      id: "GD06-119",
      artId: "GD06-119",
      setCode: "GD06",
      collectorNumber: "GD06-119",
      cardNumber: "GD06-119",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-119.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-119",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-119.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Fighter G Gundam",
  level: 5,
  cost: 1,
  pilotName: "Schwarz Bruder",
  apBonus: 1,
  hpBonus: 2,
  effect:
    "【Action】Choose 1 enemy Unit with 3 or less HP. Rest it. After activating this card's 【Action】, you may pair this card from your trash with one of your (MF) Units.\n【Pilot】[Schwarz Bruder]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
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
                  value: 3,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 enemy Unit with 3 or less HP. Rest it. After activating this card's 【Action】, you may pair this card from your trash with one of your (MF) Units.",
      afterResolution: [
        {
          optional: true,
          action: {
            action: "pairSourceFromZone",
            requiredZone: "trash",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "mf",
                },
              ],
            },
          },
        },
      ],
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
