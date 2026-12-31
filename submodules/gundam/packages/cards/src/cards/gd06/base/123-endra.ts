import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06Endra123: BaseCard = {
  cardNumber: "GD06-123",
  name: "Endra",
  type: "base",
  color: "green",
  traits: ["neo zeon", "warship"],
  id: "GD06-123",
  canonicalId: "GD06-123",
  externalIds: { bandai: "gundam:gd06-123" },
  slug: "endra-gd06-123",
  displayName: "Endra",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-123",
  printings: [
    {
      id: "GD06-123",
      artId: "GD06-123",
      setCode: "GD06",
      collectorNumber: "GD06-123",
      cardNumber: "GD06-123",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-123.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-123",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-123.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Fighter G Gundam",
  level: 4,
  cost: 2,
  hp: 5,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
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
            action: "resolveThenQueue",
            first: {
              action: "addShieldToHand",
              count: 1,
            },
            followUp: {
              type: "triggered",
              activation: {
                timing: [],
              },
              sourceText:
                "Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with <Blocker> and 3 or less AP. Destroy it.",
              directives: [
                {
                  condition: {
                    type: "and",
                    conditions: [
                      {
                        type: "isTurn",
                        whose: "friendly",
                      },
                      {
                        type: "unitCount",
                        owner: "friendly",
                        count: 1,
                        comparison: "gte",
                        hasTrait: "neo zeon",
                        attributeFilters: [
                          {
                            attribute: "pairedPilotLevel",
                            comparison: "lte",
                            value: 3,
                          },
                        ],
                      },
                    ],
                  },
                  thenDirectives: [
                    {
                      action: {
                        action: "destroy",
                        target: {
                          owner: "opponent",
                          cardType: "unit",
                          count: 1,
                          attributeFilters: [
                            {
                              attribute: "ap",
                              comparison: "lte",
                              value: 3,
                            },
                          ],
                          hasKeyword: "Blocker",
                        },
                      },
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn and you have a (Neo Zeon) Unit paired with a Pilot that is Lv.3 or lower in play, choose 1 enemy Unit with <Blocker> and 3 or less AP. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
