import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06TeachingNewTechniques115: CommandCard = {
  cardNumber: "GD06-115",
  name: "Teaching New Techniques",
  type: "command",
  color: "purple",
  traits: [],
  id: "GD06-115",
  canonicalId: "GD06-115",
  externalIds: { bandai: "gundam:gd06-115" },
  slug: "teaching-new-techniques-gd06-115",
  displayName: "Teaching New Techniques",
  rulesText:
    "【Main】Choose 1 enemy Unit that is Lv.4 or lower. Destroy it. Then, deploy 1 [Sazabi]((Neo Zeon)･AP4･HP4) Unit token. The destroyed Unit's owner deploys 1 [Nu Gundam]((Londo Bell)･AP3･HP3･<First Strike>) Unit token.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-115",
  printings: [
    {
      id: "GD06-115",
      artId: "GD06-115",
      setCode: "GD06",
      collectorNumber: "GD06-115",
      cardNumber: "GD06-115",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-115.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-115",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-115.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam: Char's Counterattack",
  level: 4,
  cost: 3,
  effect:
    "【Main】Choose 1 enemy Unit that is Lv.4 or lower. Destroy it. Then, deploy 1 [Sazabi]((Neo Zeon)･AP4･HP4) Unit token. The destroyed Unit's owner deploys 1 [Nu Gundam]((Londo Bell)･AP3･HP3･<First Strike>) Unit token.",
  effects: [
    {
      type: "command",
      activation: { timing: ["main"] },
      directives: [
        {
          action: {
            action: "destroy",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: 1,
              attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
            },
          },
        },
        {
          action: {
            action: "deployToken",
            token: { name: "Sazabi", traits: ["neo zeon"], ap: 4, hp: 4, deployState: "active" },
          },
        },
        {
          action: {
            action: "deployToken",
            token: {
              name: "Nu Gundam",
              traits: ["londo bell"],
              ap: 3,
              hp: 3,
              keywordEffects: [{ keyword: "FirstStrike" }],
              deployState: "active",
            },
            recipient: "destroyedUnitOwner",
          },
        },
      ],
      sourceText:
        "【Main】Choose 1 enemy Unit that is Lv.4 or lower. Destroy it. Then, deploy 1 [Sazabi]((Neo Zeon)·AP4·HP4) Unit token. The destroyed Unit's owner deploys 1 [Nu Gundam]((Londo Bell)·AP3·HP3·<First Strike>) Unit token.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
