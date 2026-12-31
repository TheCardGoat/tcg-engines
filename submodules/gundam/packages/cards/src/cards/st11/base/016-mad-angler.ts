import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const st11MadAngler016: BaseCard = {
  cardNumber: "ST11-016",
  name: "Mad Angler",
  type: "base",
  color: "blue",
  traits: ["zeon", "warship", "marine"],
  id: "ST11-016",
  canonicalId: "ST11-016",
  externalIds: { bandai: "gundam:st11-016" },
  slug: "mad-angler-st11-016",
  displayName: "Mad Angler",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if 4 or more enemy Units are in play, choose 1 rested enemy Unit. Deal 2 damage to it.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-016",
  printings: [
    {
      id: "ST11-016",
      artId: "ST11-016",
      setCode: "ST11",
      collectorNumber: "ST11-016",
      cardNumber: "ST11-016",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-016.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-016-p1",
      artId: "ST11-016_p1",
      setCode: "ST11",
      collectorNumber: "ST11-016-p1",
      cardNumber: "ST11-016",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-016_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-016",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-016.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if 4 or more enemy Units are in play, choose 1 rested enemy Unit. Deal 2 damage to it.",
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
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "addShieldToHand", count: 1 },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  condition: { type: "unitCount", owner: "opponent", comparison: "gte", count: 4 },
                  thenDirectives: [
                    {
                      action: {
                        action: "dealDamage",
                        amount: 2,
                        target: { owner: "opponent", cardType: "unit", count: 1, state: "rested" },
                      },
                    },
                  ],
                },
              ],
              sourceText:
                "if 4 or more enemy Units are in play, choose 1 rested enemy Unit. Deal 2 damage to it.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, if 4 or more enemy Units are in play, choose 1 rested enemy Unit. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
