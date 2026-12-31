import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Wadom076: UnitCard = {
  cardNumber: "GD06-076",
  name: "WaDom",
  type: "unit",
  color: "white",
  traits: ["dianna counter"],
  id: "GD06-076",
  canonicalId: "GD06-076",
  externalIds: { bandai: "gundam:gd06-076" },
  slug: "wadom-gd06-076",
  displayName: "WaDom",
  rulesText: "【Deploy】Choose 1 enemy Unit with 4 or less HP. Rest it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-076",
  printings: [
    {
      id: "GD06-076",
      artId: "GD06-076",
      setCode: "GD06",
      collectorNumber: "GD06-076",
      cardNumber: "GD06-076",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-076.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-076",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-076.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "(Moonrace) Trait",
  battlefieldZones: ["space", "earth"],
  effect: "【Deploy】Choose 1 enemy Unit with 4 or less HP. Rest it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "rest",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        },
      ],
      sourceText: "【Deploy】Choose 1 enemy Unit with 4 or less HP. Rest it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
