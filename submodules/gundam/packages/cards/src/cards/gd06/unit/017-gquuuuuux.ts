import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Gquuuuuux017: UnitCard = {
  cardNumber: "GD06-017",
  name: "GQuuuuuuX",
  type: "unit",
  color: "blue",
  traits: ["alphacide"],
  id: "GD06-017",
  canonicalId: "GD06-017",
  externalIds: { bandai: "gundam:gd06-017" },
  slug: "gquuuuuux-gd06-017",
  displayName: "GQuuuuuuX",
  rulesText:
    "While another friendly (Alphacide) Unit is in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-017",
  printings: [
    {
      id: "GD06-017",
      artId: "GD06-017",
      setCode: "GD06",
      collectorNumber: "GD06-017",
      cardNumber: "GD06-017",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-017.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-017",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-017.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 3,
  cost: 2,
  ap: 2,
  hp: 4,
  linkCondition: "[Amate Yuzuriha (Machu)]",
  battlefieldZones: ["space", "earth"],
  effect:
    "While another friendly (Alphacide) Unit is in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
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
            hasTrait: "alphacide",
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
        "While another friendly (Alphacide) Unit is in play, this Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
