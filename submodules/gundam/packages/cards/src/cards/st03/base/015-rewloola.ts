import type { CardEffect, BaseCard } from "@tcg/gundam-types";

export const st03Rewloola015: BaseCard = {
  cardNumber: "ST03-015",
  name: "Rewloola",
  type: "base",
  color: "red",
  traits: ["neo zeon", "warship"],
  id: "ST03-015",
  canonicalId: "ST03-015",
  externalIds: { bandai: "gundam:st03-015" },
  slug: "rewloola-st03-015",
  displayName: "Rewloola",
  set: { code: "ST03", name: "Zeon's Rush [ST03]", packageId: "616003" },
  printNumber: "ST03-015",
  printings: [
    {
      id: "ST03-015",
      artId: "ST03-015",
      setCode: "ST03",
      collectorNumber: "ST03-015",
      cardNumber: "ST03-015",
      set: {
        code: "ST03",
        name: "Zeon's Rush [ST03]",
        packageId: "616003",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st03/ST03-015.webp",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST03-015.webp?260715",
      productName: "Zeon's Rush [ST03]",
    },
    {
      id: "ST03-015_p1",
      artId: "ST03-015_p1",
      setCode: "ST03",
      collectorNumber: "ST03-015_p1",
      cardNumber: "ST03-015",
      set: {
        code: "ST03",
        name: "Zeon's Rush [ST03] Bonus Pack",
        packageId: "616003",
      },
      rarity: "common",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st03/ST03-015_p1.webp",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST03-015_p1.webp?260715",
      productName: "Zeon's Rush [ST03] Bonus Pack",
    },
    {
      id: "ST03-015_p2",
      artId: "ST03-015_p2",
      setCode: "SC01",
      collectorNumber: "ST03-015_p2",
      cardNumber: "ST03-015",
      set: {
        code: "SC01",
        name: "Deck Build Box Freedom Ascension [SC01]",
        packageId: "616301",
      },
      rarity: "common",
      finish: "parallel",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/st03/ST03-015_p2.webp",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST03-015_p2.webp?260715",
      productName: "Deck Build Box Freedom Ascension [SC01]",
    },
  ],
  reprints: ["ST03-015", "ST03-015_p1", "ST03-015_p2"],
  selectedPrintingId: "ST03-015",
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/st03/ST03-015.webp",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST03-015.webp?260715",
  legality: "legal",
  level: 3,
  cost: 2,
  hp: 5,
  effect:
    "【Burst】Deploy this card.<br>【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.<br>",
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
                    action: "dealDamage",
                    amount: 1,
                    target: {
                      owner: "opponent",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [{ attribute: "ap", comparison: "lte", value: 5 }],
                    },
                  },
                },
              ],
              sourceText: "choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
            },
          },
        },
      ],
      sourceText:
        "【Deploy】Add 1 of your Shields to your hand. Then, choose 1 enemy Unit with 5 or less AP. Deal 1 damage to it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
