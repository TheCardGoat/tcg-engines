import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06SumoGoldType065: UnitCard = {
  cardNumber: "GD06-065",
  name: "SUMO Gold Type",
  type: "unit",
  color: "white",
  traits: ["dianna counter"],
  id: "GD06-065",
  canonicalId: "GD06-065",
  externalIds: { bandai: "gundam:gd06-065" },
  slug: "sumo-gold-type-gd06-065",
  displayName: "SUMO Gold Type",
  rulesText:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Activate･Main】【Once per Turn】④：Set all your (Dianna Counter)/(Militia) Units with<Blocker> as active. They can't attack during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-065",
  printings: [
    {
      id: "GD06-065",
      artId: "GD06-065",
      setCode: "GD06",
      collectorNumber: "GD06-065",
      cardNumber: "GD06-065",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-065.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-065-p1",
      artId: "GD06-065_p1",
      setCode: "GD06",
      collectorNumber: "GD06-065-p1",
      cardNumber: "GD06-065",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-065_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-065",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-065.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 6,
  cost: 4,
  ap: 4,
  hp: 5,
  linkCondition: "[Harry Ord]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Blocker> (Rest this Unit to change the attack target to it.)\n【Activate･Main】【Once per Turn】④：Set all your (Dianna Counter)/(Militia) Units with<Blocker> as active. They can't attack during this turn.",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:main"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
      },
      cost: {
        payResources: 4,
      },
      directives: [
        {
          action: {
            action: "setActive",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: "all",
              attributeFilters: [
                {
                  attribute: "or",
                  filters: [
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "dianna counter",
                    },
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "militia",
                    },
                  ],
                },
              ],
              hasKeyword: "Blocker",
            },
            cantAttackDuration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【Activate·Main】【Once per Turn】④：Set all your (Dianna Counter)/(Militia) Units with <Blocker> as active. They can't attack during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "legendRare",
};
