import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06AkatsukiShiranui005: UnitCard = {
  cardNumber: "GD06-005",
  name: "Akatsuki (Shiranui)",
  type: "unit",
  color: "blue",
  traits: ["orb"],
  id: "GD06-005",
  canonicalId: "GD06-005",
  externalIds: { bandai: "gundam:gd06-005" },
  slug: "akatsuki-shiranui-gd06-005",
  displayName: "Akatsuki (Shiranui)",
  rulesText:
    "【Attack】You may choose 1 damaged enemy Unit that is Lv.5 or lower. Return it to its owner's hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-005",
  printings: [
    {
      id: "GD06-005",
      artId: "GD06-005",
      setCode: "GD06",
      collectorNumber: "GD06-005",
      cardNumber: "GD06-005",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-005.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-005-p1",
      artId: "GD06-005_p1",
      setCode: "GD06",
      collectorNumber: "GD06-005-p1",
      cardNumber: "GD06-005",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-005_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-005",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-005.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 6,
  cost: 5,
  ap: 5,
  hp: 4,
  linkCondition: "(Orb) Trait / [Mu La Flaga]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Attack】You may choose 1 damaged enemy Unit that is Lv.5 or lower. Return it to its owner's hand.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
      },
      directives: [
        {
          action: {
            action: "returnToHand",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "damaged",
              attributeFilters: [
                {
                  attribute: "level",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
          optional: true,
        },
      ],
      sourceText:
        "【Attack】You may choose 1 damaged enemy Unit that is Lv.5 or lower. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
