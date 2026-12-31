import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamGp01004: UnitCard = {
  cardNumber: "GD06-004",
  name: "Gundam GP01",
  type: "unit",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-004",
  canonicalId: "GD06-004",
  externalIds: { bandai: "gundam:gd06-004" },
  slug: "gundam-gp01-gd06-004",
  displayName: "Gundam GP01",
  rulesText:
    "【During Link】【Destroyed】If it is your turn, return this Unit's paired Pilot to its owner's hand. Then, discard 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-004",
  printings: [
    {
      id: "GD06-004",
      artId: "GD06-004",
      setCode: "GD06",
      collectorNumber: "GD06-004",
      cardNumber: "GD06-004",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-004.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-004-p1",
      artId: "GD06-004_p1",
      setCode: "GD06",
      collectorNumber: "GD06-004-p1",
      cardNumber: "GD06-004",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-004_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-004",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-004.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 4,
  cost: 2,
  ap: 4,
  hp: 3,
  linkCondition: "[Kou Uraki]",
  battlefieldZones: ["earth"],
  effect:
    "【During Link】【Destroyed】If it is your turn, return this Unit's paired Pilot to its owner's hand. Then, discard 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
        conditions: [{ type: "duringLink" }, { type: "isTurn", whose: "friendly" }],
      },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "returnPairedPilotToHand" },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [{ action: { action: "discard", count: 1 } }],
              sourceText: "Then, discard 1.",
            },
          },
        },
      ],
      sourceText:
        "【During Link】【Destroyed】If it is your turn, return this Unit's paired Pilot to its owner's hand. Then, discard 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
