import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06Aspite124: BaseCard = {
  cardNumber: "GD06-124",
  name: "Aspite",
  type: "base",
  color: "green",
  traits: ["ghingnham fleet", "warship"],
  id: "GD06-124",
  canonicalId: "GD06-124",
  externalIds: { bandai: "gundam:gd06-124" },
  slug: "aspite-gd06-124",
  displayName: "Aspite",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Activate･Main】Rest this Base：If you have 3 or more (Ghingnham Fleet)/(Long-Range Weapon) Units in play, all your (Ghingnham Fleet) Units get AP+1 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-124",
  printings: [
    {
      id: "GD06-124",
      artId: "GD06-124",
      setCode: "GD06",
      collectorNumber: "GD06-124",
      cardNumber: "GD06-124",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-124.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-124",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-124.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Activate･Main】Rest this Base：If you have 3 or more (Ghingnham Fleet)/(Long-Range Weapon) Units in play, all your (Ghingnham Fleet) Units get AP+1 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "deploySelf",
          },
        },
      ],
      sourceText: "【Burst】Deploy this card.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "addShieldToHand",
            count: 1,
          },
        },
      ],
      sourceText: "【Deploy】Add 1 of your Shields to your hand.",
    },
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
      },
      cost: {
        restSelf: true,
      },
      directives: [
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 3,
            hasTrait: ["ghingnham fleet", "long-range weapon"],
          },
          thenDirectives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: 1,
                duration: "thisTurn",
                target: {
                  owner: "friendly",
                  cardType: "unit",
                  count: "all",
                  attributeFilters: [
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "ghingnham fleet",
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Activate·Main】Rest this Base：If you have 3 or more (Ghingnham Fleet)/(Long-Range Weapon) Units in play, all your (Ghingnham Fleet) Units get AP+1 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
