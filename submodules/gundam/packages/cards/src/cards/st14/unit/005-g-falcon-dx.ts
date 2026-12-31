import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st14GFalconDx005: UnitCard = {
  cardNumber: "ST14-005",
  name: "G-Falcon DX",
  type: "unit",
  color: "white",
  traits: ["vulture"],
  id: "ST14-005",
  canonicalId: "ST14-005",
  externalIds: { bandai: "gundam:st14-005" },
  slug: "g-falcon-dx-st14-005",
  displayName: "G-Falcon DX",
  rulesText:
    "【Deploy】Choose 1 enemy Unit that is Lv.6 or lower. Rest it. Then, if there are 7 or more cards in your trash, it gets AP-2 during this turn.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-005",
  printings: [
    {
      id: "ST14-005",
      artId: "ST14-005",
      setCode: "ST14",
      collectorNumber: "ST14-005",
      cardNumber: "ST14-005",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-005.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-005-p1",
      artId: "ST14-005_p1",
      setCode: "ST14",
      collectorNumber: "ST14-005-p1",
      cardNumber: "ST14-005",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-005_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-005",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-005.webp?261016",
  legality: "legal",
  sourceTitle: "After War Gundam X",
  level: 7,
  cost: 6,
  ap: 5,
  hp: 5,
  linkCondition: "(Vulture) Trait / (Newtype) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 enemy Unit that is Lv.6 or lower. Rest it. Then, if there are 7 or more cards in your trash, it gets AP-2 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "rest",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 6 }],
            },
          },
        },
        {
          condition: {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            comparison: "gte",
            count: 7,
          },
          thenDirectives: [
            {
              action: {
                action: "statModifier",
                stat: "ap",
                amount: -2,
                duration: "thisTurn",
                target: { owner: "opponent", cardType: "unit" },
                usePreviousTargets: true,
              },
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】Choose 1 enemy Unit that is Lv.6 or lower. Rest it. Then, if there are 7 or more cards in your trash, it gets AP-2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
