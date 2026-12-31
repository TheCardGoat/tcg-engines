import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06RivalryWithRoux112: CommandCard = {
  cardNumber: "GD06-112",
  name: "Rivalry with Roux",
  type: "command",
  color: "red",
  traits: ["aeug", "gundam team", "newtype"],
  id: "GD06-112",
  canonicalId: "GD06-112",
  externalIds: { bandai: "gundam:gd06-112" },
  slug: "rivalry-with-roux-gd06-112",
  displayName: "Rivalry with Roux",
  rulesText:
    "【Action】Choose 1 enemy Unit battling a friendly (AEUG) Unit. Deal 2 damage to it.\n【Pilot】[Elle Vianno]",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-112",
  printings: [
    {
      id: "GD06-112",
      artId: "GD06-112",
      setCode: "GD06",
      collectorNumber: "GD06-112",
      cardNumber: "GD06-112",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-112.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-112",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-112.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 1,
  pilotName: "Elle Vianno",
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Action】Choose 1 enemy Unit battling a friendly (AEUG) Unit. Deal 2 damage to it.\n【Pilot】[Elle Vianno]",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["action"],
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
              isBattling: {
                opponentMatches: {
                  owner: "friendly",
                  cardType: "unit",
                  attributeFilters: [
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "aeug",
                    },
                  ],
                },
              },
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 enemy Unit battling a friendly (AEUG) Unit. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
