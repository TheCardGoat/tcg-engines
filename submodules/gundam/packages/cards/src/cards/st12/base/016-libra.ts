import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const st12Libra016: BaseCard = {
  cardNumber: "ST12-016",
  name: "Libra",
  type: "base",
  color: "red",
  traits: ["white fang", "warship"],
  id: "ST12-016",
  canonicalId: "ST12-016",
  externalIds: { bandai: "gundam:st12-016" },
  slug: "libra-st12-016",
  displayName: "Libra",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\n【Activate･Main】Rest this Base：If a friendly Unit paired with a Pilot has destroyed an enemy Unit with battle damage this turn, choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-016",
  printings: [
    {
      id: "ST12-016",
      artId: "ST12-016",
      setCode: "ST12",
      collectorNumber: "ST12-016",
      cardNumber: "ST12-016",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-016.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-016-p1",
      artId: "ST12-016_p1",
      setCode: "ST12",
      collectorNumber: "ST12-016-p1",
      cardNumber: "ST12-016",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-016_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-016",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-016.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\n【Activate･Main】Rest this Base：If a friendly Unit paired with a Pilot has destroyed an enemy Unit with battle damage this turn, choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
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
        conditions: [
          {
            type: "pairedUnitDestroyedEnemyInBattleThisTurn",
          },
        ],
      },
      cost: {
        restSelf: true,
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
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Activate·Main】Rest this Base：If a friendly Unit paired with a Pilot has destroyed an enemy Unit with battle damage this turn, choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
