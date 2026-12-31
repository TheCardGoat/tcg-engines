import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06Alphaciders114: CommandCard = {
  cardNumber: "GD06-114",
  name: "Alphaciders",
  type: "command",
  color: "purple",
  traits: ["alphacide"],
  id: "GD06-114",
  canonicalId: "GD06-114",
  externalIds: { bandai: "gundam:gd06-114" },
  slug: "alphaciders-gd06-114",
  displayName: "Alphaciders",
  rulesText:
    "【Action】When playing this card, choose 1 of the following effects and activate it:\n\r\n■Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3.\n\r\n■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-114",
  printings: [
    {
      id: "GD06-114",
      artId: "GD06-114",
      setCode: "GD06",
      collectorNumber: "GD06-114",
      cardNumber: "GD06-114",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-114.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-114",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-114.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 1,
  effect:
    "【Action】When playing this card, choose 1 of the following effects and activate it:\n\r\n■Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3.\n\r\n■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          kind: "chooseOne",
          options: [
            {
              label:
                "Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3.",
              directives: [
                {
                  action: {
                    action: "resolveThenQueue",
                    followUp: {
                      type: "triggered",
                      activation: {
                        timing: [],
                      },
                      directives: [
                        {
                          action: {
                            action: "reduceNextDamage",
                            amount: 3,
                            target: {
                              owner: "friendly",
                              cardType: "unit",
                              count: 1,
                              attributeFilters: [
                                {
                                  attribute: "trait",
                                  comparison: "includes",
                                  value: "alphacide",
                                },
                              ],
                            },
                            damageType: "battle",
                            duration: "thisBattle",
                          },
                        },
                      ],
                      sourceText:
                        "Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3.",
                    },
                  },
                },
              ],
            },
            {
              label: "Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
              directives: [
                {
                  action: {
                    action: "resolveThenQueue",
                    followUp: {
                      type: "triggered",
                      activation: {
                        timing: [],
                      },
                      directives: [
                        {
                          action: {
                            action: "destroy",
                            target: {
                              owner: "opponent",
                              cardType: "unit",
                              count: 1,
                              attributeFilters: [
                                {
                                  attribute: "level",
                                  comparison: "lte",
                                  value: 2,
                                },
                              ],
                            },
                          },
                        },
                      ],
                      sourceText: "Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Action】When playing this card, choose 1 of the following effects and activate it: ■Choose 1 friendly (Alphacide) Unit. During this battle, when it receives enemy battle damage, reduce it by 3. ■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
