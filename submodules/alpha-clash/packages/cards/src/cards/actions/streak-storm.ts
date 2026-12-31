import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streak-storm.generated.ts";

export const StreakStorm = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "counterTotal",
        target: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
        counter: "streak",
        comparison: { operator: "gte", value: 3 },
      },
      then: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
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
          target: { type: "card", cardTypes: ["clash"], controller: "opponent", zones: ["clash"] },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      type: "conditional",
      condition: {
        type: "counterTotal",
        target: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
        counter: "streak",
        comparison: { operator: "gte", value: 7 },
      },
      then: [
        {
          type: "modifyStats",
          target: { type: "card", cardTypes: ["clash"], controller: "opponent", zones: ["clash"] },
          attack: -1,
          defense: -1,
          duration: "endOfTurn",
        },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
