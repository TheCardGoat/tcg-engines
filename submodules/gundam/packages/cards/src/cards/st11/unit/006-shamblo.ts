import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st11Shamblo006: UnitCard = {
  cardNumber: "ST11-006",
  name: "Shamblo",
  type: "unit",
  color: "purple",
  traits: ["zeon", "marine"],
  id: "ST11-006",
  canonicalId: "ST11-006",
  externalIds: { bandai: "gundam:st11-006" },
  slug: "shamblo-st11-006",
  displayName: "Shamblo",
  rulesText:
    "If another friendly (Marine) Unit is in play at the start of your opponent's turn, during this turn, when a friendly shield area card receives enemy effect damage, reduce it by 5.\n【Deploy】Choose 1 (Marine) Unit card from your trash. Add it to your hand.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-006",
  printings: [
    {
      id: "ST11-006",
      artId: "ST11-006",
      setCode: "ST11",
      collectorNumber: "ST11-006",
      cardNumber: "ST11-006",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-006.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-006-p1",
      artId: "ST11-006_p1",
      setCode: "ST11",
      collectorNumber: "ST11-006-p1",
      cardNumber: "ST11-006",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-006_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-006",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-006.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 6,
  cost: 5,
  ap: 4,
  hp: 5,
  linkCondition: "[Loni Garvey]",
  battlefieldZones: ["earth"],
  effect:
    "If another friendly (Marine) Unit is in play at the start of your opponent's turn, during this turn, when a friendly shield area card receives enemy effect damage, reduce it by 5.\n【Deploy】Choose 1 (Marine) Unit card from your trash. Add it to your hand.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["startOfTurn"],
        conditions: [
          { type: "isTurn", whose: "opponent" },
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
            action: "reduceDamageToZone",
            duration: "thisTurn",
            protectedArea: { kind: "shieldArea" },
            source: "enemy",
            damageType: "effect",
            amount: 5,
          },
        },
      ],
      sourceText:
        "If another friendly (Marine) Unit is in play at the start of your opponent's turn, during this turn, when a friendly shield area card receives enemy effect damage, reduce it by 5.",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "addFromTrash",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "marine" }],
              zone: "trash",
            },
          },
        },
      ],
      sourceText: "【Deploy】Choose 1 (Marine) Unit card from your trash. Add it to your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
