import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06UnsanctionedOrdnance113: CommandCard = {
  cardNumber: "GD06-113",
  name: "Unsanctioned Ordnance",
  type: "command",
  color: "red",
  traits: [],
  id: "GD06-113",
  canonicalId: "GD06-113",
  externalIds: { bandai: "gundam:gd06-113" },
  slug: "unsanctioned-ordnance-gd06-113",
  displayName: "Unsanctioned Ordnance",
  rulesText:
    "【Burst】Choose 1 enemy Unit. Deal 2 damage to it.\n【Main】/【Action】Choose 1 damaged enemy Unit. Deal 5 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-113",
  printings: [
    {
      id: "GD06-113",
      artId: "GD06-113",
      setCode: "GD06",
      collectorNumber: "GD06-113",
      cardNumber: "GD06-113",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-113.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-113",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-113.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 5,
  cost: 4,
  effect:
    "【Burst】Choose 1 enemy Unit. Deal 2 damage to it.\n【Main】/【Action】Choose 1 damaged enemy Unit. Deal 5 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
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
            },
          },
        },
      ],
      sourceText: "【Burst】Choose 1 enemy Unit. Deal 2 damage to it.",
    },
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 5,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "damaged",
            },
          },
        },
      ],
      sourceText: "【Main】/【Action】Choose 1 damaged enemy Unit. Deal 5 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
