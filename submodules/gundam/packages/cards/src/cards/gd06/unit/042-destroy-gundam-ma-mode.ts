import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06DestroyGundamMaMode042: UnitCard = {
  cardNumber: "GD06-042",
  name: "Destroy Gundam (MA Mode)",
  type: "unit",
  color: "red",
  traits: ["earth alliance", "phantom pain"],
  id: "GD06-042",
  canonicalId: "GD06-042",
  externalIds: { bandai: "gundam:gd06-042" },
  slug: "destroy-gundam-ma-mode-gd06-042",
  displayName: "Destroy Gundam (MA Mode)",
  rulesText:
    "【Deploy】Look at the top 4 cards of your deck. You may pair 1 (Biological CPU) Pilot card among them with this Unit. Return the remaining cards randomly to the bottom of your deck.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-042",
  printings: [
    {
      id: "GD06-042",
      artId: "GD06-042",
      setCode: "GD06",
      collectorNumber: "GD06-042",
      cardNumber: "GD06-042",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "uncommon",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-042.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-042",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-042.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam SEED Destiny",
  level: 6,
  cost: 6,
  ap: 4,
  hp: 6,
  linkCondition: "(Biological CPU) Trait",
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】Look at the top 4 cards of your deck. You may pair 1 (Biological CPU) Pilot card among them with this Unit. Return the remaining cards randomly to the bottom of your deck.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 4,
            return: "chooseTop",
            randomizeRemainingToBottom: true,
            tutorFilter: {
              owner: "friendly",
              count: 1,
              cardType: "pilot",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "biological cpu" },
              ],
            },
            tutorDestination: "pair",
          },
        },
      ],
      sourceText:
        "【Deploy】Look at the top 4 cards of your deck. You may pair 1 (Biological CPU) Pilot card among them with this Unit. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "uncommon",
};
