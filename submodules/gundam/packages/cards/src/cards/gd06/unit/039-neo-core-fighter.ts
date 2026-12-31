import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06NeoCoreFighter039: UnitCard = {
  cardNumber: "GD06-039",
  name: "Neo Core Fighter",
  type: "unit",
  color: "red",
  traits: ["aeug", "gundam team"],
  id: "GD06-039",
  canonicalId: "GD06-039",
  externalIds: { bandai: "gundam:gd06-039" },
  slug: "neo-core-fighter-gd06-039",
  displayName: "Neo Core Fighter",
  rulesText:
    "【Activate･Main】Destroy 2 of your (Gundam Team) Units with unique card names that are Lv.3 and this Unit：Deploy 1 (Gundam Team) Unit card that is Lv.8 or higher from your hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-039",
  printings: [
    {
      id: "GD06-039",
      artId: "GD06-039",
      setCode: "GD06",
      collectorNumber: "GD06-039",
      cardNumber: "GD06-039",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-039.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-039",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-039.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 2,
  cost: 2,
  ap: 1,
  hp: 2,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Activate･Main】Destroy 2 of your (Gundam Team) Units with unique card names that are Lv.3 and this Unit：Deploy 1 (Gundam Team) Unit card that is Lv.8 or higher from your hand.",
  effects: [
    {
      type: "activated",
      activation: { timing: ["activate:main"] },
      cost: {
        destroySelf: true,
        destroyUnits: {
          count: 2,
          uniqueNames: true,
          filter: {
            owner: "friendly",
            cardType: "unit",
            excludeSource: true,
            attributeFilters: [
              { attribute: "trait", comparison: "includes", value: "gundam team" },
              { attribute: "level", comparison: "eq", value: 3 },
            ],
          },
        },
      },
      directives: [
        {
          action: {
            action: "deploy",
            target: {
              owner: "friendly",
              zone: "hand",
              count: 1,
              cardType: "unit",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "gundam team" },
                { attribute: "level", comparison: "gte", value: 8 },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Activate·Main】Destroy 2 of your (Gundam Team) Units with unique card names that are Lv.3 and this Unit：Deploy 1 (Gundam Team) Unit card that is Lv.8 or higher from your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
