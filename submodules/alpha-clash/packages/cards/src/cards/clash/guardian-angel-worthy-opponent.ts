import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-worthy-opponent.generated.ts";

export const GuardianAngelWorthyOpponent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Gain Flight for the turn when you play a Clashground.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["clashground"] },
      effects: [
        { type: "gainKeyword", target: { type: "self" }, keyword: "flight", duration: "endOfTurn" },
      ],
    },
    {
      kind: "static",
      text: "Conquer grants Siege 1.",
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
      grantKeyword: { target: { type: "self" }, keyword: "siege", value: 1 },
    },
  ],
});
