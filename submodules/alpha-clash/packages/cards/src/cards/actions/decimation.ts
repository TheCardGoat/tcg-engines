import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/decimation.generated.ts";
export const Decimation = defineCard(acPrintedCard, {
  playCondition: {
    text: "Your Contender must be red and have the Harbinger symbol.",
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: {
            type: "card",
            cardTypes: ["contender"],
            controller: "friendly",
            colors: ["red"],
          },
          comparison: { operator: "gte", value: 1 },
        },
        { type: "contenderHasSymbol", controller: "friendly", symbol: "harbinger" },
      ],
    },
  },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      attack: 3,
      defense: 1,
      duration: "endOfTurn",
    },
    {
      type: "gainKeyword",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      keyword: "breakthrough",
      duration: "endOfTurn",
    },
  ],
});
