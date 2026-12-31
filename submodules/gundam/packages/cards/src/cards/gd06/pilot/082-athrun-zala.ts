import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06AthrunZala082: PilotCard = {
  cardNumber: "GD06-082",
  name: "Athrun Zala",
  type: "pilot",
  color: "blue",
  traits: ["orb", "coordinator"],
  id: "GD06-082",
  canonicalId: "GD06-082",
  externalIds: { bandai: "gundam:gd06-082" },
  slug: "athrun-zala-gd06-082",
  displayName: "Athrun Zala",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 rested enemy Unit. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-082",
  printings: [
    {
      id: "GD06-082",
      artId: "GD06-082",
      setCode: "GD06",
      collectorNumber: "GD06-082",
      cardNumber: "GD06-082",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-082.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-082",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-082.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 5,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 rested enemy Unit. Deal 1 damage to it.",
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
        timing: ["whenPaired"],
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
              state: "rested",
            },
          },
        },
      ],
      sourceText: "【When Paired】Choose 1 rested enemy Unit. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
