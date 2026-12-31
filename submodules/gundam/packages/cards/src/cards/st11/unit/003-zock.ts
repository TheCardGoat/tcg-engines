import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st11Zock003: UnitCard = {
  cardNumber: "ST11-003",
  name: "Zock",
  type: "unit",
  color: "blue",
  traits: ["zeon", "marine"],
  id: "ST11-003",
  canonicalId: "ST11-003",
  externalIds: { bandai: "gundam:st11-003" },
  slug: "zock-st11-003",
  displayName: "Zock",
  rulesText:
    "While another friendly (Marine) Unit is in play, this Unit gains <Blocker>.\n\n(Rest this Unit to change the attack target to it.)",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-003",
  printings: [
    {
      id: "ST11-003",
      artId: "ST11-003",
      setCode: "ST11",
      collectorNumber: "ST11-003",
      cardNumber: "ST11-003",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-003.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-003-p1",
      artId: "ST11-003_p1",
      setCode: "ST11",
      collectorNumber: "ST11-003-p1",
      cardNumber: "ST11-003",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-003_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-003",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-003.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 3,
  battlefieldZones: ["earth"],
  effect:
    "While another friendly (Marine) Unit is in play, this Unit gains <Blocker>.\n\n(Rest this Unit to change the attack target to it.)",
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
            hasTrait: "marine",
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
        "While another friendly (Marine) Unit is in play, this Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
