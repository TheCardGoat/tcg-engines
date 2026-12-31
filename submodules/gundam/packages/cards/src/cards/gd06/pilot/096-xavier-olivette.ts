import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06XavierOlivette096: PilotCard = {
  cardNumber: "GD06-096",
  name: "Xavier Olivette",
  type: "pilot",
  color: "purple",
  traits: ["zeon", "newtype"],
  id: "GD06-096",
  canonicalId: "GD06-096",
  externalIds: { bandai: "gundam:gd06-096" },
  slug: "xavier-olivette-gd06-096",
  displayName: "Xavier Olivette",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】【Attack】Place the top card of your deck into your trash. If you place a (Zeon)/(Alphacide) card with this effect, all enemy Units get AP-1 during this battle.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-096",
  printings: [
    {
      id: "GD06-096",
      artId: "GD06-096",
      setCode: "GD06",
      collectorNumber: "GD06-096",
      cardNumber: "GD06-096",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-096.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-096",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-096.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】【Attack】Place the top card of your deck into your trash. If you place a (Zeon)/(Alphacide) card with this effect, all enemy Units get AP-1 during this battle.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["attack"], conditions: [{ type: "duringLink" }] },
      directives: [
        {
          action: {
            action: "millDeckThenStatModifierIfTrait",
            count: 1,
            owner: "self",
            traits: ["zeon", "alphacide"],
            stat: "ap",
            amount: -1,
            duration: "thisBattle",
            target: { owner: "opponent", cardType: "unit", count: "all" },
          },
        },
      ],
      sourceText:
        "【During Link】【Attack】Place the top card of your deck into your trash. If you place a (Zeon)/(Alphacide) card with this effect, all enemy Units get AP-1 during this battle.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
