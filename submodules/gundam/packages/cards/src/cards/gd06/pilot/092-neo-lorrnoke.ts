import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06NeoLorrnoke092: PilotCard = {
  cardNumber: "GD06-092",
  name: "Neo Lorrnoke",
  type: "pilot",
  color: "red",
  traits: ["earth alliance", "phantom pain", "orb"],
  id: "GD06-092",
  canonicalId: "GD06-092",
  externalIds: { bandai: "gundam:gd06-092" },
  slug: "neo-lorrnoke-gd06-092",
  displayName: "Neo Lorrnoke",
  alternateNames: ["Mu La Flaga"],
  rulesText:
    "This card's name is also treated as [Mu La Flaga].\n\r\n【Burst】Add this card to your hand.\n【When Paired】If this is a (Phantom Pain)/(Orb) Unit, choose 1 enemy Unit whose AP is equal to or less than this Unit. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-092",
  printings: [
    {
      id: "GD06-092",
      artId: "GD06-092",
      setCode: "GD06",
      collectorNumber: "GD06-092",
      cardNumber: "GD06-092",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-092.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-092",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-092.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "This card's name is also treated as [Mu La Flaga].\n\r\n【Burst】Add this card to your hand.\n【When Paired】If this is a (Phantom Pain)/(Orb) Unit, choose 1 enemy Unit whose AP is equal to or less than this Unit. Deal 1 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
        conditions: [
          {
            type: "or",
            conditions: [
              { type: "selfHasTrait", trait: "phantom pain" },
              { type: "selfHasTrait", trait: "orb" },
            ],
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
                { attribute: "ap", comparison: "lte", value: { ref: "source", stat: "ap" } },
              ],
            },
          },
        },
      ],
      sourceText:
        "【When Paired】If this is a (Phantom Pain)/(Orb) Unit, choose 1 enemy Unit whose AP is equal to or less than this Unit. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
