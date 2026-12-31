import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const st08Valiant014: BaseCard = {
  cardNumber: "ST08-014",
  name: "Valiant",
  type: "base",
  color: "red",
  traits: ["mafty", "warship"],
  id: "ST08-014",
  canonicalId: "ST08-014",
  externalIds: { bandai: "gundam:st08-014" },
  slug: "valiant/st08-014",
  displayName: "Valiant",
  set: { code: "ST08", name: "Flash of Radiance [ST08]", packageId: "616008" },
  printNumber: "ST08-014",
  printings: [
    {
      id: "ST08-014",
      artId: "ST08-014",
      setCode: "ST08",
      collectorNumber: "ST08-014",
      cardNumber: "ST08-014",
      set: {
        code: "ST08",
        name: "Flash of Radiance [ST08]",
        packageId: "616008",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st08/ST08-014.webp",
      productName: "Flash of Radiance [ST08]",
    },
    {
      id: "ST08-014_p1",
      artId: "ST08-014_p1",
      setCode: "ST08",
      collectorNumber: "ST08-014_p1",
      cardNumber: "ST08-014",
      set: {
        code: "ST08",
        name: "Flash of Radiance [ST08] Bonus Pack",
        packageId: "616008",
      },
      rarity: "common",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st08/ST08-014_p1.webp",
      productName: "Flash of Radiance [ST08] Bonus Pack",
    },
  ],
  reprints: ["ST08-014", "ST08-014_p1"],
  selectedPrintingId: "ST08-014",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/st08/ST08-014.webp",
  legality: "legal",
  level: 2,
  cost: 1,
  hp: 5,
  effect:
    "【Burst】Deploy this card.\n【Deploy】Add 1 of your Shields to your hand. Then, choose 1 of your Units. It gets AP+2 during this turn.",
  effects: [
    {
      type: "triggered",
      activation: { timing: ["burst"] },
      directives: [{ action: { action: "deploySelf" } }],
      sourceText: "【Burst】Deploy this card.",
    },
    {
      type: "triggered",
      activation: { timing: ["deploy"] },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: { action: "addShieldToHand", count: 1 },
            followUp: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "statModifier",
                    stat: "ap",
                    amount: 2,
                    duration: "thisTurn",
                    target: { owner: "friendly", cardType: "unit", count: 1 },
                  },
                },
              ],
              sourceText: "choose 1 of your Units. It gets AP+2 during this turn.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 of your Units. It gets AP+2 during this turn.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
