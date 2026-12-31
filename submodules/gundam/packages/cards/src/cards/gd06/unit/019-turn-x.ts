import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06TurnX019: UnitCard = {
  cardNumber: "GD06-019",
  name: "Turn X",
  type: "unit",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-019",
  canonicalId: "GD06-019",
  externalIds: { bandai: "gundam:gd06-019" },
  slug: "turn-x-gd06-019",
  displayName: "Turn X",
  rulesText:
    "Enemy Units choose one of your rested Unit tokens as their attack target if possible when attacking.\n【Attack】If you have no (Ghingnham Fleet) Unit tokens in play, deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token and 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-019",
  printings: [
    {
      id: "GD06-019",
      artId: "GD06-019",
      setCode: "GD06",
      collectorNumber: "GD06-019",
      cardNumber: "GD06-019",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-019.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-019-p1",
      artId: "GD06-019_p1",
      setCode: "GD06",
      collectorNumber: "GD06-019-p1",
      cardNumber: "GD06-019",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-019_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-019",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-019.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 8,
  cost: 7,
  ap: 5,
  hp: 6,
  linkCondition: "[Gym Ghingnham]",
  battlefieldZones: ["space", "earth"],
  effect:
    "Enemy Units choose one of your rested Unit tokens as their attack target if possible when attacking.\n【Attack】If you have no (Ghingnham Fleet) Unit tokens in play, deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)･AP2･HP3) Unit token and 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)･AP3･HP2) Unit token.",
  effects: [
    {
      type: "constant",
      activation: {},
      directives: [
        {
          action: {
            action: "forceAttackTarget",
            unit: { owner: "opponent", cardType: "unit", count: "all" },
            attackTarget: { owner: "friendly", cardType: "unit", state: "rested", isToken: true },
            duration: "permanent",
          },
        },
      ],
      sourceText:
        "Enemy Units choose one of your rested Unit tokens as their attack target if possible when attacking.",
    },
    {
      type: "triggered",
      activation: { timing: ["attack"] },
      directives: [
        {
          condition: {
            type: "unitCount",
            owner: "friendly",
            comparison: "eq",
            count: 0,
            hasTrait: "ghingnham fleet",
            isToken: true,
          },
          thenDirectives: [
            {
              action: {
                action: "deployToken",
                token: {
                  name: "Turn X (Arms)",
                  traits: ["ghingnham fleet", "long-range weapon"],
                  ap: 2,
                  hp: 3,
                  deployState: "rested",
                },
              },
            },
            {
              action: {
                action: "deployToken",
                token: {
                  name: "Turn X (Legs)",
                  traits: ["ghingnham fleet", "long-range weapon"],
                  ap: 3,
                  hp: 2,
                  deployState: "rested",
                },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Attack】If you have no (Ghingnham Fleet) Unit tokens in play, deploy 1 rested [Turn X (Arms)]((Ghingnham Fleet) (Long-Range Weapon)·AP2·HP3) Unit token and 1 rested [Turn X (Legs)]((Ghingnham Fleet) (Long-Range Weapon)·AP3·HP2) Unit token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
