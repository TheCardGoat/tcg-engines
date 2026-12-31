import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06Albion122: BaseCard = {
  cardNumber: "GD06-122",
  name: "Albion",
  type: "base",
  color: "blue",
  traits: ["earth federation", "albion squad", "warship"],
  id: "GD06-122",
  canonicalId: "GD06-122",
  externalIds: { bandai: "gundam:gd06-122" },
  slug: "albion-gd06-122",
  displayName: "Albion",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit that is Lv.2 or lower. Return it to its owner's hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-122",
  printings: [
    {
      id: "GD06-122",
      artId: "GD06-122",
      setCode: "GD06",
      collectorNumber: "GD06-122",
      cardNumber: "GD06-122",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-122.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-122",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-122.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 2,
  cost: 1,
  hp: 4,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit that is Lv.2 or lower. Return it to its owner's hand.",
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
                  action: {
                    action: "returnToHand",
                    target: {
                      owner: "opponent",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [{ attribute: "level", comparison: "lte", value: 2 }],
                    },
                  },
                },
              ],
              sourceText:
                "choose 1 enemy Unit that is Lv.2 or lower. Return it to its owner's hand.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit that is Lv.2 or lower. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
