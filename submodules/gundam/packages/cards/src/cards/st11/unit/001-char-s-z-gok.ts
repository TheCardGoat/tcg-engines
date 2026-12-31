import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st11CharSZGok001: UnitCard = {
  cardNumber: "ST11-001",
  name: "Char's Z'Gok",
  type: "unit",
  color: "blue",
  traits: ["zeon", "marine"],
  id: "ST11-001",
  canonicalId: "ST11-001",
  externalIds: { bandai: "gundam:st11-001" },
  slug: "char-s-z-gok-st11-001",
  displayName: "Char's Z'Gok",
  rulesText:
    "【During Pair】While 2 or more other friendly (Marine) Units are in play, enemy Units can't choose this Unit as their attack target.\n【Deploy】If another friendly (Marine) Unit is in play, choose 1 enemy Unit that is Lv.2 or lower. Return it to the bottom of its owner's deck.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-001",
  printings: [
    {
      id: "ST11-001",
      artId: "ST11-001",
      setCode: "ST11",
      collectorNumber: "ST11-001",
      cardNumber: "ST11-001",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-001.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-001-p1",
      artId: "ST11-001_p1",
      setCode: "ST11",
      collectorNumber: "ST11-001-p1",
      cardNumber: "ST11-001",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-001_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-001",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-001.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 3,
  linkCondition: "[Char Aznable]",
  battlefieldZones: ["earth"],
  effect:
    "【During Pair】While 2 or more other friendly (Marine) Units are in play, enemy Units can't choose this Unit as their attack target.\n【Deploy】If another friendly (Marine) Unit is in play, choose 1 enemy Unit that is Lv.2 or lower. Return it to the bottom of its owner's deck.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          { type: "duringPair" },
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 2,
            hasTrait: "marine",
            excludeSelf: true,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "restrictUnit",
            target: { owner: "self", cardType: "unit" },
            restrictions: ["cannotBeAttacked"],
          },
        },
      ],
      sourceText:
        "【During Pair】While 2 or more other friendly (Marine) Units are in play, enemy Units can't choose this Unit as their attack target.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: "marine",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "returnToDeck",
            position: "bottom",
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
        "【Deploy】If another friendly (Marine) Unit is in play, choose 1 enemy Unit that is Lv.2 or lower. Return it to the bottom of its owner's deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
