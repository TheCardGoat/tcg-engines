import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06CrybabyPoe121: CommandCard = {
  cardNumber: "GD06-121",
  name: "Crybaby Poe",
  type: "command",
  color: "white",
  traits: ["dianna counter", "moonrace"],
  id: "GD06-121",
  canonicalId: "GD06-121",
  externalIds: { bandai: "gundam:gd06-121" },
  slug: "crybaby-poe-gd06-121",
  displayName: "Crybaby Poe",
  rulesText:
    "【Action】Choose 1 enemy Unit. It gets AP-2 during this battle. If it has<High-Maneuver>, AP-6 instead.\n【Pilot】[Poe Aijee]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-121",
  printings: [
    {
      id: "GD06-121",
      artId: "GD06-121",
      setCode: "GD06",
      collectorNumber: "GD06-121",
      cardNumber: "GD06-121",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-121.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-121",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-121.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 3,
  cost: 1,
  pilotName: "Poe Aijee",
  apBonus: 1,
  hpBonus: 0,
  effect:
    "【Action】Choose 1 enemy Unit. It gets AP-2 during this battle. If it has<High-Maneuver>, AP-6 instead.\n【Pilot】[Poe Aijee]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -2,
            duration: "thisBattle",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
            insteadIfKeyword: {
              keyword: "HighManeuver",
              amount: -6,
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 enemy Unit. It gets AP-2 during this battle. If it has <High-Maneuver>, AP-6 instead.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
