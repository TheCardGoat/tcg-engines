import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06AMiracle102: CommandCard = {
  cardNumber: "GD06-102",
  name: "A Miracle",
  type: "command",
  color: "blue",
  traits: [],
  id: "GD06-102",
  canonicalId: "GD06-102",
  externalIds: { bandai: "gundam:gd06-102" },
  slug: "a-miracle-gd06-102",
  displayName: "A Miracle",
  rulesText:
    "【Burst】Add this card to your hand.\n【Action】If it is your opponent's turn and no enemy Units have attacked this turn, draw 2.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-102",
  printings: [
    {
      id: "GD06-102",
      artId: "GD06-102",
      setCode: "GD06",
      collectorNumber: "GD06-102",
      cardNumber: "GD06-102",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-102.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-102",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-102.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 3,
  cost: 3,
  effect:
    "【Burst】Add this card to your hand.\n【Action】If it is your opponent's turn and no enemy Units have attacked this turn, draw 2.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "command",
      activation: { timing: ["action"] },
      directives: [
        {
          condition: {
            type: "and",
            conditions: [
              { type: "isTurn", whose: "opponent" },
              { type: "noEnemyUnitsAttackedThisTurn" },
            ],
          },
          thenDirectives: [{ action: { action: "draw", count: 2 } }],
        },
      ],
      sourceText:
        "【Action】If it is your opponent's turn and no enemy Units have attacked this turn, draw 2.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
