import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/speeding-up.generated.ts";

export const SpeedingUp = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "counterTotal",
        target: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
        counter: "streak",
        comparison: { operator: "gte", value: 5 },
      },
      then: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
            nameIncludes: "Mean-Streak",
          },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
      otherwise: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            controller: "friendly",
            zones: ["clash"],
            nameIncludes: "Mean-Streak",
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
