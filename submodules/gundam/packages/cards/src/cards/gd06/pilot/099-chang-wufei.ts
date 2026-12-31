import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06ChangWufei099: PilotCard = {
  cardNumber: "GD06-099",
  name: "Chang Wufei",
  type: "pilot",
  color: "white",
  traits: ["g team", "operation meteor", "mariemaia army"],
  id: "GD06-099",
  canonicalId: "GD06-099",
  externalIds: { bandai: "gundam:gd06-099" },
  slug: "chang-wufei-gd06-099",
  displayName: "Chang Wufei",
  rulesText:
    "【Burst】Add this card to your hand.\n【Attack】Choose 1 enemy Unit that is Lv.5 or higher. It gets AP-3 during this battle.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-099",
  printings: [
    {
      id: "GD06-099",
      artId: "GD06-099",
      setCode: "GD06",
      collectorNumber: "GD06-099",
      cardNumber: "GD06-099",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-099.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-099",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-099.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Attack】Choose 1 enemy Unit that is Lv.5 or higher. It gets AP-3 during this battle.",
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
      type: "triggered",
      activation: {
        timing: ["attack"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -3,
            duration: "thisBattle",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "gte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Attack】Choose 1 enemy Unit that is Lv.5 or higher. It gets AP-3 during this battle.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
