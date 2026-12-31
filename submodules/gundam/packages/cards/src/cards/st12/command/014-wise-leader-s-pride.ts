import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st12WiseLeaderSPride014: CommandCard = {
  cardNumber: "ST12-014",
  name: "Wise Leader's Pride",
  type: "command",
  color: "purple",
  traits: ["zeon"],
  id: "ST12-014",
  canonicalId: "ST12-014",
  externalIds: { bandai: "gundam:st12-014" },
  slug: "wise-leader-s-pride-st12-014",
  displayName: "Wise Leader's Pride",
  rulesText:
    "【Action】Choose 1 friendly Unit. It gains the following effect during this battle：\n\n■When this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 2 or less AP. Destroy it.\n【Pilot】[M'Quve]",
  set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
  printNumber: "ST12-014",
  printings: [
    {
      id: "ST12-014",
      artId: "ST12-014",
      setCode: "ST12",
      collectorNumber: "ST12-014",
      cardNumber: "ST12-014",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-014.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
    {
      id: "ST12-014-p1",
      artId: "ST12-014_p1",
      setCode: "ST12",
      collectorNumber: "ST12-014-p1",
      cardNumber: "ST12-014",
      set: { code: "ST12", name: "Raging Onslaught [ST12]", packageId: "616012" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-014_p1.webp?261016",
      productName: "Raging Onslaught [ST12]",
    },
  ],
  selectedPrintingId: "ST12-014",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST12-014.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam",
  level: 3,
  cost: 1,
  pilotName: "M'Quve",
  apBonus: 1,
  hpBonus: 0,
  effect:
    "【Action】Choose 1 friendly Unit. It gains the following effect during this battle：\n\n■When this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 2 or less AP. Destroy it.\n【Pilot】[M'Quve]",
  effects: [
    {
      type: "command",
      activation: { timing: ["action"] },
      directives: [
        {
          action: {
            action: "createDelayedTrigger",
            duration: "thisBattle",
            eventType: "unitDestroyed",
            eventDamageType: "battle",
            eventSourceFilter: { owner: "friendly", cardType: "unit", count: 1 },
            eventCardFilter: { owner: "opponent", cardType: "unit" },
            effect: {
              type: "triggered",
              activation: { timing: [] },
              directives: [
                {
                  action: {
                    action: "destroy",
                    target: {
                      owner: "opponent",
                      cardType: "unit",
                      count: 1,
                      attributeFilters: [{ attribute: "ap", comparison: "lte", value: 2 }],
                    },
                  },
                },
              ],
              sourceText: "choose 1 enemy Unit with 2 or less AP. Destroy it.",
            },
          },
        },
      ],
      sourceText:
        "【Action】Choose 1 friendly Unit. It gains the following effect during this battle： ■When this Unit destroys an enemy Unit with battle damage, choose 1 enemy Unit with 2 or less AP. Destroy it.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
