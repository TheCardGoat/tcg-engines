import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd01TheWitchAndTheBride117: CommandCard = {
  cardNumber: "GD01-117",
  name: "The Witch and the Bride",
  type: "command",
  color: "white",
  traits: ["-"],
  id: "GD01-117",
  canonicalId: "GD01-117",
  externalIds: { bandai: "gundam:gd01-117" },
  slug: "the-witch-and-the-bride/gd01-117",
  displayName: "The Witch and the Bride",
  set: { code: "GD01", name: "Newtype Rising [GD01]", packageId: "616101" },
  printNumber: "GD01-117",
  printings: [
    {
      id: "GD01-117",
      artId: "GD01-117",
      setCode: "GD01",
      collectorNumber: "GD01-117",
      cardNumber: "GD01-117",
      set: {
        code: "GD01",
        name: "Newtype Rising [GD01]",
        packageId: "616101",
      },
      rarity: "rare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-117.webp",
      productName: "Newtype Rising [GD01]",
    },
    {
      id: "GD01-117_p1",
      artId: "GD01-117_p1",
      setCode: "GD01",
      collectorNumber: "GD01-117_p1",
      cardNumber: "GD01-117",
      set: {
        code: "GD01",
        name: "Newtype Rising [GD01]",
        packageId: "616101",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-117_p1.webp",
      productName: "Newtype Rising [GD01]",
    },
    {
      id: "GD01-117_p2",
      artId: "GD01-117_p2",
      setCode: "BETA",
      collectorNumber: "GD01-117_p2",
      cardNumber: "GD01-117",
      set: {
        code: "BETA",
        name: "Edition Beta",
        packageId: "616000",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/beta/GD01-117_p2.webp",
      productName: "Edition Beta",
    },
    {
      id: "GD01-117_p3",
      artId: "GD01-117_p3",
      setCode: "GD01",
      collectorNumber: "GD01-117_p3",
      cardNumber: "GD01-117",
      set: { code: "GD01", name: "Events", packageId: "616901" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD01-117_p3.webp?261016",
      productName: "Events",
    },
    {
      id: "GD01-117_p4",
      artId: "GD01-117_p4",
      setCode: "GD01",
      collectorNumber: "GD01-117_p4",
      cardNumber: "GD01-117",
      set: { code: "GD01", name: "Events", packageId: "616901" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD01-117_p4.webp?261016",
      productName: "Events",
    },
  ],
  reprints: ["GD01-117", "GD01-117_p1", "GD01-117_p2", "GD01-117_p3", "GD01-117_p4"],
  selectedPrintingId: "GD01-117",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd01/GD01-117.webp",
  legality: "legal",
  level: 5,
  cost: 2,
  effect:
    "【Burst】Activate this card's 【Main】.<br>【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.<br>",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "activateTiming",
            timing: "main",
          },
        },
      ],
      sourceText: "【Burst】Activate this card's 【Main】.",
    },
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "returnToHand",
            target: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                {
                  attribute: "hp",
                  comparison: "lte",
                  value: 5,
                },
              ],
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Main】/【Action】Choose 1 enemy Unit with 5 or less HP. Return it to its owner's hand.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
