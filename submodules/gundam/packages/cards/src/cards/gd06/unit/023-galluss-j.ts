import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GallussJ023: UnitCard = {
  cardNumber: "GD06-023",
  name: "Galluss J",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-023",
  canonicalId: "GD06-023",
  externalIds: { bandai: "gundam:gd06-023" },
  slug: "galluss-j-gd06-023",
  displayName: "Galluss J",
  rulesText:
    "【Deploy】Rest this Unit. Then, choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-023",
  printings: [
    {
      id: "GD06-023",
      artId: "GD06-023",
      setCode: "GD06",
      collectorNumber: "GD06-023",
      cardNumber: "GD06-023",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-023.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-023",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-023.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 1,
  cost: 1,
  ap: 2,
  hp: 1,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Rest this Unit. Then, choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "rest", target: { owner: "self", cardType: "unit" } },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              sourceText:
                "choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.",
              directives: [
                {
                  action: {
                    action: "statModifier",
                    stat: "ap",
                    amount: 1,
                    duration: "thisTurn",
                    target: {
                      owner: "friendly",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [
                        { attribute: "level", comparison: "gte", value: 3 },
                        { attribute: "trait", comparison: "includes", value: "neo zeon" },
                      ],
                    },
                    readySourceOnLinkApIncrease: true,
                  },
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Rest this Unit. Then, choose 1 of your (Neo Zeon) Units that is Lv.3 or higher. It gets AP+1 during this turn. If you increase a Link Unit's AP with this effect, set this Unit as active.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
