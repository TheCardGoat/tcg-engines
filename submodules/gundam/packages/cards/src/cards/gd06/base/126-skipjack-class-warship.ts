import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06SkipjackClassWarship126: BaseCard = {
  cardNumber: "GD06-126",
  name: "Skipjack-class Warship",
  type: "base",
  color: "red",
  traits: ["gjallarhorn", "warship"],
  id: "GD06-126",
  canonicalId: "GD06-126",
  externalIds: { bandai: "gundam:gd06-126" },
  slug: "skipjack-class-warship-gd06-126",
  displayName: "Skipjack-class Warship",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if a friendly (Gjallarhorn) Unit is in play, choose 1 damaged enemy Unit. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-126",
  printings: [
    {
      id: "GD06-126",
      artId: "GD06-126",
      setCode: "GD06",
      collectorNumber: "GD06-126",
      cardNumber: "GD06-126",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-126.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-126",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-126.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if a friendly (Gjallarhorn) Unit is in play, choose 1 damaged enemy Unit. Deal 1 damage to it.",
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
                  condition: {
                    type: "unitCount",
                    owner: "friendly",
                    comparison: "gte",
                    count: 1,
                    hasTrait: "gjallarhorn",
                  },
                  thenDirectives: [
                    {
                      action: {
                        action: "dealDamage",
                        amount: 1,
                        target: { owner: "opponent", cardType: "unit", count: 1, state: "damaged" },
                      },
                    },
                  ],
                },
              ],
              sourceText:
                "if a friendly (Gjallarhorn) Unit is in play, choose 1 damaged enemy Unit. Deal 1 damage to it.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, if a friendly (Gjallarhorn) Unit is in play, choose 1 damaged enemy Unit. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
