import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st12PleTwelve012: PilotCard = {
  cardNumber: "ST12-012",
  name: "Ple-Twelve",
  type: "pilot",
  color: "purple",
  traits: ["earth federation", "cyber-newtype"],
  id: "ST12-012",
  canonicalId: "ST12-012",
  externalIds: { bandai: "gundam:st12-012" },
  slug: "ple-twelve-st12-012",
  displayName: "Ple-Twelve",
  alternateNames: ["Marida Cruz"],
  rulesText:
    "This card's name is also treated as [Marida Cruz].\n\n【Burst】Add this card to your hand.\n【When Linked】Look at the top 2 cards of your deck and return 1 to the top. Place the remaining card into your trash. If there is a player with 3 or less Shields, add the card to your hand instead of returning it to your deck.",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-012",
  printings: [
    {
      id: "ST12-012",
      artId: "ST12-012",
      setCode: "ST12",
      collectorNumber: "ST12-012",
      cardNumber: "ST12-012",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-012.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-012-p1",
      artId: "ST12-012_p1",
      setCode: "ST12",
      collectorNumber: "ST12-012-p1",
      cardNumber: "ST12-012",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-012_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-012-p2",
      artId: "ST12-012_p2",
      setCode: "ST12",
      collectorNumber: "ST12-012-p2",
      cardNumber: "ST12-012",
      set: { code: "ST12", name: "Promotion card", packageId: "616901" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-012_p2.webp?261016",
      productName: "Events",
    },
  ],
  selectedPrintingId: "ST12-012",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-012.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 4,
  cost: 1,
  apBonus: 1,
  hpBonus: 2,
  effect:
    "This card's name is also treated as [Marida Cruz].\n\n【Burst】Add this card to your hand.\n【When Linked】Look at the top 2 cards of your deck and return 1 to the top. Place the remaining card into your trash. If there is a player with 3 or less Shields, add the card to your hand instead of returning it to your deck.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["whenLinked"] },
      directives: [
        {
          condition: {
            type: "or",
            conditions: [
              { type: "shieldCount", owner: "friendly", comparison: "lte", count: 3 },
              { type: "shieldCount", owner: "opponent", comparison: "lte", count: 3 },
            ],
          },
          thenDirectives: [
            {
              action: {
                action: "lookAtTopDeck",
                count: 2,
                return: "trash",
                tutorFilter: { owner: "friendly", count: 1 },
                tutorRequired: true,
                revealTutor: false,
              },
            },
          ],
          elseDirectives: [
            {
              action: {
                action: "lookAtTopDeck",
                count: 2,
                return: "chooseTop",
                remainingDestination: "trash",
              },
            },
          ],
        },
      ],
      sourceText:
        "【When Linked】Look at the top 2 cards of your deck and return 1 to the top. Place the remaining card into your trash. If there is a player with 3 or less Shields, add the card to your hand instead of returning it to your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
