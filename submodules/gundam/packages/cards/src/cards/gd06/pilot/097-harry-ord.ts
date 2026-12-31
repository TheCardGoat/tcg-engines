import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06HarryOrd097: PilotCard = {
  cardNumber: "GD06-097",
  name: "Harry Ord",
  type: "pilot",
  color: "white",
  traits: ["dianna counter", "moonrace"],
  id: "GD06-097",
  canonicalId: "GD06-097",
  externalIds: { bandai: "gundam:gd06-097" },
  slug: "harry-ord-gd06-097",
  displayName: "Harry Ord",
  rulesText:
    "【Burst】Add this card to your hand.\n【Once per Turn】When this Unit activates<Blocker>, set it as active.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-097",
  printings: [
    {
      id: "GD06-097",
      artId: "GD06-097",
      setCode: "GD06",
      collectorNumber: "GD06-097",
      cardNumber: "GD06-097",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-097.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-097-p1",
      artId: "GD06-097_p1",
      setCode: "GD06",
      collectorNumber: "GD06-097-p1",
      cardNumber: "GD06-097",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-097_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-097",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-097.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 5,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【Once per Turn】When this Unit activates<Blocker>, set it as active.",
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
        timing: ["onBlocked"],
        conditions: [
          {
            type: "eventSourceIsSelf",
          },
        ],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "setActive",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText: "【Once per Turn】When this Unit activates<Blocker>, set it as active.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
