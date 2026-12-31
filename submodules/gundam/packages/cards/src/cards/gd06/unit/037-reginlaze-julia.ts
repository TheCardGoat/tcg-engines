import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ReginlazeJulia037: UnitCard = {
  cardNumber: "GD06-037",
  name: "Reginlaze Julia",
  type: "unit",
  color: "red",
  traits: ["gjallarhorn"],
  id: "GD06-037",
  canonicalId: "GD06-037",
  externalIds: { bandai: "gundam:gd06-037" },
  slug: "reginlaze-julia-gd06-037",
  displayName: "Reginlaze Julia",
  rulesText:
    "During your turn, while this Unit is battling a damaged enemy Unit, it gains<First Strike>.\n\r\n(While this Unit is attacking, it deals damage before the enemy Unit.)\n【During Pair】Enemy Units can't be set as active by enemy effects.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-037",
  printings: [
    {
      id: "GD06-037",
      artId: "GD06-037",
      setCode: "GD06",
      collectorNumber: "GD06-037",
      cardNumber: "GD06-037",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-037.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-037-p1",
      artId: "GD06-037_p1",
      setCode: "GD06",
      collectorNumber: "GD06-037-p1",
      cardNumber: "GD06-037",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-037_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-037",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-037.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Iron-Blooded Orphans",
  level: 6,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "[Julieta Juris]",
  battlefieldZones: ["space", "earth"],
  effect:
    "During your turn, while this Unit is battling a damaged enemy Unit, it gains<First Strike>.\n\r\n(While this Unit is attacking, it deals damage before the enemy Unit.)\n【During Pair】Enemy Units can't be set as active by enemy effects.",
  effects: [
    {
      type: "constant",
      activation: {
        conditions: [
          {
            type: "isTurn",
            whose: "friendly",
          },
        ],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "FirstStrike",
            duration: "permanent",
            target: {
              owner: "self",
              cardType: "unit",
              isBattling: {
                opponentMatches: {
                  owner: "opponent",
                  cardType: "unit",
                  state: "damaged",
                },
              },
            },
          },
        },
      ],
      sourceText:
        "During your turn, while this Unit is battling a damaged enemy Unit, it gains <First Strike>. (While this Unit is attacking, it deals damage before the enemy Unit.)",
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
            action: "restrictUnit",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: "all",
            },
            restrictions: ["cannotReadyByOwnEffect"],
            duration: "permanent",
          },
        },
      ],
      sourceText: "【During Pair】Enemy Units can't be set as active by enemy effects.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
