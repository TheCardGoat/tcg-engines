import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06Bellona032: UnitCard = {
  cardNumber: "GD06-032",
  name: "Bellona",
  type: "unit",
  color: "green",
  traits: ["ghingnham fleet"],
  id: "GD06-032",
  canonicalId: "GD06-032",
  externalIds: { bandai: "gundam:gd06-032" },
  slug: "bellona-gd06-032",
  displayName: "Bellona",
  rulesText:
    "【Destroyed】Look at the top 2 cards of your deck. You may reveal 1 (Ghingnham Fleet)/(Dianna Counter) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-032",
  printings: [
    {
      id: "GD06-032",
      artId: "GD06-032",
      setCode: "GD06",
      collectorNumber: "GD06-032",
      cardNumber: "GD06-032",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-032.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-032",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-032.webp?261016",
  legality: "legal",
  sourceTitle: "∀ Gundam",
  level: 1,
  cost: 1,
  ap: 0,
  hp: 1,
  battlefieldZones: ["space"],
  effect:
    "【Destroyed】Look at the top 2 cards of your deck. You may reveal 1 (Ghingnham Fleet)/(Dianna Counter) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["destroyed"],
      },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 2,
            return: "chooseTop",
            randomizeRemainingToBottom: true,
            tutorFilter: {
              owner: "friendly",
              count: 1,
              attributeFilters: [
                {
                  attribute: "or",
                  filters: [
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "ghingnham fleet",
                    },
                    {
                      attribute: "trait",
                      comparison: "includes",
                      value: "dianna counter",
                    },
                  ],
                },
              ],
              cardType: "unit",
            },
          },
        },
      ],
      sourceText:
        "【Destroyed】Look at the top 2 cards of your deck. You may reveal 1 (Ghingnham Fleet)/(Dianna Counter) Unit card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
