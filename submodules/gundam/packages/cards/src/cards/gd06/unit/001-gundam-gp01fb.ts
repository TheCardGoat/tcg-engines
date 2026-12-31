import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamGp01fb001: UnitCard = {
  cardNumber: "GD06-001",
  name: "Gundam GP01Fb",
  type: "unit",
  color: "blue",
  traits: ["earth federation", "albion squad"],
  id: "GD06-001",
  canonicalId: "GD06-001",
  externalIds: { bandai: "gundam:gd06-001" },
  slug: "gundam-gp01fb-gd06-001",
  displayName: "Gundam GP01Fb",
  rulesText:
    "【Once per Turn】When this Unit is attacked, draw 1.\n【During Pair】This Unit gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-001",
  printings: [
    {
      id: "GD06-001",
      artId: "GD06-001",
      setCode: "GD06",
      collectorNumber: "GD06-001",
      cardNumber: "GD06-001",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-001.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-001-p1",
      artId: "GD06-001_p1",
      setCode: "GD06",
      collectorNumber: "GD06-001-p1",
      cardNumber: "GD06-001",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-001_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-001",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-001.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 5,
  cost: 4,
  ap: 3,
  hp: 5,
  linkCondition: "[Kou Uraki]",
  battlefieldZones: ["space"],
  effect:
    "【Once per Turn】When this Unit is attacked, draw 1.\n【During Pair】This Unit gains<High-Maneuver>.\n\r\n(This Unit can't be blocked.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "eventAttackTargetsSelf",
          },
        ],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "draw",
            count: 1,
          },
        },
      ],
      sourceText: "【Once per Turn】When this Unit is attacked, draw 1.",
    },
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "duringPair",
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
      sourceText: "【During Pair】This Unit gains <High-Maneuver>. (This Unit can't be blocked.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
