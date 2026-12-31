import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06KelleyLayzner095: PilotCard = {
  cardNumber: "GD06-095",
  name: "Kelley Layzner",
  type: "pilot",
  color: "purple",
  traits: ["zeon", "civilian"],
  id: "GD06-095",
  canonicalId: "GD06-095",
  externalIds: { bandai: "gundam:gd06-095" },
  slug: "kelley-layzner-gd06-095",
  displayName: "Kelley Layzner",
  rulesText:
    "【Burst】Add this card to your hand.\n【Attack】You may deal 1 damage to this Unit. If you do, choose 1 of your (Zeon) Units. It gets AP+2 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-095",
  printings: [
    {
      id: "GD06-095",
      artId: "GD06-095",
      setCode: "GD06",
      collectorNumber: "GD06-095",
      cardNumber: "GD06-095",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-095.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-095",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-095.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 1,
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Attack】You may deal 1 damage to this Unit. If you do, choose 1 of your (Zeon) Units. It gets AP+2 during this turn.",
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
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
          optional: true,
        },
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
                  value: "zeon",
                },
              ],
            },
          },
          dependsOnPrevious: true,
        },
      ],
      sourceText:
        "【Attack】You may deal 1 damage to this Unit. If you do, choose 1 of your (Zeon) Units. It gets AP+2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
