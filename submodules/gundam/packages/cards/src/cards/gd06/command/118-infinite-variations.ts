import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const gd06InfiniteVariations118: CommandCard = {
  cardNumber: "GD06-118",
  name: "Infinite Variations",
  type: "command",
  color: "white",
  traits: [],
  id: "GD06-118",
  canonicalId: "GD06-118",
  externalIds: { bandai: "gundam:gd06-118" },
  slug: "infinite-variations-gd06-118",
  displayName: "Infinite Variations",
  rulesText:
    "【Main】/【Action】Choose a number of enemy Units up to the number of white Units with<Blocker> you have in play. They get AP-2 during this turn.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-118",
  printings: [
    {
      id: "GD06-118",
      artId: "GD06-118",
      setCode: "GD06",
      collectorNumber: "GD06-118",
      cardNumber: "GD06-118",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-118.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-118-p1",
      artId: "GD06-118_p1",
      setCode: "GD06",
      collectorNumber: "GD06-118-p1",
      cardNumber: "GD06-118",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "rare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-118_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-118",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-118.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 5,
  cost: 2,
  effect:
    "【Main】/【Action】Choose a number of enemy Units up to the number of white Units with<Blocker> you have in play. They get AP-2 during this turn.",
  effects: [
    {
      type: "command",
      activation: {
        timing: ["main", "action"],
      },
      directives: [
        {
          action: {
            action: "statModifier",
            stat: "ap",
            amount: -2,
            duration: "thisTurn",
            target: {
              owner: "opponent",
              cardType: "unit",
              count: {
                min: 1,
                maxMatching: {
                  owner: "friendly",
                  cardType: "unit",
                  hasKeyword: "Blocker",
                  attributeFilters: [
                    {
                      attribute: "color",
                      comparison: "eq",
                      value: "white",
                    },
                  ],
                },
              },
            },
          },
        },
      ],
      sourceText:
        "【Main】/【Action】Choose a number of enemy Units up to the number of white Units with <Blocker> you have in play. They get AP-2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "rare",
};
