import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/no-more-fighting.generated.ts";
export const NoMoreFighting = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a blue Haven.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        controller: "friendly",
        colors: ["blue"],
        nameIncludes: "Haven",
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "targetIsLegal",
        target: { type: "contenderOrClash", controller: "friendly", chosen: true },
      },
      then: [
        {
          type: "modifyStats",
          target: { type: "contenderOrClash", controller: "friendly", chosen: true },
          attack: 0,
          defense: 3,
          duration: "endOfClash",
        },
        { type: "draw", controller: "friendly", amount: 2 },
      ],
    },
  ],
});
