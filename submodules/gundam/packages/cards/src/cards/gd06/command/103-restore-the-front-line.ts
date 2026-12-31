import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06RestoreTheFrontLine103: CommandCard = {
  cardNumber: "GD06-103",
  name: "Restore the Front Line",
  type: "command",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-103",
  canonicalId: "GD06-103",
  externalIds: { bandai: "gundam:gd06-103" },
  slug: "restore-the-front-line-gd06-103",
  displayName: "Restore the Front Line",
  rulesText: "【Main】Choose 1 rested enemy Unit. Deal 1 damage to it.\n【Pilot】[South Burning]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-103",
  printings: [
    {
      id: "GD06-103",
      artId: "GD06-103",
      setCode: "GD06",
      collectorNumber: "GD06-103",
      cardNumber: "GD06-103",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-103.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-103",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-103.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 1,
  pilotName: "South Burning",
  apBonus: 2,
  hpBonus: 0,
  effect: "【Main】Choose 1 rested enemy Unit. Deal 1 damage to it.\n【Pilot】[South Burning]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "rested",
            },
          },
        },
      ],
      sourceText: "【Main】Choose 1 rested enemy Unit. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
