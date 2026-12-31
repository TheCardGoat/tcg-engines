import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06McgillisFareed089: PilotCard = {
  cardNumber: "GD06-089",
  name: "McGillis Fareed",
  type: "pilot",
  color: "red",
  traits: ["gjallarhorn", "alaya-vijnana"],
  id: "GD06-089",
  canonicalId: "GD06-089",
  externalIds: { bandai: "gundam:gd06-089" },
  slug: "mcgillis-fareed-gd06-089",
  displayName: "McGillis Fareed",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】When this Unit destroys an enemy shield area card with battle damage, choose 1 of your (Gjallarhorn) Units. During this turn, it may choose an active enemy Unit that is Lv.5 or lower as its attack target.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-089",
  printings: [
    {
      id: "GD06-089",
      artId: "GD06-089",
      setCode: "GD06",
      collectorNumber: "GD06-089",
      cardNumber: "GD06-089",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-089.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-089",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-089.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】When this Unit destroys an enemy shield area card with battle damage, choose 1 of your (Gjallarhorn) Units. During this turn, it may choose an active enemy Unit that is Lv.5 or lower as its attack target.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["onShieldAreaCardDestroyByBattle"],
        conditions: [
          { type: "duringLink" },
          { type: "eventCardIsSelf" },
          { type: "eventDamageType", damageType: "battle" },
        ],
      },
      directives: [
        {
          action: {
            action: "chooseAttackTarget",
            unit: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "gjallarhorn" },
              ],
            },
            attackTarget: {
              owner: "opponent",
              cardType: "unit",
              state: "active",
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 5 }],
            },
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【During Link】When this Unit destroys an enemy shield area card with battle damage, choose 1 of your (Gjallarhorn) Units. During this turn, it may choose an active enemy Unit that is Lv.5 or lower as its attack target.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
