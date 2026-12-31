import type { CardEffect, PilotCard } from "@tcg/gundam-types";

export const st13HamanKarn011: PilotCard = {
  cardNumber: "ST13-011",
  name: "Haman Karn",
  type: "pilot",
  color: "green",
  traits: ["neo zeon", "newtype"],
  id: "ST13-011",
  canonicalId: "ST13-011",
  externalIds: { bandai: "gundam:st13-011" },
  slug: "haman-karn-st13-011",
  displayName: "Haman Karn",
  rulesText:
    "【Burst】Add this card to your hand.\n【When Paired】Look at the top 5 cards of your deck. You may reveal 1 Pilot card whose Lv. is equal to or lower than this Unit among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-011",
  printings: [
    {
      id: "ST13-011",
      artId: "ST13-011",
      setCode: "ST13",
      collectorNumber: "ST13-011",
      cardNumber: "ST13-011",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-011.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-011-p1",
      artId: "ST13-011_p1",
      setCode: "ST13",
      collectorNumber: "ST13-011-p1",
      cardNumber: "ST13-011",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-011_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-011",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-011.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Z Gundam",
  level: 6,
  cost: 1,
  apBonus: 2,
  hpBonus: 2,
  effect:
    "【Burst】Add this card to your hand.\n【When Paired】Look at the top 5 cards of your deck. You may reveal 1 Pilot card whose Lv. is equal to or lower than this Unit among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "addSelfToHand" } }],
      sourceText: "【Burst】Add this card to your hand.",
    },
    {
      type: "triggered",
      activation: { timing: ["whenPaired"] },
      directives: [
        {
          action: {
            action: "lookAtTopDeck",
            count: 5,
            return: "chooseTop",
            randomizeRemainingToBottom: true,
            tutorFilter: {
              owner: "friendly",
              count: 1,
              cardType: "pilot",
              attributeFilters: [
                { attribute: "level", comparison: "lte", value: { ref: "source", stat: "level" } },
              ],
            },
          },
        },
      ],
      sourceText:
        "【When Paired】Look at the top 5 cards of your deck. You may reveal 1 Pilot card whose Lv. is equal to or lower than this Unit among them and add it to your hand. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
