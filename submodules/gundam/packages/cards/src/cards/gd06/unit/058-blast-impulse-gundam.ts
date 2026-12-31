import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06BlastImpulseGundam058: UnitCard = {
  cardNumber: "GD06-058",
  name: "Blast Impulse Gundam",
  type: "unit",
  color: "purple",
  traits: ["zaft", "minerva squad"],
  id: "GD06-058",
  canonicalId: "GD06-058",
  externalIds: { bandai: "gundam:gd06-058" },
  slug: "blast-impulse-gundam-gd06-058",
  displayName: "Blast Impulse Gundam",
  rulesText:
    "On the turn this Unit is deployed, it may choose a rested enemy Unit as its attack target and attack it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-058",
  printings: [
    {
      id: "GD06-058",
      artId: "GD06-058",
      setCode: "GD06",
      collectorNumber: "GD06-058",
      cardNumber: "GD06-058",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-058.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-058",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-058.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 4,
  cost: 2,
  ap: 3,
  hp: 2,
  linkCondition: "[Lunamaria Hawke]",
  battlefieldZones: ["space", "earth"],
  effect:
    "On the turn this Unit is deployed, it may choose a rested enemy Unit as its attack target and attack it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "allowAttackDeployedThisTurn",
            duration: "thisTurn",
            target: {
              owner: "self",
              cardType: "unit",
            },
            attackTarget: {
              owner: "opponent",
              cardType: "unit",
              state: "rested",
            },
          },
        },
      ],
      sourceText:
        "On the turn this Unit is deployed, it may choose a rested enemy Unit as its attack target and attack it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
