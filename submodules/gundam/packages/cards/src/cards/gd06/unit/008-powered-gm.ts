import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06PoweredGm008: UnitCard = {
  cardNumber: "GD06-008",
  name: "Powered GM",
  type: "unit",
  color: "blue",
  traits: ["earth federation"],
  id: "GD06-008",
  canonicalId: "GD06-008",
  externalIds: { bandai: "gundam:gd06-008" },
  slug: "powered-gm-gd06-008",
  displayName: "Powered GM",
  rulesText:
    "【Attack】If a friendly (Earth Federation) Base is in play, this Unit gets AP+2 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-008",
  printings: [
    {
      id: "GD06-008",
      artId: "GD06-008",
      setCode: "GD06",
      collectorNumber: "GD06-008",
      cardNumber: "GD06-008",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-008.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-008",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-008.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 2,
  ap: 2,
  hp: 4,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Attack】If a friendly (Earth Federation) Base is in play, this Unit gets AP+2 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "baseSection",
            cardType: "base",
            hasTrait: "earth federation",
            comparison: "gte",
            count: 1,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 2,
            duration: "thisTurn",
            target: { owner: "self", cardType: "unit" },
          },
        },
      ],
      sourceText:
        "【Attack】If a friendly (Earth Federation) Base is in play, this Unit gets AP+2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
