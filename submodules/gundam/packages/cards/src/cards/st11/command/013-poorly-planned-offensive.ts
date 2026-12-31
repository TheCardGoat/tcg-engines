import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st11PoorlyPlannedOffensive013: CommandCard = {
  cardNumber: "ST11-013",
  name: "Poorly Planned Offensive",
  type: "command",
  color: "blue",
  traits: [],
  id: "ST11-013",
  canonicalId: "ST11-013",
  externalIds: { bandai: "gundam:st11-013" },
  slug: "poorly-planned-offensive-st11-013",
  displayName: "Poorly Planned Offensive",
  rulesText:
    "【Burst】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand.\n【Main】/【Action】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand. If you do, draw 1.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-013",
  printings: [
    {
      id: "ST11-013",
      artId: "ST11-013",
      setCode: "ST11",
      collectorNumber: "ST11-013",
      cardNumber: "ST11-013",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-013.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-013-p1",
      artId: "ST11-013_p1",
      setCode: "ST11",
      collectorNumber: "ST11-013-p1",
      cardNumber: "ST11-013",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-013_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-013",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-013.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 4,
  cost: 2,
  effect:
    "【Burst】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand.\n【Main】/【Action】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand. If you do, draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "returnToHand",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "rested",
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Burst】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand.",
    },
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "returnToHand",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "rested",
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        },
        {
          action: {
            action: "draw",
            count: 1,
          },
          dependsOnPrevious: true,
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 rested enemy Unit with 3 or less HP. Return it to its owner's hand. If you do, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
