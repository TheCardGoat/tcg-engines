import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/accumulation.generated.ts";
export const Accumulation = defineCard(acPrintedCard, {
  effects: [
    {
      type: "addCounters",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["relic"],
        zones: ["accessory", "clash"],
        controller: "friendly",
        chosen: true,
      },
      counter: "collection",
      amount: 2,
    },
  ],
});
