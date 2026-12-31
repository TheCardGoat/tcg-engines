import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06RouxLouka091: PilotCard = {
  cardNumber: "GD06-091",
  name: "Roux Louka",
  type: "pilot",
  color: "red",
  traits: ["aeug", "gundam team", "newtype"],
  id: "GD06-091",
  canonicalId: "GD06-091",
  externalIds: { bandai: "gundam:gd06-091" },
  slug: "roux-louka-gd06-091",
  displayName: "Roux Louka",
  rulesText:
    "【Burst】Add this card to your hand.\nWhile this Unit is (AEUG), it gains<Breach 1>.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-091",
  printings: [
    {
      id: "GD06-091",
      artId: "GD06-091",
      setCode: "GD06",
      collectorNumber: "GD06-091",
      cardNumber: "GD06-091",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-091.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-091",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-091.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 4,
  cost: 1,
  apBonus: 2,
  hpBonus: 1,
  effect:
    "【Burst】Add this card to your hand.\nWhile this Unit is (AEUG), it gains<Breach 1>.\n\r\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "addSelfToHand",
          },
        },
      ],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "selfHasTrait",
            trait: "aeug",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Breach",
            keywordValue: 1,
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "While this Unit is (AEUG), it gains <Breach 1>. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
