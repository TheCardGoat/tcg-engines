import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06NeoLorrnokeSWindamJetStriker041: UnitCard = {
  cardNumber: "GD06-041",
  name: "Neo Lorrnoke's Windam (Jet Striker)",
  type: "unit",
  color: "red",
  traits: ["earth alliance", "phantom pain"],
  id: "GD06-041",
  canonicalId: "GD06-041",
  externalIds: { bandai: "gundam:gd06-041" },
  slug: "neo-lorrnoke-s-windam-jet-striker-gd06-041",
  displayName: "Neo Lorrnoke's Windam (Jet Striker)",
  rulesText: "【Deploy】Choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-041",
  printings: [
    {
      id: "GD06-041",
      artId: "GD06-041",
      setCode: "GD06",
      collectorNumber: "GD06-041",
      cardNumber: "GD06-041",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-041.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-041",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-041.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 4,
  linkCondition: "[Neo Lorrnoke]",
  battlefieldZones: ["space", "earth"],
  effect: "【Deploy】Choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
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
      sourceText: "【Deploy】Choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
