import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06KikerogaMsModeGq007: UnitCard = {
  cardNumber: "GD06-007",
  name: "Kikeroga (MS Mode) (GQ)",
  type: "unit",
  color: "blue",
  traits: ["zeon"],
  id: "GD06-007",
  canonicalId: "GD06-007",
  externalIds: { bandai: "gundam:gd06-007" },
  slug: "kikeroga-ms-mode-gq-gd06-007",
  displayName: "Kikeroga (MS Mode) (GQ)",
  rulesText:
    "<Repair 2> (At the end of your turn, this Unit recovers the specified number of HP.)\n【Deploy】Choose 1 rested enemy Unit. Deal 2 damage to it.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-007",
  printings: [
    {
      id: "GD06-007",
      artId: "GD06-007",
      setCode: "GD06",
      collectorNumber: "GD06-007",
      cardNumber: "GD06-007",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-007.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-007",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-007.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 7,
  cost: 5,
  ap: 4,
  hp: 6,
  linkCondition: "[Challia Bull]",
  battlefieldZones: ["space"],
  effect:
    "<Repair 2> (At the end of your turn, this Unit recovers the specified number of HP.)\n【Deploy】Choose 1 rested enemy Unit. Deal 2 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 2,
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              state: "rested",
            },
          },
        },
      ],
      sourceText: "【Deploy】Choose 1 rested enemy Unit. Deal 2 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Repair", value: 2 }],
  rarity: "rare",
};
