import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06Vidar090: PilotCard = {
  cardNumber: "GD06-090",
  name: "Vidar",
  type: "pilot",
  color: "red",
  traits: ["gjallarhorn", "alaya-vijnana"],
  id: "GD06-090",
  canonicalId: "GD06-090",
  externalIds: { bandai: "gundam:gd06-090" },
  slug: "vidar-gd06-090",
  displayName: "Vidar",
  alternateNames: ["Gaelio Bauduin"],
  rulesText:
    "This card's name is also treated as [Gaelio Bauduin].\n\r\n【Burst】Add this card to your hand.\n【Attack】If you have 2 or more (Gjallarhorn) Units in play, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-090",
  printings: [
    {
      id: "GD06-090",
      artId: "GD06-090",
      setCode: "GD06",
      collectorNumber: "GD06-090",
      cardNumber: "GD06-090",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-090.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-090",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-090.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "This card's name is also treated as [Gaelio Bauduin].\n\r\n【Burst】Add this card to your hand.\n【Attack】If you have 2 or more (Gjallarhorn) Units in play, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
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
        timing: ["attack"],
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 2,
            hasTrait: "gjallarhorn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Attack】If you have 2 or more (Gjallarhorn) Units in play, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
