import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/bad-feels.generated.ts";
export const BadFeels = defineCard(acPrintedCard, {
  effects: [
    {
      type: "removeCounters",
      target: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          cardTypes: ["accessory"],
          subtypes: ["relic"],
          zones: ["accessory"],
          controller: "friendly",
        },
      },
      counter: "collection",
      amount: 2,
      then: [
        {
          type: "returnToHand",
          target: {
            type: "declared",
            index: 1,
            selector: {
              type: "card",
              cardTypes: ["clash"],
              zones: ["clash"],
              costAtMost: 3,
            },
          },
        },
      ],
    },
  ],
});
