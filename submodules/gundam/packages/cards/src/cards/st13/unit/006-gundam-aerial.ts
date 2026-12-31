import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st13GundamAerial006: UnitCard = {
  cardNumber: "ST13-006",
  name: "Gundam Aerial",
  type: "unit",
  color: "red",
  traits: ["academy"],
  id: "ST13-006",
  canonicalId: "ST13-006",
  externalIds: { bandai: "gundam:st13-006" },
  slug: "gundam-aerial-st13-006",
  displayName: "Gundam Aerial",
  rulesText:
    "【During Pair】【Attack】If you are attacking the enemy player, choose 1 enemy Unit. Deal 2 damage to it.\n【Activate･Action】【Once per Turn】Rest 1 friendly Unit：Choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-006",
  printings: [
    {
      id: "ST13-006",
      artId: "ST13-006",
      setCode: "ST13",
      collectorNumber: "ST13-006",
      cardNumber: "ST13-006",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-006.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-006-p1",
      artId: "ST13-006_p1",
      setCode: "ST13",
      collectorNumber: "ST13-006-p1",
      cardNumber: "ST13-006",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-006_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-006",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-006.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam the Witch from Mercury",
  level: 6,
  cost: 5,
  ap: 5,
  hp: 4,
  linkCondition: "[Suletta Mercury]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair】【Attack】If you are attacking the enemy player, choose 1 enemy Unit. Deal 2 damage to it.\n【Activate･Action】【Once per Turn】Rest 1 friendly Unit：Choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "duringPair",
          },
          {
            type: "isAttackingPlayer",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 2,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【During Pair】【Attack】If you are attacking the enemy player, choose 1 enemy Unit. Deal 2 damage to it.",
    },
    {
      type: "activated",
      activation: {
        timing: ["activate:action"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      cost: {
        restTarget: {
          owner: "friendly",
          cardType: "unit",
          count: 1,
          state: "active",
        },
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
        "【Activate·Action】【Once per Turn】Rest 1 friendly Unit：Choose 1 enemy Unit that is Lv.4 or lower. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
