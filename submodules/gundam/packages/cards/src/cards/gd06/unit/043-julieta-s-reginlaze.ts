import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06JulietaSReginlaze043: UnitCard = {
  cardNumber: "GD06-043",
  name: "Julieta's Reginlaze",
  type: "unit",
  color: "red",
  traits: ["gjallarhorn"],
  id: "GD06-043",
  canonicalId: "GD06-043",
  externalIds: { bandai: "gundam:gd06-043" },
  slug: "julieta-s-reginlaze-gd06-043",
  displayName: "Julieta's Reginlaze",
  rulesText: "【During Link】During your turn, all other (Gjallarhorn) Units get AP+1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-043",
  printings: [
    {
      id: "GD06-043",
      artId: "GD06-043",
      setCode: "GD06",
      collectorNumber: "GD06-043",
      cardNumber: "GD06-043",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-043.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-043",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-043.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 4,
  cost: 3,
  ap: 4,
  hp: 3,
  linkCondition: "(Gjallarhorn) Trait",
  battlefieldZones: ["space", "earth"],
  effect: "【During Link】During your turn, all other (Gjallarhorn) Units get AP+1.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "duringLink",
          },
          {
            type: "isTurn",
            whose: "friendly",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 1,
            duration: "permanent",
            target: {
              owner: "any",
              cardType: "unit",
              count: "all",
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "gjallarhorn",
                },
              ],
              excludeSource: true,
            },
          },
        },
      ],
      sourceText: "【During Link】During your turn, all other (Gjallarhorn) Units get AP+1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
