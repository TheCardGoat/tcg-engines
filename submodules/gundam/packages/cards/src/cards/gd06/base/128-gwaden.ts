import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06Gwaden128: BaseCard = {
  cardNumber: "GD06-128",
  name: "Gwaden",
  type: "base",
  color: "purple",
  traits: ["zeon", "delaz fleet", "warship"],
  id: "GD06-128",
  canonicalId: "GD06-128",
  externalIds: { bandai: "gundam:gd06-128" },
  slug: "gwaden-gd06-128",
  displayName: "Gwaden",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Activate･Main】Rest this Base：Choose 1 friendly (Zeon) Unit. During this turn, when it receives enemy battle damage, reduce it by 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-128",
  printings: [
    {
      id: "GD06-128",
      artId: "GD06-128",
      setCode: "GD06",
      collectorNumber: "GD06-128",
      cardNumber: "GD06-128",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-128.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-128",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-128.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\r\n【Activate･Main】Rest this Base：Choose 1 friendly (Zeon) Unit. During this turn, when it receives enemy battle damage, reduce it by 1.",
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
      type: "activated",
      activation: { timing: ["activate:main"] },
      cost: { restSelf: true },
      directives: [
        {
          action: {
            action: "reduceNextDamage",
            amount: 1,
            consuming: false,
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "zeon" }],
            },
            damageType: "battle",
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【Activate·Main】Rest this Base：Choose 1 friendly (Zeon) Unit. During this turn, when it receives enemy battle damage, reduce it by 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
