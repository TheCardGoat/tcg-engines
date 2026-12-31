import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Eagail070: UnitCard = {
  cardNumber: "GD06-070",
  name: "Eagail",
  type: "unit",
  color: "white",
  traits: ["dianna counter"],
  id: "GD06-070",
  canonicalId: "GD06-070",
  externalIds: { bandai: "gundam:gd06-070" },
  slug: "eagail-gd06-070",
  displayName: "Eagail",
  rulesText:
    "【Deploy】Deploy 1 [Gozzo]((Dianna Counter)･AP0･HP3･<Blocker>) Unit token.\n【Attack】If you have paid a total of ③ or more for your Units' effects this turn, choose 1 enemy Unit. It gets AP-5 during this battle.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-070",
  printings: [
    {
      id: "GD06-070",
      artId: "GD06-070",
      setCode: "GD06",
      collectorNumber: "GD06-070",
      cardNumber: "GD06-070",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-070.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-070-p1",
      artId: "GD06-070_p1",
      setCode: "GD06",
      collectorNumber: "GD06-070-p1",
      cardNumber: "GD06-070",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-070_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-070",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-070.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 6,
  cost: 5,
  ap: 5,
  hp: 3,
  linkCondition: "[Corin Nander]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Deploy 1 [Gozzo]((Dianna Counter)･AP0･HP3･<Blocker>) Unit token.\n【Attack】If you have paid a total of ③ or more for your Units' effects this turn, choose 1 enemy Unit. It gets AP-5 during this battle.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "deployToken",
            token: {
              name: "Gozzo",
              traits: ["dianna counter"],
              ap: 0,
              hp: 3,
              keywordEffects: [
                {
                  keyword: "Blocker",
                },
              ],
              deployState: "active",
            },
          },
        },
      ],
      sourceText: "【Deploy】Deploy 1 [Gozzo]((Dianna Counter)·AP0·HP3·<Blocker>) Unit token.",
    },
    {
      type: "triggered",
      activation: {
        timing: ["attack"],
        conditions: [
          {
            type: "unitEffectResourcesPaidThisTurn",
            minimum: 3,
          },
        ],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -5,
            duration: "thisBattle",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
      ],
      sourceText:
        "【Attack】If you have paid a total of ③ or more for your Units' effects this turn, choose 1 enemy Unit. It gets AP-5 during this battle.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
