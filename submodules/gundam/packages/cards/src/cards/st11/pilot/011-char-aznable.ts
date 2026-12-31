import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st11CharAznable011: PilotCard = {
  cardNumber: "ST11-011",
  name: "Char Aznable",
  type: "pilot",
  color: "blue",
  traits: ["zeon", "newtype"],
  id: "ST11-011",
  canonicalId: "ST11-011",
  externalIds: { bandai: "gundam:st11-011" },
  slug: "char-aznable-st11-011",
  displayName: "Char Aznable",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】All friendly (Marine) Units get AP+1 during this turn.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-011",
  printings: [
    {
      id: "ST11-011",
      artId: "ST11-011",
      setCode: "ST11",
      collectorNumber: "ST11-011",
      cardNumber: "ST11-011",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-011.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-011-p1",
      artId: "ST11-011_p1",
      setCode: "ST11",
      collectorNumber: "ST11-011-p1",
      cardNumber: "ST11-011",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-011_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-011-p2",
      artId: "ST11-011_p2",
      setCode: "ST11",
      collectorNumber: "ST11-011-p2",
      cardNumber: "ST11-011",
      set: { code: "ST11", name: "Promotion card", packageId: "616901" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-011_p2.webp?261016",
      productName: "Events",
    },
  ],
  selectedPrintingId: "ST11-011",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-011.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】All friendly (Marine) Units get AP+1 during this turn.",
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
            action: "statModifier",
            stat: "ap",
            amount: 1,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: "all",
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "marine",
                },
              ],
            },
          },
        },
      ],
      sourceText: "【When Paired】All friendly (Marine) Units get AP+1 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
