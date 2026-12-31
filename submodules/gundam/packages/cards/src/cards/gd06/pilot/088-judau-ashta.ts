import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06JudauAshta088: PilotCard = {
  cardNumber: "GD06-088",
  name: "Judau Ashta",
  type: "pilot",
  color: "red",
  traits: ["aeug", "gundam team", "newtype"],
  id: "GD06-088",
  canonicalId: "GD06-088",
  externalIds: { bandai: "gundam:gd06-088" },
  slug: "judau-ashta-gd06-088",
  displayName: "Judau Ashta",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】【Destroyed】Choose 1 (Gundam Team) Unit card that is Lv.2 or lower from your trash. Add it to your hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-088",
  printings: [
    {
      id: "GD06-088",
      artId: "GD06-088",
      setCode: "GD06",
      collectorNumber: "GD06-088",
      cardNumber: "GD06-088",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-088.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-088-p1",
      artId: "GD06-088_p1",
      setCode: "GD06",
      collectorNumber: "GD06-088-p1",
      cardNumber: "GD06-088",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-088_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-088",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-088.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 5,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】【Destroyed】Choose 1 (Gundam Team) Unit card that is Lv.2 or lower from your trash. Add it to your hand.",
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
      type: "triggered",
      activation: {
        timing: ["destroyed"],
        conditions: [
          {
            type: "duringLink",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "addFromTrash",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 2,
                },
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "gundam team",
                },
              ],
              zone: "trash",
            },
          },
        },
      ],
      sourceText:
        "【During Link】【Destroyed】Choose 1 (Gundam Team) Unit card that is Lv.2 or lower from your trash. Add it to your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
