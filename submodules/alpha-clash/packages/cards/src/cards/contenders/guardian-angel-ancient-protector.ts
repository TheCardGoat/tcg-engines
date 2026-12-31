import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/guardian-angel-ancient-protector.generated.ts";

export const GuardianAngelAncientProtector = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      healthThreshold: 25,
      condition: {
        type: "allOf",
        conditions: [
          { type: "isAttacker" },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      text: "Attack with Conquer: gain +1/+0 and Flight this clash.",
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 1,
          defense: 0,
          duration: "endOfClash",
        },
        {
          type: "gainKeyword",
          target: { type: "self" },
          keyword: "flight",
          duration: "endOfClash",
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      healthThreshold: 25,
      text: "Challenge: Friendly Clash cards with Siege get +1/+1 until end of turn.",
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            keywords: ["siege"],
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "diminished", firstCategoryThisTurn: "clash" },
      healthThreshold: 15,
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      text: "With Conquer, draw on the first opposing diminished Clash card each turn.",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
