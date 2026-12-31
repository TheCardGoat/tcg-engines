import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/you-re-going-down.generated.ts";
export const YouReGoingDown = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a black Discarded.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["black"],
        affiliations: ["discarded"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: {
        type: "targetIsLegal",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "friendly",
          chosen: true,
        },
      },
      then: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "gainKeyword",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            chosen: true,
          },
          keyword: "necrotic",
          duration: "endOfTurn",
        },
        {
          type: "conditional",
          condition: { type: "portal", open: false },
          then: [{ type: "discard", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
