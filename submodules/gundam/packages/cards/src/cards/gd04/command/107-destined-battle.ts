import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd04DestinedBattle107: CommandCard = {
  cardNumber: "GD04-107",
  name: "Destined Battle",
  type: "command",
  color: "green",
  traits: [],
  id: "GD04-107",
  canonicalId: "GD04-107",
  externalIds: { bandai: "gundam:gd04-107" },
  slug: "destined-battle/gd04-107",
  displayName: "Destined Battle",
  set: { code: "GD04", name: "Phantom Aria [GD04]", packageId: "616104" },
  printNumber: "GD04-107",
  printings: [
    {
      id: "GD04-107",
      artId: "GD04-107",
      setCode: "GD04",
      collectorNumber: "GD04-107",
      cardNumber: "GD04-107",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-107.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-107_p1",
      artId: "GD04-107_p1",
      setCode: "GD04",
      collectorNumber: "GD04-107_p1",
      cardNumber: "GD04-107",
      set: { code: "GD04", name: "Store Tournament Participant Pack 06", packageId: "616901" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-107_p1.webp?261016",
      productName: "Store Tournament Participant Pack 06",
    },
    {
      id: "GD04-107_p2",
      artId: "GD04-107_p2",
      setCode: "GD04",
      collectorNumber: "GD04-107_p2",
      cardNumber: "GD04-107",
      set: { code: "GD04", name: "Store Tournament Winner Pack 06", packageId: "616901" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-107_p2.webp?261016",
      productName: "Store Tournament Winner Pack 06",
    },
  ],
  reprints: ["GD04-107", "GD04-107_p1", "GD04-107_p2"],
  selectedPrintingId: "GD04-107",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-107.webp",
  legality: "legal",
  level: 2,
  cost: 1,
  effect:
    "【Burst】Add this card to your hand.\n【Action】Choose 1 of your rested Units. During this turn, all enemy Units must choose that Unit as their attack target when attacking.",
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
      type: "command",
      activation: {
        timing: ["action"],
      },
      directives: [
        {
          action: {
            action: "forceAttackTarget",
            unit: {
              owner: "opponent",
              cardType: "unit",
              count: "all",
            },
            attackTarget: {
              owner: "friendly",
              cardType: "unit",
              state: "rested",
              count: 1,
            },
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 of your rested Units. During this turn, all enemy Units must choose that Unit as their attack target when attacking.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
