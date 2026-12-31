import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const st14Gryphios2016: BaseCard = {
  cardNumber: "ST14-016",
  name: "Gryphios 2",
  type: "base",
  color: "white",
  traits: ["titans", "stronghold"],
  id: "ST14-016",
  canonicalId: "ST14-016",
  externalIds: { bandai: "gundam:st14-016" },
  slug: "gryphios-2-st14-016",
  displayName: "Gryphios 2",
  rulesText:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\n【Once per Turn】During your turn, when a friendly Unit links, choose 1 enemy Unit that is Lv.5 or lower. It gets AP-1 during this turn.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-016",
  printings: [
    {
      id: "ST14-016",
      artId: "ST14-016",
      setCode: "ST14",
      collectorNumber: "ST14-016",
      cardNumber: "ST14-016",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-016.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-016-p1",
      artId: "ST14-016_p1",
      setCode: "ST14",
      collectorNumber: "ST14-016-p1",
      cardNumber: "ST14-016",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-016_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-016",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-016.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 3,
  cost: 1,
  hp: 5,
  battlefieldZones: ["space"],
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand.\n\n【Once per Turn】During your turn, when a friendly Unit links, choose 1 enemy Unit that is Lv.5 or lower. It gets AP-1 during this turn.",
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
            action: "addShieldToHand",
            count: 1,
          },
        },
      ],
      sourceText: "【Deploy】Add 1 of your Shields to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["whenLinked"],
        conditions: [
          {
            type: "isTurn",
            whose: "friendly",
          },
          {
            type: "eventCardMatches",
            target: {
              owner: "friendly",
              cardType: "unit",
            },
          },
        ],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -1,
            duration: "thisTurn",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when a friendly Unit links, choose 1 enemy Unit that is Lv.5 or lower. It gets AP-1 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
