import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06OnEdge108: CommandCard = {
  cardNumber: "GD06-108",
  name: "On Edge",
  type: "command",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-108",
  canonicalId: "GD06-108",
  externalIds: { bandai: "gundam:gd06-108" },
  slug: "on-edge-gd06-108",
  displayName: "On Edge",
  rulesText:
    "【Main】All friendly (Neo Zeon) Units that are Lv.4 or lower get AP+2 during this turn.\n【Pilot】[Chara Soon]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-108",
  printings: [
    {
      id: "GD06-108",
      artId: "GD06-108",
      setCode: "GD06",
      collectorNumber: "GD06-108",
      cardNumber: "GD06-108",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-108.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-108",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-108.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 4,
  cost: 1,
  pilotName: "Chara Soon",
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Main】All friendly (Neo Zeon) Units that are Lv.4 or lower get AP+2 during this turn.\n【Pilot】[Chara Soon]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main"],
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
              count: "all",
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 4,
                },
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "neo zeon",
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Main】All friendly (Neo Zeon) Units that are Lv.4 or lower get AP+2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
