import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06SteelyLoyalty111: CommandCard = {
  cardNumber: "GD06-111",
  name: "Steely Loyalty",
  type: "command",
  color: "red",
  traits: ["gjallarhorn"],
  id: "GD06-111",
  canonicalId: "GD06-111",
  externalIds: { bandai: "gundam:gd06-111" },
  slug: "steely-loyalty-gd06-111",
  displayName: "Steely Loyalty",
  rulesText:
    "【Action】If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit. Deal 2 damage to it.\n【Pilot】[Julieta Juris]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-111",
  printings: [
    {
      id: "GD06-111",
      artId: "GD06-111",
      setCode: "GD06",
      collectorNumber: "GD06-111",
      cardNumber: "GD06-111",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-111.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-111",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-111.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 5,
  cost: 1,
  pilotName: "Julieta Juris",
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Action】If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit. Deal 2 damage to it.\n【Pilot】[Julieta Juris]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            comparison: "gte",
            count: 4,
            hasTrait: "gjallarhorn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 2,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Action】If there are 4 or more (Gjallarhorn) cards in your trash, choose 1 enemy Unit. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
