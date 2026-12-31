import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ZzGundam033: UnitCard = {
  cardNumber: "GD06-033",
  name: "ZZ Gundam",
  type: "unit",
  color: "red",
  traits: ["aeug", "gundam team"],
  id: "GD06-033",
  canonicalId: "GD06-033",
  externalIds: { bandai: "gundam:gd06-033" },
  slug: "zz-gundam-gd06-033",
  displayName: "ZZ Gundam",
  rulesText:
    "When your (AEUG) cards deal damage to enemy Units, increase the damage dealt by 1.\n【Deploy】Deal 2 damage to all enemy Units.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-033",
  printings: [
    {
      id: "GD06-033",
      artId: "GD06-033",
      setCode: "GD06",
      collectorNumber: "GD06-033",
      cardNumber: "GD06-033",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-033.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-033-p1",
      artId: "GD06-033_p1",
      setCode: "GD06",
      collectorNumber: "GD06-033-p1",
      cardNumber: "GD06-033",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-033_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-033",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-033.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 9,
  cost: 8,
  ap: 7,
  hp: 7,
  linkCondition: "[Judau Ashta]",
  battlefieldZones: ["space", "earth"],
  effect:
    "When your (AEUG) cards deal damage to enemy Units, increase the damage dealt by 1.\n【Deploy】Deal 2 damage to all enemy Units.",
  effects: [
    {
      type: "constant",
      activation: {},
      sourceText:
        "When your (AEUG) cards deal damage to enemy Units, increase the damage dealt by 1.",
      directives: [
        {
          action: {
            action: "increaseDamage",
            amount: 1,
            source: {
              owner: "friendly",
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "aeug" }],
            },
            target: { owner: "opponent", cardType: "unit" },
          },
        },
      ],
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "dealDamageAll",
            amount: 2,
            target: { owner: "opponent", cardType: "unit", count: "all" },
          },
        },
      ],
      sourceText: "【Deploy】Deal 2 damage to all enemy Units.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
