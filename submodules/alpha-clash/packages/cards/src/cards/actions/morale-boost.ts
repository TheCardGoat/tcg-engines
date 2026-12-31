import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/morale-boost.generated.ts";

export const MoraleBoost = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is white and has the rogue symbol.",
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["contender"],
            controller: "friendly",
            colors: ["white"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        { type: "contenderHasSymbol", controller: "friendly", symbol: "rogue" },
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
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
        {
          type: "optional",
          prompt: "Draw one card?",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
