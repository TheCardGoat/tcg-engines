import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streaking.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  controller: "friendly",
  attackingOrDefending: true,
  chosen: true,
} as const;
export const Streaking = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is blue.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["blue"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    { type: "addCounters", target, counter: "streak", amount: 1 },
    { type: "modifyStats", target, attack: 1, defense: 0, duration: "endOfTurn" },
  ],
});
