import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12GundamEpyon001: UnitCard = {
  cardNumber: "ST12-001",
  name: "Gundam Epyon",
  type: "unit",
  color: "red",
  traits: ["white fang"],
  id: "ST12-001",
  canonicalId: "ST12-001",
  externalIds: { bandai: "gundam:st12-001" },
  slug: "gundam-epyon-st12-001",
  displayName: "Gundam Epyon",
  rulesText:
    "【During Pair･Lv.5 or Higher Pilot】【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.\n【Deploy】Choose 1 enemy Base. Deal 5 damage to it.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-001",
  printings: [
    {
      id: "ST12-001",
      artId: "ST12-001",
      setCode: "ST12",
      collectorNumber: "ST12-001",
      cardNumber: "ST12-001",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-001.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-001-p1",
      artId: "ST12-001_p1",
      setCode: "ST12",
      collectorNumber: "ST12-001-p1",
      cardNumber: "ST12-001",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-001_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-001",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-001.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Wing",
  level: 7,
  cost: 6,
  ap: 5,
  hp: 5,
  linkCondition: "[Zechs Merquise]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【During Pair･Lv.5 or Higher Pilot】【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.\n【Deploy】Choose 1 enemy Base. Deal 5 damage to it.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["onDestroyByBattle", "onUnitDestroyedByEffectDamage"],
        qualification: { attribute: "level", comparison: "gte", value: 5 },
        // Bandai erratum for both printings. https://www.gundam-gcg.com/en/news/02_193.html
        restrictions: [{ type: "oncePerTurn" }],
        conditions: [
          { type: "duringPair" },
          { type: "isTurn", whose: "friendly" },
          { type: "eventSourceIsSelf" },
          { type: "eventDefeatedCardMatches", target: { owner: "opponent", cardType: "unit" } },
        ],
      },
      directives: [
        {
          action: {
            action: "dealDamageAll",
            amount: 2,
            target: {
              owner: "opponent",
              cardType: "unit",
              attributeFilters: [{ attribute: "ap", comparison: "lte", value: 5 }],
              count: "all",
            },
          },
        },
      ],
      sourceText:
        "【During Pair·Lv.5 or Higher Pilot】【Once per Turn】During your turn, when this Unit destroys an enemy Unit with damage, deal 2 damage to all enemy Units with 5 or less AP.",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "dealDamage",
            amount: 5,
            target: { owner: "opponent", cardType: "base", count: 1 },
          },
        },
      ],
      sourceText: "【Deploy】Choose 1 enemy Base. Deal 5 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
