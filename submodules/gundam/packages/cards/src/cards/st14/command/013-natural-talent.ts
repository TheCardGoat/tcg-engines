import type { CommandCard } from "@tcg/gundam-types";

export const st14NaturalTalent013: CommandCard = {
  cardNumber: "ST14-013",
  name: "Natural Talent",
  type: "command",
  color: "white",
  traits: [],
  id: "ST14-013",
  canonicalId: "ST14-013",
  externalIds: { bandai: "gundam:st14-013" },
  slug: "natural-talent-st14-013",
  displayName: "Natural Talent",
  rulesText:
    "【Burst】Choose 1 enemy Unit. It gets AP-3 during this turn.\n【Main】/【Action】When playing this card, choose 1 of the following effects and activate it：\n\n■Choose 1 to 2 enemy Units with 3 or less HP. Rest them.\n\n■Choose 1 enemy Unit. It gets AP-3 during this turn.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-013",
  printings: [
    {
      id: "ST14-013",
      artId: "ST14-013",
      setCode: "ST14",
      collectorNumber: "ST14-013",
      cardNumber: "ST14-013",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-013.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-013-p1",
      artId: "ST14-013_p1",
      setCode: "ST14",
      collectorNumber: "ST14-013-p1",
      cardNumber: "ST14-013",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-013_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-013",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-013.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 4,
  cost: 2,
  effect:
    "【Burst】Choose 1 enemy Unit. It gets AP-3 during this turn.\n【Main】/【Action】When playing this card, choose 1 of the following effects and activate it：\n\n■Choose 1 to 2 enemy Units with 3 or less HP. Rest them.\n\n■Choose 1 enemy Unit. It gets AP-3 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -3,
            duration: "thisTurn",
            target: { owner: "opponent", cardType: "unit", count: 1 },
          },
        },
      ],
      sourceText: "【Burst】Choose 1 enemy Unit. It gets AP-3 during this turn.",
    },
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          kind: "chooseOne",
          options: [
            {
              label: "Choose 1 to 2 enemy Units with 3 or less HP. Rest them.",
              directives: [
                {
                  action: {
                    action: "resolveThenQueue",
                    followUp: {
                      type: "triggered",
                      activation: { timing: [] },
                      directives: [
                        {
                          action: {
                            action: "rest",
                            target: {
                              owner: "opponent",
                              cardType: "unit",
                              count: { min: 1, max: 2 },
                              attributeFilters: [{ attribute: "hp", comparison: "lte", value: 3 }],
                            },
                          },
                        },
                      ],
                      sourceText: "Choose 1 to 2 enemy Units with 3 or less HP. Rest them.",
                    },
                  },
                },
              ],
            },
            {
              label: "Choose 1 enemy Unit. It gets AP-3 during this turn.",
              directives: [
                {
                  action: {
                    action: "resolveThenQueue",
                    followUp: {
                      type: "triggered",
                      activation: { timing: [] },
                      directives: [
                        {
                          action: {
                            action: "statModifier",
                            stat: "ap",
                            amount: -3,
                            duration: "thisTurn",
                            target: { owner: "opponent", cardType: "unit", count: 1 },
                          },
                        },
                      ],
                      sourceText: "Choose 1 enemy Unit. It gets AP-3 during this turn.",
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
      sourceText:
        "【Main】/【Action】When playing this card, choose 1 of the following effects and activate it： ■Choose 1 to 2 enemy Units with 3 or less HP. Rest them. ■Choose 1 enemy Unit. It gets AP-3 during this turn.",
    },
  ],
  keywordEffects: [],
  rarity: "common",
};
