import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st12TwoUnicorns015: CommandCard = {
  cardNumber: "ST12-015",
  name: "Two Unicorns",
  type: "command",
  color: "purple",
  traits: [],
  id: "ST12-015",
  canonicalId: "ST12-015",
  externalIds: { bandai: "gundam:st12-015" },
  slug: "two-unicorns-st12-015",
  displayName: "Two Unicorns",
  rulesText:
    "【Action】When playing this card, choose 1 of the following effects and activate it：\n\n■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.\n\n■Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-015",
  printings: [
    {
      id: "ST12-015",
      artId: "ST12-015",
      setCode: "ST12",
      collectorNumber: "ST12-015",
      cardNumber: "ST12-015",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-015.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-015-p1",
      artId: "ST12-015_p1",
      setCode: "ST12",
      collectorNumber: "ST12-015-p1",
      cardNumber: "ST12-015",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-015_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-015",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-015.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 4,
  cost: 1,
  effect:
    "【Action】When playing this card, choose 1 of the following effects and activate it：\n\n■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it.\n\n■Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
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
            {
              label:
                "Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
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
                            action: "dealDamage",
                            amount: 2,
                            target: {
                              owner: "friendly",
                              cardType: "unit",
                              count: 1,
                            },
                          },
                        },
                        {
                          action: {
                            action: "dealDamage",
                            amount: 2,
                            target: {
                              owner: "opponent",
                              cardType: "unit",
                              count: 1,
                              attributeFilters: [
                                {
                                  attribute: "level",
                                  comparison: "gte",
                                  value: 5,
                                },
                              ],
                            },
                          },
                          sharesTargetChoiceWithPrevious: true,
                        },
                      ],
                      sourceText:
                        "Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Action】When playing this card, choose 1 of the following effects and activate it： ■Choose 1 enemy Unit that is Lv.2 or lower. Destroy it. ■Choose 1 friendly Unit and 1 enemy Unit that is Lv.5 or higher. Deal 2 damage to them.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
