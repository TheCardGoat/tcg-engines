import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st11ATwinkleFromTheAbyss015: CommandCard = {
  cardNumber: "ST11-015",
  name: "A Twinkle from the Abyss",
  type: "command",
  color: "purple",
  traits: [],
  id: "ST11-015",
  canonicalId: "ST11-015",
  externalIds: { bandai: "gundam:st11-015" },
  slug: "a-twinkle-from-the-abyss-st11-015",
  displayName: "A Twinkle from the Abyss",
  rulesText:
    "【Main】Choose 1 (Marine) Unit card that is Lv.4 or lower from your trash. Deploy it rested.",
  set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
  printNumber: "ST11-015",
  printings: [
    {
      id: "ST11-015",
      artId: "ST11-015",
      setCode: "ST11",
      collectorNumber: "ST11-015",
      cardNumber: "ST11-015",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-015.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
    {
      id: "ST11-015-p1",
      artId: "ST11-015_p1",
      setCode: "ST11",
      collectorNumber: "ST11-015-p1",
      cardNumber: "ST11-015",
      set: { code: "ST11", name: "Aquatic Assault [ST11]", packageId: "616011" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-015_p1.webp?261016",
      productName: "Aquatic Assault [ST11]",
    },
  ],
  selectedPrintingId: "ST11-015",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST11-015.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 5,
  cost: 2,
  effect:
    "【Main】Choose 1 (Marine) Unit card that is Lv.4 or lower from your trash. Deploy it rested.",
  effects: [
    {
      type: "command",
      activation: { timing: ["main"] },
      directives: [
        {
          action: {
            action: "deploy",
            target: {
              owner: "friendly",
              cardType: "unit",
              count: 1,
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: 4 },
                { attribute: "trait", comparison: "includes", value: "marine" },
              ],
              zone: "trash",
            },
            deployState: "rested",
          },
        },
      ],
      sourceText:
        "【Main】Choose 1 (Marine) Unit card that is Lv.4 or lower from your trash. Deploy it rested.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
