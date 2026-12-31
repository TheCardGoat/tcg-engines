import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06TheGundamSays101: CommandCard = {
  cardNumber: "GD06-101",
  name: "The Gundam Says",
  type: "command",
  color: "blue",
  traits: ["alphacide"],
  id: "GD06-101",
  canonicalId: "GD06-101",
  externalIds: { bandai: "gundam:gd06-101" },
  slug: "the-gundam-says-gd06-101",
  displayName: "The Gundam Says",
  rulesText:
    "【Burst】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.\n【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand. Then, if a friendly (Alphacide) Link Unit is in play, draw 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-101",
  printings: [
    {
      id: "GD06-101",
      artId: "GD06-101",
      setCode: "GD06",
      collectorNumber: "GD06-101",
      cardNumber: "GD06-101",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-101.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-101",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-101.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 6,
  cost: 2,
  effect:
    "【Burst】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.\n【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand. Then, if a friendly (Alphacide) Link Unit is in play, draw 1.",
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
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText: "【Burst】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.",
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
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            hasTrait: "alphacide",
            isLinkUnit: true,
          },
          thenDirectives: [
            {
              action: {
                action: "draw",
                count: 1,
              },
            },
          ],
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand. Then, if a friendly (Alphacide) Link Unit is in play, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
