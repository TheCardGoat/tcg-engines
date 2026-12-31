import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06MashymreCello086: PilotCard = {
  cardNumber: "GD06-086",
  name: "Mashymre Cello",
  type: "pilot",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-086",
  canonicalId: "GD06-086",
  externalIds: { bandai: "gundam:gd06-086" },
  slug: "mashymre-cello-gd06-086",
  displayName: "Mashymre Cello",
  rulesText:
    "When playing this card from your hand and pairing it with a Unit with the [Mashymre Cello] link condition, it gets cost -1.\n\r\n【Burst】Add this card to your hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-086",
  printings: [
    {
      id: "GD06-086",
      artId: "GD06-086",
      setCode: "GD06",
      collectorNumber: "GD06-086",
      cardNumber: "GD06-086",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-086.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-086",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-086.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 1,
  apBonus: 0,
  hpBonus: 2,
  effect:
    "When playing this card from your hand and pairing it with a Unit with the [Mashymre Cello] link condition, it gets cost -1.\n\r\n【Burst】Add this card to your hand.",
  effects: [
    {
      type: "constant",
      activation: {},
      sourceText:
        "When playing this card from your hand and pairing it with a Unit with the [Mashymre Cello] link condition, it gets cost -1.",
      directives: [
        {
          action: {
            action: "pairingCostReduction",
            amount: 1,
            unit: {
              owner: "friendly",
              cardType: "unit",
              attributeFilters: [
                { attribute: "linkName", comparison: "includes", value: "Mashymre Cello" },
              ],
            },
          },
        },
      ],
    },
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
