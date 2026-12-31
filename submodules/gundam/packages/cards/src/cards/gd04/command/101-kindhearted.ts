import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd04Kindhearted101: CommandCard = {
  cardNumber: "GD04-101",
  name: "Kindhearted",
  type: "command",
  color: "blue",
  traits: [],
  id: "GD04-101",
  canonicalId: "GD04-101",
  externalIds: { bandai: "gundam:gd04-101" },
  slug: "kindhearted/gd04-101",
  displayName: "Kindhearted",
  set: { code: "GD04", name: "Phantom Aria [GD04]", packageId: "616104" },
  printNumber: "GD04-101",
  printings: [
    {
      id: "GD04-101",
      artId: "GD04-101",
      setCode: "GD04",
      collectorNumber: "GD04-101",
      cardNumber: "GD04-101",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "rare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-101.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-101_p1",
      artId: "GD04-101_p1",
      setCode: "GD04",
      collectorNumber: "GD04-101_p1",
      cardNumber: "GD04-101",
      set: { code: "GD04", name: "Store Tournament Participant Pack 05", packageId: "616901" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-101_p1.webp?261016",
      productName: "Store Tournament Participant Pack 05",
    },
    {
      id: "GD04-101_p2",
      artId: "GD04-101_p2",
      setCode: "GD04",
      collectorNumber: "GD04-101_p2",
      cardNumber: "GD04-101",
      set: { code: "GD04", name: "Store Tournament Winner Pack 05", packageId: "616901" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-101_p2.webp?261016",
      productName: "Store Tournament Winner Pack 05",
    },
  ],
  reprints: ["GD04-101", "GD04-101_p1", "GD04-101_p2"],
  selectedPrintingId: "GD04-101",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-101.webp",
  legality: "legal",
  level: 3,
  cost: 1,
  effect:
    "【Burst】Activate this card's 【Main】.\n【Main】/【Action】During this turn, friendly Units can't be destroyed by enemy effects. Then, draw 1.",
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
            action: "preventDestroy",
            source: "enemy",
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: "all",
            },
          },
        },
        {
          action: {
            action: "draw",
            count: 1,
          },
        },
      ],
      sourceText:
        "【Main】/【Action】During this turn, friendly Units can't be destroyed by enemy effects. Then, draw 1.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
