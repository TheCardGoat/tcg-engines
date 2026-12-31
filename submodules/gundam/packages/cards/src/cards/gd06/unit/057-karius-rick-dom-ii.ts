import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06KariusRickDom057: UnitCard = {
  cardNumber: "GD06-057",
  name: "Karius' Rick Dom Ⅱ",
  type: "unit",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-057",
  canonicalId: "GD06-057",
  externalIds: { bandai: "gundam:gd06-057" },
  slug: "karius-rick-dom-ii-gd06-057",
  displayName: "Karius' Rick Dom Ⅱ",
  rulesText:
    "While you have another (Delaz Fleet) Unit in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-057",
  printings: [
    {
      id: "GD06-057",
      artId: "GD06-057",
      setCode: "GD06",
      collectorNumber: "GD06-057",
      cardNumber: "GD06-057",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-057.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-057",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-057.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 3,
  linkCondition: "[Karius]",
  battlefieldZones: ["space"],
  effect:
    "While you have another (Delaz Fleet) Unit in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: "delaz fleet",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Blocker",
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "While you have another (Delaz Fleet) Unit in play, this Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
