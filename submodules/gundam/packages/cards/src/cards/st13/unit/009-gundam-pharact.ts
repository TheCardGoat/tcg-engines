import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st13GundamPharact009: UnitCard = {
  cardNumber: "ST13-009",
  name: "Gundam Pharact",
  type: "unit",
  color: "red",
  traits: ["academy"],
  id: "ST13-009",
  canonicalId: "ST13-009",
  externalIds: { bandai: "gundam:st13-009" },
  slug: "gundam-pharact-st13-009",
  displayName: "Gundam Pharact",
  rulesText:
    "【Attack】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-009",
  printings: [
    {
      id: "ST13-009",
      artId: "ST13-009",
      setCode: "ST13",
      collectorNumber: "ST13-009",
      cardNumber: "ST13-009",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-009.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-009-p1",
      artId: "ST13-009_p1",
      setCode: "ST13",
      collectorNumber: "ST13-009-p1",
      cardNumber: "ST13-009",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-009_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-009",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-009.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam the Witch from Mercury",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 3,
  linkCondition: "(Academy) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Attack】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["attack"] },
      directives: [
        {
          action: {
            action: "queueEffectForOpponent",
            effect: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "exile",
                    target: { owner: "friendly", cardType: "unit", zone: "trash", count: 2 },
                  },
                },
              ],
              sourceText:
                "That player chooses 2 Unit cards from their trash. Exile them from the game.",
            },
          },
        },
      ],
      sourceText:
        "【Attack】Choose 1 enemy player. That player chooses 2 Unit cards from their trash. Exile them from the game.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
