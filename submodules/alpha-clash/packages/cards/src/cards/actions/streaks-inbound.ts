import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streaks-inbound.generated.ts";

export const StreaksInbound = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a blue Alpha.",
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["contender"],
            controller: "friendly",
            colors: ["blue"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        { type: "contenderHasSymbol", controller: "friendly", symbol: "alpha" },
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
