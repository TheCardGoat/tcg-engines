import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st13OperationToInterceptSolomon015: CommandCard = {
  cardNumber: "ST13-015",
  name: "Operation to Intercept Solomon",
  type: "command",
  color: "red",
  traits: [],
  id: "ST13-015",
  canonicalId: "ST13-015",
  externalIds: { bandai: "gundam:st13-015" },
  slug: "operation-to-intercept-solomon-st13-015",
  displayName: "Operation to Intercept Solomon",
  rulesText:
    "【Burst】Add this card to your hand.\n【Main】/【Action】Choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit. Deal 3 damage to it.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-015",
  printings: [
    {
      id: "ST13-015",
      artId: "ST13-015",
      setCode: "ST13",
      collectorNumber: "ST13-015",
      cardNumber: "ST13-015",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-015.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-015-p1",
      artId: "ST13-015_p1",
      setCode: "ST13",
      collectorNumber: "ST13-015-p1",
      cardNumber: "ST13-015",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-015_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-015",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-015.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 2,
  effect:
    "【Burst】Add this card to your hand.\n【Main】/【Action】Choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit. Deal 3 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "command",
      activation: { timing: ["main", "action"] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "exile",
              target: { owner: "friendly", cardType: "unit", count: 3, zone: "trash" },
            },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "dealDamage",
                    amount: 3,
                    target: { owner: "opponent", cardType: "unit", count: 1 },
                  },
                },
              ],
              sourceText: "If you do, choose 1 enemy Unit. Deal 3 damage to it.",
            },
          },
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 enemy Unit. Deal 3 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
