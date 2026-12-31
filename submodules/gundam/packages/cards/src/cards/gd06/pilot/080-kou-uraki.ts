import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06KouUraki080: PilotCard = {
  cardNumber: "GD06-080",
  name: "Kou Uraki",
  type: "pilot",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-080",
  canonicalId: "GD06-080",
  externalIds: { bandai: "gundam:gd06-080" },
  slug: "kou-uraki-gd06-080",
  displayName: "Kou Uraki",
  rulesText:
    "【Burst】Add this card to your hand.\n【Activate･Action】【Once per Turn】If you have drawn with an effect during this turn, choose 1 of your Units. It recovers 2 HP.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-080",
  printings: [
    {
      id: "GD06-080",
      artId: "GD06-080",
      setCode: "GD06",
      collectorNumber: "GD06-080",
      cardNumber: "GD06-080",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-080.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-080-p1",
      artId: "GD06-080_p1",
      setCode: "GD06",
      collectorNumber: "GD06-080-p1",
      cardNumber: "GD06-080",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-080_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-080",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-080.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Activate･Action】【Once per Turn】If you have drawn with an effect during this turn, choose 1 of your Units. It recovers 2 HP.",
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
      type: "activated",
      activation: {
        timing: ["activate:action"],
        conditions: [
          {
            type: "drewByEffectThisTurn",
          },
        ],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "recoverHP",
            amount: 2,
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Activate·Action】【Once per Turn】If you have drawn with an effect during this turn, choose 1 of your Units. It recovers 2 HP.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
