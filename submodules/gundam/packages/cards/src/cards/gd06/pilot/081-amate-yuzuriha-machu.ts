import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06AmateYuzurihaMachu081: PilotCard = {
  cardNumber: "GD06-081",
  name: "Amate Yuzuriha (Machu)",
  type: "pilot",
  color: "blue",
  traits: ["alphacide", "newtype"],
  id: "GD06-081",
  canonicalId: "GD06-081",
  externalIds: { bandai: "gundam:gd06-081" },
  slug: "amate-yuzuriha-machu-gd06-081",
  displayName: "Amate Yuzuriha (Machu)",
  rulesText:
    "【Burst】Add this card to your hand.\nWhile this Unit is (Alphacide), it gains<Repair 2>.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-081",
  printings: [
    {
      id: "GD06-081",
      artId: "GD06-081",
      setCode: "GD06",
      collectorNumber: "GD06-081",
      cardNumber: "GD06-081",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-081.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-081-p1",
      artId: "GD06-081_p1",
      setCode: "GD06",
      collectorNumber: "GD06-081-p1",
      cardNumber: "GD06-081",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-081_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-081",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-081.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\nWhile this Unit is (Alphacide), it gains<Repair 2>.\n\r\n(At the end of your turn, this Unit recovers the specified number of HP.)",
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
            trait: "alphacide",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Repair",
            keywordValue: 2,
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "While this Unit is (Alphacide), it gains <Repair 2>. (At the end of your turn, this Unit recovers the specified number of HP.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
