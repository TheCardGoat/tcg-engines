import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/lefty-on-the-way.generated.ts";

export const LeftyOnTheWay = defineCard(acPrintedCard, {
  effects: [
    {
      type: "addCounters",
      counter: "streak",
      amount: 1,
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
  ],
});
