import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Gfred054: UnitCard = {
  cardNumber: "GD06-054",
  name: "GFreD",
  type: "unit",
  color: "purple",
  traits: ["zeon", "alphacide"],
  id: "GD06-054",
  canonicalId: "GD06-054",
  externalIds: { bandai: "gundam:gd06-054" },
  slug: "gfred-gd06-054",
  displayName: "GFreD",
  rulesText:
    "<Suppression> (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)\n【Deploy】You may choose 1 of your Units and 1 enemy Unit. Deal 1 damage to them.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-054",
  printings: [
    {
      id: "GD06-054",
      artId: "GD06-054",
      setCode: "GD06",
      collectorNumber: "GD06-054",
      cardNumber: "GD06-054",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-054.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-054-p1",
      artId: "GD06-054_p1",
      setCode: "GD06",
      collectorNumber: "GD06-054-p1",
      cardNumber: "GD06-054",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-054_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-054",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-054.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 7,
  cost: 6,
  ap: 6,
  hp: 5,
  linkCondition: "[Nyaan]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Suppression> (Damage to Shields by an attack is dealt to the first 2 cards simultaneously.)\n【Deploy】You may choose 1 of your Units and 1 enemy Unit. Deal 1 damage to them.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
            },
          },
          optional: true,
        },
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
          dependsOnPrevious: true,
          sharesTargetChoiceWithPrevious: true,
        },
      ],
      sourceText:
        "【Deploy】You may choose 1 of your Units and 1 enemy Unit. Deal 1 damage to them.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Suppression" }],
  rarity: "rare",
};
