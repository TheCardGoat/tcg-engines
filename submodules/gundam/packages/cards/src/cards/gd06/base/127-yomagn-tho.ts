import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06YomagnTho127: BaseCard = {
  cardNumber: "GD06-127",
  name: "Yomagn'tho",
  type: "base",
  color: "purple",
  traits: ["zeon", "stronghold"],
  id: "GD06-127",
  canonicalId: "GD06-127",
  externalIds: { bandai: "gundam:gd06-127" },
  slug: "yomagn-tho-gd06-127",
  displayName: "Yomagn'tho",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn, place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-127",
  printings: [
    {
      id: "GD06-127",
      artId: "GD06-127",
      setCode: "GD06",
      collectorNumber: "GD06-127",
      cardNumber: "GD06-127",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-127.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-127",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-127.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 2,
  hp: 5,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn, place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.",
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
            condition: { type: "isTurn", whose: "friendly" },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "millDeck",
                    count: 2,
                    owner: "self",
                    ifMilledTrait: {
                      trait: "alphacide",
                      followUp: {
                        type: "triggered",
                        activation: {},
                        directives: [
                          {
                            action: {
                              action: "destroy",
                              target: {
                                owner: "opponent",
                                cardType: "unit",
                                count: 1,
                                attributeFilters: [
                                  { attribute: "ap", comparison: "lte", value: 2 },
                                ],
                              },
                            },
                          },
                        ],
                        sourceText: "choose 1 enemy Unit with 2 or less AP. Destroy it.",
                      },
                    },
                  },
                },
              ],
              sourceText:
                "place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, if it is your turn, place the top 2 cards of your deck into your trash. If you place an (Alphacide) card with this effect, choose 1 enemy Unit with 2 or less AP. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
