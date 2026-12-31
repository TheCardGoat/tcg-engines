import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/crushing-judgment.generated.ts";

export const CrushingJudgment = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  selfCostReduction: {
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
    pips: { white: 2 },
  },
  effects: [
    {
      type: "gainHealth",
      target: { type: "contender", controller: "any", chosen: true },
      controller: "any",
      amount: 8,
    },
    { type: "draw", controller: "friendly", amount: 2 },
  ],
});
