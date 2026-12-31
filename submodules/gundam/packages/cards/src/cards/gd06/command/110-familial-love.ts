import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06FamilialLove110: CommandCard = {
  cardNumber: "GD06-110",
  name: "Familial Love",
  type: "command",
  color: "red",
  traits: [],
  id: "GD06-110",
  canonicalId: "GD06-110",
  externalIds: { bandai: "gundam:gd06-110" },
  slug: "familial-love-gd06-110",
  displayName: "Familial Love",
  rulesText:
    "【Burst】Add this card to your hand.\n【Action】Choose 1 of your Units. It gets AP+2 during this battle. Then, if you have 3 or less cards in your hand, draw 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-110",
  printings: [
    {
      id: "GD06-110",
      artId: "GD06-110",
      setCode: "GD06",
      collectorNumber: "GD06-110",
      cardNumber: "GD06-110",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-110.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-110-p1",
      artId: "GD06-110_p1",
      setCode: "GD06",
      collectorNumber: "GD06-110-p1",
      cardNumber: "GD06-110",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-110_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-110",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-110.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 2,
  cost: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Action】Choose 1 of your Units. It gets AP+2 during this battle. Then, if you have 3 or less cards in your hand, draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 2,
            duration: "thisBattle",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
            },
          },
        },
        {
          condition: {
            type: "handCount",
            owner: "friendly",
            comparison: "lte",
            count: 3,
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
        "【Action】Choose 1 of your Units. It gets AP+2 during this battle. Then, if you have 3 or less cards in your hand, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
