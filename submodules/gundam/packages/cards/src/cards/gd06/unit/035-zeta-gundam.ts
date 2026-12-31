import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ZetaGundam035: UnitCard = {
  cardNumber: "GD06-035",
  name: "Zeta Gundam",
  type: "unit",
  color: "red",
  traits: ["aeug", "gundam team"],
  id: "GD06-035",
  canonicalId: "GD06-035",
  externalIds: { bandai: "gundam:gd06-035" },
  slug: "zeta-gundam-gd06-035",
  displayName: "Zeta Gundam",
  rulesText:
    "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 3 or less AP. Deal 2 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-035",
  printings: [
    {
      id: "GD06-035",
      artId: "GD06-035",
      setCode: "GD06",
      collectorNumber: "GD06-035",
      cardNumber: "GD06-035",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-035.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-035-p1",
      artId: "GD06-035_p1",
      setCode: "GD06",
      collectorNumber: "GD06-035-p1",
      cardNumber: "GD06-035",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-035_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-035",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-035.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "(AEUG) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 3 or less AP. Deal 2 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onDestroyByBattle"],
        conditions: [
          {
            type: "isTurn",
            whose: "friendly",
          },
          {
            type: "eventCardIsSelf",
          },
        ],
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
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 3 or less AP. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
