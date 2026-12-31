import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06HammaHamma020: UnitCard = {
  cardNumber: "GD06-020",
  name: "Hamma-Hamma",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-020",
  canonicalId: "GD06-020",
  externalIds: { bandai: "gundam:gd06-020" },
  slug: "hamma-hamma-gd06-020",
  displayName: "Hamma-Hamma",
  rulesText:
    "During your turn, when one of your (Neo Zeon) Units destroys an enemy card with damage, this Unit recovers 1 HP.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-020",
  printings: [
    {
      id: "GD06-020",
      artId: "GD06-020",
      setCode: "GD06",
      collectorNumber: "GD06-020",
      cardNumber: "GD06-020",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-020.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-020-p1",
      artId: "GD06-020_p1",
      setCode: "GD06",
      collectorNumber: "GD06-020-p1",
      cardNumber: "GD06-020",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-020_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-020",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-020.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 3,
  ap: 3,
  hp: 4,
  linkCondition: "[Mashymre Cello]",
  battlefieldZones: ["space", "earth"],
  effect:
    "During your turn, when one of your (Neo Zeon) Units destroys an enemy card with damage, this Unit recovers 1 HP.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: [
          "onDestroyByBattle",
          "onUnitDestroyedByEffectDamage",
          "onShieldAreaCardDestroyByBattle",
        ],
        conditions: [
          { type: "isTurn", whose: "friendly" },
          {
            type: "eventSourceMatches",
            target: {
              owner: "friendly",
              cardType: "unit",
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "neo zeon" }],
            },
          },
          { type: "eventDefeatedCardMatches", target: { owner: "opponent" } },
        ],
      },
      directives: [
        { action: { action: "recoverHP", amount: 1, target: { owner: "self", cardType: "unit" } } },
      ],
      sourceText:
        "During your turn, when one of your (Neo Zeon) Units destroys an enemy card with damage, this Unit recovers 1 HP.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
