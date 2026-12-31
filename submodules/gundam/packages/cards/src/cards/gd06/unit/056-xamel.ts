import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Xamel056: UnitCard = {
  cardNumber: "GD06-056",
  name: "Xamel",
  type: "unit",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-056",
  canonicalId: "GD06-056",
  externalIds: { bandai: "gundam:gd06-056" },
  slug: "xamel-gd06-056",
  displayName: "Xamel",
  rulesText:
    "【Attack】You may pay ②. If you do, choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-056",
  printings: [
    {
      id: "GD06-056",
      artId: "GD06-056",
      setCode: "GD06",
      collectorNumber: "GD06-056",
      cardNumber: "GD06-056",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-056.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-056",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-056.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 4,
  battlefieldZones: ["earth"],
  effect:
    "【Attack】You may pay ②. If you do, choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
      },
      directives: [
        {
          action: {
            action: "payResources",
            count: 2,
          },
          optional: true,
        },
        {
          action: {
            action: "destroy",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 2,
                },
              ],
            },
          },
          dependsOnPrevious: true,
        },
      ],
      sourceText:
        "【Attack】You may pay ②. If you do, choose 1 enemy Unit that is Lv.2 or lower. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
