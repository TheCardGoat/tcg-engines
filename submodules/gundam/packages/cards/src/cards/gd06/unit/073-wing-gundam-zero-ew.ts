import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06WingGundamZeroEw073: UnitCard = {
  cardNumber: "GD06-073",
  name: "Wing Gundam Zero (EW)",
  type: "unit",
  color: "white",
  traits: ["g team"],
  id: "GD06-073",
  canonicalId: "GD06-073",
  externalIds: { bandai: "gundam:gd06-073" },
  slug: "wing-gundam-zero-ew-gd06-073",
  displayName: "Wing Gundam Zero (EW)",
  rulesText:
    "【During Pair】【Once per Turn】When this Unit destroys an enemy shield area card with battle damage, choose 1 enemy Unit that is Lv.3 or lower. Rest it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-073",
  printings: [
    {
      id: "GD06-073",
      artId: "GD06-073",
      setCode: "GD06",
      collectorNumber: "GD06-073",
      cardNumber: "GD06-073",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-073.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-073",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-073.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 4,
  cost: 2,
  ap: 4,
  hp: 3,
  linkCondition: "[Heero Yuy]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair】【Once per Turn】When this Unit destroys an enemy shield area card with battle damage, choose 1 enemy Unit that is Lv.3 or lower. Rest it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onShieldAreaCardDestroyByBattle"],
        conditions: [
          { type: "duringPair" },
          { type: "eventCardIsSelf" },
          { type: "eventDamageType", damageType: "battle" },
        ],
        restrictions: [{ type: "oncePerTurn" }],
      },
      directives: [
        {
          action: {
            action: "rest",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 3 }],
            },
          },
        },
      ],
      sourceText:
        "【During Pair】【Once per Turn】When this Unit destroys an enemy shield area card with battle damage, choose 1 enemy Unit that is Lv.3 or lower. Rest it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
