import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamGp02a055: UnitCard = {
  cardNumber: "GD06-055",
  name: "Gundam GP02A",
  type: "unit",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-055",
  canonicalId: "GD06-055",
  externalIds: { bandai: "gundam:gd06-055" },
  slug: "gundam-gp02a-gd06-055",
  displayName: "Gundam GP02A",
  rulesText:
    "【During Pair】【Attack】You may deal 1 damage to this Unit. If you do, this Unit gains<Breach 2> during this battle.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-055",
  printings: [
    {
      id: "GD06-055",
      artId: "GD06-055",
      setCode: "GD06",
      collectorNumber: "GD06-055",
      cardNumber: "GD06-055",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-055.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-055-p1",
      artId: "GD06-055_p1",
      setCode: "GD06",
      collectorNumber: "GD06-055-p1",
      cardNumber: "GD06-055",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-055_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-055",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-055.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 4,
  cost: 2,
  ap: 4,
  hp: 3,
  linkCondition: "[Anavel Gato]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair】【Attack】You may deal 1 damage to this Unit. If you do, this Unit gains<Breach 2> during this battle.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "duringPair",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 1,
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
          optional: true,
        },
        {
          action: {
            action: "grantKeyword",
            keyword: "Breach",
            keywordValue: 2,
            duration: "thisBattle",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
          dependsOnPrevious: true,
        },
      ],
      sourceText:
        "【During Pair】【Attack】You may deal 1 damage to this Unit. If you do, this Unit gains <Breach 2> during this battle. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
