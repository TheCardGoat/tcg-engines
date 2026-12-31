import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06XavierSGyanHakujiPacksGq053: UnitCard = {
  cardNumber: "GD06-053",
  name: "Xavier's Gyan Hakuji-Packs (GQ)",
  type: "unit",
  color: "purple",
  traits: ["zeon"],
  id: "GD06-053",
  canonicalId: "GD06-053",
  externalIds: { bandai: "gundam:gd06-053" },
  slug: "xavier-s-gyan-hakuji-packs-gq-gd06-053",
  displayName: "Xavier's Gyan Hakuji-Packs (GQ)",
  rulesText:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Destroyed】Choose 1 of your Resources. Set it as active.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-053",
  printings: [
    {
      id: "GD06-053",
      artId: "GD06-053",
      setCode: "GD06",
      collectorNumber: "GD06-053",
      cardNumber: "GD06-053",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-053.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-053-p1",
      artId: "GD06-053_p1",
      setCode: "GD06",
      collectorNumber: "GD06-053-p1",
      cardNumber: "GD06-053",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-053_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-053",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-053.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 5,
  cost: 3,
  ap: 4,
  hp: 4,
  linkCondition: "[Xavier Olivette]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Destroyed】Choose 1 of your Resources. Set it as active.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
      },
      directives: [
        {
          action: {
            action: "setActive",
            target: {
              owner: "friendly",
              cardType: "resource",
              count: 1,
              zone: "resourceArea",
            },
          },
        },
      ],
      sourceText: "【Destroyed】Choose 1 of your Resources. Set it as active.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "rare",
};
