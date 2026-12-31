import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06CorinNander100: PilotCard = {
  cardNumber: "GD06-100",
  name: "Corin Nander",
  type: "pilot",
  color: "white",
  traits: ["dianna counter", "moonrace"],
  id: "GD06-100",
  canonicalId: "GD06-100",
  externalIds: { bandai: "gundam:gd06-100" },
  slug: "corin-nander-gd06-100",
  displayName: "Corin Nander",
  rulesText:
    "When playing this card from your hand and pairing it with a (Dianna Counter) Unit that is Lv.5 or higher, it gets cost -1.\n\r\n【Burst】Add this card to your hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-100",
  printings: [
    {
      id: "GD06-100",
      artId: "GD06-100",
      setCode: "GD06",
      collectorNumber: "GD06-100",
      cardNumber: "GD06-100",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-100.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-100",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-100.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 4,
  cost: 1,
  apBonus: 3,
  hpBonus: 0,
  effect:
    "When playing this card from your hand and pairing it with a (Dianna Counter) Unit that is Lv.5 or higher, it gets cost -1.\n\r\n【Burst】Add this card to your hand.",
  effects: [
    {
      type: "constant",
      activation: {},
      sourceText:
        "When playing this card from your hand and pairing it with a (Dianna Counter) Unit that is Lv.5 or higher, it gets cost -1.",
      directives: [
        {
          action: {
            action: "pairingCostReduction",
            amount: 1,
            unit: {
              owner: "friendly",
              cardType: "unit",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "dianna counter" },
                { attribute: "level", comparison: "gte", value: 5 },
              ],
            },
          },
        },
      ],
    },
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
