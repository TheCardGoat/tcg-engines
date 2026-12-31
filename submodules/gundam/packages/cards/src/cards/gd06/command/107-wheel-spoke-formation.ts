import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06WheelSpokeFormation107: CommandCard = {
  cardNumber: "GD06-107",
  name: "Wheel Spoke Formation",
  type: "command",
  color: "green",
  traits: ["ghingnham fleet", "moonrace"],
  id: "GD06-107",
  canonicalId: "GD06-107",
  externalIds: { bandai: "gundam:gd06-107" },
  slug: "wheel-spoke-formation-gd06-107",
  displayName: "Wheel Spoke Formation",
  rulesText:
    "【Main】If you have a (Ghingnham Fleet) Unit in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.\n【Pilot】[Sweatson Stero]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-107",
  printings: [
    {
      id: "GD06-107",
      artId: "GD06-107",
      setCode: "GD06",
      collectorNumber: "GD06-107",
      cardNumber: "GD06-107",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-107.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-107",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-107.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 3,
  cost: 1,
  pilotName: "Sweatson Stero",
  apBonus: 1,
  hpBonus: 0,
  effect:
    "【Main】If you have a (Ghingnham Fleet) Unit in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.\n【Pilot】[Sweatson Stero]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main"],
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            hasTrait: "ghingnham fleet",
          },
        ],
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
                  attribute: "ap",
                  comparison: "lte",
                  value: 3,
                },
              ],
              hasKeyword: "Blocker",
            },
          },
        },
      ],
      sourceText:
        "【Main】If you have a (Ghingnham Fleet) Unit in play, choose 1 enemy Unit with<Blocker> and 3 or less AP. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
