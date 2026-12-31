import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/domination.generated.ts";
export const Domination = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a white Harbinger.",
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
      attack: 2,
      defense: 2,
      duration: "startOfGrantedNextTurn",
    },
    {
      type: "ready",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
    {
      type: "preventAttacking",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      duration: "endOfTurn",
    },
  ],
});
