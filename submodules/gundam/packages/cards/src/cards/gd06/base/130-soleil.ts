import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const gd06Soleil130: BaseCard = {
  cardNumber: "GD06-130",
  name: "Soleil",
  type: "base",
  color: "white",
  traits: ["dianna counter", "warship"],
  id: "GD06-130",
  canonicalId: "GD06-130",
  externalIds: { bandai: "gundam:gd06-130" },
  slug: "soleil-gd06-130",
  displayName: "Soleil",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-130",
  printings: [
    {
      id: "GD06-130",
      artId: "GD06-130",
      setCode: "GD06",
      collectorNumber: "GD06-130",
      cardNumber: "GD06-130",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-130.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-130",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-130.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 5,
  cost: 1,
  hp: 6,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.",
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
                    action: "statModifierByCount",
                    target: {
                      owner: "opponent",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [{ attribute: "paired", comparison: "eq", value: false }],
                    },
                    countFilter: {
                      owner: "friendly",
                      cardType: "unit",
                      attributeFilters: [
                        {
                          attribute: "or",
                          filters: [
                            { attribute: "trait", comparison: "includes", value: "dianna counter" },
                            { attribute: "trait", comparison: "includes", value: "militia" },
                          ],
                        },
                      ],
                    },
                    stat: "ap",
                    amountPerMatch: -1,
                    duration: "thisTurn",
                  },
                },
              ],
              sourceText:
                "choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with no paired Pilot. Reduce its AP by an amount equal to the number of friendly (Dianna Counter)/(Militia) Units during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
