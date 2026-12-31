import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06AfterglowOfZeon116: CommandCard = {
  cardNumber: "GD06-116",
  name: "Afterglow of Zeon",
  type: "command",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-116",
  canonicalId: "GD06-116",
  externalIds: { bandai: "gundam:gd06-116" },
  slug: "afterglow-of-zeon-gd06-116",
  displayName: "Afterglow of Zeon",
  rulesText:
    "【Burst】Add this card to your hand.\n【Main】Choose 1 purple (Zeon) Unit card that is Lv.5 or lower from your trash. Deploy it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-116",
  printings: [
    {
      id: "GD06-116",
      artId: "GD06-116",
      setCode: "GD06",
      collectorNumber: "GD06-116",
      cardNumber: "GD06-116",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-116.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-116",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-116.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 5,
  cost: 5,
  effect:
    "【Burst】Add this card to your hand.\n【Main】Choose 1 purple (Zeon) Unit card that is Lv.5 or lower from your trash. Deploy it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "command",
      activation: {
        timing: ["main"],
      },
      directives: [
        {
          action: {
            action: "deploy",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "color",
                  comparison: "eq",
                  value: "purple",
                },
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 5,
                },
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "zeon",
                },
              ],
              zone: "trash",
            },
          },
        },
      ],
      sourceText:
        "【Main】Choose 1 purple (Zeon) Unit card that is Lv.5 or lower from your trash. Deploy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
