import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/infestation.generated.ts";
export const Infestation = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a green Harbinger.",
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["contender"],
            controller: "friendly",
            colors: ["green"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        { type: "contenderHasSymbol", controller: "friendly", symbol: "harbinger" },
      ],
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
          attack: 3,
          defense: 0,
          duration: "endOfTurn",
        },
        { type: "discard", controller: "opponent", amount: 1 },
      ],
    },
  ],
});
