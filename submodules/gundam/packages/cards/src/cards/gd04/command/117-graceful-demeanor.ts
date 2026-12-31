import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd04GracefulDemeanor117: CommandCard = {
  cardNumber: "GD04-117",
  name: "Graceful Demeanor",
  type: "command",
  color: "white",
  traits: [],
  id: "GD04-117",
  canonicalId: "GD04-117",
  externalIds: { bandai: "gundam:gd04-117" },
  slug: "graceful-demeanor/gd04-117",
  displayName: "Graceful Demeanor",
  set: { code: "GD04", name: "Phantom Aria [GD04]", packageId: "616104" },
  printNumber: "GD04-117",
  printings: [
    {
      id: "GD04-117",
      artId: "GD04-117",
      setCode: "GD04",
      collectorNumber: "GD04-117",
      cardNumber: "GD04-117",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "rare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-117.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-117_p1",
      artId: "GD04-117_p1",
      setCode: "GD04",
      collectorNumber: "GD04-117_p1",
      cardNumber: "GD04-117",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-117_p1.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-117_p2",
      artId: "GD04-117_p2",
      setCode: "GD04",
      collectorNumber: "GD04-117_p2",
      cardNumber: "GD04-117",
      set: {
        code: "GD04",
        name: "NEWTYPE CHALLENGE 2026 MISSION 4 Participation Prize",
        packageId: "616901",
      },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-117_p2.webp?261016",
      productName: "NEWTYPE CHALLENGE 2026 MISSION 4 Participation Prize",
    },
  ],
  reprints: ["GD04-117", "GD04-117_p1", "GD04-117_p2"],
  selectedPrintingId: "GD04-117",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-117.webp",
  legality: "legal",
  level: 4,
  cost: 2,
  effect:
    "【Burst】Activate this card's 【Action】.\n【Action】Choose 1 to 2 enemy Units that are Lv.3 or lower. Return them to their owners' hands.",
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
            timing: "action",
          },
        },
      ],
      sourceText: "【Burst】Activate this card's 【Action】.",
    },
    {
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "returnToHand",
            target: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 3 }],
              count: { min: 1, max: 2 },
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 to 2 enemy Units that are Lv.3 or lower. Return them to their owners' hands.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
