import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06SteroSMahiroo026: UnitCard = {
  cardNumber: "GD06-026",
  name: "Stero's Mahiroo",
  type: "unit",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-026",
  canonicalId: "GD06-026",
  externalIds: { bandai: "gundam:gd06-026" },
  slug: "stero-s-mahiroo-gd06-026",
  displayName: "Stero's Mahiroo",
  rulesText:
    "【Attack】If you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, choose 1 of your Units. It gets AP+1 and<Repair 2> during this turn.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-026",
  printings: [
    {
      id: "GD06-026",
      artId: "GD06-026",
      setCode: "GD06",
      collectorNumber: "GD06-026",
      cardNumber: "GD06-026",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-026.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-026",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-026.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 4,
  cost: 3,
  ap: 3,
  hp: 4,
  linkCondition: "(Moonrace) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Attack】If you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, choose 1 of your Units. It gets AP+1 and<Repair 2> during this turn.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "unitCount",
            owner: "friendly",
            comparison: "gte",
            count: 3,
            hasTrait: ["ghingnham fleet", "long-range weapon"],
            excludeSelf: true,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 1,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
            },
          },
        },
        {
          action: {
            action: "grantKeyword",
            keyword: "Repair",
            keywordValue: 2,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Attack】If you have 3 or more other (Ghingnham Fleet)/(Long-Range Weapon) Units in play, choose 1 of your Units. It gets AP+1 and<Repair 2> during this turn. (At the end of your turn, this Unit recovers the specified number of HP.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
