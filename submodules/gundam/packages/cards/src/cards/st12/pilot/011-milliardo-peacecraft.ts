import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st12MilliardoPeacecraft011: PilotCard = {
  cardNumber: "ST12-011",
  name: "Milliardo Peacecraft",
  type: "pilot",
  color: "red",
  traits: ["white fang"],
  id: "ST12-011",
  canonicalId: "ST12-011",
  externalIds: { bandai: "gundam:st12-011" },
  slug: "milliardo-peacecraft-st12-011",
  displayName: "Milliardo Peacecraft",
  alternateNames: ["Zechs Merquise"],
  rulesText:
    "This card's name is also treated as [Zechs Merquise].\n\n【Burst】Add this card to your hand.\n【Activate･Action】【Once per Turn】Choose 1 damaged enemy Unit battling this Unit. Deal 2 damage to it.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-011",
  printings: [
    {
      id: "ST12-011",
      artId: "ST12-011",
      setCode: "ST12",
      collectorNumber: "ST12-011",
      cardNumber: "ST12-011",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-011.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-011-p1",
      artId: "ST12-011_p1",
      setCode: "ST12",
      collectorNumber: "ST12-011-p1",
      cardNumber: "ST12-011",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-011_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-011",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-011.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing",
  level: 5,
  cost: 1,
  apBonus: 3,
  hpBonus: 1,
  effect:
    "This card's name is also treated as [Zechs Merquise].\n\n【Burst】Add this card to your hand.\n【Activate･Action】【Once per Turn】Choose 1 damaged enemy Unit battling this Unit. Deal 2 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "activated",
      activation: {
        timing: ["activate:action"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 2,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "damaged",
              isBattling: {
                opponentMatches: {
                  owner: "self",
                  cardType: "unit",
                },
              },
            },
          },
        },
      ],
      sourceText:
        "【Activate·Action】【Once per Turn】Choose 1 damaged enemy Unit battling this Unit. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
