import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06Nyaan094: PilotCard = {
  cardNumber: "GD06-094",
  name: "Nyaan",
  type: "pilot",
  color: "purple",
  traits: ["zeon", "alphacide", "newtype"],
  id: "GD06-094",
  canonicalId: "GD06-094",
  externalIds: { bandai: "gundam:gd06-094" },
  slug: "nyaan-gd06-094",
  displayName: "Nyaan",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 friendly Unit. It gains the following effect during this turn:\n\r\n■When this Unit deals battle damage to an enemy Unit that is Lv.4 or lower, destroy that enemy Unit.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-094",
  printings: [
    {
      id: "GD06-094",
      artId: "GD06-094",
      setCode: "GD06",
      collectorNumber: "GD06-094",
      cardNumber: "GD06-094",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-094.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-094-p1",
      artId: "GD06-094_p1",
      setCode: "GD06",
      collectorNumber: "GD06-094-p1",
      cardNumber: "GD06-094",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-094_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-094",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-094.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】Choose 1 friendly Unit. It gains the following effect during this turn:\n\r\n■When this Unit deals battle damage to an enemy Unit that is Lv.4 or lower, destroy that enemy Unit.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["whenPaired"] },
      directives: [
        {
          action: {
            action: "createDelayedTrigger",
            duration: "thisTurn",
            eventType: "battleDamageDealtToUnit",
            eventSourceFilter: { owner: "friendly", cardType: "unit", count: 1 },
            eventCardFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
            },
            effect: {
              type: "triggered",
              activation: { timing: ["onBattleDamageDealtToUnit"] },
              directives: [{ action: { action: "destroyEventCard" } }],
              sourceText:
                "When it deals battle damage to an enemy Unit that is Lv.4 or lower during this turn, destroy that enemy Unit.",
            },
          },
        },
      ],
      sourceText:
        "【When Paired】Choose 1 friendly Unit. It gains the following effect during this turn: ■When this Unit deals battle damage to an enemy Unit that is Lv.4 or lower, destroy that enemy Unit.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
