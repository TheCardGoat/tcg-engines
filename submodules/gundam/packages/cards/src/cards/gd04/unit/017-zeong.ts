import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd04Zeong017: UnitCard = {
  cardNumber: "GD04-017",
  name: "Zeong",
  type: "unit",
  color: "green",
  traits: ["zeon"],
  id: "GD04-017",
  canonicalId: "GD04-017",
  externalIds: { bandai: "gundam:gd04-017" },
  slug: "zeong/gd04-017",
  displayName: "Zeong",
  set: { code: "GD04", name: "Phantom Aria [GD04]", packageId: "616104" },
  printNumber: "GD04-017",
  printings: [
    {
      id: "GD04-017",
      artId: "GD04-017",
      setCode: "GD04",
      collectorNumber: "GD04-017",
      cardNumber: "GD04-017",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-017.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-017_p1",
      artId: "GD04-017_p1",
      setCode: "GD04",
      collectorNumber: "GD04-017_p1",
      cardNumber: "GD04-017",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-017_p1.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-017_p2",
      artId: "GD04-017_p2",
      setCode: "GD04",
      collectorNumber: "GD04-017_p2",
      cardNumber: "GD04-017",
      set: {
        code: "GD04",
        name: "Phantom Aria [GD04]",
        packageId: "616104",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-017_p2.webp",
      productName: "Phantom Aria [GD04]",
    },
    {
      id: "GD04-017_p3",
      artId: "GD04-017_p3",
      setCode: "GD04",
      collectorNumber: "GD04-017_p3",
      cardNumber: "GD04-017",
      set: {
        code: "GD04",
        name: "WORLD CHAMPIONSHIPS 26-27 Season 2Winner Prize",
        packageId: "616901",
      },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD04-017_p3.webp?261016",
      productName: "WORLD CHAMPIONSHIPS 26-27 Season 2Winner Prize",
    },
  ],
  reprints: ["GD04-017", "GD04-017_p1", "GD04-017_p2", "GD04-017_p3"],
  selectedPrintingId: "GD04-017",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/gd04/GD04-017.webp",
  legality: "legal",
  level: 6,
  cost: 5,
  ap: 4,
  hp: 3,
  linkCondition: "[Char Aznable]",
  effect:
    "【When Paired･(Newtype) Pilot】Deploy 2 [Wire-Guided Arm]((Zeon)･AP2･HP1・This Unit can't be paired with a Pilot) Unit tokens.\n【Destroyed】Deploy 1 rested [Zeong (Head)]((Zeon)･AP3･HP1) Unit token.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenPaired"],
        qualification: {
          attribute: "trait",
          comparison: "includes",
          value: "newtype",
        },
      },
      directives: [
        {
          action: {
            action: "deployToken",
            token: {
              name: "Wire-Guided Arm",
              traits: ["zeon"],
              ap: 2,
              hp: 1,
              restrictions: ["cannotPairPilot"],
              deployState: "active",
            },
            count: 2,
          },
        },
      ],
      sourceText:
        "【When Paired·(Newtype) Pilot】Deploy 2 [Wire-Guided Arm]((Zeon)·AP2·HP1・This Unit can't be paired with a Pilot) Unit tokens.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
      },
      directives: [
        {
          action: {
            action: "deployToken",
            token: {
              name: "Zeong (Head)",
              traits: ["zeon"],
              ap: 3,
              hp: 1,
              deployState: "rested",
            },
          },
        },
      ],
      sourceText: "【Destroyed】Deploy 1 rested [Zeong (Head)]((Zeon)·AP3·HP1) Unit token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
