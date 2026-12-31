import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06MashymreSZssa027: UnitCard = {
  cardNumber: "GD06-027",
  name: "Mashymre's Zssa",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-027",
  canonicalId: "GD06-027",
  externalIds: { bandai: "gundam:gd06-027" },
  slug: "mashymre-s-zssa-gd06-027",
  displayName: "Mashymre's Zssa",
  rulesText:
    "【Deploy】Choose 1 of your (Neo Zeon) Units. During this turn, it may choose an active enemy Unit with 4 or less AP as its attack target.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-027",
  printings: [
    {
      id: "GD06-027",
      artId: "GD06-027",
      setCode: "GD06",
      collectorNumber: "GD06-027",
      cardNumber: "GD06-027",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-027.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-027",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-027.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 2,
  linkCondition: "[Mashymre Cello]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 of your (Neo Zeon) Units. During this turn, it may choose an active enemy Unit with 4 or less AP as its attack target.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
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
                  attribute: "trait",
                  comparison: "includes",
                  value: "neo zeon",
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
                  value: 4,
                },
              ],
            },
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【Deploy】Choose 1 of your (Neo Zeon) Units. During this turn, it may choose an active enemy Unit with 4 or less AP as its attack target.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
