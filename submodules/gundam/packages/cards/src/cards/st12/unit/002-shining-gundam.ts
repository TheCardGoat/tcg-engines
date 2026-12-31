import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12ShiningGundam002: UnitCard = {
  cardNumber: "ST12-002",
  name: "Shining Gundam",
  type: "unit",
  color: "red",
  traits: ["mf", "shuffle alliance"],
  id: "ST12-002",
  canonicalId: "ST12-002",
  externalIds: { bandai: "gundam:st12-002" },
  slug: "shining-gundam-st12-002",
  displayName: "Shining Gundam",
  rulesText:
    "【Deploy】Choose 1 friendly Unit with 5 or more AP. It gains <Breach 3> during this turn.\n\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-002",
  printings: [
    {
      id: "ST12-002",
      artId: "ST12-002",
      setCode: "ST12",
      collectorNumber: "ST12-002",
      cardNumber: "ST12-002",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-002.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-002-p1",
      artId: "ST12-002_p1",
      setCode: "ST12",
      collectorNumber: "ST12-002-p1",
      cardNumber: "ST12-002",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-002_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-002",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-002.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Fighter G Gundam",
  level: 5,
  cost: 4,
  ap: 5,
  hp: 4,
  linkCondition: "[Domon Kasshu]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Choose 1 friendly Unit with 5 or more AP. It gains <Breach 3> during this turn.\n\n(During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["deploy"],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "Breach",
            keywordValue: 3,
            duration: "thisTurn",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "gte",
                  value: 5,
                },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Choose 1 friendly Unit with 5 or more AP. It gains <Breach 3> during this turn. (During your turn, when this Unit destroys an enemy Unit with battle damage, deal the specified amount of damage to the first card in that opponent's shield area.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
