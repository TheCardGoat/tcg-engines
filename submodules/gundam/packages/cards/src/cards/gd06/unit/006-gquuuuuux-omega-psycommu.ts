import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GquuuuuuxOmegaPsycommu006: UnitCard = {
  cardNumber: "GD06-006",
  name: "GQuuuuuuX (Omega Psycommu)",
  type: "unit",
  color: "blue",
  traits: ["alphacide"],
  id: "GD06-006",
  canonicalId: "GD06-006",
  externalIds: { bandai: "gundam:gd06-006" },
  slug: "gquuuuuux-omega-psycommu-gd06-006",
  displayName: "GQuuuuuuX (Omega Psycommu)",
  rulesText:
    "【Deploy】If another friendly (Alphacide) Unit is in play, you may choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-006",
  printings: [
    {
      id: "GD06-006",
      artId: "GD06-006",
      setCode: "GD06",
      collectorNumber: "GD06-006",
      cardNumber: "GD06-006",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-006.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-006-p1",
      artId: "GD06-006_p1",
      setCode: "GD06",
      collectorNumber: "GD06-006-p1",
      cardNumber: "GD06-006",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-006_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-006",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-006.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 5,
  cost: 3,
  ap: 4,
  hp: 2,
  linkCondition: "[Amate Yuzuriha (Machu)] / [Nyaan]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】If another friendly (Alphacide) Unit is in play, you may choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: "alphacide",
          },
          thenDirectives: [
            {
              action: {
                action: "returnToHand",
                target: {
                  owner: "opponent",
                  cardType: "unit",
                  count: 1,
                  attributeFilters: [
                    {
                      attribute: "hp",
                      comparison: "lte",
                      value: 3,
                    },
                  ],
                },
              },
              optional: true,
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】If another friendly (Alphacide) Unit is in play, you may choose 1 enemy Unit with 3 or less HP. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
