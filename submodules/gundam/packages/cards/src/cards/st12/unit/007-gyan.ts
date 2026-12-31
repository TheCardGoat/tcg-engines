import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st12Gyan007: UnitCard = {
  cardNumber: "ST12-007",
  name: "Gyan",
  type: "unit",
  color: "purple",
  traits: ["zeon"],
  id: "ST12-007",
  canonicalId: "ST12-007",
  externalIds: { bandai: "gundam:st12-007" },
  slug: "gyan-st12-007",
  displayName: "Gyan",
  rulesText:
    "【When Linked】This Unit gains <First Strike> during this turn.\n\n(While this Unit is attacking, it deals damage before the enemy Unit.)",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-007",
  printings: [
    {
      id: "ST12-007",
      artId: "ST12-007",
      setCode: "ST12",
      collectorNumber: "ST12-007",
      cardNumber: "ST12-007",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-007.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-007-p1",
      artId: "ST12-007_p1",
      setCode: "ST12",
      collectorNumber: "ST12-007-p1",
      cardNumber: "ST12-007",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-007_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-007",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-007.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 2,
  cost: 2,
  ap: 3,
  hp: 1,
  linkCondition: "[M'Quve]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【When Linked】This Unit gains <First Strike> during this turn.\n\n(While this Unit is attacking, it deals damage before the enemy Unit.)",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["whenLinked"],
      },
      directives: [
        {
          action: {
            action: "grantKeyword",
            keyword: "FirstStrike",
            duration: "thisTurn",
            target: {
              owner: "self",
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【When Linked】This Unit gains <First Strike> during this turn. (While this Unit is attacking, it deals damage before the enemy Unit.)",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
