import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ShiningGundamMeikyoShisui071: UnitCard = {
  cardNumber: "GD06-071",
  name: "Shining Gundam (Meikyo Shisui)",
  type: "unit",
  color: "white",
  traits: ["mf", "shuffle alliance"],
  id: "GD06-071",
  canonicalId: "GD06-071",
  externalIds: { bandai: "gundam:gd06-071" },
  slug: "shining-gundam-meikyo-shisui-gd06-071",
  displayName: "Shining Gundam (Meikyo Shisui)",
  rulesText:
    "【Once per Turn】During your turn, when you activate a (Special Move) Command's 【Main】/【Action】, choose 1 enemy Unit. It gets AP-2 during this turn. If you do, this Unit gets AP+2.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-071",
  printings: [
    {
      id: "GD06-071",
      artId: "GD06-071",
      setCode: "GD06",
      collectorNumber: "GD06-071",
      cardNumber: "GD06-071",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-071.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-071",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-071.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Fighter G Gundam",
  level: 6,
  cost: 5,
  ap: 4,
  hp: 4,
  linkCondition: "[Domon Kasshu]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Once per Turn】During your turn, when you activate a (Special Move) Command's 【Main】/【Action】, choose 1 enemy Unit. It gets AP-2 during this turn. If you do, this Unit gets AP+2.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onCommandEffectActivated"],
        conditions: [
          {
            type: "isTurn",
            whose: "friendly",
          },
          {
            type: "eventPlayerIsSelf",
          },
          {
            type: "eventCardMatches",
            target: {
              owner: "friendly",
              cardType: "command",
              attributeFilters: [
                {
                  attribute: "trait",
                  comparison: "includes",
                  value: "special move",
                },
              ],
            },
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
            action: "statModifier",
            stat: "ap",
            amount: -2,
            duration: "thisTurn",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
            },
          },
        },
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: 2,
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
          dependsOnPrevious: true,
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when you activate a (Special Move) Command's 【Main】/【Action】, choose 1 enemy Unit. It gets AP-2 during this turn. If you do, this Unit gets AP+2.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
