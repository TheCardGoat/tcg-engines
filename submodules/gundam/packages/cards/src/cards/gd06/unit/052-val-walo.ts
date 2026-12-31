import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ValWalo052: UnitCard = {
  cardNumber: "GD06-052",
  name: "Val Walo",
  type: "unit",
  color: "purple",
  traits: ["zeon", "civilian"],
  id: "GD06-052",
  canonicalId: "GD06-052",
  externalIds: { bandai: "gundam:gd06-052" },
  slug: "val-walo-gd06-052",
  displayName: "Val Walo",
  rulesText:
    "While there are 5 or more (Zeon) Unit cards in your trash, this Unit gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)\n【Deploy】Place the top card of your deck into your trash. If you place a (Zeon) card with this effect, choose 1 enemy Unit with 4 or less AP. Rest it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-052",
  printings: [
    {
      id: "GD06-052",
      artId: "GD06-052",
      setCode: "GD06",
      collectorNumber: "GD06-052",
      cardNumber: "GD06-052",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-052.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-052-p1",
      artId: "GD06-052_p1",
      setCode: "GD06",
      collectorNumber: "GD06-052-p1",
      cardNumber: "GD06-052",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-052_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-052",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-052.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "[Kelley Layzner]",
  battlefieldZones: ["space"],
  effect:
    "While there are 5 or more (Zeon) Unit cards in your trash, this Unit gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)\n【Deploy】Place the top card of your deck into your trash. If you place a (Zeon) card with this effect, choose 1 enemy Unit with 4 or less AP. Rest it.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            cardType: "unit",
            comparison: "gte",
            count: 5,
            hasTrait: "zeon",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "HighManeuver",
            duration: "permanent",
            target: { owner: "self", cardType: "unit" },
          },
        },
      ],
      sourceText:
        "While there are 5 or more (Zeon) Unit cards in your trash, this Unit gains <High-Maneuver>. (This Unit can't be blocked.)",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "millDeck",
            count: 1,
            owner: "self",
            ifMilledTrait: {
              trait: "zeon",
              followUp: {
                type: "triggered",
                activation: {},
                directives: [
                  {
                    action: {
                      action: "rest",
                      target: {
                        owner: "opponent",
                        cardType: "unit",
                        count: 1,
                        attributeFilters: [{ attribute: "ap", comparison: "lte", value: 4 }],
                      },
                    },
                  },
                ],
                sourceText: "choose 1 enemy Unit with 4 or less AP. Rest it.",
              },
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Place the top card of your deck into your trash. If you place a (Zeon) card with this effect, choose 1 enemy Unit with 4 or less AP. Rest it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
