import type { CardEffect, CommandCard } from "@tcg/gundam-types";

export const st14BattlefieldEmotions015: CommandCard = {
  cardNumber: "ST14-015",
  name: "Battlefield Emotions",
  type: "command",
  color: "green",
  traits: [],
  id: "ST14-015",
  canonicalId: "ST14-015",
  externalIds: { bandai: "gundam:st14-015" },
  slug: "battlefield-emotions-st14-015",
  displayName: "Battlefield Emotions",
  rulesText:
    "【Burst】Place 1 EX Resource.\n【Main】Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.",
  set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
  printNumber: "ST14-015",
  printings: [
    {
      id: "ST14-015",
      artId: "ST14-015",
      setCode: "ST14",
      collectorNumber: "ST14-015",
      cardNumber: "ST14-015",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "standard",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-015.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
    {
      id: "ST14-015-p1",
      artId: "ST14-015_p1",
      setCode: "ST14",
      collectorNumber: "ST14-015-p1",
      cardNumber: "ST14-015",
      set: { code: "ST14", name: "Heavy Dominion [ST14]", packageId: "616014" },
      rarity: "common",
      finish: "parallel",
      imageUrl: "",
      sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-015_p1.webp?261016",
      productName: "Heavy Dominion [ST14]",
    },
  ],
  selectedPrintingId: "ST14-015",
  imageUrl: "",
  sourceImageUrl: "https://www.gundam-gcg.com/en/images/cards/card/ST14-015.webp?261016",
  legality: "legal",
  sourceTitle: "Mobile Suit Gundam Unicorn",
  level: 4,
  cost: 4,
  effect:
    "【Burst】Place 1 EX Resource.\n【Main】Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.",
  effects: [
    {
      type: "triggered",
      activation: {
        timing: ["burst"],
      },
      directives: [
        {
          action: {
            action: "placeExResource",
            state: "active",
          },
        },
      ],
      sourceText: "【Burst】Place 1 EX Resource.",
    },
    {
      type: "command",
      activation: {
        timing: ["main"],
      },
      directives: [
        {
          action: {
            action: "resolveThenQueue",
            first: {
              action: "placeResource",
              state: "rested",
            },
            followUp: {
              type: "triggered",
              activation: {
                timing: [],
              },
              directives: [
                {
                  condition: {
                    type: "hasNotReadiedOwnResourceByEffectThisTurn",
                  },
                  thenDirectives: [
                    {
                      action: {
                        action: "setActive",
                        target: {
                          owner: "friendly",
                          cardType: "resource",
                          zone: "resourceArea",
                          count: 1,
                        },
                      },
                    },
                  ],
                },
              ],
              sourceText:
                "Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.",
            },
          },
        },
      ],
      sourceText:
        "【Main】Place 1 rested Resource. Then, if you have not set one of your Resources as active with an effect this turn, choose a number of your Resources equal to the number of enemy players. Set them as active.",
    },
  ] as CardEffect[],
  keywordEffects: [],
  rarity: "common",
};
