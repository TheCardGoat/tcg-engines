import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06GymGhingnham085: PilotCard = {
  cardNumber: "GD06-085",
  name: "Gym Ghingnham",
  type: "pilot",
  color: "green",
  traits: ["ghingnham fleet", "moonrace"],
  id: "GD06-085",
  canonicalId: "GD06-085",
  externalIds: { bandai: "gundam:gd06-085" },
  slug: "gym-ghingnham-gd06-085",
  displayName: "Gym Ghingnham",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】All your (Ghingnham Fleet) Units get AP+1 during your opponent's turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-085",
  printings: [
    {
      id: "GD06-085",
      artId: "GD06-085",
      setCode: "GD06",
      collectorNumber: "GD06-085",
      cardNumber: "GD06-085",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-085.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-085",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-085.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 5,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】All your (Ghingnham Fleet) Units get AP+1 during your opponent's turn.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "constant",
      activation: { conditions: [{ type: "duringLink" }, { type: "isTurn", whose: "opponent" }] },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 1,
            duration: "permanent",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: "all",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "ghingnham fleet" },
              ],
            },
          },
        },
      ],
      sourceText:
        "【During Link】All your (Ghingnham Fleet) Units get AP+1 during your opponent's turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
