import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/shugaboo-haven.generated.ts";
export const ShugabooHaven = defineCard(acPrintedCard, {
  effects: [
    {
      type: "chooseCount",
      controller: "friendly",
      max: 2,
      prompt: "Choose how many Streak Counters to put on the target",
      then: [
        {
          type: "addCounters",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            chosen: true,
          },
          counter: "streak",
          amount: { type: "chosenCount" },
        },
        {
          type: "conditional",
          condition: {
            type: "allOf",
            conditions: [
              { type: "countersAddedCountAtLeast", value: 1 },
              { type: "targetNameIncludes", name: "Haven" },
            ],
          },
          then: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                cardTypes: ["clash"],
                zones: ["clash"],
                controller: "friendly",
                chosen: true,
              },
              attack: 2,
              defense: 2,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
