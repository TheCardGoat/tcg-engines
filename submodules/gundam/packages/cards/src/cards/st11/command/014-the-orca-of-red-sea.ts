import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st11TheOrcaOfRedSea014: CommandCard = {
  cardNumber: "ST11-014",
  name: "The Orca of Red Sea",
  type: "command",
  color: "blue",
  traits: ["zaft", "coordinator"],
  id: "ST11-014",
  canonicalId: "ST11-014",
  externalIds: { bandai: "gundam:st11-014" },
  slug: "the-orca-of-red-sea-st11-014",
  displayName: "The Orca of Red Sea",
  rulesText:
    "【Action】Choose 1 friendly (Marine) Unit. Enemy Units can't choose it as their attack target this turn.\n【Pilot】[Marco Morassim]",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-014",
  printings: [
    {
      id: "ST11-014",
      artId: "ST11-014",
      setCode: "ST11",
      collectorNumber: "ST11-014",
      cardNumber: "ST11-014",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-014.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-014-p1",
      artId: "ST11-014_p1",
      setCode: "ST11",
      collectorNumber: "ST11-014-p1",
      cardNumber: "ST11-014",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-014_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-014",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-014.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED",
  level: 3,
  cost: 1,
  pilotName: "Marco Morassim",
  apBonus: 1,
  hpBonus: 1,
  effect:
    "【Action】Choose 1 friendly (Marine) Unit. Enemy Units can't choose it as their attack target this turn.\n【Pilot】[Marco Morassim]",
  effects: [
    {
      type: "command",
      activation: { timing: ["action"] },
      directives: [
        {
          action: {
            action: "restrictUnit",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "trait", comparison: "includes", value: "marine" }],
            },
            restrictions: ["cannotBeAttacked"],
            duration: "thisTurn",
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 friendly (Marine) Unit. Enemy Units can't choose it as their attack target this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
