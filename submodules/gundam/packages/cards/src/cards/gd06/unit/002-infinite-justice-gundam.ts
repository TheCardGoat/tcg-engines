import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06InfiniteJusticeGundam002: UnitCard = {
  cardNumber: "GD06-002",
  name: "Infinite Justice Gundam",
  type: "unit",
  color: "blue",
  traits: ["orb"],
  id: "GD06-002",
  canonicalId: "GD06-002",
  externalIds: { bandai: "gundam:gd06-002" },
  slug: "infinite-justice-gundam-gd06-002",
  displayName: "Infinite Justice Gundam",
  rulesText:
    "【Once per Turn】During your turn, when this Unit destroys an enemy card with battle damage, choose 1 of your (Orb) Units. It recovers 3 HP.\n【Deploy】You may choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 active enemy Unit. Return it to its owner's hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-002",
  printings: [
    {
      id: "GD06-002",
      artId: "GD06-002",
      setCode: "GD06",
      collectorNumber: "GD06-002",
      cardNumber: "GD06-002",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-002.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-002-p1",
      artId: "GD06-002_p1",
      setCode: "GD06",
      collectorNumber: "GD06-002-p1",
      cardNumber: "GD06-002",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-002_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-002-p2",
      artId: "GD06-002_p2",
      setCode: "GD06",
      collectorNumber: "GD06-002-p2",
      cardNumber: "GD06-002",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-002_p2.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-002",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-002.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 7,
  cost: 6,
  ap: 5,
  hp: 5,
  linkCondition: "[Athrun Zala]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Once per Turn】During your turn, when this Unit destroys an enemy card with battle damage, choose 1 of your (Orb) Units. It recovers 3 HP.\n【Deploy】You may choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 active enemy Unit. Return it to its owner's hand.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onDestroyByBattle", "onShieldAreaCardDestroyByBattle"],
        conditions: [
          { type: "isTurn", whose: "friendly" },
          { type: "eventCardIsSelf" },
          { type: "eventDamageType", damageType: "battle" },
        ],
        restrictions: [{ type: "oncePerTurn" }],
      },
      directives: [
        {
          action: {
            action: "recoverHP",
            amount: 3,
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "orb" }],
            },
          },
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when this Unit destroys an enemy card with battle damage, choose 1 of your (Orb) Units. It recovers 3 HP.",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "exile",
              target: { owner: "friendly", cardType: "unit", count: 3, zone: "trash" },
            },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "returnToHand",
                    target: { owner: "opponent", cardType: "unit", count: 1, state: "active" },
                  },
                },
              ],
              sourceText: "If you do, choose 1 active enemy Unit. Return it to its owner's hand.",
            },
          },
          optional: true,
        },
      ],
      sourceText:
        "【Deploy】You may choose 3 Unit cards from your trash. Exile them from the game. If you do, choose 1 active enemy Unit. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
