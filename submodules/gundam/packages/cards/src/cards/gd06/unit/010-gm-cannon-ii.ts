import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GmCannon010: UnitCard = {
  cardNumber: "GD06-010",
  name: "GM Cannon Ⅱ",
  type: "unit",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-010",
  canonicalId: "GD06-010",
  externalIds: { bandai: "gundam:gd06-010" },
  slug: "gm-cannon-ii-gd06-010",
  displayName: "GM Cannon Ⅱ",
  rulesText: "【When Linked】Draw 1.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-010",
  printings: [
    {
      id: "GD06-010",
      artId: "GD06-010",
      setCode: "GD06",
      collectorNumber: "GD06-010",
      cardNumber: "GD06-010",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-010.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-010",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-010.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 3,
  cost: 2,
  ap: 2,
  hp: 3,
  linkCondition: "(Albion Squad) Trait",
  battlefieldZones: ["space", "earth"],
  effect: "【When Linked】Draw 1.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenLinked"],
      },
      directives: [
        {
          action: {
            action: "draw",
            count: 1,
          },
        },
      ],
      sourceText: "【When Linked】Draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
