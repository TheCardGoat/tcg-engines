import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GmTypeC014: UnitCard = {
  cardNumber: "GD06-014",
  name: "GM Type C",
  type: "unit",
  color: "blue",
  traits: ["earth federation"],
  id: "GD06-014",
  canonicalId: "GD06-014",
  externalIds: { bandai: "gundam:gd06-014" },
  slug: "gm-type-c-gd06-014",
  displayName: "GM Type C",
  rulesText:
    "While 3 or more enemy Units are in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-014",
  printings: [
    {
      id: "GD06-014",
      artId: "GD06-014",
      setCode: "GD06",
      collectorNumber: "GD06-014",
      cardNumber: "GD06-014",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-014.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-014",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-014.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 2,
  cost: 1,
  ap: 2,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect:
    "While 3 or more enemy Units are in play, this Unit gains<Blocker>.\n\r\n(Rest this Unit to change the attack target to it.)",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "unitCount",
            owner: "opponent",
            comparison: "gte",
            count: 3,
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
        "While 3 or more enemy Units are in play, this Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
