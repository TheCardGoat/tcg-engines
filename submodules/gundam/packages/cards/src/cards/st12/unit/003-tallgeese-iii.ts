import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12Tallgeese003: UnitCard = {
  cardNumber: "ST12-003",
  name: "Tallgeese Ⅲ",
  type: "unit",
  color: "red",
  traits: ["preventer"],
  id: "ST12-003",
  canonicalId: "ST12-003",
  externalIds: { bandai: "gundam:st12-003" },
  slug: "tallgeese-iii-st12-003",
  displayName: "Tallgeese Ⅲ",
  rulesText:
    "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 1 damage to all enemy Units with 3 or less AP.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-003",
  printings: [
    {
      id: "ST12-003",
      artId: "ST12-003",
      setCode: "ST12",
      collectorNumber: "ST12-003",
      cardNumber: "ST12-003",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-003.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-003-p1",
      artId: "ST12-003_p1",
      setCode: "ST12",
      collectorNumber: "ST12-003-p1",
      cardNumber: "ST12-003",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-003_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-003",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-003.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing: Endless Waltz",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 4,
  linkCondition: "[Zechs Merquise]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 1 damage to all enemy Units with 3 or less AP.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onDestroyByBattle", "onUnitDestroyedByEffectDamage"],
        restrictions: [
          {
            type: "oncePerTurn",
          },
        ],
        conditions: [
          {
            type: "isTurn",
            whose: "friendly",
          },
          {
            type: "eventSourceIsSelf",
          },
          {
            type: "eventDefeatedCardMatches",
            target: {
              owner: "opponent",
              cardType: "unit",
            },
          },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamageAll",
            amount: 1,
            target: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [
                {
                  attribute: "ap",
                  comparison: "lte",
                  value: 3,
                },
              ],
              count: "all",
            },
          },
        },
      ],
      sourceText:
        "【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 1 damage to all enemy Units with 3 or less AP.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
