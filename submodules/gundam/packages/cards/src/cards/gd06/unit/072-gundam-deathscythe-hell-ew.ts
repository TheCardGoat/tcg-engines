import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamDeathscytheHellEw072: UnitCard = {
  cardNumber: "GD06-072",
  name: "Gundam Deathscythe Hell (EW)",
  type: "unit",
  color: "white",
  traits: ["g team"],
  id: "GD06-072",
  canonicalId: "GD06-072",
  externalIds: { bandai: "gundam:gd06-072" },
  slug: "gundam-deathscythe-hell-ew-gd06-072",
  displayName: "Gundam Deathscythe Hell (EW)",
  rulesText:
    "【During Pair】【Destroyed】If you have another (G Team)/(Preventer) Unit in play, you may choose 1 Command card that is Lv.5 or lower from your trash. Add it to your hand.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-072",
  printings: [
    {
      id: "GD06-072",
      artId: "GD06-072",
      setCode: "GD06",
      collectorNumber: "GD06-072",
      cardNumber: "GD06-072",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-072.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-072-p1",
      artId: "GD06-072_p1",
      setCode: "GD06",
      collectorNumber: "GD06-072-p1",
      cardNumber: "GD06-072",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-072_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-072",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-072.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 5,
  cost: 3,
  ap: 5,
  hp: 3,
  linkCondition: "[Duo Maxwell]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair】【Destroyed】If you have another (G Team)/(Preventer) Unit in play, you may choose 1 Command card that is Lv.5 or lower from your trash. Add it to your hand.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
        conditions: [
          { type: "duringPair" },
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 1,
            excludeSelf: true,
            hasTrait: ["g team", "preventer"],
          },
        ],
      },
      directives: [
        {
          action: {
            action: "addFromTrash",
            target: {
              owner: "friendly",
              cardType: "command",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 5 }],
              zone: "trash",
            },
          },
          optional: true,
        },
      ],
      sourceText:
        "【During Pair】【Destroyed】If you have another (G Team)/(Preventer) Unit in play, you may choose 1 Command card that is Lv.5 or lower from your trash. Add it to your hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
