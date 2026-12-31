import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-am-creation.generated.ts";

export const IAmCreation = defineCard(acPrintedCard, {
  selfCostReduction: {
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        exactNames: ["Genesis, Emissary of Chaos"],
      },
      comparison: { operator: "gte", value: 1 },
    },
    pips: { blue: 1 },
  },
  effects: [
    { type: "putTopIntoResource", controller: "friendly", amount: 1, engaged: true },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "selectCards",
          target: { type: "card", controller: "friendly", zones: ["resource"] },
          min: 0,
          max: 3,
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["resource"] },
              destination: "bottomOfDeck",
              amount: { type: "selectedCount" },
            },
            {
              type: "putTopIntoResource",
              controller: "friendly",
              amount: { type: "movedCount" },
              engaged: true,
            },
          ],
        },
      ],
    },
  ],
});
