import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const gd06ChalliaBullGq083: PilotCard = {
  cardNumber: "GD06-083",
  name: "Challia Bull (GQ)",
  type: "pilot",
  color: "blue",
  traits: ["zeon", "newtype"],
  id: "GD06-083",
  canonicalId: "GD06-083",
  externalIds: { bandai: "gundam:gd06-083" },
  slug: "challia-bull-gq-gd06-083",
  displayName: "Challia Bull (GQ)",
  rulesText:
    "【Burst】Add this card to your hand.\n【During Link】While this Unit has<Repair>, it gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-083",
  printings: [
    {
      id: "GD06-083",
      artId: "GD06-083",
      setCode: "GD06",
      collectorNumber: "GD06-083",
      cardNumber: "GD06-083",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-083.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-083",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-083.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 5,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【During Link】While this Unit has<Repair>, it gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)",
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
            type: "duringLink",
          },
          {
            type: "selfHasKeyword",
            keyword: "Repair",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "HighManeuver",
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【During Link】While this Unit has <Repair>, it gains <High-Maneuver>. (This Unit can't be blocked.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
