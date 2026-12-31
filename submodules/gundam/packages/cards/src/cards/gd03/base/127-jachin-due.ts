import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd03JachinDue127: BaseCard = {
  cardNumber: "GD03-127",
  name: "Jachin Due",
  type: "base",
  color: "red",
  traits: ["zaft", "stronghold"],
  id: "GD03-127",
  canonicalId: "GD03-127",
  externalIds: { bandai: "gundam:gd03-127" },
  slug: "jachin-due/gd03-127",
  displayName: "Jachin Due",
  set: { code: "GD03", name: "Steel Requiem[GD03]", packageId: "616103" },
  printNumber: "GD03-127",
  printings: [
    {
      id: "GD03-127",
      artId: "GD03-127",
      setCode: "GD03",
      collectorNumber: "GD03-127",
      cardNumber: "GD03-127",
      set: {
        code: "GD03",
        name: "Steel Requiem[GD03]",
        packageId: "616103",
      },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd03/GD03-127.webp",
      productName: "Steel Requiem[GD03]",
    },
  ],
  reprints: ["GD03-127"],
  selectedPrintingId: "GD03-127",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd03/GD03-127.webp",
  legality: "legal",
  level: 6,
  cost: 1,
  hp: 6,
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, Choose 1 friendly (ZAFT) Unit. It gets AP+3 during this turn.",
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
                    action: "statModifier",
                    stat: "ap",
                    amount: 3,
                    duration: "thisTurn",
                    target: {
                      owner: "friendly",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [
                        { attribute: "trait", comparison: "includes", value: "zaft" },
                      ],
                    },
                  },
                },
              ],
              sourceText: "Choose 1 friendly (ZAFT) Unit. It gets AP+3 during this turn.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, Choose 1 friendly (ZAFT) Unit. It gets AP+3 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
