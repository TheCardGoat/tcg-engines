import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06ElpeoPleSQubeleyMk018: UnitCard = {
  cardNumber: "GD06-018",
  name: "Elpeo Ple's Qubeley Mk-Ⅱ",
  type: "unit",
  color: "green",
  traits: ["neo zeon"],
  id: "GD06-018",
  canonicalId: "GD06-018",
  externalIds: { bandai: "gundam:gd06-018" },
  slug: "elpeo-ple-s-qubeley-mk-ii-gd06-018",
  displayName: "Elpeo Ple's Qubeley Mk-Ⅱ",
  rulesText:
    "<Breach 1> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)\n【During Pair】【Activate･Action】【Once per Turn】Choose 1 of your (Neo Zeon)/(Long-Range Weapon) Units or 1 of your (Neo Zeon) Bases. During this battle, battle damage this Unit would receive is dealt to that Unit/Base instead.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-018",
  printings: [
    {
      id: "GD06-018",
      artId: "GD06-018",
      setCode: "GD06",
      collectorNumber: "GD06-018",
      cardNumber: "GD06-018",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-018.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-018-p1",
      artId: "GD06-018_p1",
      setCode: "GD06",
      collectorNumber: "GD06-018-p1",
      cardNumber: "GD06-018",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-018_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-018",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-018.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam ZZ",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 2,
  linkCondition: "[Elpeo Ple]",
  battlefieldZones: ["space", "earth"],
  effect:
    "<Breach 1> (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)\n【During Pair】【Activate･Action】【Once per Turn】Choose 1 of your (Neo Zeon)/(Long-Range Weapon) Units or 1 of your (Neo Zeon) Bases. During this battle, battle damage this Unit would receive is dealt to that Unit/Base instead.",
  effects: [
    {
      type: "activated",
      activation: {
        timing: ["activate:action"],
        conditions: [{ type: "duringPair" }],
        restrictions: [{ type: "oncePerTurn" }],
      },
      directives: [
        {
          action: {
            action: "redirectBattleDamage",
            target: { owner: "self", cardType: "unit" },
            duration: "thisBattle",
            redirectTo: {
              owner: "friendly",
              cardType: ["unit", "base"],
              count: 1,
              attributeFilters: [
                {
                  attribute: "or",
                  filters: [
                    {
                      attribute: "and",
                      filters: [
                        { attribute: "zone", comparison: "eq", value: "battleArea" },
                        {
                          attribute: "or",
                          filters: [
                            { attribute: "trait", comparison: "includes", value: "neo zeon" },
                            {
                              attribute: "trait",
                              comparison: "includes",
                              value: "long-range weapon",
                            },
                          ],
                        },
                      ],
                    },
                    {
                      attribute: "and",
                      filters: [
                        { attribute: "zone", comparison: "eq", value: "baseSection" },
                        { attribute: "trait", comparison: "includes", value: "neo zeon" },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【During Pair】【Activate·Action】【Once per Turn】Choose 1 of your (Neo Zeon)/(Long-Range Weapon) Units or 1 of your (Neo Zeon) Bases. During this battle, battle damage this Unit would receive is dealt to that Unit/Base instead.",
    },
  ] as CardEffect[],
  keywordEffects: [{ keyword: "Breach", value: 1 }],
  rarity: "legendRare",
};
