import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06SteadySupport104: CommandCard = {
  cardNumber: "GD06-104",
  name: "Steady Support",
  type: "command",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-104",
  canonicalId: "GD06-104",
  externalIds: { bandai: "gundam:gd06-104" },
  slug: "steady-support-gd06-104",
  displayName: "Steady Support",
  rulesText:
    "【Main】/【Action】Choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.\n【Pilot】[Chuck Keith]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-104",
  printings: [
    {
      id: "GD06-104",
      artId: "GD06-104",
      setCode: "GD06",
      collectorNumber: "GD06-104",
      cardNumber: "GD06-104",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-104.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-104",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-104.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 2,
  cost: 1,
  pilotName: "Chuck Keith",
  apBonus: 1,
  hpBonus: 0,
  effect:
    "【Main】/【Action】Choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.\n【Pilot】[Chuck Keith]",
  effects: [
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
                  value: 3,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
