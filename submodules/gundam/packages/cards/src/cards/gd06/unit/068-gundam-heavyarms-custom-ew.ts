import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamHeavyarmsCustomEw068: UnitCard = {
  cardNumber: "GD06-068",
  name: "Gundam Heavyarms Custom (EW)",
  type: "unit",
  color: "white",
  traits: ["g team"],
  id: "GD06-068",
  canonicalId: "GD06-068",
  externalIds: { bandai: "gundam:gd06-068" },
  slug: "gundam-heavyarms-custom-ew-gd06-068",
  displayName: "Gundam Heavyarms Custom (EW)",
  rulesText:
    "【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Rest it. If you have another (G Team)/(Preventer) Unit in play, that enemy Unit gets AP-2 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-068",
  printings: [
    {
      id: "GD06-068",
      artId: "GD06-068",
      setCode: "GD06",
      collectorNumber: "GD06-068",
      cardNumber: "GD06-068",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-068.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-068-p1",
      artId: "GD06-068_p1",
      setCode: "GD06",
      collectorNumber: "GD06-068-p1",
      cardNumber: "GD06-068",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-068_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-068",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-068.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 4,
  cost: 3,
  ap: 4,
  hp: 3,
  linkCondition: "[Trowa Barton]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Rest it. If you have another (G Team)/(Preventer) Unit in play, that enemy Unit gets AP-2 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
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
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: ["g team", "preventer"],
          },
          thenDirectives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: -2,
                duration: "thisTurn",
                target: { owner: "opponent", cardType: "unit" },
                usePreviousTargets: true,
              },
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】Choose 1 enemy Unit that is Lv.3 or lower. Rest it. If you have another (G Team)/(Preventer) Unit in play, that enemy Unit gets AP-2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
