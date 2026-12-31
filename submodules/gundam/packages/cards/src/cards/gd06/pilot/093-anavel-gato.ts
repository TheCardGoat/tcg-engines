import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06AnavelGato093: PilotCard = {
  cardNumber: "GD06-093",
  name: "Anavel Gato",
  type: "pilot",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-093",
  canonicalId: "GD06-093",
  externalIds: { bandai: "gundam:gd06-093" },
  slug: "anavel-gato-gd06-093",
  displayName: "Anavel Gato",
  rulesText:
    "【Burst】Add this card to your hand.\n【Attack】During this battle, when this Unit receives battle damage from an enemy Unit whose Lv. is equal to or lower than it, reduce it by 2.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-093",
  printings: [
    {
      id: "GD06-093",
      artId: "GD06-093",
      setCode: "GD06",
      collectorNumber: "GD06-093",
      cardNumber: "GD06-093",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-093.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-093-p1",
      artId: "GD06-093_p1",
      setCode: "GD06",
      collectorNumber: "GD06-093-p1",
      cardNumber: "GD06-093",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-093_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-093",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-093.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Attack】During this battle, when this Unit receives battle damage from an enemy Unit whose Lv. is equal to or lower than it, reduce it by 2.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["attack"] },
      directives: [
        {
          action: {
            action: "reduceNextDamage",
            amount: 2,
            unitFilter: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
              ],
            },
            target: { owner: "self" },
            damageType: "battle",
            source: "enemy",
            duration: "thisBattle",
          },
        },
      ],
      sourceText:
        "【Attack】During this battle, when this Unit receives battle damage from an enemy Unit whose Lv. is equal to or lower than it, reduce it by 2.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
