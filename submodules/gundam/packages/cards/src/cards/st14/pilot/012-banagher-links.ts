import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st14BanagherLinks012: PilotCard = {
  cardNumber: "ST14-012",
  name: "Banagher Links",
  type: "pilot",
  color: "green",
  traits: ["civilian", "newtype"],
  id: "ST14-012",
  canonicalId: "ST14-012",
  externalIds: { bandai: "gundam:st14-012" },
  slug: "banagher-links-st14-012",
  displayName: "Banagher Links",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 friendly Unit that is Lv.5 or higher. During this turn, it may choose an active enemy Unit with 5 or less AP as its attack target.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-012",
  printings: [
    {
      id: "ST14-012",
      artId: "ST14-012",
      setCode: "ST14",
      collectorNumber: "ST14-012",
      cardNumber: "ST14-012",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-012.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-012-p1",
      artId: "ST14-012_p1",
      setCode: "ST14",
      collectorNumber: "ST14-012-p1",
      cardNumber: "ST14-012",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-012_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-012",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-012.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 friendly Unit that is Lv.5 or higher. During this turn, it may choose an active enemy Unit with 5 or less AP as its attack target.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
      },
      directives: [
        {
          action: {
            action: "chooseAttackTarget",
            unit: {
              owner: "friendly",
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
            attackTarget: {
              owner: "opponent",
              cardType: "unit",
              state: "active",
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【When Paired】Choose 1 friendly Unit that is Lv.5 or higher. During this turn, it may choose an active enemy Unit with 5 or less AP as its attack target.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
