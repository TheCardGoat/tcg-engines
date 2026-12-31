import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const gd06GundamGp02a049: UnitCard = {
  cardNumber: "GD06-049",
  name: "Gundam GP02A",
  type: "unit",
  color: "purple",
  traits: ["zeon", "delaz fleet"],
  id: "GD06-049",
  canonicalId: "GD06-049",
  externalIds: { bandai: "gundam:gd06-049" },
  slug: "gundam-gp02a-gd06-049",
  displayName: "Gundam GP02A",
  rulesText:
    "【When Paired】If there are 10 or more (Zeon) Unit cards in your trash, destroy every enemy player's Base.\n【Destroyed】Look at the top 3 cards of your deck. You may reveal 1 (Delaz Fleet) Unit card among them and add it to your hand. Place the remaining cards into your trash.",
  set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
  printNumber: "GD06-049",
  printings: [
    {
      id: "GD06-049",
      artId: "GD06-049",
      setCode: "GD06",
      collectorNumber: "GD06-049",
      cardNumber: "GD06-049",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-049.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
    {
      id: "GD06-049-p1",
      artId: "GD06-049_p1",
      setCode: "GD06",
      collectorNumber: "GD06-049-p1",
      cardNumber: "GD06-049",
      set: { code: "GD06", name: "Stardust Trails [GD06]", packageId: "616106" },
      rarity: "legendRare",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-049_p1.webp?261016",
      productName: "Stardust Trails [GD06]",
    },
  ],
  selectedPrintingId: "GD06-049",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/GD06-049.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam 0083",
  level: 5,
  cost: 4,
  ap: 4,
  hp: 3,
  linkCondition: "[Anavel Gato]",
  battlefieldZones: ["space", "earth"],
  effect:
    "【When Paired】If there are 10 or more (Zeon) Unit cards in your trash, destroy every enemy player's Base.\n【Destroyed】Look at the top 3 cards of your deck. You may reveal 1 (Delaz Fleet) Unit card among them and add it to your hand. Place the remaining cards into your trash.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["whenPaired"] },
      directives: [
        {
          condition: {
            type: "cardInZone",
            owner: "friendly",
            zone: "trash",
            cardType: "unit",
            comparison: "gte",
            count: 10,
            hasTrait: "zeon",
          },
          thenDirectives: [
            {
              action: {
                action: "destroy",
                target: { owner: "opponent", cardType: "base", zone: "baseSection", count: "all" },
              },
            },
          ],
        },
      ],
      sourceText:
        "【When Paired】If there are 10 or more (Zeon) Unit cards in your trash, destroy every enemy player's Base.",
    },
    {
      type: "triggered",
      activation: { timing: ["destroyed"] },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 3,
            return: "trash",
            tutorFilter: {
              owner: "friendly",
              count: 1,
              cardType: "unit",
              attributeFilters: [
                { attribute: "trait", comparison: "includes", value: "delaz fleet" },
              ],
            },
          },
        },
      ],
      sourceText:
        "【Destroyed】Look at the top 3 cards of your deck. You may reveal 1 (Delaz Fleet) Unit card among them and add it to your hand. Place the remaining cards into your trash.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "legendRare",
};
