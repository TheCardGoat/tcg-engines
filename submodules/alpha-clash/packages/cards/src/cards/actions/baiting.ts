import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/baiting.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  controller: "friendly",
  defending: false,
  chosen: true,
} as const;
export const Baiting = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is green.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["green"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "modifyStats", target, attack: 0, defense: 2, duration: "endOfClash" },
        { type: "replaceDefenders", target },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
