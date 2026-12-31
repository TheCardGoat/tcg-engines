import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st13FinalDuty014: CommandCard = {
  cardNumber: "ST13-014",
  name: "Final Duty",
  type: "command",
  color: "red",
  traits: [],
  id: "ST13-014",
  canonicalId: "ST13-014",
  externalIds: { bandai: "gundam:st13-014" },
  slug: "final-duty-st13-014",
  displayName: "Final Duty",
  rulesText:
    "【Main】Choose 1 of your Units. Destroy it. If you do, look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
  set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
  printNumber: "ST13-014",
  printings: [
    {
      id: "ST13-014",
      artId: "ST13-014",
      setCode: "ST13",
      collectorNumber: "ST13-014",
      cardNumber: "ST13-014",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-014.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
    {
      id: "ST13-014-p1",
      artId: "ST13-014_p1",
      setCode: "ST13",
      collectorNumber: "ST13-014-p1",
      cardNumber: "ST13-014",
      set: { code: "ST13", name: "Silent Barrage [ST13]", packageId: "616013" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-014_p1.webp?261016",
      productName: "Silent Barrage [ST13]",
    },
  ],
  selectedPrintingId: "ST13-014",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST13-014.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam the Witch from Mercury",
  level: 6,
  cost: 2,
  effect:
    "【Main】Choose 1 of your Units. Destroy it. If you do, look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
  effects: [
    {
      type: "command",
      activation: { timing: ["main"] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "destroy", target: { owner: "friendly", cardType: "unit", count: 1 } },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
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
                      cardType: "unit",
                      attributeFilters: [{ attribute: "level", comparison: "lte", value: 4 }],
                    },
                    tutorDestination: "battleArea",
                  },
                },
              ],
              sourceText:
                "look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
            },
          },
        },
      ],
      sourceText:
        "【Main】Choose 1 of your Units. Destroy it. If you do, look at the top 4 cards of your deck. You may deploy 1 Unit card that is Lv.4 or lower among them. Return the remaining cards randomly to the bottom of your deck.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
