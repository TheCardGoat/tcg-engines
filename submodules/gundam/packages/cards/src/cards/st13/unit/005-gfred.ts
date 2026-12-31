import type { CardEffect, UnitCard } from "@tcg/gundam-types";

export const st13Gfred005: UnitCard = {
  cardNumber: "ST13-005",
  name: "GFreD",
  type: "unit",
  color: "green",
  traits: ["zeon"],
  id: "ST13-005",
  canonicalId: "ST13-005",
  externalIds: { bandai: "gundam:st13-005" },
  slug: "gfred-st13-005",
  displayName: "GFreD",
  rulesText:
    "【Deploy】If 4 or more enemy Units are in play, look at the top 5 cards of your deck. You may reveal 1 Pilot card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-005",
  printings: [
    {
      id: "ST13-005",
      artId: "ST13-005",
      setCode: "ST13",
      collectorNumber: "ST13-005",
      cardNumber: "ST13-005",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-005.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-005-p1",
      artId: "ST13-005_p1",
      setCode: "ST13",
      collectorNumber: "ST13-005-p1",
      cardNumber: "ST13-005",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-005_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-005",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-005.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam GQuuuuuuX",
  level: 3,
  cost: 2,
  ap: 3,
  hp: 2,
  battlefieldZones: ["space", "earth"],
  effect:
    "【Deploy】If 4 or more enemy Units are in play, look at the top 5 cards of your deck. You may reveal 1 Pilot card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          condition: { type: "unitCount", owner: "opponent", comparison: "gte", count: 4 },
          thenDirectives: [
            {
              action: {
                action: "lookAtTopDeck",
                count: 5,
                return: "chooseTop",
                randomizeRemainingToBottom: true,
                tutorFilter: { owner: "friendly", count: 1, cardType: "pilot" },
              },
            },
          ],
        },
      ],
      sourceText:
        "【Deploy】If 4 or more enemy Units are in play, look at the top 5 cards of your deck. You may reveal 1 Pilot card among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
