import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd065thLuna129: BaseCard = {
  cardNumber: "GD06-129",
  name: "5th Luna",
  type: "base",
  color: "purple",
  traits: ["stronghold"],
  id: "GD06-129",
  canonicalId: "GD06-129",
  externalIds: { bandai: "gundam:gd06-129" },
  slug: "5th-luna-gd06-129",
  displayName: "5th Luna",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Destroyed】If you have any Shields in play, deploy 1 [Axis]((Neo Zeon)･AP0･HP5) Base token.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-129",
  printings: [
    {
      id: "GD06-129",
      artId: "GD06-129",
      setCode: "GD06",
      collectorNumber: "GD06-129",
      cardNumber: "GD06-129",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-129.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-129",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-129.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Char's Counterattack",
  level: 4,
  cost: 3,
  hp: 2,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Destroyed】If you have any Shields in play, deploy 1 [Axis]((Neo Zeon)･AP0･HP5) Base token.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "deploySelf" } }],
      sourceText: "【Burst】Deploy this card.",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [{ action: { action: "addShieldToHand", count: 1 } }],
      sourceText: "【Deploy】Add 1 of your Shields to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["destroyed"] },
      directives: [
        {
          condition: { type: "shieldCount", owner: "friendly", comparison: "gte", count: 1 },
          thenDirectives: [{ action: { action: "deployBaseToken", printedCardNumber: "T-037" } }],
        },
      ],
      sourceText:
        "【Destroyed】If you have any Shields in play, deploy 1 [Axis]((Neo Zeon)·AP0·HP5) Base token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
