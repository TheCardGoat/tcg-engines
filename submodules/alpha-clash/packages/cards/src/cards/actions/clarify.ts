import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/clarify.generated.ts";
export const Clarify = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  selfCostReduction: {
    optional: true,
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            nameIncludes: "Haven",
          },
          comparison: { operator: "gte", value: 1 },
        },
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            nameIncludes: "Clarity",
          },
          comparison: { operator: "gte", value: 1 },
        },
      ],
    },
    pips: { white: 2 },
  },
  effects: [
    {
      type: "takeControl",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "opponent",
        affiliations: ["alpha"],
        chosen: true,
      },
      ready: true,
    },
  ],
});
